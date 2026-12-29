// Malha WebRTC ponto a ponto: uma RTCPeerConnection por amigo.
//
// Cada conexão tem sempre três canais, nesta ordem: voz, vídeo da tela e áudio da tela.
// Eles são negociados uma única vez; ligar o microfone ou começar a transmitir só troca
// a trilha enviada (replaceTrack), sem renegociar. Quem acabou de entrar faz a oferta.
// O padrão "perfect negotiation" resolve ofertas simultâneas (ex.: reinício de ICE).

import { Adaptador, LimiteCpu, QUALIDADES, codecDaPlaca, suavizarRecepcao, tetoPorPessoa } from "./adaptador.js";

const VOZ = 0, VIDEO = 1, SOM = 2;
const TIPOS = ["audio", "video", "audio"];

export class Malha {
  /** @param {{enviarSinal:Function, aoVoz:Function, aoTela:Function, aoEstado:Function, aoQualidade:Function}} op */
  constructor(op) {
    Object.assign(this, op);
    this.pares = new Map();
    this.trilhas = [null, null, null];
    this.fluxoVoz = new MediaStream();
    this.fluxoTela = new MediaStream(); // mesmo fluxo = áudio e vídeo sincronizados
    this.qualidade = QUALIDADES.auto;
    this.cpu = new LimiteCpu();
    this.codec = null;
    this.publicador = null; // envio pelo SFU, quando existe
    this.gelo = Promise.resolve([]);
  }

  definirGelo(promessa) {
    this.gelo = promessa;
  }

  adicionar(id, iniciador) {
    this.remover(id);
    this.pares.set(id, new Par(this, id, iniciador));
  }

  remover(id) {
    this.pares.get(id)?.fechar();
    this.pares.delete(id);
  }

  limpar() {
    for (const id of [...this.pares.keys()]) this.remover(id);
  }

  receberSinal(de, dados) {
    this.pares.get(de)?.receber(dados);
  }

  definirMicrofone(trilha) {
    this.trilhas[VOZ] = trilha;
    return this.sincronizar();
  }

  definirTela(fluxo) {
    this.trilhas[VIDEO] = fluxo?.getVideoTracks()[0] ?? null;
    this.trilhas[SOM] = fluxo?.getAudioTracks()[0] ?? null;
    clearInterval(this.monitor);
    for (const p of this.pares.values()) {
      p.viaSfu = false;
      p.adaptador?.reiniciar();
    }
    if (fluxo) {
      this.cpu = new LimiteCpu();
      this.monitor = setInterval(() => this.monitorar(), 2000);
      codecDaPlaca(this.qualidade).then((c) => {
        this.codec = c;
        this.sincronizar();
      });
    }
    return this.sincronizar();
  }

  /** Quem já recebe pelo SFU deixa de receber o filme pela conexão direta. */
  definirViaSfu(id, sim) {
    const p = this.pares.get(id);
    if (!p || p.viaSfu === sim) return;
    p.viaSfu = sim;
    p.adaptador?.reiniciar();
    this.sincronizar();
  }

  tentarDeNovo(id) {
    const p = this.pares.get(id);
    if (!p?.pc || p.situacao === "conectado") return;
    p.reinicios = 0;
    p.reiniciar();
  }

  /** O aparelho dessa pessoa não abriu o vídeo: volta ao codec padrão do navegador. */
  usarCodecPadrao(id) {
    const a = this.pares.get(id)?.adaptador;
    if (!a || a.semCodec) return;
    a.semCodec = true;
    a.aplicado = "";
    this.sincronizar();
  }

  definirPublicador(publicador) {
    this.publicador = publicador;
    if (!publicador) for (const p of this.pares.values()) p.viaSfu = false;
    return this.sincronizar();
  }

  get teto() {
    return tetoPorPessoa(this.qualidade, [...this.pares.values()].filter((p) => !p.viaSfu).length);
  }

  ajusteDeVideo(teto) {
    return { q: this.qualidade, teto, trilha: this.trilhas[VIDEO], cpu: this.cpu, codec: this.codec };
  }

  /** A cada 2 s: mede as conexões, corrige o envio e conta ao transmissor como está. */
  async monitorar() {
    if (this.medindo) return;
    this.medindo = true;
    try {
      const leituras = [];
      for (const p of this.pares.values()) {
        if (p.viaSfu) leituras.push({ id: p.id, via: "sfu", ...this.publicador?.adaptador.leitura });
        else if (p.adaptador && p.situacao === "conectado") {
          const l = await p.adaptador.medir(this.teto);
          if (l) leituras.push({ id: p.id, via: "direta", ...l });
        }
      }
      await this.publicador?.adaptador.medir(tetoPorPessoa(this.qualidade, 1));
      this.cpu.registrar(leituras.some((l) => l.limite === "cpu"), performance.now(), Math.max(0, ...leituras.map((l) => l.altura ?? 0)));
      await this.sincronizar();
      if (this.trilhas[VIDEO]) this.aoQualidade(leituras);
    } catch (e) {
      console.warn("Falha ao medir a transmissão", e);
    } finally {
      this.medindo = false;
    }
  }

  definirQualidade(q) {
    this.qualidade = q;
    this.cpu = new LimiteCpu();
    codecDaPlaca(q).then((c) => {
      if (this.qualidade !== q) return;
      this.codec = c;
      this.sincronizar();
    });
    return this.sincronizar();
  }

  sincronizar() {
    const ajuste = this.trilhas[VIDEO] && this.publicador
      ? this.publicador.adaptador.aplicar(this.ajusteDeVideo(tetoPorPessoa(this.qualidade, 1))).catch(() => {}) : null;
    return Promise.all([ajuste, ...[...this.pares.values()].map((p) => p.sincronizar())]);
  }

  fluxoTelaDe(id) {
    return this.pares.get(id)?.fluxoTelaRemota ?? null;
  }
}

class Par {
  constructor(malha, id, iniciador) {
    this.malha = malha;
    this.id = id;
    this.educado = iniciador;
    this.canais = null;
    this.reinicios = 0;
    // Tudo que mexe na conexão por causa de um sinal passa por esta fila, em ordem.
    this.fila = malha.gelo.then((servidores) => this.abrir(servidores, iniciador));
  }

  abrir(iceServers, iniciador) {
    if (this.fechado) return;
    const pc = (this.pc = new RTCPeerConnection({ iceServers, bundlePolicy: "max-bundle" }));
    this.estado("conectando");

    pc.onicecandidate = ({ candidate }) => {
      if (candidate) this.malha.enviarSinal(this.id, { candidato: candidate.toJSON() });
    };
    pc.onnegotiationneeded = () => this.oferecer();
    pc.onconnectionstatechange = () => this.mudou();

    if (iniciador) {
      const { fluxoVoz, fluxoTela } = this.malha;
      TIPOS.forEach((tipo, i) =>
        pc.addTransceiver(tipo, { direction: "sendrecv", streams: [i === VOZ ? fluxoVoz : fluxoTela] }));
      return this.prepararCanais();
    }
  }

  async oferecer() {
    const { pc } = this;
    try {
      this.fazendoOferta = true;
      const oferta = await pc.createOffer();
      if (pc.signalingState !== "stable") return;
      await this.definirLocal(oferta);
      this.malha.enviarSinal(this.id, { descricao: pc.localDescription.toJSON() });
    } catch (e) {
      if (!this.fechado) console.warn("Falha ao oferecer conexão", e);
    } finally {
      this.fazendoOferta = false;
    }
  }

  receber(dados) {
    this.fila = this.fila
      .then(() => (this.fechado ? undefined : this.processar(dados)))
      .catch((e) => {
        if (!this.fechado) console.warn("Falha ao processar sinal", e);
      });
  }

  async processar({ descricao, candidato }) {
    const { pc } = this;
    if (descricao) {
      const oferta = descricao.type === "offer";
      const colisao = oferta && (this.fazendoOferta || pc.signalingState !== "stable");
      this.ignorando = !this.educado && colisao;
      if (this.ignorando) return;
      await pc.setRemoteDescription({ type: descricao.type, sdp: comecarRapido(ativarEstereo(descricao.sdp)) });
      if (oferta) {
        await this.prepararCanais();
        await this.definirLocal(await pc.createAnswer());
        this.malha.enviarSinal(this.id, { descricao: pc.localDescription.toJSON() });
      }
      await this.sincronizar(); // os limites de bitrate só valem após a negociação
    } else if (candidato) {
      try {
        await pc.addIceCandidate(candidato);
      } catch (e) {
        if (!this.ignorando) throw e;
      }
    }
  }

  async definirLocal(descricao) {
    try {
      await this.pc.setLocalDescription({ type: descricao.type, sdp: ativarEstereo(descricao.sdp) });
    } catch {
      await this.pc.setLocalDescription(descricao); // navegador que não aceita SDP ajustado
    }
  }

  async prepararCanais() {
    if (this.canais) return;
    const canais = this.pc.getTransceivers();
    if (canais.length < 3) return;
    this.canais = canais;
    this.adaptador = new Adaptador(this.pc, canais[VIDEO].sender);
    suavizarRecepcao(canais[VIDEO].receiver);
    suavizarRecepcao(canais[SOM].receiver);
    canais.forEach((c, i) => {
      c.direction = "sendrecv";
      c.sender.setStreams?.(i === VOZ ? this.malha.fluxoVoz : this.malha.fluxoTela);
    });
    this.fluxoTelaRemota = new MediaStream([canais[VIDEO].receiver.track, canais[SOM].receiver.track]);
    this.malha.aoVoz(this.id, new MediaStream([canais[VOZ].receiver.track]));
    this.malha.aoTela(this.id);
    await this.sincronizar();
  }

  /** Faz o que é enviado bater com o estado atual da malha (idempotente). */
  sincronizar() {
    return (this.ajustes = (this.ajustes ?? Promise.resolve()).then(() => this.ajustar()));
  }

  async ajustar() {
    if (!this.canais || this.fechado) return;
    const trilhas = this.malha.trilhas.map((t, i) => (i !== VOZ && this.viaSfu ? null : t));
    try {
      await Promise.all(this.canais.map((c, i) =>
        c.sender.track === trilhas[i] ? null : c.sender.replaceTrack(trilhas[i])));
      // Se a rede apertar, o som tem preferência sobre a imagem.
      await this.limitar(VOZ, { maxBitrate: 40_000, priority: "high" });
      await this.limitar(SOM, { maxBitrate: 160_000, priority: "high" });
      // A transmissão pode ter acabado durante as esperas acima.
      if (trilhas[VIDEO] && trilhas[VIDEO] === this.malha.trilhas[VIDEO]) await this.adaptador.aplicar(this.malha.ajusteDeVideo(this.malha.teto));
    } catch (e) {
      if (!this.fechado) console.warn("Falha ao atualizar trilhas", e);
    }
  }

  async limitar(i, ajustes) {
    const { sender } = this.canais[i];
    const p = sender.getParameters();
    if (!p.encodings?.length || p.encodings[0].maxBitrate === ajustes.maxBitrate) return;
    Object.assign(p.encodings[0], ajustes);
    await sender.setParameters(p);
  }

  mudou() {
    const s = this.pc.connectionState;
    clearTimeout(this.temporizador);
    if (s === "connected") {
      this.reinicios = 0;
      this.estado("conectado");
    } else if (s === "disconnected") {
      this.estado("conectando");
      this.temporizador = setTimeout(() => this.reiniciar(), 4000);
    } else if (s === "failed") {
      this.estado("falhou");
      this.temporizador = setTimeout(() => this.reiniciar(), 1000 + this.reinicios * 3000);
    }
  }

  reiniciar() {
    if (this.fechado || this.reinicios++ >= 6) return;
    this.pc.restartIce();
  }

  estado(e) {
    this.situacao = e;
    this.malha.aoEstado(this.id, e);
  }

  fechar() {
    this.fechado = true;
    clearTimeout(this.temporizador);
    this.pc?.close();
  }
}

/**
 * O Chrome começa estimando 300 kbps e sobe devagar: o filme passaria quase meio minuto borrado.
 * A dica só muda o ponto de partida; em rede fraca a estimativa cai em seguida.
 */
export function comecarRapido(sdp, kbps = 4000) {
  return sdp.replace(/^a=rtpmap:(\d+) (VP8|VP9|H264|AV1)\/90000\r?\n/gim, (linha, pt) => {
    const dica = `x-google-start-bitrate=${kbps}`;
    if (new RegExp(`^a=fmtp:${pt} `, "m").test(sdp)) return linha; // completada abaixo
    return `${linha}a=fmtp:${pt} ${dica}\r\n`;
  }).replace(/^a=fmtp:(\d+) (?!.*x-google-start-bitrate)([^\r\n]*)/gm, (linha, pt) =>
    new RegExp(`^a=rtpmap:${pt} (VP8|VP9|H264|AV1)/`, "mi").test(sdp) ? `${linha};x-google-start-bitrate=${kbps}` : linha);
}

/** Opus em estéreo: sem isto o áudio do filme chega em mono. */
export function ativarEstereo(sdp) {
  const opus = [...sdp.matchAll(/^a=rtpmap:(\d+) opus\/48000\/2/gim)].map((m) => m[1]);
  for (const pt of new Set(opus)) {
    sdp = sdp.replace(new RegExp(`^a=fmtp:${pt} (?!.*stereo=1)([^\\r\\n]*)`, "gm"),
      `a=fmtp:${pt} $1;stereo=1;sprop-stereo=1`);
  }
  return sdp;
}
