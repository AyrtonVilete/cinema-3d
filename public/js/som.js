// Microfone, vozes dos amigos, detecção de fala e efeitos sonoros sintetizados.

const LIMIAR_FALA = 0.018;

export class Som {
  constructor({ aoBloquear }) {
    this.aoBloquear = aoBloquear;
    this.vozes = new Map(); // id -> { audio, analisador }
    this.volumeVoz = 1;
    this.volumes = new Map(); // volume individual por pessoa
    this.amostra = new Float32Array(512);
  }

  /** Precisa ser chamado dentro de um gesto do usuário. */
  ativar() {
    this.ctx ??= new AudioContext();
    this.ctx.resume();
    for (const { audio } of this.vozes.values()) this.tocar(audio);
  }

  tocar(elemento) {
    elemento.play().catch((e) => {
      if (e.name === "NotAllowedError") this.aoBloquear();
    });
  }

  // ---------- microfone ----------

  async abrirMicrofone() {
    const fluxo = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
    });
    this.fecharMicrofone();
    this.microfone = fluxo.getAudioTracks()[0];
    this.analisadorLocal = this.criarAnalisador(fluxo);
    return this.microfone;
  }

  fecharMicrofone() {
    this.microfone?.stop();
    this.analisadorLocal?.fonte.disconnect();
    this.microfone = this.analisadorLocal = null;
  }

  // ---------- vozes ----------

  adicionarVoz(id, fluxo) {
    this.removerVoz(id);
    const audio = new Audio();
    audio.srcObject = fluxo;
    this.vozes.set(id, { audio, analisador: this.criarAnalisador(fluxo) });
    this.aplicarVolume(id);
    this.tocar(audio);
  }

  removerVoz(id) {
    const v = this.vozes.get(id);
    if (!v) return;
    v.audio.srcObject = null;
    v.analisador?.fonte.disconnect();
    this.vozes.delete(id);
  }

  definirVolumeVoz(v) {
    this.volumeVoz = v;
    for (const id of this.vozes.keys()) this.aplicarVolume(id);
  }

  definirVolumePessoa(id, v) {
    this.volumes.set(id, v);
    this.aplicarVolume(id);
  }

  aplicarVolume(id) {
    const v = this.vozes.get(id);
    const calado = (this.calados?.get(id) ?? 0) > performance.now();
    if (v) v.audio.volume = calado ? 0 : Math.min(1, this.volumeVoz * (this.volumes.get(id) ?? 1));
  }

  /** Cala a voz de uma pessoa por `ms` milissegundos (castigo). */
  calar(id, ms) {
    (this.calados ??= new Map()).set(id, performance.now() + ms);
    this.aplicarVolume(id);
    setTimeout(() => this.aplicarVolume(id), ms + 50);
  }

  // ---------- quem está falando ----------

  criarAnalisador(fluxo) {
    if (!this.ctx) return null;
    const fonte = this.ctx.createMediaStreamSource(fluxo);
    const no = this.ctx.createAnalyser();
    no.fftSize = 512;
    fonte.connect(no);
    return { fonte, no, falandoAte: 0 };
  }

  /** Intensidade da fala de 0 a 1; id nulo = o próprio microfone. */
  nivel(id, agora) {
    const a = id === null ? this.analisadorLocal : this.vozes.get(id)?.analisador;
    if (!a || (id === null && !this.microfone?.enabled)) return 0;
    a.no.getFloatTimeDomainData(this.amostra);
    let soma = 0;
    for (const s of this.amostra) soma += s * s;
    const rms = Math.sqrt(soma / this.amostra.length);
    if (rms > LIMIAR_FALA) a.falandoAte = agora + 350;
    return agora < a.falandoAte ? Math.min(1, 0.25 + rms * 6) : 0;
  }

  // ---------- efeitos ----------

  nota(freq, inicio, duracao, volume = 0.05, tipo = "sine") {
    if (!this.ctx) return;
    const t = this.ctx.currentTime + inicio;
    const o = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    o.type = tipo;
    o.frequency.value = freq;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(volume, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + duracao);
    o.connect(g).connect(this.ctx.destination);
    o.start(t);
    o.stop(t + duracao);
  }

  efeito(nome) {
    if (nome === "entrou") [523, 784].forEach((f, i) => this.nota(f, i * 0.11, 0.3));
    if (nome === "saiu") [587, 392].forEach((f, i) => this.nota(f, i * 0.11, 0.3));
    if (nome === "comecou") [392, 494, 587, 784].forEach((f, i) => this.nota(f, i * 0.16, 0.7, 0.06, "triangle"));
    if (nome === "gongo") [98, 147, 233, 311].forEach((f, i) => this.nota(f, 0, 3.5 - i * 0.5, 0.09 - i * 0.018));
    if (nome === "buzina") for (const t of [0, 0.32]) [330, 415].forEach((f) => this.nota(f, t, 0.24, 0.05, "sawtooth"));
    if (nome === "confete") for (let i = 0; i < 9; i++) this.nota(300 + i * 130, i * 0.045, 0.18, 0.035, "triangle");
    if (nome === "laser") for (let i = 0; i < 8; i++) this.nota([220, 330, 440, 660][i % 4], i * 0.13, 0.22, 0.04, "sawtooth");
    if (nome === "gravidade") for (let i = 0; i < 12; i++) this.nota(180 + i * 38, i * 0.07, 0.35, 0.035);
    if (nome === "agua") for (let i = 0; i < 7; i++) this.nota(700 + Math.random() * 900, i * 0.03, 0.09, 0.03);
    if (nome === "pipoca") for (let i = 0; i < 5; i++) this.nota(500 + Math.random() * 900, i * 0.035, 0.05, 0.025, "square");
  }
}
