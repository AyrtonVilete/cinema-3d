// Bar: balcão com prateleiras, mesa de sinuca, mesa de cartas e luz baixa.
import * as THREE from "three";
import { MESA_CARTAS, MESA_DOMINO, MESA_TOTO, SINUCA_3D } from "../lugares.js";
import { MESA, arrumar } from "../sinuca.js";
import { LATAO, basico, caixa, padrao } from "./base.js";
import { Lugar, letreiro } from "./lugar.js";
import { Bartender } from "./bartender.js";
import { Dardos } from "./dardos.js";

export const CORES_DAS_BOLAS = ["#f4f1e6", "#f2c12e", "#2456c9", "#d63a2f", "#6b3fa0", "#e8792b", "#1f8a4c", "#8c2438", "#141414"];
export const corDaBola = (n) => CORES_DAS_BOLAS[n > 8 ? n - 8 : n];
const ALTURA_MESA = 0.86;

function texturaDaBola(n) {
  const c = Object.assign(document.createElement("canvas"), { width: 256, height: 128 });
  const g = c.getContext("2d");
  g.fillStyle = n > 8 ? "#f4f1e6" : corDaBola(n);
  g.fillRect(0, 0, 256, 128);
  if (n > 8) {
    g.fillStyle = corDaBola(n);
    g.fillRect(0, 34, 256, 60);
  }
  if (n) {
    g.font = "bold 24px system-ui, sans-serif";
    g.textAlign = "center";
    g.textBaseline = "middle";
    for (const x of [64, 192]) {
      g.fillStyle = "#fff";
      g.beginPath();
      g.arc(x, 64, 19, 0, 7);
      g.fill();
      g.fillStyle = "#111";
      g.fillText(n, x, 66);
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export default class Bar extends Lugar {
  construir() {
    const { x0, x1, z0, z1 } = this.tema.limites;
    const alt = this.tema.altura;
    const madeira = padrao({ color: "#4a2c18", roughness: 0.55 });
    const escura = padrao({ color: "#24140c", roughness: 0.7 });
    const parede = padrao({ color: "#2b1d24", roughness: 0.9 });
    const latao = padrao(LATAO);
    // Assoalho em tábuas.
    const tabuas = ["#5a3820", "#4c2f1b", "#654126"].map((color) => padrao({ color, roughness: 0.65 }));
    for (let i = 0, x = x0; x < x1; i++, x += 0.8) this.chao(x, Math.min(x1, x + 0.79), z0, z1, 0, tabuas[i % 3]);
    this.bloco(new THREE.PlaneGeometry(x1 - x0, alt), parede, 0, alt / 2, z0);
    this.bloco(new THREE.PlaneGeometry(x1 - x0, alt), parede, 0, alt / 2, z1, { ry: Math.PI });
    for (const l of [-1, 1]) {
      this.bloco(new THREE.PlaneGeometry(z1 - z0, alt), parede, l * x1, alt / 2, (z0 + z1) / 2, { ry: -l * Math.PI / 2 });
      this.bloco(caixa(0.1, 1.2, z1 - z0), madeira, l * (x1 - 0.05), 0.6, (z0 + z1) / 2);
    }
    this.bloco(new THREE.PlaneGeometry(x1 - x0, z1 - z0), escura, 0, alt, (z0 + z1) / 2, { rx: Math.PI / 2 });

    // Balcão, banquetas e prateleiras de garrafas.
    this.solido(madeira, 0, -5.9, 11.6, 0.8, 1.05);
    this.bloco(caixa(11.9, 0.09, 1, 0.03), escura, 0, 1.1, -5.9);
    this.bloco(caixa(11.6, 0.05, 0.05), latao, 0, 0.25, -5.45);
    const vidros = ["#2f8f5b", "#a8542a", "#b8862f", "#6b3fa0", "#2a6fa8"].map((color) =>
      padrao({ color, roughness: 0.15, emissive: color, emissiveIntensity: 0.35 }));
    for (const [i, y] of [1.45, 2.15, 2.85].entries()) {
      this.bloco(caixa(10.4, 0.07, 0.34), madeira, 0, y, z0 + 0.18);
      for (let k = 0; k < 34; k++) {
        const x = -4.95 + k * 0.3, a = 0.26 + ((k * 7 + i * 3) % 4) * 0.05;
        const mat = vidros[(k * 3 + i) % 5];
        this.bloco(new THREE.CylinderGeometry(0.07, 0.08, a, 10), mat, x, y + 0.035 + a / 2, z0 + 0.18);
        this.bloco(new THREE.CylinderGeometry(0.022, 0.03, 0.14, 8), mat, x, y + 0.035 + a + 0.07, z0 + 0.18);
      }
    }
    this.placa(letreiro("BAR DO PIPOCA", { cor: "#ff77c8" }), 4.4, 1.1, 0, 4.2, z0 + 0.06);
    const couro = padrao({ color: "#8d2033", roughness: 0.6 });
    for (const a of this.tema.assentos.filter((s) => s.tipo === "banqueta")) {
      this.bloco(new THREE.CylinderGeometry(0.28, 0.28, 0.13, 20), couro, a.x, 0.45, a.z);
      this.bloco(new THREE.CylinderGeometry(0.05, 0.05, 0.4, 10), latao, a.x, 0.2, a.z);
      this.bloco(new THREE.CylinderGeometry(0.2, 0.24, 0.04, 20), latao, a.x, 0.02, a.z);
    }

    this.mesaDeSinuca();
    this.bartender = new Bartender(this.cena);
    this.dardos = new Dardos(this.cena);
    this.mesaDeCartas(madeira, latao, couro);
    this.mesaDeDomino(madeira, latao);
    // A mesa de totó é desenhada junto com o jogo; aqui ficam a placa e o espaço que ela ocupa.
    this.placa(letreiro("TOTÓ", { cor: "#7dffb4" }), 1.4, 0.45, x1 - 0.06, 2.3, MESA_TOTO.z, -Math.PI / 2);
    this.colisores.push([MESA_TOTO.x - 1.15, MESA_TOTO.x + 1.15, MESA_TOTO.z - 0.7, MESA_TOTO.z + 0.7]);

    this.porta3d(0, z1 - 0.1, Math.PI);
    this.placa(letreiro("SAGUÃO", { cor: "#ffd27a" }), 2.2, 0.55, 0, 3.6, z1 - 0.2, Math.PI);
    this.placa(letreiro("NOITE DE JOGOS", { cor: "#7dffb4" }), 4, 1, x0 + 0.06, 3.3, 0, Math.PI / 2);
    this.placa(letreiro("HAPPY HOUR", { cor: "#8fb8ff" }), 4, 1, x1 - 0.06, 3.3, 0, -Math.PI / 2);
    this.luzes("#ffd9b0", "#1a0e14", 0.85, [
      ["#ffcf8a", 16, SINUCA_3D.x, 2.6, SINUCA_3D.z], ["#ffcf8a", 13, MESA_CARTAS.x, 2.6, MESA_CARTAS.z],
      ["#ffe2b4", 11, MESA_DOMINO.x, 2.6, MESA_DOMINO.z],
      ["#ffffff", 10, MESA_TOTO.x, 2.6, MESA_TOTO.z],
      ["#ff77c8", 20, 0, 3.6, -5.2], ["#8fb8ff", 9, 7, 3, 5], ["#7dffb4", 9, -7, 3, 5],
    ]);
  }

  animar(dt, tempo) {
    this.bartender.atualizar(dt, tempo);
    this.dardos.atualizar(dt);
  }

  mesaDeSinuca() {
    const { x, z, largura, fundo } = SINUCA_3D;
    const feltro = padrao({ color: "#127a4a", roughness: 0.95 });
    const borda = padrao({ color: "#3a1f10", roughness: 0.4 });
    this.bloco(caixa(largura, 0.08, fundo), feltro, x, ALTURA_MESA - 0.04, z);
    for (const d of [-1, 1]) {
      this.bloco(caixa(largura + 0.32, 0.14, 0.16, 0.03), borda, x, ALTURA_MESA, z + d * (fundo / 2 + 0.08));
      this.bloco(caixa(0.16, 0.14, fundo, 0.03), borda, x + d * (largura / 2 + 0.08), ALTURA_MESA, z);
      for (const k of [-1, 1]) this.bloco(caixa(0.2, ALTURA_MESA - 0.12, 0.2, 0.04), borda, x + d * (largura / 2 - 0.15), 0.38, z + k * (fundo / 2 - 0.15));
    }
    this.bloco(caixa(largura + 0.2, 0.18, fundo + 0.2), borda, x, ALTURA_MESA - 0.18, z);
    const buraco = basico({ color: "#050505" });
    for (const [px, pz] of [[-1, -1], [0, -1], [1, -1], [-1, 1], [0, 1], [1, 1]]) {
      this.bloco(new THREE.CylinderGeometry(0.11, 0.11, 0.01, 18), buraco, x + (px * largura) / 2, ALTURA_MESA + 0.004, z + (pz * fundo) / 2);
    }
    this.colisores.push([x - largura / 2 - 0.2, x + largura / 2 + 0.2, z - fundo / 2 - 0.2, z + fundo / 2 + 0.2]);
    const escala = largura / MESA.l;
    const geo = new THREE.SphereGeometry(MESA.r * escala, 16, 12);
    this.bolas = Array.from({ length: 16 }, (_, n) => this.malha(geo, padrao({ map: texturaDaBola(n), roughness: 0.2 })));
    this.porBolas(arrumar());
  }

  porBolas(bolas) {
    const { x, z, largura, fundo } = SINUCA_3D;
    const escala = largura / MESA.l;
    for (const b of bolas) {
      const m = this.bolas[b.n];
      const [nx, nz] = [x - largura / 2 + b.x * escala, z - fundo / 2 + b.y * escala];
      const [ax, az] = [nx - m.position.x, nz - m.position.z];
      const andou = Math.hypot(ax, az);
      // Gira em torno do eixo deitado, perpendicular ao caminho.
      if (m.visible && andou > 1e-5 && andou < 0.4) {
        m.rotateOnWorldAxis(new THREE.Vector3(az / andou, 0, -ax / andou), andou / (MESA.r * escala));
      }
      m.visible = !b.fora;
      m.position.set(nx, ALTURA_MESA + MESA.r * escala, nz);
    }
  }

  mesaDeDomino(madeira, latao) {
    const { x, z, raio, altura } = MESA_DOMINO;
    this.bloco(caixa(raio * 2 + 0.14, 0.08, raio * 2 + 0.14, 0.03), madeira, x, altura - 0.05, z);
    this.bloco(caixa(raio * 2, 0.02, raio * 2), padrao({ color: "#14603f", roughness: 0.95 }), x, altura - 0.01, z);
    this.bloco(new THREE.CylinderGeometry(0.1, 0.1, 0.72, 16), latao, x, 0.37, z);
    this.bloco(new THREE.CylinderGeometry(0.5, 0.56, 0.05, 28), latao, x, 0.03, z);
    this.placa(letreiro("DOMINÓ", { cor: "#ffd27a" }), 1.8, 0.45, this.tema.limites.x0 + 0.06, 2.3, z, Math.PI / 2);
    this.colisores.push([x - raio, x + raio, z - raio, z + raio]);
  }

  mesaDeCartas(madeira, latao, couro) {
    const { x, z } = MESA_CARTAS;
    this.bloco(new THREE.CylinderGeometry(0.95, 0.95, 0.08, 40), madeira, x, 0.76, z);
    this.bloco(new THREE.CylinderGeometry(0.82, 0.82, 0.02, 40), padrao({ color: "#127a4a", roughness: 0.95 }), x, 0.81, z);
    this.bloco(new THREE.CylinderGeometry(0.09, 0.09, 0.72, 16), latao, x, 0.38, z);
    this.bloco(new THREE.CylinderGeometry(0.45, 0.5, 0.05, 28), latao, x, 0.03, z);
    const verso = padrao({ color: "#8d2033", roughness: 0.5 });
    this.bloco(caixa(0.16, 0.07, 0.23, 0.01), verso, x - 0.12, 0.86, z);
    this.bloco(caixa(0.16, 0.008, 0.23), padrao({ color: "#f6efe0" }), x + 0.12, 0.825, z, { ry: 0.3 });
    this.colisores.push([x - 0.8, x + 0.8, z - 0.8, z + 0.8]);
    for (const a of this.tema.assentos.filter((s) => s.tipo === "cadeira")) {
      const m = new THREE.Matrix4().makeRotationY(a.yaw).setPosition(a.x, 0, a.z);
      this.bloco(caixa(0.6, 0.12, 0.56, 0.04), couro, 0, 0.45, 0, { em: m });
      this.bloco(caixa(0.6, 0.62, 0.1, 0.04), couro, 0, 0.82, 0.3, { em: m });
      for (const dx of [-0.24, 0.24]) for (const dz of [-0.22, 0.22]) this.bloco(caixa(0.07, 0.4, 0.07), madeira, dx, 0.2, dz, { em: m });
    }
  }
}
