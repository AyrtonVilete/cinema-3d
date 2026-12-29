// O alvo de dardos na parede do bar.
import * as THREE from "three";
import { ALVO } from "../lugares.js";
import { ANEIS, NUMEROS, RAIO_ALVO } from "../arremessos.js";

function textura() {
  const c = Object.assign(document.createElement("canvas"), { width: 512, height: 512 });
  const g = c.getContext("2d");
  const m = 256, e = 205 / RAIO_ALVO;
  g.fillStyle = "#111014";
  g.beginPath();
  g.arc(m, m, 254, 0, 7);
  g.fill();
  const fatia = (i, de, ate, cor) => {
    const a = -Math.PI / 2 + (i - 0.5) * (Math.PI / 10);
    g.fillStyle = cor;
    g.beginPath();
    g.arc(m, m, ate * e, a, a + Math.PI / 10);
    g.arc(m, m, de * e, a + Math.PI / 10, a, true);
    g.fill();
  };
  for (let i = 0; i < 20; i++) {
    const claro = i % 2 === 0;
    fatia(i, 0, RAIO_ALVO, claro ? "#1b1a1e" : "#efe6cd");
    fatia(i, ...ANEIS.triplo, claro ? "#d63a2f" : "#1f8a4c");
    fatia(i, ...ANEIS.duplo, claro ? "#d63a2f" : "#1f8a4c");
  }
  for (const [r, cor] of [[ANEIS.centro, "#1f8a4c"], [ANEIS.mosca, "#d63a2f"]]) {
    g.fillStyle = cor;
    g.beginPath();
    g.arc(m, m, r * e, 0, 7);
    g.fill();
  }
  g.fillStyle = "#fff";
  g.font = "bold 28px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  NUMEROS.forEach((n, i) => g.fillText(n, m + Math.sin(i * Math.PI / 10) * 230, m - Math.cos(i * Math.PI / 10) * 230));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export class Dardos {
  /** A parede do alvo olha para -x; `px` cresce para +z visto de frente. */
  constructor(cena) {
    this.cena = cena;
    const disco = new THREE.Mesh(new THREE.CircleGeometry(RAIO_ALVO * 1.24, 64), new THREE.MeshBasicMaterial({ map: textura(), toneMapped: false }));
    disco.position.set(ALVO.x, ALVO.y, ALVO.z);
    disco.rotation.y = -Math.PI / 2;
    cena.add(disco);
    this.cravados = [];
    this.voando = [];
  }

  jogada({ res }) {
    const d = new THREE.Group();
    const mat = (cor) => new THREE.MeshStandardMaterial({ color: cor, roughness: 0.4 });
    const corpo = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.16, 8), mat("#d2a552"));
    corpo.rotation.z = -Math.PI / 2;
    corpo.position.x = -0.1;
    const aleta = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, 0.006), mat("#4dc3ff"));
    aleta.position.x = -0.2;
    d.add(corpo, aleta, aleta.clone().rotateX(Math.PI / 2));
    d.position.set(ALVO.x - 2.2, ALVO.y - 0.2, ALVO.z);
    this.cena.add(d);
    this.voando.push({ d, t: 0, fim: new THREE.Vector3(ALVO.x - 0.01, ALVO.y + res.py, ALVO.z + res.px) });
  }

  atualizar(dt) {
    this.voando = this.voando.filter((v) => {
      v.t += dt / 0.35;
      v.d.position.lerp(v.fim, Math.min(1, dt / Math.max(dt, (1 - v.t + dt / 0.35) * 0.35)));
      if (v.t < 1) return true;
      v.d.position.copy(v.fim);
      this.cravados.push(v.d);
      if (this.cravados.length > 9) this.cena.remove(this.cravados.shift());
      return false;
    });
  }
}
