// Cinema clássico: cortina vermelha, arandelas de latão e céu de estrelas no teto.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import * as T from "../texturas.js";
import { CenarioBase, LATAO, aditivo, basico, caixa, colisoresDasFileiras, degrausRetos, padrao } from "./base.js";

const ML = 8, zTela = -11, zFundo = 11, ALT = 8.6, TOPO = 1.9;

export default class Cinema extends CenarioBase {
  construir() {
    this.construirSala();
    this.matLed = basico({ color: "#ffb45e" });
    degrausRetos(this, {
      matPiso: padrao({ map: T.carpete(), roughness: 1 }),
      matEspelho: padrao({ color: "#1d0c12", roughness: 1 }),
      matLed: this.matLed, escala: 0.62, leds: [[0, 1.4], [-6.85, 1.7], [6.85, 1.7]],
    });
    this.construirPoltronas();
    this.criarTela({ cartaz: { titulo: "Cine Pipoca" } });
    const { largura, altura, y, z } = this.tema.tela;
    this.malha(caixa(largura + 0.3, altura + 0.3, 0.1), padrao({ color: "#050506", roughness: 1 }), 0, y, z - 0.08);
    // Palquinho sob a tela.
    this.malha(caixa(ML * 2 - 0.4, 0.5, 1.6, 0.05), padrao({ color: "#2a1a12", roughness: 0.5 }), 0, 0.25, zTela + 0.8);
    this.colisores.push([-ML, ML, zTela, zTela + 1.6]);
    this.construirCortinas();
    this.construirLuzes();
    this.criarComputador();
    this.criarPipoqueira();
    this.construirDecoracao();
    this.construirGongo();
  }

  construirSala() {
    const comp = zFundo - zTela;
    const textura = T.parede();
    const matParede = new THREE.MeshStandardMaterial({ map: textura, roughness: 0.9 });
    const lateral = new THREE.PlaneGeometry(comp, ALT);
    lateral.attributes.uv.array.forEach((v, i, arr) => { if (i % 2 === 0) arr[i] = v * 5; });
    const esq = this.malha(lateral, matParede, -ML, ALT / 2, 0);
    esq.rotation.y = Math.PI / 2;
    const dir = this.malha(lateral, matParede, ML, ALT / 2, 0);
    dir.rotation.y = -Math.PI / 2;
    const fundo = new THREE.PlaneGeometry(ML * 2, ALT);
    fundo.attributes.uv.array.forEach((v, i, arr) => { if (i % 2 === 0) arr[i] = v * 4; });
    this.malha(fundo, matParede, 0, ALT / 2, zFundo).rotation.y = Math.PI;
    this.malha(new THREE.PlaneGeometry(ML * 2, ALT),
      new THREE.MeshStandardMaterial({ color: "#0d1013", roughness: 1 }), 0, ALT / 2, zTela);

    const teto = this.malha(new THREE.PlaneGeometry(ML * 2, comp),
      new THREE.MeshStandardMaterial({ color: "#0c1622", roughness: 1 }), 0, ALT, 0);
    teto.rotation.x = Math.PI / 2;

    // Céu de estrelas no teto, em dois grupos que piscam alternados.
    this.estrelas = [0, 1].map(() => {
      const pos = [];
      for (let i = 0; i < 170; i++) {
        pos.push((Math.random() * 2 - 1) * (ML - 0.3), ALT - 0.04, zTela + 1 + Math.random() * (comp - 2));
      }
      const geo = new THREE.BufferGeometry();
      geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
      const pontos = new THREE.Points(geo, new THREE.PointsMaterial({
        map: this.halo, color: "#ffe9c0", size: 0.13, transparent: true, depthWrite: false,
        blending: THREE.AdditiveBlending,
      }));
      this.cena.add(pontos);
      return pontos;
    });
  }

  construirPoltronas() {
    const peca = (l, a, p, r, x, y, z, rx = 0) => {
      const g = new RoundedBoxGeometry(l, a, p, 3, r);
      g.rotateX(rx);
      g.translate(x, y, z);
      return g;
    };
    const tecido = mergeGeometries([
      peca(0.66, 0.2, 0.62, 0.08, 0, 0.44, -0.02, 0.05),
      peca(0.68, 0.74, 0.17, 0.08, 0, 0.84, 0.33, 0.14),
      peca(0.5, 0.2, 0.15, 0.07, 0, 1.17, 0.36, 0.14),
    ]);
    const estrutura = mergeGeometries([
      peca(0.11, 0.52, 0.6, 0.03, -0.42, 0.36, 0.02),
      peca(0.11, 0.52, 0.6, 0.03, 0.42, 0.36, 0.02),
      peca(0.56, 0.3, 0.4, 0.03, 0, 0.18, 0.05),
    ]);
    const bracos = mergeGeometries([
      peca(0.13, 0.06, 0.62, 0.03, -0.42, 0.65, 0),
      peca(0.13, 0.06, 0.62, 0.03, 0.42, 0.65, 0),
    ]);
    const m = new THREE.Matrix4();
    for (const [geo, mat] of [
      [tecido, new THREE.MeshStandardMaterial({ color: "#a3182b", roughness: 0.85 })],
      [estrutura, new THREE.MeshStandardMaterial({ color: "#15161b", roughness: 0.6 })],
      [bracos, new THREE.MeshStandardMaterial({ color: "#6b4424", roughness: 0.4 })],
    ]) {
      const inst = new THREE.InstancedMesh(geo, mat, this.tema.assentos.length);
      this.tema.assentos.forEach((a, i) => inst.setMatrixAt(i, m.makeTranslation(a.x, a.y, a.z)));
      this.cena.add(inst);
    }
    colisoresDasFileiras(this, 0.48);
  }

  construirCortinas() {
    const mat = new THREE.MeshStandardMaterial({ color: "#7d1220", roughness: 0.75, side: THREE.DoubleSide });
    const cortina = (largura, altura, ondas) => {
      const g = new THREE.PlaneGeometry(largura, altura, ondas * 8, 1);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) / largura) * ondas * Math.PI * 2) * 0.13);
      g.computeVertexNormals();
      return g;
    };
    this.cortinas = [-1, 1].map((lado) => {
      const grupo = new THREE.Group();
      grupo.position.set(lado * ML, 4.3, zTela + 0.75);
      const geo = cortina(4.2, 7.9, 9);
      geo.translate(-lado * 2.1, 0, 0);
      grupo.add(new THREE.Mesh(geo, mat));
      this.cena.add(grupo);
      return grupo;
    });
    const bando = this.malha(cortina(ML * 2, 1, 26), mat, 0, ALT - 0.4, zTela + 1);
    bando.scale.z = 0.8;
    this.malha(new THREE.BoxGeometry(ML * 2, 0.08, 0.08),
      new THREE.MeshStandardMaterial({ color: "#c79a4b", metalness: 0.7, roughness: 0.35 }), 0, ALT - 0.92, zTela + 1.15);
  }

  construirLuzes() {
    this.ambiente.color.set("#ffe3c0");
    this.ambiente.groundColor.set("#3b2430");
    this.gerais = [[0, 7.4, -1], [0, 7.4, 7]].map(([x, y, z]) => {
      const l = new THREE.PointLight("#ffcb8c", 1, 0, 1.6);
      l.position.set(x, y, z);
      this.cena.add(l);
      return l;
    });
    const facho = T.facho();
    this.matFacho = aditivo({ map: facho });
    const latao = padrao(LATAO);
    this.matLampada = basico({ color: "#ffd59a" });
    for (const lado of [-1, 1]) {
      for (const z of [-7.4, -3, 1.4, 5.8, 10]) {
        const y = this.tema.piso(0, z) * 0.6 + 3.5;
        const f = this.malha(new THREE.PlaneGeometry(1.7, 5), this.matFacho, lado * (ML - 0.03), y, z);
        f.rotation.y = (-lado * Math.PI) / 2;
        this.bloco(caixa(0.16, 0.5, 0.26, 0.05), latao, lado * (ML - 0.09), y, z);
        this.bloco(caixa(0.1, 0.56, 0.16), this.matLampada, lado * (ML - 0.09), y, z);
      }
    }
    // Janelinha da cabine de projeção.
    this.malha(caixa(1.5, 0.8, 0.1), padrao(LATAO), 0, 6.7, zFundo - 0.04);
    this.malha(new THREE.PlaneGeometry(1.3, 0.6), basico({ color: "#07090c" }), 0, 6.7, zFundo - 0.1).rotation.y = Math.PI;
    this.criarFeixe([0, 6.7, zFundo - 0.12]);
  }

  construirDecoracao() {
    const moldura = new THREE.MeshStandardMaterial({ color: "#c79a4b", metalness: 0.6, roughness: 0.35 });
    [-4.9, 3.2, 5.4].forEach((x, i) => {
      this.malha(new THREE.BoxGeometry(1.5, 2.12, 0.06), moldura, x, TOPO + 1.95, zFundo - 0.03);
      this.malha(new THREE.PlaneGeometry(1.36, 1.98),
        new THREE.MeshStandardMaterial({ map: T.poster(i), roughness: 0.6, emissive: "#ffffff", emissiveMap: T.poster(i), emissiveIntensity: 0.12 }),
        x, TOPO + 1.95, zFundo - 0.065).rotation.y = Math.PI;
    });
    // Porta dupla
    const porta = new THREE.MeshStandardMaterial({ color: "#5c1a22", roughness: 0.6 });
    for (const x of [-0.72, 0.72]) {
      this.malha(new RoundedBoxGeometry(1.4, 2.6, 0.08, 2, 0.03), porta, x, TOPO + 1.3, zFundo - 0.05);
      const visor = this.malha(new THREE.CircleGeometry(0.2, 28),
        new THREE.MeshBasicMaterial({ color: "#6d5a3c" }), x, TOPO + 1.8, zFundo - 0.1);
      visor.rotation.y = Math.PI;
      this.malha(new THREE.TorusGeometry(0.2, 0.025, 8, 28), moldura, x, TOPO + 1.8, zFundo - 0.1);
      this.malha(new THREE.CylinderGeometry(0.022, 0.022, 0.6), moldura, x * 0.3, TOPO + 1.1, zFundo - 0.14);
    }
    this.malha(new THREE.PlaneGeometry(0.95, 0.36), new THREE.MeshBasicMaterial({ map: T.placaSaida() }),
      0, TOPO + 2.95, zFundo - 0.06).rotation.y = Math.PI;
  }

  construirGongo() {
    const g = this.lugar(this.tema.brinquedo);
    const madeira = padrao({ color: "#4a2416", roughness: 0.5 });
    for (const x of [-0.6, 0.6]) this.malha(caixa(0.09, 1.9, 0.09, 0.02), madeira, x, 0.95, 0, g);
    this.malha(caixa(1.5, 0.1, 0.12, 0.03), madeira, 0, 1.9, 0, g);
    this.gongo = new THREE.Group();
    this.gongo.position.y = 1.85;
    g.add(this.gongo);
    const disco = this.malha(new THREE.CylinderGeometry(0.46, 0.46, 0.05, 40), padrao({ ...LATAO, color: "#d9a441" }), 0, -0.68, 0, this.gongo);
    disco.rotation.x = Math.PI / 2;
    this.malha(new THREE.SphereGeometry(0.13, 20, 12), padrao({ ...LATAO, color: "#f0c86a" }), 0, -0.68, 0.02, this.gongo).scale.z = 0.5;
    this.colisorGirado(...this.tema.brinquedo.movel, 0.7, 0.12, this.tema.brinquedo.giro);
    this.batida = -99;
  }

  brincar() {
    this.batida = this.agora;
    return "gongo";
  }

  animar(dt, tempo, sessao) {
    const l = 1 - sessao;
    this.agora = tempo;
    this.ambiente.intensity = 0.34 + l * 1.75;
    this.gerais.forEach((g) => (g.intensity = l * 40));
    this.matFacho.opacity = 0.1 + l * 0.75;
    this.matLampada.color.setRGB(1, 0.78, 0.5).multiplyScalar(0.25 + l * 0.9);
    this.matLed.color.setRGB(1, 0.42, 0.1).multiplyScalar(0.55 + sessao * 0.35);
    this.estrelas.forEach((e, i) => (e.material.opacity = 0.55 + 0.35 * Math.sin(tempo * 0.9 + i * Math.PI)));
    // Cortinas: entreabertas na espera, recolhidas na sessão.
    this.cortinas.forEach((c) => (c.scale.x = 0.24 + l * 0.2));
    const t = tempo - this.batida;
    this.gongo.rotation.x = t < 5 ? Math.sin(t * 9) * 0.35 * Math.exp(-t) : 0;
  }
}
