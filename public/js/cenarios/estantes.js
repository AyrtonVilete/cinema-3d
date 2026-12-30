// Estantes de jogos por plataforma: placa, capas de frente e lombadas na cor do console. Na
// locadora, elas abrem a lista; na lan house e nas salas de emuladores, só mostram os jogos.
import * as THREE from "three";
import { carregarCapa, pintarCapa } from "../capas.js";
import { caixa, padrao } from "./base.js";
import { letreiro } from "./lugar.js";

const DE_FRENTE = 10; // capas à vista em cada estante, em duas fileiras
const [CL, CA] = [192, 263]; // tamanho de cada capa na textura
const CAPA = { l: 0.5, a: 0.685 };
const COR_PC = "#9be04f";

export class Estantes {
  /**
   * `lista`: { plataforma, console, x, z, l (largura), ry (para onde a frente olha) }. Duas estantes
   * da mesma plataforma continuam uma na outra. `placa(plataforma, console, total)`: as duas linhas.
   */
  constructor(lugar, lista, { madeira, fundo, placa }) {
    // Lombadas: poucas cores, para tudo virar poucos desenhos.
    const lombadas = ["#b3202e", "#2456b8", "#1f8a58", "#e0a92e", "#6b3fa0", "#e8e4d8", "#20242e", "#e06a2c"].map((c) => padrao({ color: c, roughness: 0.5 }));
    Object.assign(this, { lugar, lista, madeira, fundo, lombadas, naEstante: null });
    this.textoDaPlaca = placa ?? ((p, c) => [p.toUpperCase(), c ? `para jogar na ${c.nome}` : "para o computador e a lan house"]);
    this.mural = Object.assign(document.createElement("canvas"), { width: DE_FRENTE * CL, height: lista.length * CA });
    this.pincel = this.mural.getContext("2d", { willReadFrequently: true });
    this.capas = new THREE.CanvasTexture(this.mural);
    this.capas.colorSpace = THREE.SRGBColorSpace;
    this.capas.anisotropy = 8;
    this.placas = lista.map((e, n) => this.estante(e, n));
    this.mostrar([]);
  }

  /** Prateleiras de lombadas encostadas em algo; a frente é o +z local. */
  prateleiras(x, z, comprimento, ry, andares, lombadas = this.lombadas, altura = andares * 0.46 + 0.14) {
    const { lugar, madeira, fundo } = this;
    const em = new THREE.Matrix4().makeRotationY(ry).setPosition(x, 0, z);
    const p = 0.36;
    const peca = (geo, mat, px, py, pz, o = {}) => lugar.bloco(geo, mat, px, py, pz, { ...o, em });
    peca(caixa(comprimento, altura, 0.03), fundo, 0, altura / 2, -p / 2 + 0.015);
    for (const d of [-1, 1]) peca(caixa(0.05, altura + 0.04, p), madeira, d * (comprimento / 2 - 0.025), altura / 2 + 0.02, 0);
    for (let i = 0; i <= andares; i++) peca(caixa(comprimento - 0.1, 0.04, p), madeira, 0, 0.1 + i * 0.46, 0);
    let s = Math.abs(Math.round(x * 97 + z * 31)) + comprimento * 1000 | 1;
    const sorte = () => (s = (s * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < andares; i++) {
      for (let px = -comprimento / 2 + 0.1; px < comprimento / 2 - 0.12;) {
        const grossura = 0.045 + sorte() * 0.035, a = 0.3 + sorte() * 0.06;
        if (sorte() > 0.06) {
          const mat = lombadas[Math.floor(sorte() * lombadas.length)];
          peca(caixa(grossura - 0.006, a, 0.22), mat, px + grossura / 2, 0.12 + i * 0.46 + a / 2, 0.03);
        }
        px += grossura;
      }
    }
    const [ex, ez] = Math.abs(Math.sin(ry)) > 0.5 ? [p / 2, comprimento / 2] : [comprimento / 2, p / 2];
    lugar.colisores.push([x - ex, x + ex, z - ez, z + ez]);
    return peca;
  }

  /** A estante de uma plataforma: placa, dez capas de frente e, embaixo, lombadas na cor dela. */
  estante({ console, x, z, l, ry }, linha) {
    const { madeira } = this;
    const cor = console?.cor ?? COR_PC, tom = padrao({ color: cor, roughness: 0.5 });
    const escuro = padrao({ color: new THREE.Color(cor).multiplyScalar(0.45), roughness: 0.5 });
    const peca = this.prateleiras(x, z, l, ry, 2, [tom, tom, escuro, this.lombadas[5], this.lombadas[6]], 2.6);
    for (const y of [1.79, 2.58]) peca(caixa(l - 0.1, 0.04, 0.36), madeira, 0, y, 0);
    for (const d of [-1, 1]) peca(caixa(0.055, 2.64, 0.02), tom, d * (l / 2 - 0.025), 1.32, 0.185);
    peca(caixa(l, 0.06, 0.02), tom, 0, 2.59, 0.185);
    this.frente ??= padrao({ map: this.capas, roughness: 0.35 });
    for (let n = 0; n < DE_FRENTE; n++) {
      const px = ((n % 5) - 2) * ((l - 0.16) / 5), py = (n < 5 ? 1.81 : 1.04) + CAPA.a / 2;
      const g = new THREE.PlaneGeometry(CAPA.l, CAPA.a), uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (n + uv.getX(i)) / DE_FRENTE, 1 - (linha + 1 - uv.getY(i)) / this.lista.length);
      peca(caixa(CAPA.l + 0.02, CAPA.a + 0.02, 0.05), this.lombadas[6], px, py, 0.05, { rx: -0.08 });
      peca(g, this.frente, px, py + 0.003, 0.079, { rx: -0.08 });
    }
    const placa = letreiro("", { cor, fundo: "#141636", largura: 768, altura: 146 });
    this.lugar.placa(placa, 2.3, 0.44, x + Math.sin(ry) * 0.2, 2.84, z + Math.cos(ry) * 0.2, ry);
    peca(caixa(2.34, 0.47, 0.03), escuro, 0, 2.84, 0.18);
    return placa;
  }

  /** Põe em cada estante as capas dos primeiros jogos dela. */
  async mostrar(jogos) {
    const vez = (this.vez = {}), usados = {};
    const vitrines = this.lista.map(({ plataforma, console }, i) => {
      const dela = jogos.filter((j) => j.plataforma === plataforma), de = usados[plataforma] ?? 0;
      usados[plataforma] = de + DE_FRENTE;
      this.placas[i].userData.escrever(...this.textoDaPlaca(plataforma, console, dela.length));
      return dela.slice(de, de + DE_FRENTE);
    });
    const imagens = await Promise.all(vitrines.map((v) => Promise.all(v.map(carregarCapa))));
    if (vez !== this.vez || this.lugar.removido) return;
    vitrines.forEach((v, linha) => {
      for (let n = 0; n < DE_FRENTE; n++) pintarCapa(this.pincel, n * CL, linha * CA, CL, CA, v[n] ?? null, imagens[linha][n], linha * 7 + n * 5);
    });
    this.capas.needsUpdate = true;
    this.naEstante = {};
    vitrines.forEach((v, i) => (this.naEstante[this.lista[i].plataforma] ??= []).push(...v.map((j) => j.nome)));
  }
}

/** Placa das salas onde a estante só mostra o que há na locadora. */
export const placaDaLocadora = (plataforma, _, total) => [plataforma === "PC" ? "JOGOS DE PC" : plataforma.toUpperCase(),
  total ? `${total} ${total > 1 ? "jogos" : "jogo"} na locadora` : "a locadora ainda não tem nenhum"];
