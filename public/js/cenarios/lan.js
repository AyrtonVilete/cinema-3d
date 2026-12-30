// Lan house dos anos 2000: duas fileiras de PCs com monitor de tubo, balcão com atendente, os jogos
// de PC da locadora, lanches e neon.
import * as THREE from "three";
import { CORES_CONTROLES } from "../consoles.js";
import { CADEIRA, LUGARES_PC, novaLan } from "../lanhouse.js";
import * as T from "../texturas.js";
import { Atendente, computador } from "./atendente.js";
import { basico, caixa, padrao } from "./base.js";
import { Estantes, placaDaLocadora } from "./estantes.js";
import { Lugar, letreiro } from "./lugar.js";

const MESA = 0.74;
const COR = "#9dff6a";
const corDoPc = (n) => CORES_CONTROLES[n % CORES_CONTROLES.length];

/** O que cada monitor mostra: a área de trabalho, o jogo ou nada. */
const areaDeTrabalho = () => T.tela(256, 192, (g, l, a) => {
  const ceu = g.createLinearGradient(0, 0, 0, a);
  ceu.addColorStop(0, "#3f7fd6");
  ceu.addColorStop(0.62, "#b9dcf5");
  g.fillStyle = ceu;
  g.fillRect(0, 0, l, a);
  g.fillStyle = "#5fa83c";
  g.beginPath();
  g.ellipse(l * 0.35, a * 1.05, l * 0.75, a * 0.42, 0, 0, 7);
  g.fill();
  ["#f2c230", "#d63a2f", "#e8e8f0"].forEach((c, i) => {
    g.fillStyle = c;
    g.fillRect(14, 14 + i * 34, 18, 18);
    g.fillStyle = "#fff";
    g.fillRect(10, 35 + i * 34, 26, 3);
  });
  g.fillStyle = "#2558b8";
  g.fillRect(0, a - 16, l, 16);
  g.fillStyle = "#4fae3c";
  g.fillRect(0, a - 16, 46, 16);
});
const jogoNaTela = () => T.tela(256, 192, (g, l, a) => {
  const ceu = g.createLinearGradient(0, 0, 0, a * 0.5);
  ceu.addColorStop(0, "#7fb0d8");
  ceu.addColorStop(1, "#ead9ae");
  g.fillStyle = ceu;
  g.fillRect(0, 0, l, a);
  g.fillStyle = "#c39a5c";
  g.fillRect(0, a * 0.5, l, a * 0.5);
  g.fillStyle = "#a87f47";
  g.fillRect(0, a * 0.24, l * 0.3, a * 0.44);
  g.fillRect(l * 0.72, a * 0.18, l * 0.28, a * 0.5);
  g.fillStyle = "#8a5f30";
  for (const [x, s] of [[0.4, 0.13], [0.53, 0.1], [0.42, 0.09]]) g.fillRect(l * x, a * (0.62 - s), l * s, a * s);
  g.fillStyle = "#23252b";
  g.beginPath();
  g.moveTo(l * 0.6, a);
  g.lineTo(l * 0.56, a * 0.66);
  g.lineTo(l * 0.62, a * 0.64);
  g.lineTo(l * 0.82, a);
  g.fill();
  g.strokeStyle = "#7dff5a";
  g.lineWidth = 2;
  for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    g.beginPath();
    g.moveTo(l / 2 + dx * 5, a / 2 + dy * 5);
    g.lineTo(l / 2 + dx * 13, a / 2 + dy * 13);
    g.stroke();
  }
  g.fillStyle = "#ffb52e";
  g.font = "bold 17px monospace";
  g.fillText("100", 12, a - 10);
  g.fillText("30|90", l - 66, a - 10);
});
/** Piso vinílico quadriculado, salpicado. */
const piso = () => T.tela(256, 256, (g, l) => {
  for (let i = 0; i < 4; i++) {
    g.fillStyle = (i + (i >> 1)) % 2 ? "#5d6168" : "#74787f";
    g.fillRect((i % 2) * l / 2, (i >> 1) * l / 2, l / 2, l / 2);
  }
  for (let i = 0, s = 11; i < 900; i++) {
    s = (s * 16807) % 2147483647;
    g.fillStyle = s % 2 ? "rgba(255,255,255,.12)" : "rgba(0,0,0,.16)";
    g.fillRect(s % l, (s >> 9) % l, 2, 2);
  }
}, { repetir: true });
const cartazDaCasa = (linhas, cor, fundo) => T.tela(420, 600, (g, l, a) => {
  g.fillStyle = fundo;
  g.fillRect(0, 0, l, a);
  g.strokeStyle = cor;
  g.lineWidth = 10;
  g.strokeRect(18, 18, l - 36, a - 36);
  g.textAlign = "center";
  linhas.forEach(([texto, tamanho, y, tom]) => {
    g.fillStyle = tom ?? cor;
    g.font = `900 ${tamanho}px system-ui, sans-serif`;
    g.fillText(texto, l / 2, y, l - 70);
  });
});

export default class LanHouse extends Lugar {
  construir() {
    const { x0, x1, z0, z1 } = this.tema.limites;
    const alt = this.tema.altura;
    const parede = padrao({ color: "#27324a", roughness: 0.9 }), rodape = padrao({ color: "#14192a", roughness: 0.7 });
    const bege = padrao({ color: "#cfc8b4", roughness: 0.55 }), escuro = padrao({ color: "#1b1d25", roughness: 0.55 });
    const madeira = padrao({ color: "#7c6248", roughness: 0.6 }), metal = padrao({ color: "#5b606d", metalness: 0.5, roughness: 0.4 });
    this.chao(x0, x1, z0, z1, 0, padrao({ map: piso(), roughness: 0.55 }), 0.5);
    this.bloco(new THREE.PlaneGeometry(x1 - x0, alt), parede, 0, alt / 2, z0);
    this.bloco(new THREE.PlaneGeometry(x1 - x0, alt), parede, 0, alt / 2, z1, { ry: Math.PI });
    for (const l of [-1, 1]) {
      this.bloco(new THREE.PlaneGeometry(z1 - z0, alt), parede, l * x1, alt / 2, 0, { ry: -l * Math.PI / 2 });
      this.bloco(caixa(0.04, 0.16, z1 - z0), rodape, l * (x1 - 0.02), 0.08, 0);
      this.bloco(caixa(0.03, 0.04, z1 - z0), basico({ color: l < 0 ? COR : "#4dc3ff" }), l * (x1 - 0.03), 3.3, 0);
    }
    this.bloco(new THREE.PlaneGeometry(x1 - x0, z1 - z0), padrao({ color: "#59606f", roughness: 1 }), 0, alt, 0, { rx: Math.PI / 2 });
    // Calhas de luz fria sobre cada fileira.
    for (const z of [-2.6, 0.6, 3.6]) {
      this.bloco(caixa(6.4, 0.07, 0.3, 0.02), bege, 0, alt - 0.05, z);
      this.bloco(caixa(6.2, 0.03, 0.2), basico({ color: "#e8f3ff" }), 0, alt - 0.1, z);
    }

    this.montarPcs({ bege, escuro, madeira, metal });

    // Fundo: letreiro e o quadro da partida.
    this.placa(letreiro("LAN HOUSE", { cor: COR, fundo: "#0d1510", largura: 768, altura: 150 }), 3.6, 0.7, 0, 3.05, z0 + 0.06);
    this.bloco(caixa(2.5, 1.02, 0.08, 0.02), escuro, 0, 2.08, z0 + 0.05);
    this.quadro = letreiro("", { cor: "#ffd27a", fundo: "#0c1018", largura: 768, altura: 300 });
    this.placa(this.quadro, 2.36, 0.9, 0, 2.08, z0 + 0.1);
    const cartazes = [
      [[["CORUJÃO", 78, 150], ["DAS 23H", 60, 270, "#fff"], ["ÀS 6H", 60, 340, "#fff"], ["TODA SEXTA", 44, 500]], "#ffcf3c", "#231447"],
      [[["1 HORA", 84, 170], ["R$ 2,00", 88, 310, "#fff"], ["5 HORAS", 56, 440], ["R$ 8,00", 60, 520, "#fff"]], COR, "#12301c"],
      [[["CAMPEONATO", 58, 150], ["4 x 4", 120, 320, "#fff"], ["SÁBADO", 64, 470]], "#ff8a5c", "#3a1420"],
    ];
    cartazes.forEach(([linhas, cor, fundo], i) => {
      const [x, z, ry] = [[-4.4, z0 + 0.05, 0], [4.4, z0 + 0.05, 0], [x0 + 0.05, 1.8, Math.PI / 2]][i];
      this.placa(cartazDaCasa(linhas, cor, fundo), 0.84, 1.2, x, 2.15, z, ry);
    });

    this.montarBalcao({ bege, escuro, madeira, metal });
    this.estantes = new Estantes(this, [{ plataforma: "PC", console: null, x: x0 + 0.21, z: -2.2, l: 3.1, ry: Math.PI / 2 }], { madeira, fundo: escuro, placa: placaDaLocadora });

    this.porta3d(0, z1 - 0.1, Math.PI, "#1c2f22");
    this.luzes("#e6eeff", "#4a5164", 1.7, [["#eaf3ff", 12, 0, 3.1, -1.4], ["#eaf3ff", 10, 0, 3.1, 2.4], [COR, 4, -5.6, 2.6, -4], ["#4dc3ff", 4, 5.6, 2.6, -4]]);
    this.mostrarLan(novaLan(), Array(LUGARES_PC.length).fill(null), () => "");
  }

  montarPcs({ bege, escuro, madeira, metal }) {
    const imagens = (this.imagens = { mesa: basico({ map: areaDeTrabalho(), toneMapped: false }), jogo: basico({ map: jogoNaTela(), toneMapped: false }),
      desligado: padrao({ color: "#0d1210", roughness: 0.2 }) });
    const tecla = padrao({ color: "#e4decb", roughness: 0.6 }), espuma = padrao({ color: "#121318", roughness: 0.95 });
    for (const z of [LUGARES_PC[0].z, LUGARES_PC[4].z]) {
      this.bloco(caixa(7.7, 0.04, 0.72, 0.01), madeira, 0, MESA - 0.02, z);
      this.bloco(caixa(7.6, 0.5, 0.03), madeira, 0, MESA - 0.3, z - 0.32);
      for (const x of [-3.8, -1.9, 0, 1.9, 3.8]) this.bloco(caixa(0.04, MESA - 0.04, 0.68), madeira, x, (MESA - 0.04) / 2, z);
      this.colisores.push([-3.87, 3.87, z - 0.38, z + 0.38]);
    }
    this.pcs = LUGARES_PC.map(({ x, z }, n) => {
      const cor = padrao({ color: corDoPc(n), roughness: 0.6 });
      // Monitor de tubo: a frente é maior que a traseira.
      this.bloco(caixa(0.42, 0.36, 0.07, 0.02), bege, x, MESA + 0.27, z + 0.02);
      this.bloco(new THREE.CylinderGeometry(0.17, 0.27, 0.27, 4, 1).rotateY(Math.PI / 4).rotateX(-Math.PI / 2), bege, x, MESA + 0.27, z - 0.14);
      this.bloco(new THREE.CylinderGeometry(0.12, 0.14, 0.05, 24), bege, x, MESA + 0.03, z - 0.05);
      this.bloco(new THREE.CylinderGeometry(0.05, 0.05, 0.06, 16), bege, x, MESA + 0.075, z - 0.05);
      const tela = this.malha(new THREE.PlaneGeometry(0.34, 0.255), imagens.desligado, x, MESA + 0.285, z + 0.058);
      // Teclado, mouse, fone e gabinete no chão.
      this.bloco(caixa(0.4, 0.02, 0.14, 0.006), bege, x - 0.03, MESA + 0.01, z + 0.22);
      for (let l = 0; l < 4; l++) this.bloco(caixa(0.36, 0.01, 0.022), tecla, x - 0.03, MESA + 0.024, z + 0.175 + l * 0.029);
      this.bloco(caixa(0.2, 0.004, 0.17), cor, x + 0.31, MESA + 0.002, z + 0.22);
      this.bloco(new THREE.SphereGeometry(0.032, 14, 8).scale(0.85, 0.55, 1.35), bege, x + 0.31, MESA + 0.014, z + 0.22);
      this.bloco(new THREE.TorusGeometry(0.075, 0.009, 8, 20, Math.PI), espuma, x - 0.36, MESA + 0.09, z + 0.03);
      for (const d of [-0.075, 0.075]) this.bloco(new THREE.CylinderGeometry(0.032, 0.032, 0.028, 16).rotateZ(Math.PI / 2), espuma, x - 0.36 + d, MESA + 0.07, z + 0.03);
      this.bloco(caixa(0.19, 0.42, 0.44, 0.01), bege, x + 0.62, 0.23, z - 0.02);
      this.bloco(caixa(0.15, 0.035, 0.01), escuro, x + 0.62, 0.38, z + 0.205);
      const led = this.malha(new THREE.SphereGeometry(0.008, 8, 6), basico({ color: "#123012" }), x + 0.56, 0.3, z + 0.203);
      // Cadeira.
      const cz = z + CADEIRA;
      this.bloco(caixa(0.46, 0.07, 0.44, 0.03), cor, x, 0.45, cz);
      this.bloco(caixa(0.42, 0.44, 0.06, 0.03), cor, x, 0.8, cz + 0.25);
      this.bloco(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 12), metal, x, 0.26, cz);
      this.bloco(caixa(0.05, 0.34, 0.03), metal, x, 0.6, cz + 0.27);
      for (let i = 0; i < 5; i++) {
        const v = (i / 5) * Math.PI * 2;
        this.bloco(caixa(0.26, 0.03, 0.045), metal, x + Math.cos(v) * 0.13, 0.08, cz + Math.sin(v) * 0.13, { ry: -v });
        this.bloco(new THREE.SphereGeometry(0.03, 10, 8), escuro, x + Math.cos(v) * 0.25, 0.03, cz + Math.sin(v) * 0.25);
      }
      const nome = letreiro("", { cor: corDoPc(n), largura: 384, altura: 96 });
      this.placa(nome, 0.42, 0.105, x, MESA + 0.52, z + 0.03);
      return { tela, led, nome };
    });
  }

  montarBalcao({ bege, escuro, madeira, metal }) {
    const { x0, x1, z1 } = this.tema.limites;
    // Balcão de atendimento e a geladeira de um lado; salgadinhos do outro.
    const bx = x1 - 1.35;
    this.solido(madeira, bx, 3.4, 0.7, 2.1, 1.02);
    this.bloco(caixa(0.82, 0.05, 2.2, 0.01), escuro, bx, 1.045, 3.4);
    this.bloco(caixa(0.02, 0.08, 2.1), basico({ color: COR }), bx - 0.36, 0.84, 3.4);
    this.colisores.push([bx, x1, 2.3, 4.5]); // atrás do balcão, só a atendente
    const caixaDaCasa = letreiro("CAIXA", { cor: "#ffd27a", largura: 384 });
    this.placa(caixaDaCasa, 0.9, 0.3, x1 - 0.06, 2.85, 3.85, -Math.PI / 2);
    this.placa(caixaDaCasa, 1.1, 0.37, bx - 0.36, 0.45, 3.4, -Math.PI / 2);
    this.computador = computador(this, { bege, escuro, x: bx, z: 2.8, topo: 1.07 });
    this.atendente = new Atendente(this, {
      id: "lan", nome: "Jade (atendente)", cor: "#3fb8a5", acess: 6, x: x1 - 0.62, z: 3.85, yaw: Math.PI / 2, cracha: "#ffd27a",
      visual: { tipo: 0, pele: 4, metal: 0, penteado: 5, tinta: 8, olho: 2, oculos: 0, barba: 0, roupa: 2, baixo: 0, corBaixo: 1, tenis: 1, costas: 0 },
      falas: ["Oi! Escolhe um PC livre e senta.", "Hoje tem campeonato de 4 contra 4!", "Refri longe do teclado, combinado?", "Os jogos de PC estão na estante ali do lado."],
    });
    this.solido(padrao({ color: "#b3202e", roughness: 0.4 }), x1 - 0.4, 1.2, 0.66, 0.72, 1.9);
    this.bloco(caixa(0.02, 1.5, 0.58), padrao({ color: "#0e1a26", roughness: 0.15 }), x1 - 0.74, 1, 1.2);
    const bebidas = ["#d63a2f", "#4fbf5a", "#ff9a3c", "#3d8bff"].map((c) => padrao({ color: c, roughness: 0.35 }));
    for (let l = 0; l < 4; l++) for (let i = 0; i < 6; i++) {
      this.bloco(new THREE.CylinderGeometry(0.032, 0.032, 0.13, 12), bebidas[(l + (i >> 1)) % 4], x1 - 0.77, 0.42 + l * 0.35, 1.2 - 0.225 + i * 0.09);
    }
    this.solido(metal, x0 + 0.3, 3.7, 0.36, 1.3, 0.1);
    for (const y of [0.45, 0.85, 1.25]) this.bloco(caixa(0.36, 0.03, 1.3), metal, x0 + 0.3, y, 3.7);
    for (const d of [-0.64, 0.64]) this.bloco(caixa(0.36, 1.5, 0.03), metal, x0 + 0.3, 0.75, 3.7 + d);
    const pacotes = ["#ffcf3c", "#ff7a3c", "#c04bd6", "#4dc3ff"].map((c) => padrao({ color: c, roughness: 0.5 }));
    for (let l = 0; l < 3; l++) for (let i = 0; i < 6; i++) this.bloco(caixa(0.09, 0.22, 0.15, 0.03), pacotes[(i + l) % 4], x0 + 0.36, 0.58 + l * 0.4, 3.7 - 0.48 + i * 0.19, { rz: 0.08 });
    this.placa(letreiro("SALGADINHOS", { cor: "#ff9a5c", largura: 512 }), 1.1, 0.27, x0 + 0.06, 1.85, 3.7, Math.PI / 2);
    this.placa(letreiro("SAÍDA", { cor: "#ffd27a", largura: 384, altura: 100 }), 0.9, 0.23, 0, 3.42, z1 - 0.2, Math.PI);
  }

  /** Os jogos de PC da locadora, só para ver. */
  mostrarJogos(jogos) {
    return this.estantes.mostrar(jogos);
  }

  /** Nomes nos monitores, o que cada tela mostra e o quadro da partida. */
  mostrarLan(estado, ocupantes, nomeDe) {
    this.pcs.forEach((pc, n) => {
      const id = ocupantes[n];
      const texto = id ? nomeDe(id) : `PC ${n + 1}`;
      if (pc.texto !== texto) pc.nome.userData.escrever((pc.texto = texto));
      const jogando = !!id && estado.jogando.includes(id);
      pc.tela.material = this.imagens[jogando ? "jogo" : id ? "mesa" : "desligado"];
      pc.led.material.color.set(id ? "#4dff5a" : "#123012");
    });
    const pcs = this.pcs.map((pc, n) => [`PC ${n + 1}`, ocupantes[n] ? pc.texto : "livre"]);
    if (this.noComputador !== pcs.join()) this.computador.escrever("LAN HOUSE", pcs);
    this.noComputador = pcs.join();
    const linhas = !estado.dono ? ["PCS LIVRES", "Sente em um PC e aperte E"]
      : [estado.mapa, !estado.pronta ? `${nomeDe(estado.dono)} está abrindo a partida` : `Servidor: ${nomeDe(estado.dono)} · ${estado.jogando.length} de ${LUGARES_PC.length} jogando`];
    const chave = linhas.join("|");
    if (chave !== this.linhas) {
      this.linhas = chave;
      this.quadro.userData.escrever(...linhas);
    }
  }

  animar(dt, tempo) {
    this.atendente.atualizar(dt, tempo, this.visitante);
  }

  remover() {
    this.removido = true;
    for (const m of Object.values(this.imagens)) {
      m.map?.dispose();
      m.dispose();
    }
    super.remover();
  }
}
