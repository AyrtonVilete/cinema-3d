// Sala IMAX: tela curva gigante, arquibancada íngreme e linhas de luz nas paredes.
import * as THREE from "three";
import * as T from "../texturas.js";
import { CenarioBase, aditivo, basico, caixa, juntar, colisoresDasFileiras, degrausRetos, padrao } from "./base.js";

const ML = 14, FRENTE = -19, FUNDO = 15, ALT = 18, TOPO = 4.2;

export default class Imax extends CenarioBase {
  construir() {
    this.corEspera.set("#9fc4ff");
    this.criarTela({
      luz: 260, espera: 60, angulo: 1.35,
      cartaz: {
        titulo: "CINE PIPOCA MAX", fundo: ["#123a78", "#050a18"], detalhe: "#58c8ff", claro: "#eaf6ff",
        raios: false, fonte: "system-ui, sans-serif",
        enfeite: (g, l, a) => {
          g.strokeStyle = "rgba(88,200,255,.16)";
          g.lineWidth = 3;
          for (let i = 1; i < 16; i++) { g.beginPath(); g.ellipse(l / 2, a * 1.05, i * 85, i * 62, 0, Math.PI, 0); g.stroke(); }
        },
      },
    });
    const preto = padrao({ color: "#07090d", roughness: 1 });
    const parede = padrao({ color: "#262d3d", roughness: 0.85 });
    const painel = padrao({ color: "#35405a", roughness: 0.7 });
    this.neon = basico({ color: "#3aa0ff" });
    this.bloco(new THREE.PlaneGeometry(ML * 2, ALT), preto, 0, ALT / 2, FRENTE);
    this.bloco(new THREE.PlaneGeometry(ML * 2, ALT), parede, 0, ALT / 2, FUNDO, { ry: Math.PI });
    this.bloco(new THREE.PlaneGeometry(ML * 2, FUNDO - FRENTE), preto, 0, ALT, (FRENTE + FUNDO) / 2, { rx: Math.PI / 2 });
    for (const lado of [-1, 1]) {
      this.bloco(new THREE.PlaneGeometry(FUNDO - FRENTE, ALT), parede, lado * ML, ALT / 2, (FRENTE + FUNDO) / 2, { ry: -lado * Math.PI / 2 });
      // Painéis acústicos facetados com uma linha de luz entre eles.
      for (let i = 0; i < 9; i++) {
        const z = -13.5 + i * 3.4;
        this.bloco(caixa(0.5, ALT - 3.4, 2.7), painel, lado * (ML - 0.08), ALT / 2 + 0.7, z, { ry: lado * 0.09 });
        this.bloco(caixa(0.06, ALT - 4, 0.07), this.neon, lado * (ML - 0.34), ALT / 2 + 0.7, z + 1.7);
      }
    }
    // Vigas e refletores do teto.
    for (const z of [-9, -2, 5, 12]) this.bloco(caixa(ML * 2, 0.35, 0.5), parede, 0, ALT - 0.5, z);
    this.refletores = this.pontos([-9, -2, 5, 12].flatMap((z) => [-10, -6, -2, 2, 6, 10].map((x) => [x, ALT - 0.75, z])),
      { cor: "#cfe4ff", tamanho: 0.7 });

    this.matLed = basico({ color: "#3aa0ff" });
    degrausRetos(this, {
      matPiso: padrao({ map: T.carpeteEscuro(), roughness: 1 }), matEspelho: padrao({ color: "#141a28", roughness: 1 }),
      matLed: this.matLed, escala: 0.5, leds: [[0, 2.1], [-11.3, 5], [11.3, 5]],
    });
    this.poltronas();

    // Cabine de projeção, portas e saída.
    this.bloco(caixa(3.6, 1.2, 0.3, 0.05), painel, 0, 13, FUNDO - 0.1);
    this.bloco(caixa(3.2, 0.8, 0.05), preto, 0, 13, FUNDO - 0.27);
    this.criarFeixe([0, 13, FUNDO - 0.35], 0.8);
    const porta = padrao({ color: "#1d2c4d", roughness: 0.5 });
    for (const x of [1.1, 2.5]) this.bloco(caixa(1.36, 2.6, 0.1, 0.03), porta, x, TOPO + 1.3, FUNDO - 0.06);
    this.malha(new THREE.PlaneGeometry(0.95, 0.36), basico({ map: T.placaSaida() }), 1.8, TOPO + 2.95, FUNDO - 0.08).rotation.y = Math.PI;
    this.painelLuzes();

    this.ambiente.color.set("#b9d2ff");
    this.ambiente.groundColor.set("#1b2233");
    this.gerais = [[0, 15, -4], [0, 15, 8]].map((p) => {
      const l = new THREE.PointLight("#bcd6ff", 1, 0, 1.4);
      l.position.set(...p);
      this.cena.add(l);
      return l;
    });
    this.criarComputador({ tampo: "#dfe6f2", corpo: "#2a3348", luminaria: false, luz: "#8fc8ff", facho: "#58c8ff" });
    this.criarPipoqueira("#1f4fa8");
    this.lasers();
    this.colisores.push([-ML, ML, FRENTE, FRENTE + 2.4]);
  }

  poltronas() {
    const p = (l, a, f, r, x, y, z, rx = 0) => caixa(l, a, f, r).rotateX(rx).translate(x, y, z);
    // Reclinável larga, com apoio para os pés.
    const couro = juntar([
      p(0.8, 0.24, 0.72, 0.09, 0, 0.46, 0), p(0.8, 0.8, 0.2, 0.09, 0, 0.86, 0.37, 0.2),
      p(0.62, 0.22, 0.17, 0.08, 0, 1.24, 0.42, 0.2), p(0.72, 0.12, 0.3, 0.05, 0, 0.36, -0.5, -0.35),
    ]);
    const corpo = juntar([
      p(0.17, 0.56, 0.8, 0.05, -0.49, 0.38, 0.02), p(0.17, 0.56, 0.8, 0.05, 0.49, 0.38, 0.02), p(0.7, 0.3, 0.5, 0.03, 0, 0.18, 0.05),
    ]);
    const fio = juntar([p(0.03, 0.02, 0.7, 0, -0.49, 0.67, 0.02), p(0.03, 0.02, 0.7, 0, 0.49, 0.67, 0.02)]);
    this.instancias([[couro, padrao({ color: "#3a4f86", roughness: 0.5 })], [corpo, padrao({ color: "#171b26", roughness: 0.6 })],
      [fio, this.neon]], this.matrizesDosAssentos());
    colisoresDasFileiras(this, 0.6);
  }

  painelLuzes() {
    const g = this.lugar(this.tema.brinquedo);
    this.malha(caixa(0.9, 1, 0.4, 0.05), padrao({ color: "#2a3348" }), 0, 0.5, 0, g);
    const tampa = this.malha(caixa(0.84, 0.05, 0.42, 0.02), padrao({ color: "#151a26" }), 0, 1.04, 0.02, g);
    tampa.rotation.x = 0.3;
    ["#ff4d6d", "#ffd24d", "#4dffa6", "#4dc3ff"].forEach((c, i) =>
      this.malha(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 20), basico({ color: c }), -0.27 + i * 0.18, 1.09, 0.03, g));
    this.colisorGirado(...this.tema.brinquedo.movel, 0.45, 0.2, this.tema.brinquedo.giro);
  }

  lasers() {
    this.show = -99;
    this.raios = new THREE.Group();
    this.cena.add(this.raios);
    const geo = new THREE.CylinderGeometry(0.025, 0.05, 26, 6, 1, true);
    geo.translate(0, -13, 0);
    for (let i = 0; i < 16; i++) {
      const cor = new THREE.Color().setHSL(i / 16, 1, 0.6);
      const r = this.malha(geo, aditivo({ color: cor, opacity: 0 }), i % 2 ? 11 : -11, ALT - 0.8, -11 + Math.floor(i / 2) * 2.6, this.raios);
      r.userData.lado = i % 2 ? -1 : 1;
    }
  }

  brincar() {
    this.show = this.agora;
    return "laser";
  }

  animar(dt, tempo, sessao) {
    const l = 1 - sessao;
    this.agora = tempo;
    this.ambiente.intensity = 0.45 + l * 1.9;
    this.gerais.forEach((g) => (g.intensity = l * 55));
    this.refletores.material.opacity = 0.05 + l * 0.85;
    const t = tempo - this.show, ativo = t < 9 ? Math.min(1, t * 3, (9 - t) * 1.5) : 0;
    if (ativo) this.neon.color.setHSL((tempo * 0.35) % 1, 0.9, 0.55);
    else this.neon.color.setRGB(0.12, 0.5, 1).multiplyScalar(0.35 + l * (0.65 + 0.15 * Math.sin(tempo * 1.4)));
    this.matLed.color.setRGB(0.1, 0.42, 1).multiplyScalar(0.6 + 0.3 * l);
    this.raios.visible = ativo > 0;
    if (ativo) this.raios.children.forEach((r, i) => {
      r.material.opacity = ativo * 0.75;
      r.rotation.z = r.userData.lado * (0.55 + 0.45 * Math.sin(tempo * 1.7 + i * 0.4));
      r.rotation.x = 0.6 * Math.sin(tempo * 1.1 + i);
    });
  }
}
