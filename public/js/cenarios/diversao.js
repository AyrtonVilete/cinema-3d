// Sala do boliche e do basquete de arremesso.
import * as THREE from "three";
import { BOLICHE, CESTA } from "../lugares.js";
import { PINOS, PISTA_BOLICHE, posicaoDaCesta, rolar, todosDePe } from "../arremessos.js";
import { LATAO, basico, caixa, padrao } from "./base.js";
import { Lugar, letreiro } from "./lugar.js";

export default class Diversao extends Lugar {
  construir() {
    const { x0, x1, z0, z1 } = this.tema.limites;
    const alt = this.tema.altura;
    const parede = padrao({ color: "#2a2350", roughness: 0.9 });
    const latao = padrao(LATAO);
    this.chao(x0, x1, z0, z1, 0, padrao({ color: "#3b2b55", roughness: 0.7 }));
    this.bloco(new THREE.PlaneGeometry(x1 - x0, alt), parede, 0, alt / 2, z0);
    this.bloco(new THREE.PlaneGeometry(x1 - x0, alt), parede, 0, alt / 2, z1, { ry: Math.PI });
    for (const l of [-1, 1]) this.bloco(new THREE.PlaneGeometry(z1 - z0, alt), parede, l * x1, alt / 2, (z0 + z1) / 2, { ry: -l * Math.PI / 2 });
    this.bloco(new THREE.PlaneGeometry(x1 - x0, z1 - z0), padrao({ color: "#141026" }), 0, alt, (z0 + z1) / 2, { rx: Math.PI / 2 });

    // Pista de boliche: a bola sai de `BOLICHE` e anda para -z.
    const { x, z } = BOLICHE;
    const fim = z - 12.8;
    this.chao(x - PISTA_BOLICHE.meia, x + PISTA_BOLICHE.meia, fim, z, 0.02, padrao({ color: "#c89a5b", roughness: 0.25 }));
    for (const d of [-1, 1]) {
      this.chao(x + d * 0.68 - 0.12, x + d * 0.68 + 0.12, fim, z, 0.025, padrao({ color: "#151318" }));
      this.solido(latao, x + d * 0.98, (z + fim) / 2, 0.14, z - fim, 0.18);
    }
    this.solido(padrao({ color: "#151318" }), x, fim - 0.25, 2.1, 0.4, 1.1);
    this.chao(x - 0.85, x + 0.85, z - 0.05, z + 0.03, 0.035, basico({ color: "#ff4a4a" }));
    this.placa(letreiro("BOLICHE", { cor: "#4dc3ff" }), 3.2, 0.8, x, 3.2, z0 + 0.06);

    const perfil = [[0, 0], [0.06, 0], [0.085, 0.1], [0.07, 0.2], [0.035, 0.27], [0.048, 0.34], [0.03, 0.39], [0, 0.4]].map(([r, y]) => new THREE.Vector2(r, y));
    const geoPino = new THREE.LatheGeometry(perfil, 16);
    const branco = padrao({ color: "#f6f2e8", roughness: 0.3 });
    const faixa = padrao({ color: "#d63a2f" });
    this.pinos = PINOS.map(() => {
      const p = new THREE.Group();
      this.malha(geoPino, branco, 0, 0, 0, p);
      this.malha(new THREE.CylinderGeometry(0.047, 0.047, 0.025, 16, 1, true), faixa, 0, 0.29, 0, p);
      this.cena.add(p);
      return p;
    });
    this.bola = this.malha(new THREE.SphereGeometry(PISTA_BOLICHE.raioBola, 24, 16), padrao({ color: "#7a2be2", roughness: 0.15, metalness: 0.2 }));
    this.arrumarPinos(todosDePe());

    // Cesta: tabela que muda de lugar a cada arremesso.
    this.tabela = new THREE.Group();
    this.tabela.position.set(CESTA.x, 0, CESTA.z - CESTA.distancia);
    this.cena.add(this.tabela);
    this.malha(caixa(1.4, 0.9, 0.06), padrao({ color: "#eef2f8", roughness: 0.3 }), 0, CESTA.altura + 0.35, -0.3, this.tabela);
    this.malha(caixa(0.5, 0.36, 0.01), basico({ color: "#d63a2f", wireframe: true }), 0, CESTA.altura + 0.2, -0.26, this.tabela);
    const aro = this.malha(new THREE.TorusGeometry(0.27, 0.022, 10, 32), padrao({ color: "#ff6a1f" }), 0, CESTA.altura, 0, this.tabela);
    aro.rotation.x = Math.PI / 2;
    this.malha(new THREE.CylinderGeometry(0.26, 0.17, 0.35, 16, 3, true), basico({ color: "#ffffff", wireframe: true }), 0, CESTA.altura - 0.19, 0, this.tabela);
    this.malha(new THREE.CylinderGeometry(0.06, 0.06, CESTA.altura, 10), latao, 0, CESTA.altura / 2, -0.4, this.tabela);
    this.basquete = this.malha(new THREE.SphereGeometry(0.17, 24, 16), padrao({ color: "#e8792b", roughness: 0.75 }), CESTA.x, 1.1, CESTA.z - 0.3);
    this.chao(CESTA.x - 0.9, CESTA.x + 0.9, CESTA.z - 0.05, CESTA.z + 0.03, 0.035, basico({ color: "#ffd02c" }));
    this.placa(letreiro("BASQUETE", { cor: "#ffb627" }), 3.2, 0.8, CESTA.x, 4.2, z0 + 0.06);
    this.cestaEm = CESTA.x;

    this.porta3d(0, z1 - 0.1, Math.PI, "#3a2a5c");
    this.placa(letreiro("TROCAR DE ESPORTE", { cor: "#ffd27a", largura: 768 }), 3.2, 0.54, 0, 3.6, z1 - 0.2, Math.PI);
    this.luzes("#e8dcff", "#241a3a", 1.4, [["#ffffff", 30, x, 3.6, z - 10], ["#4dc3ff", 16, x, 3.5, z - 3], ["#ffd9a0", 30, CESTA.x, 4.2, CESTA.z - 3], ["#ff77c8", 14, 0, 4, 4]]);
  }

  arrumarPinos(dePe) {
    this.pinos.forEach((p, i) => {
      p.visible = !!dePe[i];
      p.position.set(BOLICHE.x + PINOS[i][0], 0.02, BOLICHE.z - PINOS[i][1]);
      p.rotation.set(0, 0, 0);
    });
    this.bola.position.set(BOLICHE.x, PISTA_BOLICHE.raioBola + 0.02, BOLICHE.z - 0.4);
  }

  /** Mostra a cesta no lugar do próximo arremesso de quem está jogando. */
  cestaDaVez(n) {
    this.cestaEm = CESTA.x + posicaoDaCesta(n) * CESTA.abertura;
  }

  jogada(m) {
    if (m.jogo === "boliche") {
      this.arrumarPinos(m.res.antes);
      this.rolagem = { t: 0, quadros: rolar(m.res.params, m.res.antes, true).quadros, depois: m.ficha.dePe };
    } else {
      this.cestaDaVez(m.n);
      this.tabela.position.x = this.cestaEm;
      this.voo = { t: 0, n: m.n, res: m.res };
    }
  }

  animar(dt) {
    this.tabela.position.x += (this.cestaEm - this.tabela.position.x) * Math.min(1, dt * 6);
    const r = this.rolagem;
    if (r) {
      // Um quadro a cada 6 passos de 1/240 s.
      r.t += dt;
      const q = r.quadros[Math.min(r.quadros.length - 1, Math.floor(r.t * 40))];
      this.bola.position.set(BOLICHE.x + q.bola[0], PISTA_BOLICHE.raioBola + 0.02, BOLICHE.z - q.bola[1]);
      this.bola.rotation.x -= dt * 14 * (q.bola[1] < 12.6);
      q.pinos.forEach(([px, ps, caiu], i) => {
        const p = this.pinos[i];
        if (!p.visible) return;
        p.position.set(BOLICHE.x + px, 0.02 + (caiu ? 0.06 : 0), BOLICHE.z - ps);
        if (caiu) {
          p.rotation.x = Math.max(-1.5, p.rotation.x - dt * 7);
          p.rotation.z = Math.min(1.5, p.rotation.z + dt * 7 * (px - PINOS[i][0]) * -4);
        }
      });
      if (r.t > 3.4) {
        this.rolagem = null;
        this.arrumarPinos(r.depois);
      }
    }
    const v = this.voo;
    if (v) {
      v.t += dt;
      const t = Math.min(1, v.t / 0.95);
      const alvoX = CESTA.x + (posicaoDaCesta(v.n) + v.res.ex) * CESTA.abertura;
      const alvoZ = CESTA.z - CESTA.distancia - (v.res.cesta ? 0 : v.res.ef * 3.5);
      const [x, z] = [v.res.cesta ? this.cestaEm : alvoX, v.res.cesta ? CESTA.z - CESTA.distancia : alvoZ];
      this.basquete.position.set(CESTA.x + (x - CESTA.x) * t, 1.4 + (CESTA.altura + 0.1 - 1.4) * t + Math.sin(t * Math.PI) * 1.4, CESTA.z - 0.3 + (z - CESTA.z + 0.3) * t);
      this.basquete.rotation.x += dt * 6;
      if (v.t > 0.95) {
        // Depois do aro: pela rede, ou quicando para longe.
        const q = v.t - 0.95;
        this.basquete.position.y = Math.max(0.17, CESTA.altura + 0.1 - q * q * 8);
        if (!v.res.cesta) this.basquete.position.z += q * 2.4;
      }
      if (v.t > 1.7) {
        this.voo = null;
        this.basquete.position.set(CESTA.x, 1.1, CESTA.z - 0.3);
        this.cestaDaVez(v.n + 1);
      }
    }
  }
}
