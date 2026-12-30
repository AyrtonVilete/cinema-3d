// A placa de rede de mentira do motor. O PC n (0 a 7) tem o endereço 10.0.0.(n+1); cada pacote sai
// por `enviar(n, bytes)` com 4 bytes na frente: porta de destino e porta de origem.
const SEM_DADOS = 6; // EAGAIN
const FILA = 512;

export class Rede {
  constructor(n, enviar) {
    Object.assign(this, { n, enviar, tomadas: new Map(), proxima: 1000 });
  }
  init(em) {
    this.em = em;
  }
  lerEndereco(p) {
    const m = this.em.HEAPU8;
    return { ip: [m[p + 4], m[p + 5], m[p + 6], m[p + 7]], porta: (m[p + 2] << 8) | m[p + 3] };
  }
  gravarEndereco(p, n, porta, tamanho) {
    this.em.HEAPU8.set([2, 0, porta >> 8, porta & 255, 10, 0, 0, n + 1, 0, 0, 0, 0, 0, 0, 0, 0], p);
    if (tamanho) this.em.HEAP32[tamanho >> 2] = 16;
  }
  socket() {
    this.tomadas.set(this.proxima, { porta: 0, fila: [] });
    return this.proxima++;
  }
  bind(fd, endereco) {
    const t = this.tomadas.get(fd);
    if (!t) return -1;
    t.porta = this.lerEndereco(endereco).porta || 40000 + (fd % 20000);
    return 0;
  }
  closesocket(fd) {
    return this.tomadas.delete(fd) ? 0 : -1;
  }
  getsockname(fd, endereco, tamanho) {
    const t = this.tomadas.get(fd);
    if (!t) return -1;
    this.gravarEndereco(endereco, this.n, t.porta, tamanho);
    return 0;
  }
  gethostname(nome) {
    this.em.HEAPU8.set(new TextEncoder().encode(`10.0.0.${this.n + 1}\0`), nome);
    return 0;
  }
  getaddrinfo() {
    return -2; // só existem os PCs da sala: nenhum nome da internet é resolvido
  }
  sendto(fd, dados, tamanho, _opcoes, endereco) {
    const { ip, porta } = this.lerEndereco(endereco);
    const origem = this.tomadas.get(fd)?.porta ?? 0;
    if (ip[0] === 127 || ip[3] === this.n + 1) this.entregar(this.em.HEAPU8.slice(dados, dados + tamanho), porta, this.n, origem);
    else if (ip[0] === 10 && ip[3] >= 1 && ip[3] <= 8) {
      const pacote = new Uint8Array(tamanho + 4);
      pacote.set([porta >> 8, porta & 255, origem >> 8, origem & 255]);
      pacote.set(this.em.HEAPU8.subarray(dados, dados + tamanho), 4);
      this.enviar(ip[3] - 1, pacote);
    }
    return tamanho; // como no UDP, quem não está lá só não recebe
  }
  /** Um pacote chegou do PC n. */
  receber(n, dados) {
    if (!this.em || dados.byteLength < 5) return;
    const p = new Uint8Array(dados);
    this.entregar(p.subarray(4), (p[0] << 8) | p[1], n, (p[2] << 8) | p[3]);
  }
  entregar(dados, porta, n, origem) {
    for (const t of this.tomadas.values()) {
      if (t.porta !== porta) continue;
      if (t.fila.push({ dados, n, origem }) > FILA) t.fila.shift();
      return;
    }
  }
  recvfrom(fd, destino, maximo, _opcoes, endereco, tamanho) {
    const p = this.tomadas.get(fd)?.fila.shift();
    if (!p) {
      this.em.setValue(this.em.Module.ccall("getErrnoLocation", "number", [], []), SEM_DADOS, "i32");
      return -1;
    }
    const n = Math.min(maximo, p.dados.length);
    this.em.HEAPU8.set(p.dados.subarray(0, n), destino);
    if (endereco) this.gravarEndereco(endereco, p.n, p.origem, tamanho);
    return n;
  }
}
