// Arena de paintball ao entardecer: barricadas, bases dos times, bancos e marcas de tinta.
import * as THREE from "three";
import { CAMPO, MAPAS, TIMES } from "../lugares.js";
import { basico, caixa, padrao } from "./base.js";
import { Lugar, letreiro } from "./lugar.js";

const MAX_MANCHAS = 260;
const CORES_DE_CONTEINER = ["#b0432f", "#2f6a9e", "#3f7d4a", "#c08a2c"];

export default class Arena extends Lugar {
  construir() {
    const { x0, x1, z0, z1 } = this.tema.limites;
    this.domo = this.ceu(...MAPAS[0].ceu, 100);
    this.matGrama = padrao({ color: MAPAS[0].grama, roughness: 1 });
    this.matChao = padrao({ color: MAPAS[0].chao, roughness: 1 });
    this.chao(x0 - 8, x1 + 8, z0 - 8, z1 + 8, -0.01, this.matGrama);
    this.chao(CAMPO.x0, CAMPO.x1, CAMPO.z0, CAMPO.z1, 0, this.matChao);
    const linha = basico({ color: "#f4f1e6" });
    for (const x of [CAMPO.x0 + 0.1, 0, CAMPO.x1 - 0.1]) this.bloco(caixa(0.12, 0.01, CAMPO.z1 - CAMPO.z0), linha, x, 0.008, (CAMPO.z0 + CAMPO.z1) / 2);
    for (const z of [CAMPO.z0 + 0.1, CAMPO.z1 - 0.1]) this.bloco(caixa(CAMPO.x1 - CAMPO.x0, 0.01, 0.12), linha, 0, 0.008, z);
    for (const [i, time] of TIMES.entries()) {
      const l = i ? 1 : -1;
      this.bloco(caixa(3, 0.02, 22), padrao({ color: time.cor, roughness: 0.9 }), l * 28.2, 0.012, -2);
      this.bloco(caixa(8, 0.16, 0.5, 0.05), padrao({ color: time.cor, roughness: 0.6 }), l * 6, 0.42, z1 - 0.7);
      for (const x of [2.4, 6, 9.6]) this.bloco(caixa(0.14, 0.42, 0.4), padrao({ color: "#4a3a2a" }), l * x, 0.21, z1 - 0.7);
      this.placa(letreiro(`BANCO ${time.nome.toUpperCase()}`, { cor: time.cor }), 3, 0.75, l * 6, 1.6, z1 - 0.1, Math.PI);
    }

    // Cerca de tela em volta.
    const poste = padrao({ color: "#2d3440" });
    for (let x = x0; x <= x1; x += 3) for (const z of [z0, z1]) this.bloco(caixa(0.14, 3, 0.14), poste, x, 1.5, z);
    for (let z = z0; z <= z1; z += 3) for (const x of [x0, x1]) this.bloco(caixa(0.14, 3, 0.14), poste, x, 1.5, z);
    for (const y of [1, 2, 2.95]) {
      for (const z of [z0, z1]) this.bloco(caixa(x1 - x0, 0.05, 0.05), poste, 0, y, z);
      for (const x of [x0, x1]) this.bloco(caixa(0.05, 0.05, z1 - z0), poste, x, y, (z0 + z1) / 2);
    }
    this.placa(letreiro("PAINTBALL", { cor: "#7dffb4" }), 11, 2.75, 0, 4.4, z0 + 0.1);
    this.porta3d(x0 + 0.1, 20.4, Math.PI / 2, "#1d3a2a");
    this.placa(letreiro("TROCAR DE ESPORTE", { cor: "#ffd27a", largura: 768 }), 3.2, 0.54, x0 + 0.25, 3.6, 20.4, Math.PI / 2);
    for (const x of [-27, 0, 27]) for (const z of [-20, 16]) {
      this.bloco(caixa(0.2, 7, 0.2), poste, x, 3.5, z);
      this.pontos([[x, 7.1, z]], { cor: "#fff1d0", tamanho: 2.4 });
    }
    this.estrelasNoCeu(160, 95, 0.35);
    this.luzes("#ffd9c0", "#4a5a40", 1.7);
    const sol = new THREE.DirectionalLight("#ffc99a", 1.4);
    sol.position.set(-10, 14, 8);
    this.cena.add(sol);

    this.materiais = {
      caixa: padrao({ color: "#9a6a34", roughness: 0.85 }), parede: padrao({ color: "#6d7380", roughness: 0.9 }),
      sacos: padrao({ color: "#b39a68", roughness: 1 }), tambor: padrao({ color: "#2f6f8f", roughness: 0.5 }),
      casa: padrao({ color: "#a4502f", roughness: 0.85 }), telhado: padrao({ color: "#4a2a1c", roughness: 0.9 }),
      neve: padrao({ color: "#f4f8ff", roughness: 0.9 }), tronco: padrao({ color: "#5a3b22", roughness: 1 }),
      folha: padrao({ color: "#2f6b52", roughness: 1 }), aro: padrao({ color: "#3a2a1a", roughness: 0.8 }),
      feno: padrao({ color: "#d9b44a", roughness: 1 }), pneu: padrao({ color: "#23252a", roughness: 0.8 }),
      conteineres: CORES_DE_CONTEINER.map((color) => padrao({ color, roughness: 0.55 })),
    };
    this.colisoresFixos = this.colisores.length;
    this.grupoMapa = new THREE.Group();
    this.cena.add(this.grupoMapa);
    this.definirMapa(0);
    this.manchas = [];
    // Mancha de tinta de borda irregular, colada na superfície.
    const forma = new THREE.Shape();
    for (let i = 0; i <= 22; i++) {
      const a = (i / 22) * Math.PI * 2, r = i % 2 ? 0.62 + ((i * 7) % 5) * 0.05 : 0.95 + ((i * 3) % 4) * 0.08;
      forma[i ? "lineTo" : "moveTo"](Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5);
    }
    this.geoMancha = new THREE.ShapeGeometry(forma);
    this.matMancha = TIMES.map((t) => basico({ color: t.cor, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2 }));
  }

  /** Troca as barricadas, o chão e o céu. */
  definirMapa(n) {
    const mapa = MAPAS[n] ?? MAPAS[0];
    if (this.mapa === mapa) return;
    this.mapa = mapa;
    if (this.manchas) this.limparManchas();
    for (const m of this.grupoMapa.children) m.geometry.dispose();
    this.grupoMapa.clear();
    this.matChao.color.set(mapa.chao);
    this.matGrama.color.set(mapa.grama);
    const u = this.domo.material.uniforms;
    mapa.ceu.forEach((c, i) => [u.a, u.b, u.c][i].value.set(c));
    this.colisores.length = this.colisoresFixos;
    const M = this.materiais;
    const por = (geo, mat, x, y, z) => this.malha(geo, mat, x, y, z, this.grupoMapa);
    for (const [x, z, l, p, h, tipo] of mapa.barricadas) {
      if (tipo === "tambor") {
        por(new THREE.CylinderGeometry(l / 2, l / 2, h, 20), M.tambor, x, h / 2, z);
        for (const y of [0.25, h - 0.25]) por(new THREE.CylinderGeometry(l / 2 + 0.03, l / 2 + 0.03, 0.08, 20), M.aro, x, y, z);
      } else if (tipo === "sacos" || tipo === "neve") {
        for (let k = 0; k < 4; k++) por(caixa(l - (k % 2) * 0.3, h / 4, p, 0.12), M[tipo], x, (k + 0.5) * (h / 4), z);
      } else if (tipo === "pneus") {
        for (const [dx, dz] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) {
          for (let k = 0; k < 4; k++) {
            por(new THREE.TorusGeometry(l * 0.17, h / 9, 8, 16), M.pneu, x + dx * l, (k + 0.5) * (h / 4), z + dz * p).rotation.x = Math.PI / 2;
          }
        }
      } else if (tipo === "feno") {
        por(caixa(l, h, p, 0.22), M.feno, x, h / 2, z);
        for (const f of [-0.28, 0.28]) por(caixa(l > p ? 0.08 : l + 0.04, h + 0.04, l > p ? p + 0.04 : 0.08), M.aro, x + (l > p ? f * l : 0), h / 2, z + (l > p ? 0 : f * p));
      } else if (tipo === "conteiner") {
        const mat = M.conteineres[Math.abs(Math.round(x + z * 3)) % M.conteineres.length];
        por(caixa(l, h, p, 0.05), mat, x, h / 2, z);
        const comprido = l > p;
        for (let d = -(comprido ? l : p) / 2 + 0.3; d < (comprido ? l : p) / 2; d += 0.55) {
          por(caixa(comprido ? 0.14 : l + 0.08, h - 0.25, comprido ? p + 0.08 : 0.14), mat, x + (comprido ? d : 0), h / 2, z + (comprido ? 0 : d));
        }
      } else if (tipo === "arvore") {
        por(new THREE.CylinderGeometry(l * 0.34, l * 0.45, h, 10), M.tronco, x, h / 2, z);
        por(new THREE.ConeGeometry(1.3, 2.2, 10), M.folha, x, h + 0.6, z);
        por(new THREE.ConeGeometry(0.9, 1.6, 10), M.folha, x, h + 1.7, z);
      } else {
        por(caixa(l, h, p, 0.06), M[tipo], x, h / 2, z);
        if (tipo === "caixa") for (const y of [0.12, h - 0.12]) por(caixa(l + 0.05, 0.14, p + 0.05), M.aro, x, y, z);
        if (tipo === "casa") {
          por(caixa(l + 0.4, 0.22, p + 0.4), M.telhado, x, h + 0.11, z);
          por(caixa(0.9, 1.6, p + 0.04), M.telhado, x, 0.8, z);
        }
      }
      this.colisores.push([x - l / 2, x + l / 2, z - p / 2, z + p / 2]);
    }
  }

  /** Marca de tinta onde a bolinha estourou, virada para onde a superfície aponta. */
  mancha(ponto, normal, time, tamanho = 0.3) {
    const m = this.malha(this.geoMancha, this.matMancha[time]);
    m.position.copy(ponto).addScaledVector(normal, 0.012 + Math.random() * 0.006);
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    m.rotateZ(Math.random() * Math.PI * 2);
    m.scale.setScalar(tamanho * (0.85 + Math.random() * 0.3));
    this.manchas.push(m);
    if (this.manchas.length > MAX_MANCHAS) this.cena.remove(this.manchas.shift());
  }

  limparManchas() {
    for (const m of this.manchas.splice(0)) this.cena.remove(m);
  }
}
