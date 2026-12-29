// Sala OLED: painel plano gigante, preto de verdade em volta e luz de fundo que acompanha o filme.
import * as THREE from "three";
import * as T from "../texturas.js";
import { CenarioBase, aditivo, basico, caixa, juntar, colisoresDasFileiras, degrausRetos, padrao } from "./base.js";

const ML = 12, FRENTE = -12, FUNDO = 11, ALT = 11, TOPO = 1.35;
const HALO = 7; // quanto a luz de fundo passa da borda do painel, somando os dois lados

export default class Oled extends CenarioBase {
  construir() {
    this.corEspera.set("#8d7bff");
    this.criarTela({
      luz: 75, espera: 8,
      cartaz: {
        titulo: "CINE PIPOCA OLED", fundo: ["#08060f", "#000000"], detalhe: "#8d7bff", claro: "#f4f2ff",
        raios: false, fonte: "system-ui, sans-serif",
      },
    });
    this.painel();

    const preto = padrao({ color: "#050506", roughness: 1 });
    const parede = padrao({ color: "#0b0b0e", roughness: 0.95 });
    const ripa = padrao({ color: "#121216", roughness: 0.8 });
    const meio = (FRENTE + FUNDO) / 2, comp = FUNDO - FRENTE;
    this.bloco(new THREE.PlaneGeometry(ML * 2, ALT), preto, 0, ALT / 2, FRENTE);
    this.bloco(new THREE.PlaneGeometry(ML * 2, ALT), parede, 0, ALT / 2, FUNDO, { ry: Math.PI });
    this.bloco(new THREE.PlaneGeometry(ML * 2, comp), preto, 0, ALT, meio, { rx: Math.PI / 2 });
    for (const lado of [-1, 1]) {
      this.bloco(new THREE.PlaneGeometry(comp, ALT), parede, lado * ML, ALT / 2, meio, { ry: -lado * Math.PI / 2 });
      // Ripas acústicas: dão profundidade sem refletir a tela.
      for (let z = -9; z < 10.5; z += 0.55) this.bloco(caixa(0.12, ALT - 2, 0.2), ripa, lado * (ML - 0.06), ALT / 2, z);
    }

    this.matLed = basico({ color: "#ffb45e" });
    degrausRetos(this, {
      matPiso: padrao({ map: T.carpeteEscuro(), color: "#777777", roughness: 1 }), matEspelho: preto,
      matLed: this.matLed, escala: 0.55, leds: [[0, 1.6], [-9.4, 4], [9.4, 4]],
    });
    this.poltronas();

    const porta = padrao({ color: "#14141a", roughness: 0.4 });
    for (const x of [-0.7, 0.7]) this.bloco(caixa(1.36, 2.6, 0.1, 0.03), porta, x, TOPO + 1.3, FUNDO - 0.06);
    this.malha(new THREE.PlaneGeometry(0.95, 0.36), basico({ map: T.placaSaida() }), 0, TOPO + 2.95, FUNDO - 0.08).rotation.y = Math.PI;
    this.spots = this.pontos([-6, -1, 4, 9].flatMap((z) => [-8, -3, 3, 8].map((x) => [x, ALT - 0.1, z])),
      { cor: "#ffe2bd", tamanho: 0.6 });

    this.ambiente.color.set("#d9d4ff");
    this.ambiente.groundColor.set("#14121c");
    this.geral = new THREE.PointLight("#ffe2bd", 1, 0, 1.4);
    this.geral.position.set(0, ALT - 1.5, 3);
    this.cena.add(this.geral);
    this.criarComputador({ tampo: "#1b1b21", corpo: "#0e0e12", luminaria: false, luz: "#a89bff", facho: "#8d7bff" });
    this.criarPipoqueira("#2b2545");
    this.mesaDeLuz();
    this.colisores.push([-ML, ML, FRENTE, FRENTE + 2]);
  }

  /** Moldura fina e luz de fundo atrás do painel. */
  painel() {
    const { y, z } = this.tema.tela;
    const c = Object.assign(document.createElement("canvas"), { width: 256, height: 160 });
    const g = c.getContext("2d");
    // Retângulo branco desenhado fora do canvas: só a sombra esfumaçada dele aparece.
    g.shadowColor = "#fff";
    g.shadowBlur = 30;
    g.shadowOffsetX = 1000;
    g.fillStyle = "#fff";
    g.fillRect(38 - 1000, 34, 180, 92);
    g.fillRect(38 - 1000, 34, 180, 92);
    const mapa = new THREE.CanvasTexture(c);
    this.halo_ = this.malha(new THREE.PlaneGeometry(1, 1), aditivo({ map: mapa, toneMapped: false, fog: false }), 0, y, z - 0.25);
    this.moldura = this.malha(caixa(1, 1, 0.08), basico({ color: "#000000", fog: false }), 0, y, z - 0.07);
    this.medirPainel();
  }

  medirPainel() {
    const l = this.larguraTela, a = l / this.proporcao;
    this.halo_.scale.set(l + HALO, a + HALO, 1);
    this.moldura.scale.set(l + 0.12, a + 0.12, 1);
  }

  ajustarTela(proporcao) {
    super.ajustarTela(proporcao);
    if (this.moldura) this.medirPainel();
  }

  poltronas() {
    const p = (l, a, f, r, x, y, z, rx = 0) => caixa(l, a, f, r).rotateX(rx).translate(x, y, z);
    const couro = juntar([
      p(0.84, 0.24, 0.74, 0.09, 0, 0.46, 0), p(0.84, 0.82, 0.2, 0.09, 0, 0.86, 0.38, 0.22),
      p(0.64, 0.22, 0.17, 0.08, 0, 1.25, 0.44, 0.22), p(0.74, 0.12, 0.32, 0.05, 0, 0.36, -0.52, -0.35),
    ]);
    const corpo = juntar([
      p(0.19, 0.56, 0.82, 0.05, -0.52, 0.38, 0.02), p(0.19, 0.56, 0.82, 0.05, 0.52, 0.38, 0.02), p(0.74, 0.3, 0.52, 0.03, 0, 0.18, 0.05),
    ]);
    const fio = juntar([p(0.03, 0.015, 0.66, 0, -0.52, 0.67, 0.02), p(0.03, 0.015, 0.66, 0, 0.52, 0.67, 0.02)]);
    this.fios = basico({ color: "#8d7bff" });
    this.instancias([[couro, padrao({ color: "#2a2730", roughness: 0.45 })], [corpo, padrao({ color: "#111015", roughness: 0.6 })],
      [fio, this.fios]], this.matrizesDosAssentos());
    colisoresDasFileiras(this, 0.62);
  }

  /** Brinquedo da sala: controle que faz a luz de fundo passear pelas cores. */
  mesaDeLuz() {
    this.show = -99;
    const g = this.lugar(this.tema.brinquedo);
    this.malha(new THREE.CylinderGeometry(0.06, 0.16, 0.95, 20), padrao({ color: "#1b1b21" }), 0, 0.48, 0, g);
    this.malha(new THREE.CylinderGeometry(0.28, 0.28, 0.05, 32), padrao({ color: "#111015" }), 0, 0.98, 0, g);
    this.botao = this.malha(new THREE.SphereGeometry(0.11, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2),
      basico({ color: "#8d7bff" }), 0, 1, 0, g);
    this.colisorGirado(...this.tema.brinquedo.movel, 0.3, 0.3, this.tema.brinquedo.giro);
  }

  brincar() {
    this.show = this.agora;
    return "laser";
  }

  animar(dt, tempo, sessao) {
    const l = 1 - sessao;
    this.agora = tempo;
    this.ambiente.intensity = 0.12 + l * 1.5;
    this.geral.intensity = l * 40;
    this.spots.material.opacity = l * 0.8;
    const show = tempo - this.show < 9;
    const cor = this.halo_.material.color;
    if (show) cor.setHSL((tempo * 0.3) % 1, 0.9, 0.55);
    else cor.copy(this.corTela);
    this.halo_.material.opacity = show ? 0.9 : 0.35 + sessao * 0.4;
    this.botao.material.color.copy(cor);
    this.fios.color.copy(cor).multiplyScalar(0.25 + l * 0.6);
    this.matLed.color.setRGB(1, 0.46, 0.14).multiplyScalar(0.12 + l * 0.5);
  }
}
