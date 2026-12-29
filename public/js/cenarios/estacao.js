// Estação espacial: mirante em arco, janelas para um planeta e gravidade desligável.
import * as THREE from "three";
import * as T from "../texturas.js";
import { ESTACAO } from "../temas.js";
import { CenarioBase, aditivo, basico, caixa, juntar, padrao } from "./base.js";

const ML = 12, FRENTE = -14, FUNDO = 12, ALT = 11, TOPO = 1.35;
const SEM_GRAVIDADE = 12; // segundos

export default class Estacao extends CenarioBase {
  construir() {
    this.corEspera.set("#8fe6ff");
    this.espaco();
    this.pisoEmArcos();
    this.casco();
    this.criarTela({
      luz: 190, espera: 40, angulo: 1.35,
      cartaz: {
        titulo: "ESTAÇÃO ÓRBITA", chamada: "Aguardando transmissão da Terra", fundo: ["#143a5e", "#04070f"],
        detalhe: "#6ff0e0", claro: "#eafcff", raios: false, fonte: "system-ui, sans-serif",
        enfeite: (g, l, a) => {
          for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(255,255,255,${0.15 + (i % 7) / 9})`; g.fillRect(Math.random() * l, Math.random() * a, 3, 3); }
          g.strokeStyle = "rgba(111,240,224,.22)"; g.lineWidth = 3;
          for (const r of [200, 290, 390]) { g.beginPath(); g.ellipse(l / 2, a * 0.42, r * 1.7, r * 0.55, -0.12, 0, 7); g.stroke(); }
        },
      },
    });
    this.capsulas();
    this.criarComputador({ tampo: "#dfe8f0", corpo: "#39465a", luminaria: false, luz: "#7fe8ff", facho: "#6ff0e0" });
    this.criarPipoqueira("#e8703a");
    this.alavanca();
    this.holograma();
    this.robozinho();

    this.ambiente.color.set("#d3ecff");
    this.ambiente.groundColor.set("#33405c");
    this.gerais = [[0, 9.4, -3], [0, 9.4, 7]].map((p) => {
      const l = new THREE.PointLight("#d8f0ff", 1, 0, 1.5);
      l.position.set(...p);
      this.cena.add(l);
      return l;
    });
    this.semGravidade = -99;
    this.leveza = 0;
  }

  espaco() {
    this.fora = new THREE.Group();
    this.cena.add(this.fora);
    const n = this.leve ? 500 : 1300;
    const estrelas = this.pontos(Array.from({ length: n }, () => {
      const v = new THREE.Vector3().randomDirection().multiplyScalar(56);
      return v.toArray();
    }), { tamanho: 0.6, cor: "#eaf2ff" });
    this.fora.add(estrelas);
    this.matPlaneta = new THREE.ShaderMaterial({
      uniforms: { t: { value: 0 } },
      vertexShader: "varying vec3 n, p, w; void main(){ p = position; w = (modelMatrix * vec4(position,1.)).xyz; n = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
      fragmentShader: `uniform float t; varying vec3 n, p, w;
        float r(vec3 q){ return sin(q.x*1.7+sin(q.y*2.3+q.z)) * sin(q.y*1.9+sin(q.z*2.1+q.x)) * sin(q.z*1.6+q.y*.7); }
        void main(){
          vec3 q = p * .22; float s = sin(t*.02), c = cos(t*.02); q.xz = mat2(c,-s,s,c) * q.xz;
          float f = r(q) + r(q*2.3)*.5 + r(q*5.)*.25;
          vec3 mar = vec3(.03,.2,.42), terra = mix(vec3(.12,.42,.3), vec3(.66,.5,.32), smoothstep(.1,.6,f));
          vec3 cor = mix(mar, terra, smoothstep(.02,.1,f));
          float nuvem = smoothstep(.25,.6, r(q*1.6+vec3(t*.015,4.,1.)) + r(q*4.2)*.4);
          cor = mix(cor, vec3(1.), nuvem*.75);
          float luz = max(dot(n, normalize(vec3(.55,.45,.7))), 0.);
          cor *= .06 + luz*1.15;
          float borda = pow(1. - abs(dot(n, normalize(cameraPosition - w))), 2.5);
          cor += vec3(.25,.6,1.) * borda * (.25 + luz);
          gl_FragColor = vec4(cor, 1.);
          #include <colorspace_fragment>
        }`,
    });
    this.planeta = this.malha(new THREE.SphereGeometry(16, 48, 32), this.matPlaneta, -40, -1, -6, this.fora);
    this.lua = this.malha(new THREE.SphereGeometry(3.6, 32, 20), padrao({ color: "#c9c2b6", emissive: "#4a4744", flatShading: true }), 39, 9, -4, this.fora);
    const anel = this.malha(new THREE.RingGeometry(5, 7.6, 64), basico({ color: "#d9b98a", side: THREE.DoubleSide, transparent: true, opacity: 0.55 }), 39, 9, -4, this.fora);
    anel.rotation.set(1.2, 0.4, 0);
  }

  /** Faixa de chão entre dois raios, recortada pelas paredes laterais. */
  faixa(mat, borda0, borda1, y) {
    const n = 40, pos = [], uv = [], idx = [];
    for (let i = 0; i <= n; i++) {
      const u = (i / n) * 2 - 1;
      for (const b of [borda0(u), borda1(u)]) { pos.push(b[0], y, b[1]); uv.push(b[0] * 0.3, b[1] * 0.3); }
      if (i) { const k = i * 2; idx.push(k - 2, k - 1, k, k, k - 1, k + 1); }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    mat.side = THREE.DoubleSide;
    this.malha(g, mat);
  }

  pisoEmArcos() {
    const mat = padrao({ map: T.metal(), roughness: 0.55, metalness: 0.2 });
    const espelho = padrao({ color: "#2c3648", side: THREE.DoubleSide });
    this.matLed = basico({ color: "#58e8ff" });
    const arco = (r) => (u) => {
      const a = u * Math.asin(Math.min(1, ML / r));
      return [r * Math.sin(a), ESTACAO.foco + r * Math.cos(a)];
    };
    const linha = (z) => (u) => [u * ML, z];
    const bordas = [linha(FRENTE), ...ESTACAO.raios.map((r) => (r < ML ? null : arco(r))), linha(FUNDO)];
    // O primeiro arco é menor que a largura da sala: abre até as paredes na horizontal.
    const r0 = ESTACAO.raios[0];
    bordas[1] = (u) => { const a = u * Math.PI / 2; return [Math.sin(a) * r0, ESTACAO.foco + Math.cos(a) * r0]; };
    for (let i = 0; i < 4; i++) this.faixa(mat, bordas[i], bordas[i + 1], i * ESTACAO.alt);
    for (const s of [-1, 1]) this.chao(...(s < 0 ? [-ML, -r0] : [r0, ML]), FRENTE, FRENTE + 5, 0.45, mat, 0.3);
    ESTACAO.raios.forEach((r, i) => {
      const abre = Math.asin(Math.min(1, ML / r)), y = i * ESTACAO.alt;
      const g = new THREE.CylinderGeometry(r, r, ESTACAO.alt, 64, 1, true, -abre, abre * 2);
      this.bloco(g, espelho, 0, y + ESTACAO.alt / 2, ESTACAO.foco);
      const led = new THREE.CylinderGeometry(r - 0.01, r - 0.01, 0.05, 64, 1, true, -abre, abre * 2);
      this.bloco(led, this.matLed, 0, y + ESTACAO.alt - 0.03, ESTACAO.foco);
    });
    this.matLed.side = THREE.DoubleSide;
  }

  casco() {
    const claro = padrao({ color: "#c3cedb", roughness: 0.5 }), medio = padrao({ color: "#7f8ea3", roughness: 0.6 }), escuro = padrao({ color: "#2b3547", roughness: 0.8 });
    this.tiras = basico({ color: "#58e8ff" });
    const comp = FUNDO - FRENTE, mz = (FRENTE + FUNDO) / 2;
    for (const s of [-1, 1]) {
      // Parapeito, janelão e parte de cima.
      this.bloco(caixa(0.5, 2.3, comp), claro, s * (ML + 0.2), 1.15, mz);
      this.bloco(caixa(0.5, 2.6, comp), claro, s * (ML + 0.2), ALT - 1.3, mz);
      this.bloco(caixa(0.06, 0.09, comp), this.tiras, s * (ML - 0.06), 2.2, mz);
      this.bloco(caixa(0.06, 0.09, comp), this.tiras, s * (ML - 0.06), ALT - 2.5, mz);
      for (let z = FRENTE + 1; z <= FUNDO; z += 5) this.bloco(caixa(0.7, ALT, 0.5, 0.08), medio, s * (ML + 0.05), ALT / 2, z);
    }
    // Teto abobadado em segmentos
    for (let i = 0; i < 6; i++) {
      const a0 = (i / 6) * Math.PI, a1 = ((i + 1) / 6) * Math.PI, am = (a0 + a1) / 2;
      const [cx, cy] = [Math.cos(am) * ML * 0.98, ALT - 0.4 + Math.sin(am) * 1.9];
      const l = Math.hypot(Math.cos(a0) * ML - Math.cos(a1) * ML, (Math.sin(a0) - Math.sin(a1)) * 1.9) + 0.25;
      this.bloco(caixa(l, 0.2, comp), escuro, cx, cy, mz, { rz: Math.atan2((Math.sin(a1) - Math.sin(a0)) * 1.9, (Math.cos(a1) - Math.cos(a0)) * ML) });
    }
    for (const x of [-5, 0, 5]) this.bloco(caixa(0.35, 0.1, comp - 4), this.tiras, x, ALT + 0.9, mz);
    // Frente e fundo
    this.bloco(caixa(ML * 2 + 1, ALT + 3, 0.4), escuro, 0, ALT / 2 + 1, FRENTE - 0.5);
    this.bloco(caixa(ML * 2 + 1, ALT + 3, 0.4), claro, 0, ALT / 2 + 1, FUNDO + 0.2);
    for (const x of [-8.6, -5.2, 7]) {
      this.bloco(caixa(2.6, 3.2, 0.1, 0.05), medio, x, TOPO + 1.9, FUNDO - 0.02);
      for (let k = 0; k < 4; k++) this.bloco(caixa(2, 0.05, 0.04), this.tiras, x, TOPO + 0.9 + k * 0.6, FUNDO - 0.09);
    }
    this.malha(new THREE.PlaneGeometry(7.4, 1.5), basico({ map: T.neon(["MIRANTE ÓRBITA"], ["#58e8ff"], 1024, 210), transparent: true }), 0, 6.4, FUNDO - 0.1).rotation.y = Math.PI;
    this.malha(caixa(8.4, 1.8, 0.1, 0.05), escuro, 0, 6.4, FUNDO - 0.02);
    // Comporta redonda
    const comporta = new THREE.CylinderGeometry(1.5, 1.5, 0.14, 40).rotateX(Math.PI / 2);
    this.bloco(comporta, medio, 0, TOPO + 1.5, FUNDO - 0.05);
    this.bloco(new THREE.TorusGeometry(1.5, 0.12, 12, 48), padrao({ color: "#e8703a" }), 0, TOPO + 1.5, FUNDO - 0.1);
    this.bloco(caixa(0.05, 2.9, 0.05), escuro, 0, TOPO + 1.5, FUNDO - 0.13);
  }

  capsulas() {
    // Casca de ovo com a abertura voltada para a frente e um pouco para baixo.
    const casca = new THREE.SphereGeometry(0.62, 32, 16, 0, Math.PI * 2, 0, 1.8).rotateX(1.15).scale(1, 1.3, 1).translate(0, 0.9, 0.05);
    const almofada = juntar([caixa(0.8, 0.2, 0.66, 0.08).translate(0, 0.46, 0), caixa(0.72, 0.7, 0.16, 0.07).rotateX(0.12).translate(0, 0.85, 0.36)]);
    const pe = juntar([new THREE.CylinderGeometry(0.09, 0.12, 0.36, 16).translate(0, 0.2, 0), new THREE.CylinderGeometry(0.42, 0.46, 0.06, 28).translate(0, 0.03, 0)]);
    this.instancias([[casca, padrao({ color: "#f0f4f8", roughness: 0.3, side: THREE.DoubleSide })], [almofada, padrao({ color: "#e8703a", roughness: 0.8 })],
      [pe, padrao({ color: "#5b6a80", metalness: 0.4, roughness: 0.4 })]], this.matrizesDosAssentos());
    for (const a of this.tema.assentos) this.colisores.push([a.x - 0.42, a.x + 0.42, a.z - 0.32, a.z + 0.42]);
  }

  alavanca() {
    const g = this.lugar(this.tema.brinquedo);
    this.malha(caixa(0.8, 1, 0.4, 0.06), padrao({ color: "#39465a" }), 0, 0.5, 0, g);
    this.malha(caixa(0.7, 0.12, 0.44, 0.03), padrao({ color: "#e8c23a" }), 0, 1.02, 0, g);
    this.braco = new THREE.Group();
    this.braco.position.set(0, 1.05, 0.05);
    g.add(this.braco);
    this.malha(new THREE.CylinderGeometry(0.03, 0.03, 0.5), padrao({ color: "#dfe8f0" }), 0, 0.25, 0, this.braco);
    this.malha(new THREE.SphereGeometry(0.09, 18, 14), padrao({ color: "#ff4d4d", emissive: "#ff2020", emissiveIntensity: 0.4 }), 0, 0.52, 0, this.braco);
    this.malha(new THREE.PlaneGeometry(1.5, 0.45), basico({ map: T.neon(["GRAVIDADE"], ["#ffcf4d"], 1024, 300), transparent: true }), 0, 1.95, -0.1, g);
    this.colisorGirado(...this.tema.brinquedo.movel, 0.42, 0.22, this.tema.brinquedo.giro);
  }

  holograma() {
    this.holo = new THREE.Group();
    this.holo.position.set(-4.4, TOPO + 1.7, 8.2);
    this.cena.add(this.holo);
    const fio = aditivo({ color: "#58e8ff", wireframe: true, opacity: 0.35 });
    this.malha(new THREE.IcosahedronGeometry(0.55, 2), fio, 0, 0, 0, this.holo);
    this.orbitas = [0.85, 1.1].map((r, i) => {
      const o = new THREE.Group();
      this.holo.add(o);
      const aro = this.malha(new THREE.TorusGeometry(r, 0.008, 6, 60), aditivo({ color: "#58e8ff", opacity: 0.6 }), 0, 0, 0, o);
      aro.rotation.x = Math.PI / 2;
      this.malha(new THREE.SphereGeometry(0.07, 14, 10), basico({ color: i ? "#ffb45e" : "#ff7a9c" }), r, 0, 0, o);
      o.rotation.z = 0.35 - i * 0.6;
      return o;
    });
    this.malha(new THREE.CylinderGeometry(0.5, 0.62, 0.5, 28), padrao({ color: "#39465a" }), 0, -1.45, 0, this.holo);
    this.malha(new THREE.CylinderGeometry(0.6, 0.4, 0.9, 28, 1, true), aditivo({ map: T.coluna(), color: "#58e8ff", opacity: 0.35, side: THREE.DoubleSide }), 0, -0.75, 0, this.holo);
    this.colisores.push([-5, -3.8, 7.6, 8.8]);
  }

  robozinho() {
    this.robo = new THREE.Group();
    this.cena.add(this.robo);
    this.malha(new THREE.SphereGeometry(0.26, 24, 18), padrao({ color: "#f0f4f8", roughness: 0.3 }), 0, 0, 0, this.robo);
    this.malha(new THREE.SphereGeometry(0.2, 20, 14), padrao({ color: "#10141c", roughness: 0.15 }), 0, 0.02, 0.1, this.robo).scale.set(1, 0.7, 0.9);
    for (const x of [-0.07, 0.07]) this.malha(new THREE.SphereGeometry(0.035, 10, 8), basico({ color: "#6ff0e0" }), x, 0.04, 0.27, this.robo);
    this.malha(new THREE.TorusGeometry(0.31, 0.03, 8, 28), padrao({ color: "#e8703a" }), 0, 0, 0, this.robo).rotation.x = Math.PI / 2;
  }

  brincar() {
    this.semGravidade = this.agora;
    return "gravidade";
  }

  flutuar(tempo, x, z, n) {
    return this.leveza ? this.leveza * (0.95 + 0.45 * Math.sin(tempo * 0.8 + n * 2.1)) : 0;
  }

  animar(dt, tempo, sessao) {
    const l = 1 - sessao;
    this.agora = tempo;
    this.ambiente.intensity = 0.6 + l * 1.3;
    this.gerais.forEach((g) => (g.intensity = l * 34));
    this.tiras.color.setRGB(0.3, 0.9, 1).multiplyScalar(0.3 + l * 0.7);
    this.matLed.color.setRGB(0.25, 0.85, 1).multiplyScalar(0.5 + l * 0.4);
    this.matPlaneta.uniforms.t.value = tempo;
    this.fora.rotation.y = Math.sin(tempo * 0.02) * 0.06;
    this.lua.rotation.y = tempo * 0.03;
    this.holo.children[0].rotation.y = tempo * 0.4;
    this.orbitas.forEach((o, i) => (o.rotation.y = tempo * (0.9 - i * 0.35)));
    const solto = tempo - this.semGravidade < SEM_GRAVIDADE;
    this.leveza = THREE.MathUtils.damp(this.leveza, solto ? 1 : 0, 1.6, dt);
    if (!solto && this.leveza < 0.01) this.leveza = 0;
    this.gravidade = 2.4 - this.leveza * 2.2;
    this.braco.rotation.x = THREE.MathUtils.damp(this.braco.rotation.x, solto ? 0.7 : -0.7, 8, dt);
    // O robozinho passeia pelo fundo da sala.
    const a = tempo * 0.16;
    this.robo.position.set(Math.sin(a) * 9, TOPO + 2.9 + Math.sin(tempo * 1.4) * 0.18, 6.6 + Math.sin(a * 2) * 2.2);
    this.robo.rotation.y = Math.atan2(Math.cos(a) * 9, Math.cos(a * 2) * 4.4);
  }
}
