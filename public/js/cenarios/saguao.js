// Saguão: tapete vermelho, letreiros com lâmpadas, cartazes, a barraca de pipoca e as portas.
import * as THREE from "three";
import * as T from "../texturas.js";
import { LATAO, basico, caixa, padrao } from "./base.js";
import { Barraca } from "./barraca.js";
import { FILMES, cartaz } from "./cartazes.js";
import { Lugar, letreiro } from "./lugar.js";

export default class Saguao extends Lugar {
  construir() {
    const { x0, x1, z0, z1 } = this.tema.limites;
    const alt = this.tema.altura;
    this.chao(x0, x1, z0, z1, 0, padrao({ map: T.carpete(), roughness: 1 }), 0.62);
    const parede = padrao({ color: "#4a1a22", roughness: 0.85 });
    const teto = padrao({ color: "#160c10", roughness: 1 });
    const latao = padrao(LATAO);
    this.bloco(new THREE.PlaneGeometry(x1 - x0, alt), parede, 0, alt / 2, z0);
    this.bloco(new THREE.PlaneGeometry(x1 - x0, alt), parede, 0, alt / 2, z1, { ry: Math.PI });
    for (const l of [-1, 1]) this.bloco(new THREE.PlaneGeometry(z1 - z0, alt), parede, l * x1, alt / 2, (z0 + z1) / 2, { ry: -l * Math.PI / 2 });
    this.bloco(new THREE.PlaneGeometry(x1 - x0, z1 - z0), teto, 0, alt, (z0 + z1) / 2, { rx: Math.PI / 2 });
    // Colunas e rodapé de latão.
    for (const x of [-10.6, -5.6, 5.6, 10.6]) this.bloco(new THREE.CylinderGeometry(0.28, 0.34, alt, 18), latao, x, alt / 2, z0 + 0.35);
    for (const z of [z0 + 0.06, z1 - 0.06]) this.bloco(caixa(x1 - x0, 0.16, 0.06), latao, 0, 1.05, z);

    // Portas e letreiros.
    this.portas = {};
    const porta = (destino, x, z, ry, titulo, cor, madeira) => {
      this.porta3d(x, z, ry, madeira);
      const tex = letreiro(titulo, { cor });
      const [dx, dz] = [Math.sin(ry), Math.cos(ry)];
      this.placa(tex, 3.6, 0.9, x + dx * 0.12, 3.85, z + dz * 0.12, ry);
      // Lâmpadas em volta do letreiro.
      const pontos = [];
      for (let i = 0; i <= 12; i++) {
        for (const y of [3.3, 4.4]) pontos.push([x + dx * 0.18 + dz * (-1.95 + i * 0.325), y, z + dz * 0.18 - dx * (-1.95 + i * 0.325)]);
      }
      this.portas[destino] = { tex, titulo, lampadas: this.pontos(pontos, { cor, tamanho: 0.22 }) };
    };
    porta("cinema", 0, z0 + 0.1, 0, "CINEMA", "#ffd27a", "#5a1620");
    porta("bar", x0 + 0.1, -1, Math.PI / 2, "BAR", "#ff77c8", "#3a2414");
    porta("esportes", x1 - 0.1, -1, -Math.PI / 2, "ESPORTES", "#7dffb4", "#1d3a2a");
    porta("emuladores", x0 + 0.1, -5.6, Math.PI / 2, "EMULADORES", "#7ff0ff", "#1d2b52");
    porta("lan", x1 - 0.1, -5.6, -Math.PI / 2, "LAN HOUSE", "#9dff6a", "#1c2f22");
    porta("locadora", 0, z1 - 0.1, Math.PI, "LOCADORA", "#ffe14d", "#2b2a63");

    // Letreiro principal, cartazes, bilheteria, cordões e sofás.
    this.placa(letreiro("CINE PIPOCA", { cor: "#ffd27a", largura: 1024, altura: 190 }), 7.6, 1.4, 0, 5.75, z0 + 0.12);
    // Filmes que não existem: quatro na parede do cinema, dois de cada lado.
    const moldura = (x, z, ry, i) => {
      const g = new THREE.Group();
      g.position.set(x, 2.4, z);
      g.rotation.y = ry;
      this.cena.add(g);
      this.malha(caixa(1.74, 2.36, 0.08, 0.02), latao, 0, 0, 0.04, g);
      this.malha(new THREE.PlaneGeometry(1.58, 2.185), basico({ map: cartaz(FILMES[i]), color: "#c4c4c4", toneMapped: false }), 0, 0, 0.085, g);
    };
    [-8.2, -3.8, 3.3, 8.6].forEach((x, i) => moldura(x, z0, 0, i));
    [[x1, 3.7], [x1, 6.3], [x0, 3.7], [x0, 6.3]].forEach(([x, z], i) => moldura(x, z, x > 0 ? -Math.PI / 2 : Math.PI / 2, i + 4));
    this.barraca = new Barraca(this, 5.6, -5.7);
    const corda = padrao({ color: "#b3202e", roughness: 0.6 });
    for (const x of [-1.9, 1.9]) {
      for (const z of [-6.6, -4.2]) {
        this.bloco(new THREE.CylinderGeometry(0.045, 0.045, 1), latao, x, 0.5, z);
        this.bloco(new THREE.SphereGeometry(0.09, 14, 10), latao, x, 1.04, z);
        this.colisores.push([x - 0.1, x + 0.1, z - 0.1, z + 0.1]);
      }
      this.bloco(caixa(0.06, 0.06, 2.4), corda, x, 0.9, -5.4);
      this.colisores.push([x - 0.05, x + 0.05, -6.6, -4.2]);
    }
    this.placa(letreiro("BILHETERIA", { cor: "#ffd27a" }), 2, 0.5, 8, 0.62, 3.97);
    this.solido(padrao({ color: "#7a1f2b", roughness: 0.5 }), 8, 3.4, 2.6, 1.1, 1.15);
    this.bloco(caixa(2.7, 0.08, 1.2), latao, 8, 1.19, 3.4);
    const sofa = padrao({ color: "#8d2033", roughness: 0.8 });
    for (const x of [-7, 7]) {
      this.bloco(caixa(2.4, 0.42, 0.8, 0.1), sofa, x, 0.25, 7.6);
      this.bloco(caixa(2.4, 0.7, 0.24, 0.1), sofa, x, 0.75, 8.05);
      for (const d of [-1.25, 1.25]) this.bloco(caixa(0.24, 0.62, 0.85, 0.08), sofa, x + d, 0.35, 7.62);
      this.colisores.push([x - 1.4, x + 1.4, 7.25, 8.2]);
    }
    this.globo = this.malha(new THREE.IcosahedronGeometry(0.55, 1),
      new THREE.MeshStandardMaterial({ color: "#d9d9e6", metalness: 0.9, roughness: 0.2, flatShading: true }), 0, alt - 1, 0);
    this.lustre = this.pontos(Array.from({ length: 48 }, (_, i) => {
      const a = (i / 48) * Math.PI * 2;
      return [Math.cos(a) * 3.2, alt - 0.25, Math.sin(a) * 3.2];
    }), { cor: "#ffd9a0", tamanho: 0.4 });
    this.luzes("#ffe2c0", "#3a1a20", 1.5, [["#ffd9a0", 45, 0, 5.4, 1], ["#ff77c8", 14, -8.5, 3.5, -1], ["#7dffb4", 14, 8.5, 3.5, -1], ["#ffd27a", 18, 0, 4, -7]]);
  }

  /** Mostra em cada letreiro quantas pessoas estão lá dentro. */
  contar(porArea) {
    const chave = JSON.stringify(porArea);
    if (chave === this.chave) return;
    this.chave = chave;
    for (const [destino, { tex, titulo }] of Object.entries(this.portas)) {
      const n = porArea[destino] ?? 0;
      tex.userData.escrever(titulo, n ? `${n} ${n === 1 ? "pessoa lá dentro" : "pessoas lá dentro"}` : "ninguém por enquanto");
    }
  }

  animar(dt, tempo) {
    this.barraca.atualizar(dt, tempo, this.visitante);
    this.globo.rotation.y = tempo * 0.35;
    Object.values(this.portas).forEach(({ lampadas }, i) => (lampadas.material.opacity = 0.65 + 0.35 * Math.sin(tempo * 4 + i * 2)));
  }
}
