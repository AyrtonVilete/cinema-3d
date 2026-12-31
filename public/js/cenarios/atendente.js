// Quem trabalha nos balcões (locadora e lan house) e o computador dos anos 90 deles.
import * as THREE from "three";
import { Avatar } from "../avatar.js";
import { limparVisual } from "../visual.js";
import { basico, caixa, padrao } from "./base.js";

export class Atendente {
  /** `yaw`: para onde olha quando está só. `piso`: altura do estrado atrás do balcão. */
  constructor(lugar, { id, nome, cor, visual, acess = 0, x, z, yaw, piso = 0.2, falas, cracha }) {
    Object.assign(this, { x, z, yaw, falas, oi: 0 });
    this.boneco = new Avatar(lugar.cena, {
      id, nome, cor, acess, visual: limparVisual(visual), p: [x, z], r: [yaw, 0], assento: -1, mudo: false, pipoca: false,
    }, { tema: { assentos: [], piso: () => piso }, cenario: null });
    const c = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.07), new THREE.MeshStandardMaterial({ color: cracha, side: THREE.DoubleSide }));
    c.position.set(-0.09, 0.86, -0.2);
    this.boneco.corpo.add(c);
  }

  /** `v`: a posição da própria pessoa. Olha para quem está por perto e puxa conversa. */
  atualizar(dt, tempo, v) {
    const { boneco, x, z } = this, longe = v ? Math.hypot(v.x - x, v.z - z) : Infinity;
    boneco.dados.r = longe < 6 ? [Math.atan2(x - v.x, z - v.z), 0] : [this.yaw + Math.sin(tempo * 0.5) * 0.5, 0];
    if (longe < 3 && tempo > this.oi) {
      this.oi = tempo + 40;
      boneco.dizer(this.falas[Math.floor(Math.random() * this.falas.length)]);
    }
    boneco.atualizar(dt, tempo);
  }
}

/** Computador virado para o -x. Devolve `escrever(titulo, [[nome, valor]…])`, que muda a tela. */
export function computador(lugar, { bege, escuro, x, z, topo }) {
  const teclas = padrao({ color: "#efe9d8", roughness: 0.6 }), cinza = padrao({ color: "#a59f8d", roughness: 0.6 });
  // Gabinete deitado, com disquete, CD e a luz acesa.
  lugar.bloco(caixa(0.4, 0.13, 0.52, 0.012), bege, x + 0.1, topo + 0.065, z);
  lugar.bloco(caixa(0.012, 0.035, 0.17), cinza, x - 0.102, topo + 0.09, z - 0.13);
  lugar.bloco(caixa(0.012, 0.012, 0.11), escuro, x - 0.103, topo + 0.09, z + 0.08);
  lugar.bloco(caixa(0.012, 0.014, 0.014), basico({ color: "#5dff7a" }), x - 0.103, topo + 0.04, z + 0.2);
  // Monitor de tubo.
  const y = topo + 0.37;
  lugar.bloco(new THREE.CylinderGeometry(0.12, 0.15, 0.05, 20), bege, x + 0.1, topo + 0.15, z);
  lugar.bloco(caixa(0.09, 0.42, 0.52, 0.02), bege, x - 0.03, y, z);
  lugar.bloco(new THREE.CylinderGeometry(0.2, 0.33, 0.28, 4, 1).rotateY(Math.PI / 4).rotateZ(-Math.PI / 2), bege, x + 0.15, y, z);
  lugar.bloco(caixa(0.012, 0.35, 0.44, 0.01), escuro, x - 0.072, y + 0.015, z);
  const c = Object.assign(document.createElement("canvas"), { width: 512, height: 400 });
  const g = c.getContext("2d"), t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  lugar.placa(t, 0.42, 0.33, x - 0.081, y + 0.015, z, -Math.PI / 2);
  // Teclado e mouse.
  lugar.bloco(caixa(0.17, 0.022, 0.46, 0.006), bege, x - 0.27, topo + 0.012, z - 0.03);
  for (let i = 0; i < 4; i++) lugar.bloco(caixa(0.028, 0.01, 0.42), teclas, x - 0.325 + i * 0.036, topo + 0.027, z - 0.03);
  lugar.bloco(caixa(0.2, 0.006, 0.2), padrao({ color: "#2b3f9e", roughness: 0.9 }), x - 0.27, topo + 0.003, z + 0.35);
  lugar.bloco(caixa(0.1, 0.028, 0.06, 0.012), bege, x - 0.27, topo + 0.018, z + 0.35);
  return {
    escrever(titulo, linhas) {
      const verde = "#7dff9a", passo = Math.min(41, 296 / linhas.length);
      g.fillStyle = "#04140a";
      g.fillRect(0, 0, 512, 400);
      g.fillStyle = verde;
      g.fillRect(0, 0, 512, 52);
      g.font = "bold 32px monospace";
      g.textBaseline = "middle";
      g.textAlign = "center";
      g.fillStyle = "#04140a";
      g.fillText(titulo, 256, 28);
      g.fillStyle = verde;
      g.font = "bold 29px monospace";
      linhas.forEach(([nome, valor], i) => {
        const y = 84 + i * passo, v = String(valor).slice(0, 16);
        g.textAlign = "left";
        g.fillText(`${nome} `.padEnd(26 - v.length, "."), 26, y, 460 - v.length * 17);
        g.textAlign = "right";
        g.fillText(v, 490, y);
      });
      g.textAlign = "left";
      g.fillText("> _", 26, 380);
      t.needsUpdate = true;
    },
  };
}
