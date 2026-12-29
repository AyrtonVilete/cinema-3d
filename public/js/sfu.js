// Caminho opcional do filme por um servidor (Cloudflare Realtime SFU): o transmissor envia
// uma vez só e o servidor distribui. As vozes continuam na malha. Qualquer falha aqui
// apenas devolve a pessoa à conexão direta.
import { Adaptador, suavizarRecepcao } from "./adaptador.js";
import { ativarEstereo, comecarRapido } from "./malha.js";

const PRAZO = 10_000;

function esperar(alvo, evento, pronto, ms) {
  return new Promise((ok, falhar) => {
    const ver = () => {
      const r = pronto();
      if (r === null) return;
      clearTimeout(prazo);
      alvo.removeEventListener(evento, ver);
      r ? ok() : falhar(new Error(`${evento}: falhou`));
    };
    const prazo = setTimeout(() => {
      alvo.removeEventListener(evento, ver);
      falhar(new Error(`${evento}: tempo esgotado`));
    }, ms);
    alvo.addEventListener(evento, ver);
    ver();
  });
}
const conectar = (pc) => esperar(pc, "connectionstatechange",
  () => (pc.connectionState === "connected" ? true : ["failed", "closed"].includes(pc.connectionState) ? false : null), PRAZO);
// Os candidatos vão dentro do SDP; depois de 2 s seguimos com os que já apareceram.
const juntarCandidatos = (pc) => esperar(pc, "icegatheringstatechange",
  () => (pc.iceGatheringState === "complete" ? true : null), 2000).catch(() => {});

async function aplicarLocal(pc, d) {
  try {
    await pc.setLocalDescription({ type: d.type, sdp: ativarEstereo(d.sdp) });
  } catch {
    await pc.setLocalDescription(d);
  }
  await juntarCandidatos(pc);
  return pc.localDescription.sdp;
}

export class Publicador {
  constructor({ chamar, iceServers, aoCair }) {
    this.chamar = chamar;
    this.aoCair = aoCair;
    this.pc = new RTCPeerConnection({ iceServers, bundlePolicy: "max-bundle" });
  }

  async iniciar(fluxo) {
    const { pc } = this;
    const [video] = fluxo.getVideoTracks();
    const [som] = fluxo.getAudioTracks();
    const tv = pc.addTransceiver(video, { direction: "sendonly", streams: [fluxo] });
    const ts = som && pc.addTransceiver(som, { direction: "sendonly", streams: [fluxo] });
    this.adaptador = new Adaptador(pc, tv.sender);
    const sdp = await aplicarLocal(pc, await pc.createOffer());
    const r = await this.chamar("publicar", { sdp, video: tv.mid, som: ts?.mid ?? null });
    if (this.fechado) throw new Error("cancelado");
    await pc.setRemoteDescription({ type: "answer", sdp: comecarRapido(ativarEstereo(r.sdp)) });
    await conectar(pc);
    pc.addEventListener("connectionstatechange", () => {
      if (!this.fechado && ["failed", "closed"].includes(pc.connectionState)) this.aoCair();
    });
  }

  fechar() {
    this.fechado = true;
    this.pc.close();
  }
}

export class Assinante {
  constructor({ chamar, iceServers, aoCair }) {
    this.chamar = chamar;
    this.aoCair = aoCair;
    this.fluxo = new MediaStream();
    this.pc = new RTCPeerConnection({ iceServers, bundlePolicy: "max-bundle" });
    this.pc.ontrack = ({ track, receiver }) => {
      suavizarRecepcao(receiver);
      this.fluxo.addTrack(track);
    };
  }

  /** Só termina quando o primeiro quadro foi decodificado. */
  async iniciar() {
    const { pc } = this;
    const oferta = await this.chamar("assistir", {});
    if (this.fechado) throw new Error("cancelado");
    await pc.setRemoteDescription({ type: "offer", sdp: ativarEstereo(oferta.sdp) });
    const sdp = await aplicarLocal(pc, await pc.createAnswer());
    await this.chamar("responder", { sdp });
    await conectar(pc);
    for (const fim = performance.now() + PRAZO; !(await this.ler()).quadros;) {
      if (this.fechado || performance.now() > fim) throw new Error("nenhum quadro chegou");
      await new Promise((r) => setTimeout(r, 200));
    }
    this.vigiar();
  }

  async ler() {
    const e = [...(await this.pc.getStats()).values()].find((s) => s.type === "inbound-rtp" && s.kind === "video") ?? {};
    return { quadros: e.framesDecoded ?? 0, bytes: e.bytesReceived ?? 0, perdidos: e.packetsLost ?? 0, pacotes: e.packetsReceived ?? 0 };
  }

  /** Volta à conexão direta se o vídeo secar ou se a perda ficar alta por muito tempo. */
  vigiar() {
    let antes = null, parado = 0, ruim = 0;
    this.pulso = setInterval(async () => {
      const agora = await this.ler();
      if (this.fechado) return;
      if (antes) {
        const perdidos = Math.max(0, agora.perdidos - antes.perdidos);
        const total = perdidos + agora.pacotes - antes.pacotes;
        parado = agora.bytes === antes.bytes ? parado + 1 : 0;
        ruim = total > 20 && perdidos / total > 0.1 ? ruim + 1 : 0;
      }
      antes = agora;
      if (this.pc.connectionState === "failed" || parado >= 3 || ruim >= 6) this.aoCair();
    }, 2000);
  }

  fechar() {
    this.fechado = true;
    clearInterval(this.pulso);
    this.pc.close();
  }
}
