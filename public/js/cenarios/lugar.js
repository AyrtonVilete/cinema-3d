// Base das áreas sem telão (saguão, bar e arena): mesma interface de um ambiente de
// cinema, sem filme, computador nem pipoqueira.
import * as THREE from "three";
import { CenarioBase, basico, caixa, padrao } from "./base.js";

/** Placa com texto brilhante, para portas e letreiros. */
export function letreiro(texto, { cor = "#ffd27a", fundo = "#160a0c", largura = 512, altura = 128 } = {}) {
  const c = Object.assign(document.createElement("canvas"), { width: largura, height: altura });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.userData.escrever = (novo, menor = "") => {
    const g = c.getContext("2d");
    g.fillStyle = fundo;
    g.fillRect(0, 0, largura, altura);
    g.strokeStyle = cor;
    g.lineWidth = 6;
    g.strokeRect(8, 8, largura - 16, altura - 16);
    g.textAlign = "center";
    g.textBaseline = "middle";
    g.shadowColor = cor;
    g.shadowBlur = 16;
    g.fillStyle = cor;
    g.font = `bold ${Math.round(altura * (menor ? 0.42 : 0.52))}px Georgia, serif`;
    g.fillText(novo, largura / 2, altura * (menor ? 0.38 : 0.52), largura - 36);
    if (menor) {
      g.shadowBlur = 0;
      g.fillStyle = "#fff4dc";
      g.font = `${Math.round(altura * 0.2)}px system-ui, sans-serif`;
      g.fillText(menor, largura / 2, altura * 0.74, largura - 36);
    }
    t.needsUpdate = true;
  };
  t.userData.escrever(texto);
  return t;
}

export class Lugar extends CenarioBase {
  definirMonitor() {}
  exibirVideo() {}
  jogarPipoca(origem, yaw, pitch) { super.jogarPipoca(origem, yaw, pitch); }

  atualizar(dt, tempo) {
    this.pipocas.atualizar(dt, this.gravidade, this.tema);
    this.animar(dt, tempo, 0);
  }

  placa(textura, l, a, x, y, z, ry = 0) {
    const m = this.malha(new THREE.PlaneGeometry(l, a), basico({ map: textura, toneMapped: false }), x, y, z);
    m.rotation.y = ry;
    return m;
  }

  /** Caixa parada no chão, já com colisão. */
  solido(mat, x, z, l, p, a, r = 0.04) {
    this.bloco(caixa(l, a, p, r), mat, x, a / 2, z);
    this.colisores.push([x - l / 2, x + l / 2, z - p / 2, z + p / 2]);
  }

  luzes(ceu, chao, forca, pontos = []) {
    this.ambiente.color.set(ceu);
    this.ambiente.groundColor.set(chao);
    this.ambiente.intensity = forca;
    for (const [cor, i, x, y, z] of pontos) {
      const l = new THREE.PointLight(cor, i, 0, 1.6);
      l.position.set(x, y, z);
      this.cena.add(l);
    }
  }

  porta3d(x, z, ry, cor = "#5a1620") {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = ry;
    this.cena.add(g);
    const madeira = padrao({ color: cor, roughness: 0.45 });
    const latao = padrao({ color: "#d2a552", metalness: 0.6, roughness: 0.3 });
    for (const d of [-0.74, 0.74]) {
      this.malha(caixa(1.44, 2.9, 0.12, 0.04), madeira, d, 1.45, 0, g);
      this.malha(new THREE.CylinderGeometry(0.03, 0.03, 0.7), latao, d > 0 ? d - 0.55 : d + 0.55, 1.35, 0.1, g);
      this.malha(new THREE.TorusGeometry(0.26, 0.035, 10, 28), latao, d, 2.15, 0.07, g);
    }
    for (const d of [-1.56, 1.56]) this.malha(caixa(0.14, 3.15, 0.2), latao, d, 1.57, 0, g);
    this.malha(caixa(3.26, 0.14, 0.2), latao, 0, 3.17, 0, g);
    return g;
  }
}
