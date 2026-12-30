// Ateliê: provador com espelho e um palco onde o seu personagem aparece enquanto você o monta.
import * as THREE from "three";
import { Reflector } from "three/addons/objects/Reflector.js";
import { PALCO_ATELIE } from "../lugares.js";
import { carregarAnime, montarAnime } from "../anime.js";
import { CORES_ROUPA } from "../comum.js";
import { LATAO, basico, caixa, padrao } from "./base.js";
import { Lugar, letreiro } from "./lugar.js";

export default class Atelie extends Lugar {
  construir() {
    const { x0, x1, z0, z1 } = this.tema.limites;
    const alt = this.tema.altura;
    const { x, z } = PALCO_ATELIE;
    const parede = padrao({ color: "#5a3a55", roughness: 0.9 });
    const latao = padrao(LATAO);
    this.chao(x0, x1, z0, z1, 0, padrao({ color: "#7a5436", roughness: 0.55 }));
    this.chao(-2.6, 2.6, -1.2, 3.4, 0.006, padrao({ color: "#b8485c", roughness: 0.95 }));
    this.bloco(new THREE.PlaneGeometry(x1 - x0, alt), parede, 0, alt / 2, z0);
    this.bloco(new THREE.PlaneGeometry(x1 - x0, alt), parede, 0, alt / 2, z1, { ry: Math.PI });
    for (const l of [-1, 1]) this.bloco(new THREE.PlaneGeometry(z1 - z0, alt), parede, l * x1, alt / 2, (z0 + z1) / 2, { ry: -l * Math.PI / 2 });
    this.bloco(new THREE.PlaneGeometry(x1 - x0, z1 - z0), padrao({ color: "#2a1a2a" }), 0, alt, (z0 + z1) / 2, { rx: Math.PI / 2 });
    this.placa(letreiro("ATELIÊ", { cor: "#ff9ad0", largura: 640, altura: 170 }), 3, 0.8, 0, 3.9, z0 + 0.06);

    // Espelho grande com moldura atrás do palco.
    this.bloco(caixa(3.4, 3.0, 0.08), latao, x, 1.62, z0 + 0.06);
    if (!this.leve) {
      const espelho = new Reflector(new THREE.PlaneGeometry(3.2, 2.8), { textureWidth: 640, textureHeight: 560, color: "#b9b9c4", clipBias: 0.003 });
      espelho.position.set(x, 1.62, z0 + 0.11);
      this.cena.add(espelho);
    } else this.bloco(new THREE.PlaneGeometry(3.2, 2.8), padrao({ color: "#c9d6e6", metalness: 0.9, roughness: 0.15 }), x, 1.62, z0 + 0.11);
    const lampada = basico({ color: "#fff0cf", toneMapped: false });
    for (let i = 0; i < 9; i++) {
      for (const l of [-1, 1]) this.bloco(new THREE.SphereGeometry(0.055, 12, 8), lampada, x + l * 1.82, 0.25 + i * 0.34, z0 + 0.12);
      this.bloco(new THREE.SphereGeometry(0.055, 12, 8), lampada, x - 1.6 + i * 0.4, 3.24, z0 + 0.12);
    }

    // Palco redondo.
    this.bloco(new THREE.CylinderGeometry(0.72, 0.82, 0.16, 40), latao, x, 0.08, z);
    this.bloco(new THREE.CylinderGeometry(0.66, 0.66, 0.02, 40), padrao({ color: "#2b1d33", roughness: 0.35 }), x, 0.17, z);
    this.colisores.push([x - 0.8, x + 0.8, z - 0.8, z + 0.8]);
    this.palco = new THREE.Group();
    this.palco.position.set(x, 0.18, z);
    this.cena.add(this.palco);

    // Araras de roupas nas laterais e um balcão de chapéus.
    const ferro = padrao({ color: "#2c2b33", metalness: 0.7, roughness: 0.35 });
    const panos = CORES_ROUPA.map((c) => padrao({ color: c, roughness: 0.85 }));
    for (const l of [-1, 1]) {
      const px = l * 4.9;
      this.bloco(new THREE.CylinderGeometry(0.025, 0.025, 3.4), ferro, px, 1.65, -0.6, { rx: Math.PI / 2 });
      for (const d of [-2.3, 1.1]) this.bloco(new THREE.CylinderGeometry(0.03, 0.03, 1.65), ferro, px, 0.825, d);
      for (let i = 0; i < 12; i++) {
        const pz = -2.05 + i * 0.27;
        this.bloco(caixa(0.52, 0.82, 0.09, 0.04), panos[(i * 5 + (l > 0 ? 3 : 0)) % panos.length], px, 1.14, pz);
        this.bloco(new THREE.TorusGeometry(0.06, 0.008, 6, 14, Math.PI), ferro, px, 1.62, pz, { ry: Math.PI / 2 });
      }
      this.colisores.push([px - 0.35, px + 0.35, -2.35, 1.15]);
    }
    this.solido(padrao({ color: "#4a2a3a", roughness: 0.5 }), 3.3, -4.3, 2.4, 0.7, 0.9);
    for (let i = 0; i < 4; i++) {
      const px = 2.4 + i * 0.6;
      this.bloco(new THREE.SphereGeometry(0.17, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), panos[i * 3 + 1], px, 0.93, -4.3);
      this.bloco(new THREE.CylinderGeometry(0.23, 0.23, 0.02, 20), panos[i * 3 + 1], px, 0.93, -4.3);
    }

    this.porta3d(0, z1 - 0.1, Math.PI, "#5a2a4a");
    this.placa(letreiro("SAGUÃO", { cor: "#ffd27a" }), 2.2, 0.55, 0, 3.6, z1 - 0.2, Math.PI);
    this.luzes("#fff0e6", "#3a2230", 1.6, [["#fff2dc", 9, x + 0.6, 2.7, z + 1.5], ["#ff9ad0", 10, -4, 3.4, 1], ["#9ad4ff", 10, 4, 3.4, 1], ["#ffd9a0", 12, 1.5, 3.8, 3]]);
    this.angulo = 0;
  }

  /** Coloca no palco o personagem com o visual escolhido. */
  provar(visual) {
    const chave = JSON.stringify(visual);
    if (chave === this.chave) return;
    this.chave = chave;
    carregarAnime(visual).then((base) => {
      if (!base || this.chave !== chave || this.fechado) return;
      this.limpar();
      this.boneco = montarAnime(base, visual);
      this.boneco.raiz.traverse((o) => o.isMesh && !o.userData.traco && (o.castShadow = true));
      this.palco.add(this.boneco.raiz);
    });
  }

  limpar() {
    if (!this.boneco) return;
    this.palco.remove(this.boneco.raiz);
    this.boneco.materiais.forEach((m) => m.dispose());
    this.boneco = null;
  }

  animar(dt, tempo) {
    this.palco.rotation.y = this.angulo + Math.sin(tempo * 0.6) * 0.06;
    this.boneco?.expressao(tempo % 3.7 < 0.12, false);
  }

  remover() {
    this.fechado = true;
    this.limpar(); // as formas são do modelo carregado e não podem ser descartadas
    super.remover();
  }
}
