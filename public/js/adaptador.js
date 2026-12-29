// Ajusta o vídeo enviado em cada conexão: resolução, bitrate e codec.
// O WebRTC já reage à rede por conta própria; aqui decidimos quando trocar de resolução
// (imagem menor e nítida em vez de grande e borrada) e protegemos o processador.

export const QUALIDADES = {
  auto: { rotulo: "Automática (até 1080p, recomendada)", altura: 1080, fps: 30, kbps: 8000, auto: true },
  "480p30": { rotulo: "480p · 30 fps · 1,2 Mbps", altura: 480, fps: 30, kbps: 1200 },
  "720p30": { rotulo: "720p · 30 fps · 3 Mbps", altura: 720, fps: 30, kbps: 3000 },
  "1080p30": { rotulo: "1080p · 30 fps · 8 Mbps", altura: 1080, fps: 30, kbps: 8000 },
  "1080p60": { rotulo: "1080p · 60 fps · 12 Mbps", altura: 1080, fps: 60, kbps: 12_000 },
  "1440p30": { rotulo: "1440p · 30 fps · 14 Mbps", altura: 1440, fps: 30, kbps: 14_000 },
  "1440p60": { rotulo: "1440p · 60 fps · 20 Mbps", altura: 1440, fps: 60, kbps: 20_000 },
  "2160p30": { rotulo: "4K · 30 fps · 30 Mbps", altura: 2160, fps: 30, kbps: 30_000 },
  maxima: { rotulo: "Máxima: 4K · 60 fps · 50 Mbps", altura: 2160, fps: 60, kbps: 50_000 },
};

const UPLOAD_ESTIMADO = 20_000; // kbps divididos entre os espectadores no modo automático
const PISO = 300;
// Menor bitrate com que cada altura ainda fica boa para filme.
const DEGRAUS = [[270, 0], [360, 550], [480, 900], [720, 1500], [1080, 2900], [1440, 6500], [2160, 14_000]];

/** Teto por espectador, em kbps. */
export function tetoPorPessoa(q, espectadores) {
  return q.auto ? Math.min(q.kbps, UPLOAD_ESTIMADO / Math.max(1, espectadores)) : q.kbps;
}

/** Proteção do processador, compartilhada por todas as conexões do transmissor. */
export class LimiteCpu {
  altura = Infinity;
  avisos = 0;

  registrar(sobrecarregado, agora, emUso = 0) {
    if (sobrecarregado) {
      if (++this.avisos < 2) return;
      this.avisos = 0;
      this.altura = this.altura > 1440 && emUso > 1440 ? 1440 : this.altura > 1080 && emUso > 1080 ? 1080 : this.altura > 720 ? 720 : 480;
      this.desde = agora;
    } else {
      this.avisos = 0;
      if (this.altura < Infinity && agora - this.desde > 60_000) {
        this.altura = this.altura < 720 ? 720 : this.altura < 1080 ? 1080 : this.altura < 1440 ? 1440 : Infinity;
        this.desde = agora;
      }
    }
  }
}

/** Codec que a placa de vídeo codifica neste tamanho; nulo mantém o padrão do navegador. */
export async function codecDaPlaca(q) {
  // Pergunta pelos perfis que o navegador oferece de verdade: em muitos PCs só o "High" usa a placa.
  const nivel = (c) => (/profile-level-id=64/i.test(c.sdpFmtpLine) ? 0 : /profile-level-id=4d/i.test(c.sdpFmtpLine) ? 1 : 2);
  const lista = (RTCRtpSender.getCapabilities?.("video")?.codecs ?? [])
    .filter((c) => c.mimeType === "video/H264" && /packetization-mode=1/.test(c.sdpFmtpLine))
    .sort((x, y) => nivel(x) - nivel(y));
  for (const { mimeType, sdpFmtpLine } of lista) {
    try {
      const r = await navigator.mediaCapabilities.encodingInfo({
        type: "webrtc",
        video: {
          contentType: `${mimeType};${sdpFmtpLine}`, width: Math.round((q.altura * 16) / 9), height: q.altura,
          framerate: q.fps, bitrate: q.kbps * 1000,
        },
      });
      if (r.supported && r.powerEfficient) return { mimeType, sdpFmtpLine };
    } catch { /* navegador sem essa consulta */ }
  }
  return null;
}
const perfil = (c) => c?.sdpFmtpLine?.match(/profile-level-id=(\w{2})/i)?.[1];

export class Adaptador {
  constructor(pc, sender) {
    this.pc = pc;
    this.sender = sender;
    this.reiniciar();
  }

  reiniciar() {
    this.kbps = null;
    this.alvo = null;
    this.aplicado = "";
    this.anterior = null;
    this.disponivelAntes = 0;
    this.ruins = this.bons = 0;
    this.leitura = null;
    this.desde = performance.now();
  }

  escolherAltura(q, cpu) {
    let alvo = 270;
    for (const [altura, minimo] of DEGRAUS) {
      // Subir exige folga e descer exige queda real, para a imagem não ficar oscilando.
      const exigido = this.alvo === null ? minimo : altura > this.alvo ? minimo * 1.12 : minimo * 0.85;
      if (this.kbps >= exigido) alvo = altura;
    }
    return Math.min(alvo, q.altura, cpu.altura);
  }

  /** Um ajuste por vez: setParameters() falha se duas chamadas se cruzam. */
  aplicar(ajuste) {
    return (this.fila = (this.fila ?? Promise.resolve()).catch(() => {}).then(() => this.ajustar(ajuste)));
  }

  async ajustar({ q, teto, trilha, cpu, codec }) {
    this.kbps = Math.min(this.kbps ?? teto, teto);
    // Uma qualidade escolhida à mão só cai quando a rede realmente não aguenta.
    this.alvo = !q.auto && this.kbps >= q.kbps * 0.6 ? Math.min(q.altura, cpu.altura) : this.escolherAltura(q, cpu);
    const original = trilha.getSettings().height || q.altura;
    const escala = Math.max(1, Math.round((original / this.alvo) * 100) / 100);
    const bitrate = Math.round(this.kbps) * 1000;
    const chave = `${trilha.id}|${escala}|${Math.round(this.kbps / 50)}|${q.fps}|${perfil(codec)}`;
    if (chave === this.aplicado) return;
    const montar = (comCodec) => {
      const p = this.sender.getParameters();
      if (!p.encodings?.length) return null;
      const e = p.encodings[0];
      Object.assign(e, { active: true, maxBitrate: bitrate, maxFramerate: q.fps + 6, scaleResolutionDownBy: escala });
      // Quem decide a resolução é escolherAltura(). Com "maintain-framerate" o Chrome encolhe a
      // própria captura (1080p virava 480x270) e não volta, mesmo com banda sobrando.
      // (A folga nos quadros evita descartar duas vezes: a captura já vem no ritmo pedido.)
      p.degradationPreference = "maintain-resolution";
      const c = codec && (p.codecs ?? []).find((x) => x.mimeType === codec.mimeType && perfil(x) === perfil(codec) && /packetization-mode=1/.test(x.sdpFmtpLine));
      if (comCodec && c) e.codec = { mimeType: c.mimeType, clockRate: c.clockRate, ...(c.sdpFmtpLine && { sdpFmtpLine: c.sdpFmtpLine }) };
      else delete e.codec;
      return p;
    };
    const p = montar(!this.semCodec);
    if (!p) return;
    try {
      await this.sender.setParameters(p);
    } catch (e) {
      if (this.semCodec) throw e;
      this.semCodec = true; // o navegador não aceita escolher codec por conexão
      await this.sender.setParameters(montar(false));
    }
    this.aplicado = chave;
  }

  /** Lê as estatísticas e corrige o bitrate desta conexão. Chamado a cada 2 segundos. */
  async medir(teto) {
    const lista = [...(await this.pc.getStats()).values()];
    const saida = lista.find((s) => s.type === "outbound-rtp" && s.kind === "video");
    if (!saida || this.kbps === null) return null;
    const retorno = lista.find((s) => s.type === "remote-inbound-rtp" && s.kind === "video");
    const transporte = lista.find((s) => s.type === "transport");
    const par = lista.find((s) => s.id === transporte?.selectedCandidatePairId);
    const disponivel = (par?.availableOutgoingBitrate ?? 0) / 1000;
    const perda = retorno?.fractionLost ?? 0;
    const antes = this.anterior;
    this.anterior = saida;
    const kbpsReal = antes ? ((saida.bytesSent - antes.bytesSent) * 8) / Math.max(1, saida.timestamp - antes.timestamp) : 0;

    // Nos primeiros segundos a estimativa da rede ainda está subindo: não serve para cortar.
    if (performance.now() - this.desde > 5000) {
      // Estimativa baixa mas subindo é só o começo da transmissão; baixa e parada é a rede.
      const parada = disponivel < (this.disponivelAntes ?? 0) * 1.05;
      const apertado = perda > 0.08 || (disponivel > 0 && disponivel < this.kbps * 0.75 && parada);
      const folgado = perda < 0.02 && !apertado && (disponivel === 0 || disponivel > this.kbps * 1.1);
      this.ruins = apertado ? this.ruins + 1 : 0;
      this.bons = folgado ? this.bons + 1 : 0;
      if (this.ruins >= 2) {
        this.ruins = 0;
        this.kbps = Math.max(PISO, Math.min(this.kbps * 0.75, disponivel > 0 ? Math.max(PISO, disponivel * 0.9) : Infinity));
      } else if (this.bons >= 2 && this.kbps < teto) {
        this.bons = 0;
        this.kbps = Math.min(teto, this.kbps * 1.3);
      }
    }
    this.disponivelAntes = disponivel;
    const limite = saida.qualityLimitationReason ?? "none";
    const altura = saida.frameHeight ?? 0;
    const situacao = perda > 0.1 || this.kbps < 700 ? "fraca"
      : perda > 0.03 || limite === "cpu" || (limite === "bandwidth" && this.kbps < teto * 0.7) ? "regular" : "boa";
    return (this.leitura = {
      kbps: Math.round(kbpsReal), alvoKbps: Math.round(this.kbps), altura, fps: Math.round(saida.framesPerSecond ?? 0),
      perda, limite, situacao, codificador: saida.encoderImplementation, naPlaca: saida.powerEfficientEncoder,
    });
  }
}

/** Uma pequena folga no buffer absorve oscilações da rede; na voz ela não é usada. */
export function suavizarRecepcao(receiver, ms = 400) {
  try {
    if ("jitterBufferTarget" in receiver) receiver.jitterBufferTarget = ms;
    else if ("playoutDelayHint" in receiver) receiver.playoutDelayHint = ms / 1000;
  } catch { /* sem suporte */ }
}
