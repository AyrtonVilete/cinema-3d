// Garagem do Turbo Pipoca: o seu kart gira no palco enquanto você o personaliza.
import * as THREE from "three";
import { PALCO_KART } from "../lugares.js";
import { PISTAS, tracado } from "../kart.js";
import { criarKart, soltarKart } from "../kartmodelo.js";
import { LATAO, basico, caixa, padrao } from "./base.js";
import { Lugar, letreiro } from "./lugar.js";

/** Desenho da pista visto de cima, para o painel da parede. */
function mapaDaPista(n) {
  const c = Object.assign(document.createElement("canvas"), { width: 320, height: 240 });
  const g = c.getContext("2d");
  g.fillStyle = "#101a2c";
  g.fillRect(0, 0, 320, 240);
  g.strokeStyle = PISTAS[n].cores.enfeite;
  g.lineWidth = 7;
  g.lineJoin = "round";
  g.beginPath();
  const { lista, borda, comprimento } = tracado(n);
  const escala = Math.min(290 / (borda.x1 - borda.x0), 165 / (borda.z1 - borda.z0));
  for (const p of lista) g.lineTo(160 + (p.x - (borda.x0 + borda.x1) / 2) * escala, 95 + (p.z - (borda.z0 + borda.z1) / 2) * escala);
  g.closePath();
  g.stroke();
  g.fillStyle = "#fff4dc";
  g.font = "bold 24px Georgia, serif";
  g.textAlign = "center";
  g.fillText(`${PISTAS[n].nome} · ${(comprimento / 1000).toFixed(1).replace(".", ",")} km`, 160, 222, 300);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export default class Garagem extends Lugar {
  construir() {
    const { x0, x1, z0, z1 } = this.tema.limites;
    const alt = this.tema.altura;
    const parede = padrao({ color: "#39404d", roughness: 0.85 });
    const latao = padrao(LATAO);
    this.chao(x0, x1, z0, z1, 0, padrao({ color: "#2a2d35", roughness: 0.5 }));
    const claro = padrao({ color: "#d9d2c4", roughness: 0.6 }), escuro = padrao({ color: "#17181c", roughness: 0.6 });
    for (let i = 0; i < 24; i++) for (let j = 0; j < 2; j++) this.chao(-9 + i * 0.75, -8.25 + i * 0.75, 3 + j * 0.75, 3.75 + j * 0.75, 0.005, (i + j) % 2 ? claro : escuro);
    this.bloco(new THREE.PlaneGeometry(x1 - x0, alt), parede, 0, alt / 2, z0);
    this.bloco(new THREE.PlaneGeometry(x1 - x0, alt), parede, 0, alt / 2, z1, { ry: Math.PI });
    for (const l of [-1, 1]) this.bloco(new THREE.PlaneGeometry(z1 - z0, alt), parede, l * x1, alt / 2, (z0 + z1) / 2, { ry: -l * Math.PI / 2 });
    this.bloco(new THREE.PlaneGeometry(x1 - x0, z1 - z0), padrao({ color: "#14161c" }), 0, alt, (z0 + z1) / 2, { rx: Math.PI / 2 });

    this.placa(letreiro("TURBO PIPOCA", { cor: "#ffd02c", largura: 1024, altura: 190 }), 6, 1.1, 0, 4.95, z0 + 0.06);
    this.paineis = PISTAS.map((_, i) => {
      const x = -7.2 + (i % 5) * 3.6, y = i < 5 ? 3.35 : 1.3;
      const moldura = this.malha(caixa(2.8, 2.05, 0.08), basico({ color: "#2a2d35" }), x, y, z0 + 0.05);
      this.placa(mapaDaPista(i), 2.6, 1.95, x, y, z0 + 0.11);
      return moldura;
    });
    // Palco giratório.
    const { x, z } = PALCO_KART;
    this.bloco(new THREE.CylinderGeometry(1.9, 2.1, 0.3, 40), latao, x, 0.15, z);
    this.bloco(new THREE.CylinderGeometry(1.75, 1.75, 0.04, 40), padrao({ color: "#23262d", roughness: 0.3 }), x, 0.32, z);
    this.colisores.push([x - 2, x + 2, z - 2, z + 2]);
    this.palco = new THREE.Group();
    this.palco.position.set(x, 0.34, z);
    this.cena.add(this.palco);
    // Pilhas de pneus e caixas de ferramentas.
    const pneu = padrao({ color: "#141519", roughness: 0.95 });
    for (const [px, pz] of [[-8.6, -3.5], [-8.6, -2.3], [8.6, -3.5], [8.6, -2.3]]) {
      for (let k = 0; k < 3; k++) this.bloco(new THREE.TorusGeometry(0.36, 0.17, 10, 22), pneu, px, 0.18 + k * 0.32, pz, { rx: Math.PI / 2 });
      this.colisores.push([px - 0.55, px + 0.55, pz - 0.55, pz + 0.55]);
    }
    this.solido(padrao({ color: "#b3202e", roughness: 0.4 }), -8.3, 1.2, 1, 1.8, 1.1);
    this.solido(padrao({ color: "#2f81f7", roughness: 0.4 }), 8.3, 1.2, 1, 1.8, 1.1);

    this.porta3d(0, z1 - 0.1, Math.PI, "#3a3f4d");
    this.placa(letreiro("TROCAR DE ESPORTE", { cor: "#ffd27a", largura: 768 }), 3.2, 0.54, 0, 3.6, z1 - 0.2, Math.PI);
    this.luzes("#e8eeff", "#2a2420", 1.5, [["#ffffff", 30, x, 4, z + 1], ["#ffd02c", 14, -7, 3.5, -3], ["#4dc3ff", 14, 7, 3.5, -3], ["#ffe2bd", 14, 0, 4, 5]]);
  }

  /** Coloca no palco o kart com a aparência escolhida. */
  mostrar(carro, cor) {
    const chave = JSON.stringify([carro, cor]);
    if (chave === this.chave) return;
    this.chave = chave;
    if (this.kart) soltarKart(this.kart);
    this.kart = criarKart(carro, cor);
    this.kart.scale.setScalar(1.25);
    this.palco.add(this.kart);
  }

  destacar(pista) {
    this.paineis.forEach((m, i) => m.material.color.set(i === pista ? "#ffd02c" : "#2a2d35"));
  }

  animar(dt, tempo) {
    this.palco.rotation.y = tempo * 0.5;
  }
}
