// Quadra coberta: futebol, queimada e pega-pega. O chão e as traves mudam com a modalidade.
import * as THREE from "three";
import { CAMPO_QUADRA as C, CENTRO, RAIO_BOLA } from "../bolas.js";
import { basico, caixa, padrao } from "./base.js";
import { Lugar, letreiro } from "./lugar.js";

function texturaBola() {
  const c = Object.assign(document.createElement("canvas"), { width: 256, height: 128 });
  const g = c.getContext("2d");
  g.fillStyle = "#f7f4ec";
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = "#17161b";
  for (let i = 0; i < 8; i++) {
    for (const [x, y] of [[i * 32 + 8, 42], [i * 32 + 24, 86]]) {
      g.beginPath();
      g.arc(x, y, 10, 0, 7);
      g.fill();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export default class Quadra extends Lugar {
  construir() {
    const { x0, x1, z0, z1 } = this.tema.limites;
    this.ceu("#1b2a55", "#5a4a86", "#ffb884", 60);
    this.chao(x0 - 6, x1 + 6, z0 - 6, z1 + 6, -0.02, padrao({ color: "#2d3340", roughness: 1 }));
    this.matPiso = padrao({ color: "#2f8f4a", roughness: 0.95 });
    this.chao(C.x0, C.x1, C.z0, C.z1, 0, this.matPiso);
    const linha = basico({ color: "#f4f4f4" });
    const risco = (xa, xb, za, zb, pai) => {
      const m = this.malha(new THREE.PlaneGeometry(xb - xa, zb - za), linha, (xa + xb) / 2, 0.012, (za + zb) / 2, pai);
      m.rotation.x = -Math.PI / 2;
    };
    for (const z of [C.z0, C.z1 - 0.1]) risco(C.x0, C.x1, z, z + 0.1);
    for (const x of [C.x0, C.x1 - 0.1, -0.05]) risco(x, x + 0.1, C.z0, C.z1);
    const circulo = this.malha(new THREE.RingGeometry(2.9, 3, 64), linha, CENTRO.x, 0.012, CENTRO.z);
    circulo.rotation.x = -Math.PI / 2;

    // Muretas com folga para as bocas dos gols, e tela em volta.
    const mureta = padrao({ color: "#c2413a", roughness: 0.6 }), cerca = padrao({ color: "#8a94a8", metalness: 0.5, roughness: 0.4 });
    for (const z of [C.z0 - 0.15, C.z1 + 0.15]) this.bloco(caixa(C.x1 - C.x0 + 0.6, 0.8, 0.3), mureta, 0, 0.4, z);
    for (const x of [C.x0 - 0.15, C.x1 + 0.15]) {
      for (const [de, ate] of [[C.z0, CENTRO.z - C.gol], [CENTRO.z + C.gol, C.z1]]) this.bloco(caixa(0.3, 0.8, ate - de), mureta, x, 0.4, (de + ate) / 2);
    }
    for (let x = C.x0; x <= C.x1; x += 3) for (const z of [C.z0 - 0.15, C.z1 + 0.15]) this.bloco(new THREE.CylinderGeometry(0.05, 0.05, 3.2, 8), cerca, x, 1.6, z);
    for (const z of [C.z0 - 0.15, C.z1 + 0.15]) this.bloco(caixa(C.x1 - C.x0, 0.06, 0.06), cerca, 0, 3.2, z);

    // Gols.
    this.gols = new THREE.Group();
    this.cena.add(this.gols);
    const trave = padrao({ color: "#ffffff", roughness: 0.3 });
    const rede = basico({ color: "#dfe6ff", wireframe: true, transparent: true, opacity: 0.35 });
    for (const [x, l, cor] of [[C.x0, -1, "#3d8bff"], [C.x1, 1, "#ff4a4a"]]) {
      for (const d of [-C.gol, C.gol]) this.malha(new THREE.CylinderGeometry(0.09, 0.09, C.alturaGol, 12), trave, x, C.alturaGol / 2, CENTRO.z + d, this.gols);
      this.malha(caixa(0.16, 0.16, C.gol * 2), trave, x, C.alturaGol, CENTRO.z, this.gols);
      this.malha(new THREE.BoxGeometry(1.2, C.alturaGol, C.gol * 2, 6, 10, 18), rede, x + l * 0.65, C.alturaGol / 2, CENTRO.z, this.gols);
      risco(x - (l > 0 ? 3 : 0), x + (l < 0 ? 3 : 0), CENTRO.z - C.gol - 1, CENTRO.z - C.gol - 0.9, this.gols);
      risco(x - (l > 0 ? 3 : 0), x + (l < 0 ? 3 : 0), CENTRO.z + C.gol + 0.9, CENTRO.z + C.gol + 1, this.gols);
      this.malha(caixa(0.08, 0.5, C.gol * 2), basico({ color: cor }), x + l * 1.3, C.alturaGol + 0.3, CENTRO.z, this.gols);
    }

    this.placar = letreiro("QUADRA DO PIPOCA", { cor: "#ffd27a", largura: 1024, altura: 200 });
    this.placa(this.placar, 8, 1.56, 0, 4.4, C.z0 - 0.1);
    this.porta3d(0, z1 - 0.1, Math.PI, "#2a4a6a");
    this.placa(letreiro("TROCAR DE ESPORTE", { cor: "#ffd27a", largura: 768 }), 3.2, 0.54, 0, 3.6, z1 - 0.2, Math.PI);

    const futebol = texturaBola();
    this.bolaFutebol = this.malha(new THREE.SphereGeometry(RAIO_BOLA.futebol, 24, 16), padrao({ map: futebol, roughness: 0.5 }), CENTRO.x, RAIO_BOLA.futebol, CENTRO.z);
    this.bolasQueimada = [0, 1, 2].map(() => this.malha(new THREE.SphereGeometry(RAIO_BOLA.queimada, 18, 12), padrao({ color: "#e2373f", roughness: 0.55 })));
    this.coroa = this.malha(new THREE.ConeGeometry(0.22, 0.4, 4), basico({ color: "#ff3b3b" }));
    this.coroa.rotation.x = Math.PI;
    this.coroa.visible = false;
    this.luzes("#fff0e0", "#2a2a3a", 1.6, [["#ffffff", 70, -8, 7, -1], ["#ffffff", 70, 8, 7, -1], ["#ffd9a0", 30, 0, 5, 6]]);
    this.definirModo(0);
  }

  definirModo(modo) {
    this.matPiso.color.set(["#2f8f4a", "#b9773f", "#3f5fa8"][modo]);
    this.gols.visible = modo === 0;
    this.bolaFutebol.visible = modo === 0;
    for (const b of this.bolasQueimada) b.visible = modo === 1;
    if (modo !== 2) this.coroa.visible = false;
  }

  escrever(titulo, menor) {
    this.placar.userData.escrever(titulo, menor);
  }
}
