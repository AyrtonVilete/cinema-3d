// Locadora de bairro dos anos 90: uma estante por console e a do PC, cartazes, letreiro e o balcão
// de devoluções, com o atendente e o computador. Em cada estante, de frente, os primeiros jogos dela.
import * as THREE from "three";
import { PLATAFORMAS } from "../acervo.js";
import { ESTANTES, LOCADORA } from "../lugares.js";
import * as T from "../texturas.js";
import { Atendente, computador } from "./atendente.js";
import { basico, caixa, padrao } from "./base.js";
import { Estantes } from "./estantes.js";
import { Lugar, letreiro } from "./lugar.js";

const COR = "#ffe14d";

const carpete = () => T.tela(256, 256, (g, l) => {
  g.fillStyle = "#26235c";
  g.fillRect(0, 0, l, l);
  const cores = ["#ff5fa8", "#35d0c8", "#ffd23f", "#7d6bff"];
  for (let i = 0, s = 23; i < 46; i++) {
    s = (s * 16807) % 2147483647;
    const x = s % l, y = (s >> 8) % l;
    g.save();
    g.translate(x, y);
    g.rotate(s % 7);
    g.strokeStyle = g.fillStyle = cores[i % 4];
    g.lineWidth = 3;
    g.beginPath();
    if (i % 3 === 0) {
      g.arc(0, 0, 6, 0, 7);
      g.stroke();
    } else if (i % 3 === 1) {
      g.moveTo(-9, 0);
      g.lineTo(-3, -6);
      g.lineTo(3, 5);
      g.lineTo(9, 0);
      g.stroke();
    } else g.fillRect(-4, -4, 8, 8);
    g.restore();
  }
}, { repetir: true });

const cartaz = (linhas, cor, fundo) => T.tela(420, 600, (g, l, a) => {
  g.fillStyle = fundo;
  g.fillRect(0, 0, l, a);
  g.strokeStyle = cor;
  g.lineWidth = 10;
  g.strokeRect(18, 18, l - 36, a - 36);
  g.textAlign = "center";
  for (const [texto, tamanho, y, tom] of linhas) {
    g.fillStyle = tom ?? cor;
    g.font = `900 ${tamanho}px system-ui, sans-serif`;
    g.fillText(texto, l / 2, y, l - 70);
  }
});

export default class Locadora extends Lugar {
  construir() {
    const { x0, x1, z0, z1 } = this.tema.limites;
    const alt = this.tema.altura;
    const parede = padrao({ color: "#d9cba6", roughness: 0.95 }), faixa = padrao({ color: "#2b3f9e", roughness: 0.8 });
    const madeira = padrao({ color: "#9a7148", roughness: 0.6 }), fundo = padrao({ color: "#4a3626", roughness: 0.85 });
    const bege = padrao({ color: "#cfc8b4", roughness: 0.55 }), escuro = padrao({ color: "#1b1d25", roughness: 0.55 });
    this.chao(x0, x1, z0, z1, 0, padrao({ map: carpete(), roughness: 1 }), 0.6);
    this.bloco(new THREE.PlaneGeometry(x1 - x0, alt), parede, 0, alt / 2, z0);
    this.bloco(new THREE.PlaneGeometry(x1 - x0, alt), parede, 0, alt / 2, z1, { ry: Math.PI });
    for (const l of [-1, 1]) {
      this.bloco(new THREE.PlaneGeometry(z1 - z0, alt), parede, l * x1, alt / 2, 0, { ry: -l * Math.PI / 2 });
      this.bloco(caixa(0.03, 0.34, z1 - z0), faixa, l * (x1 - 0.015), 2.86, 0);
    }
    for (const z of [z0 + 0.015, z1 - 0.015]) this.bloco(caixa(x1 - x0, 0.34, 0.03), faixa, 0, 2.86, z);
    this.bloco(new THREE.PlaneGeometry(x1 - x0, z1 - z0), padrao({ color: "#cfcabb", roughness: 1 }), 0, alt, 0, { rx: Math.PI / 2 });
    for (const z of [-3, 0, 3]) for (const x of [-3, 3]) {
      this.bloco(caixa(2.4, 0.06, 0.5, 0.02), bege, x, alt - 0.04, z);
      this.bloco(caixa(2.3, 0.03, 0.4), basico({ color: "#fff6df" }), x, alt - 0.08, z);
    }

    this.estantes = new Estantes(this, ESTANTES, { madeira, fundo });
    const { ilha } = LOCADORA;
    for (const l of [-1, 1]) this.estantes.prateleiras(ilha.x + l * 0.19, ilha.z, 2.4, l * Math.PI / 2, 2);
    this.placa(letreiro("TODOS OS JOGOS", { cor: COR, fundo: "#1b1a4a", largura: 640, altura: 120 }), 1.2, 0.22, ilha.x, 1.24, ilha.z + 1.2);
    this.bloco(caixa(1.24, 0.26, 0.03), madeira, ilha.x, 1.23, ilha.z + 1.18);
    this.balcao({ bege, escuro, madeira });

    this.placa(letreiro("LOCADORA PIPOCA", { cor: COR, fundo: "#1b1a4a", largura: 1024, altura: 150 }), 4.2, 0.54, 0, 3.4, z0 + 0.06);
    const cartazes = [
      [[["REBOBINE", 74, 170], ["ANTES DE", 52, 280, "#fff"], ["DEVOLVER", 66, 370, "#fff"], ["obrigado!", 44, 500]], "#ffd23f", "#6e1a3c", -4.3, z1 - 0.05, Math.PI],
      [[["LEVE 3", 100, 190], ["PAGUE 2", 88, 310, "#fff"], ["TODA QUARTA", 48, 470]], "#8affc4", "#123a4a", -2.9, z1 - 0.05, Math.PI],
      [[["SÓCIO", 84, 160], ["DO MÊS:", 60, 250, "#fff"], ["VOCÊ", 110, 420]], "#ff9a5c", "#231447", 2.9, z1 - 0.05, Math.PI],
      [[["PROIBIDO", 72, 170, "#fff"], ["SAIR SEM", 62, 290], ["JOGAR", 92, 420]], COR, "#8a1f28", 4.3, z1 - 0.05, Math.PI],
    ];
    for (const [linhas, cor, base, x, z, ry] of cartazes) this.placa(cartaz(linhas, cor, base), 0.9, 1.28, x, 1.85, z, ry);

    this.porta3d(0, z1 - 0.1, Math.PI, "#2b2a63");
    this.placa(letreiro("SAÍDA", { cor: "#ffd27a", largura: 384, altura: 100 }), 0.9, 0.23, 0, 3.42, z1 - 0.2, Math.PI);
    this.luzes("#fff3dc", "#5a4c58", 1.9, [["#fff0d0", 11, -2.6, 3.1, -2.6], ["#fff0d0", 11, 2.6, 3.1, -2.6], ["#fff0d0", 9, 0, 3.1, 2.4]]);
    this.mostrarJogos([]);
  }

  /** Balcão de devoluções. */
  balcao({ bege, escuro, madeira }) {
    const { x, z } = LOCADORA.balcao, topo = 1.07;
    this.solido(madeira, x, z, 0.7, 2.6, 1.02);
    this.bloco(caixa(0.82, 0.05, 2.72, 0.01), escuro, x, 1.045, z);
    this.bloco(caixa(0.02, 0.12, 2.6), padrao({ color: COR, roughness: 0.5 }), x - 0.36, 0.8, z);
    this.colisores.push([x, this.tema.limites.x1, z - 1.36, z + 1.36]); // atrás do balcão, só o atendente
    this.computador = computador(this, { bege, escuro, x, z: LOCADORA.computador, topo });
    // Devoluções: a pilha, a caixa com a fenda e o pote de balas.
    [0, 1, 2, 3].forEach((i) => this.bloco(caixa(0.24, 0.05, 0.34), this.estantes.lombadas[(i * 3) % 8], x - 0.02, topo + 0.026 + i * 0.052, z + 1.02, { ry: i * 0.12 }));
    this.bloco(new THREE.CylinderGeometry(0.08, 0.07, 0.14, 20), padrao({ color: "#e06a2c", roughness: 0.25 }), x - 0.2, topo + 0.07, z + 0.05);
    const placa = letreiro("DEVOLUÇÕES", { cor: COR, fundo: "#2b3f9e", largura: 512, altura: 120 });
    this.placa(placa, 1.5, 0.35, x - 0.36, 0.45, z, -Math.PI / 2);
    this.placa(placa, 1.5, 0.35, this.tema.limites.x1 - 0.05, 2.86, LOCADORA.atendente.z, -Math.PI / 2);
    this.atendente = new Atendente(this, {
      id: "loc", nome: "Beto (atendente)", cor: "#4f8de0", ...LOCADORA.atendente, yaw: Math.PI / 2, cracha: COR,
      visual: { tipo: 1, pele: 3, metal: 0, penteado: 14, tinta: 1, olho: 0, oculos: 1, barba: 4, roupa: 0, baixo: 0, corBaixo: 0, tenis: 0, costas: 0 },
      falas: ["Oi! Veio devolver? Rebobinou?", "Cada console tem a sua estante!", "Jogo de PC é na estante do fundo.", "Pega uma bala, é por conta da casa!"],
    });
  }

  /** Põe em cada estante as capas dos primeiros jogos dela e atualiza a tela do computador. */
  mostrarJogos(jogos) {
    this.computador.escrever("LOCADORA PIPOCA", PLATAFORMAS.map((p) => [p, jogos.filter((j) => j.plataforma === p).length]));
    return this.estantes.mostrar(jogos);
  }
  get naEstante() { return this.estantes.naEstante; }

  animar(dt, tempo) {
    this.atendente.atualizar(dt, tempo, this.visitante);
  }

  remover() {
    this.removido = true;
    super.remover();
  }
}
