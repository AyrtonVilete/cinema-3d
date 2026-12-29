// Festa na piscina: fim de tarde, telão de LED, boias, palmeiras e varal de luzes.
import * as THREE from "three";
import * as T from "../texturas.js";
import { PISCINA as P, balanco } from "../temas.js";
import { CenarioBase, Particulas, aditivo, basico, caixa, padrao } from "./base.js";

const AGUA = -0.3;
const FESTA = ["#ff4d8d", "#ffd24d", "#4dffc3", "#4db8ff", "#b86bff", "#ff8a3d"];

export default class FestaNaPiscina extends CenarioBase {
  construir() {
    this.corEspera.set("#ff9ad0");
    this.ceu("#1b1650", "#7a3a8c", "#ff8f5e");
    this.estrelas = this.estrelasNoCeu(this.leve ? 160 : 360, 52, 0.3);
    const cidade = this.malha(new THREE.CylinderGeometry(50, 50, 13, 48, 1, true),
      basico({ map: T.horizonte("cidade", "#2a1a45"), transparent: true, side: THREE.BackSide, fog: false }), 0, 5, 0);
    cidade.material.map.wrapS = THREE.RepeatWrapping;
    cidade.material.map.repeat.x = 3;

    this.deque();
    this.agua();
    this.telao();
    this.mobilia();
    this.vegetacao();
    this.varal();
    this.holofotes();
    this.criarComputador({ tampo: "#f4f0ff", corpo: "#3a1f66", luminaria: false, luz: "#ff7ad0", facho: "#ff7ad0" });
    this.cabineDj();
    this.criarPipoqueira("#e0457b");
    this.quiosque();
    this.canhao();

    this.ambiente.color.set("#ffc9e6");
    this.ambiente.groundColor.set("#5a4a86");
    this.geral = new THREE.PointLight("#ffb27a", 1, 0, 1.4);
    this.geral.position.set(0, 8, 8);
    this.luzAgua = new THREE.PointLight("#46e0ff", 1, 22, 1.5);
    this.luzAgua.position.set(0, 0.4, -2);
    this.cena.add(this.geral, this.luzAgua);
    this.confete = new Particulas(this.cena, new THREE.PlaneGeometry(0.1, 0.06), basico({ side: THREE.DoubleSide }), 320, { atrito: 1.3, quica: 0, cores: FESTA });
    this.gotas = new Particulas(this.cena, new THREE.SphereGeometry(0.045, 6, 5), basico({ color: "#c8f6ff", transparent: true, opacity: 0.8 }), 120, { quica: 0 });
  }

  deque() {
    const mat = padrao({ map: T.deque(), roughness: 0.8 });
    const { x0, x1, z0, z1 } = P;
    for (const [a, b, c, d] of [[-16, x0, -17, 15], [x1, 16, -17, 15], [x0, x1, -17, z0], [x0, x1, z1, 15]]) this.chao(a, b, c, d, 0, mat, 0.4);
    // Borda e paredes da piscina.
    const borda = padrao({ color: "#f4efe4", roughness: 0.6 });
    const [lx, lz, mz] = [x1 - x0, z1 - z0, (z0 + z1) / 2];
    for (const x of [x0, x1]) this.bloco(caixa(0.4, 0.1, lz + 0.4, 0.03), borda, x, 0.02, mz);
    for (const z of [z0, z1]) this.bloco(caixa(lx + 0.4, 0.1, 0.4, 0.03), borda, 0, 0.02, z);
    const azul = padrao({ map: T.azulejo(), roughness: 0.4, emissive: "#1a8fb0", emissiveIntensity: 0.55 });
    this.chao(x0, x1, z0, z1, -1.7, azul, 0.5);
    const parede = (l, x, z, ry) => {
      const g = new THREE.PlaneGeometry(l, 1.75);
      g.attributes.uv.array.forEach((v, i, arr) => (arr[i] = v * (i % 2 ? 0.87 : l * 0.5)));
      this.bloco(g, azul, x, -0.85, z, { ry });
    };
    parede(lz, x0, mz, Math.PI / 2);
    parede(lz, x1, mz, -Math.PI / 2);
    parede(lx, 0, z0, 0);
    parede(lx, 0, z1, Math.PI);
    // Escadinha
    const cromo = padrao({ color: "#dfe8ee", metalness: 0.8, roughness: 0.2 });
    for (const z of [3.6, 4.2]) {
      const arco = new THREE.TorusGeometry(0.35, 0.035, 8, 20, Math.PI);
      this.bloco(arco, cromo, x1 - 0.1, 0.35, z);
      for (const x of [x1 - 0.45, x1 + 0.25]) this.bloco(new THREE.CylinderGeometry(0.035, 0.035, 0.9), cromo, x, -0.1, z);
    }
  }

  agua() {
    this.matAgua = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { t: { value: 0 }, tela: { value: this.corTela }, brilho: { value: 0.3 } },
      vertexShader: "varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position,1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }",
      fragmentShader: `uniform float t, brilho; uniform vec3 tela; varying vec3 w;
        void main(){
          vec2 p = w.xz * 1.15; float c = 0.;
          for (int i = 0; i < 3; i++) { float k = float(i); p += vec2(sin(p.y*1.3 + t*.8 + k), cos(p.x*1.2 - t*.7 + k*2.)) * .55; c += 1. / (1. + 14. * abs(sin(p.x) * cos(p.y))); }
          c = pow(c / 3., 1.7);
          vec3 v = normalize(cameraPosition - w);
          float f = pow(1. - max(v.y, 0.), 3.);
          float faixa = exp(-abs(w.x) * .16) * smoothstep(6., -9., w.z);
          vec3 cor = mix(vec3(.04,.5,.66), vec3(.1,.78,.86), c) + c * vec3(.45,.6,.55);
          cor += tela * (f * .8 + c * .5) * faixa * brilho * 2.2 + vec3(.5,.25,.35) * f * .35;
          gl_FragColor = vec4(cor, .55 + f * .3 + c * .15);
          #include <colorspace_fragment>
        }`,
    });
    const m = this.malha(new THREE.PlaneGeometry(P.x1 - P.x0, P.z1 - P.z0), this.matAgua, 0, AGUA, (P.z0 + P.z1) / 2);
    m.rotation.x = -Math.PI / 2;
    m.renderOrder = 1;
  }

  telao() {
    this.criarTela({
      luz: 170, espera: 45, angulo: 1.3,
      cartaz: { titulo: "Pool Party", chamada: "A festa começa quando alguém transmitir a tela", fundo: ["#c23a8a", "#3b1470"], detalhe: "#ffe066", claro: "#fff4fb" },
    });
    const { largura, altura, y, z } = this.tema.tela;
    const metal = padrao({ color: "#2a2438", metalness: 0.5, roughness: 0.5 });
    this.bloco(caixa(largura + 0.6, altura + 0.6, 0.4), metal, 0, y, z - 0.26);
    for (const x of [-1, 1]) {
      const px = x * (largura / 2 + 0.8);
      for (const [a, b] of [[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]]) this.bloco(caixa(0.09, 13.6, 0.09), metal, px + a, 6.8, z - 0.2 + b);
      for (let i = 0; i < 13; i++) this.bloco(caixa(0.7, 0.06, 0.06), metal, px, 0.5 + i, z + 0.05, { rz: i % 2 ? 0.7 : -0.7 });
      // Caixas de som empilhadas
      for (let i = 0; i < 3; i++) {
        this.bloco(caixa(1.3, 1.1, 1, 0.05), metal, x * 11.6, 0.56 + i * 1.12, z + 0.9);
        const cone = new THREE.CylinderGeometry(0.4, 0.3, 0.08, 24);
        this.bloco(cone, padrao({ color: "#12101a" }), x * 11.6, 0.56 + i * 1.12, z + 1.41, { rx: Math.PI / 2 });
      }
      this.colisores.push([x * 11.6 - 0.7, x * 11.6 + 0.7, z, z + 1.5]);
    }
    this.bloco(caixa(largura + 2.2, 0.5, 0.6), metal, 0, 13.5, z - 0.2);
    this.moldura = basico({ color: "#ff4d8d" });
    for (const k of [-1, 1]) {
      this.bloco(caixa(largura + 0.6, 0.12, 0.1), this.moldura, 0, y + k * (altura / 2 + 0.26), z);
      this.bloco(caixa(0.12, altura + 0.6, 0.1), this.moldura, k * (largura / 2 + 0.26), y, z);
    }
  }

  mobilia() {
    // Boias: cada uma balança no próprio ritmo, junto com quem está nela.
    const mat = (color) => padrao({ color, roughness: 0.35 });
    const branco = mat("#ffffff"), rosa = mat("#ff7fb6"), escuro = mat("#241726");
    this.boias = this.tema.assentos.flatMap((a, i) => {
      if (!a.boia) return [];
      const g = new THREE.Group();
      g.position.set(a.x, AGUA, a.z);
      this.cena.add(g);
      const anel = (m) => {
        const t = this.malha(new THREE.TorusGeometry(0.62, 0.25, 14, 32), m, 0, 0.1, 0, g);
        t.rotation.x = Math.PI / 2;
        this.malha(new THREE.CylinderGeometry(0.5, 0.5, 0.04, 28), branco, 0, 0.05, 0, g);
      };
      if (a.tipo === "rosca") {
        anel(mat("#e9b06a"));
        const cobertura = this.malha(new THREE.TorusGeometry(0.62, 0.235, 12, 32), rosa, 0, 0.14, 0, g);
        cobertura.rotation.x = Math.PI / 2;
        for (let k = 0; k < 22; k++) {
          const an = k * 2.4, r = 0.62 + Math.sin(k * 5) * 0.12;
          this.malha(caixa(0.09, 0.03, 0.03), basico({ color: FESTA[k % 6] }), Math.cos(an) * r, 0.365, Math.sin(an) * r, g).rotation.y = an * 2;
        }
      } else if (a.tipo === "flamingo") {
        anel(rosa);
        const pescoco = new THREE.CatmullRomCurve3([[0, 0.2, -0.75], [0, 0.6, -1], [0, 1, -0.86], [0, 1.22, -0.98], [0, 1.12, -1.18]].map((p) => new THREE.Vector3(...p)));
        this.malha(new THREE.TubeGeometry(pescoco, 24, 0.12, 12), rosa, 0, 0, 0, g);
        this.malha(new THREE.SphereGeometry(0.17, 18, 14), rosa, 0, 1.16, -1.12, g);
        this.malha(new THREE.ConeGeometry(0.07, 0.24, 14), escuro, 0, 1.06, -1.32, g).rotation.x = -2.2;
        for (const x of [-0.13, 0.13]) this.malha(new THREE.SphereGeometry(0.03, 10, 8), escuro, x, 1.2, -1.2, g);
        this.malha(new THREE.ConeGeometry(0.16, 0.4, 14), rosa, 0, 0.4, 0.82, g).rotation.x = 0.8;
      } else if (a.tipo === "pizza") {
        this.malha(new THREE.CylinderGeometry(0.95, 0.95, 0.2, 36), mat("#f2c14e"), 0, 0.02, 0, g);
        const crosta = this.malha(new THREE.TorusGeometry(0.92, 0.14, 12, 40), mat("#c98037"), 0, 0.08, 0, g);
        crosta.rotation.x = Math.PI / 2;
        for (let k = 0; k < 9; k++) this.malha(new THREE.CylinderGeometry(0.14, 0.14, 0.03, 16), mat("#c23a2c"), Math.cos(k * 2.4) * 0.62, 0.13, Math.sin(k * 2.4) * 0.62, g);
      } else {
        for (let k = 0; k < 6; k++) this.malha(caixa(0.2, 0.2, 1.7, 0.09), k % 2 ? branco : mat("#33b6d8"), -0.5 + k * 0.2, 0.06, 0, g);
        this.malha(caixa(1.2, 0.2, 0.34, 0.09), mat("#ffd24d"), 0, 0.2, 0.72, g);
      }
      this.colisores.push([a.x - 0.5, a.x + 0.5, a.z - 0.5, a.z + 0.5]);
      return [{ g, i }];
    });

    // Espreguiçadeiras
    const madeira = padrao({ color: "#f7f1e6" }), pano = padrao({ color: "#ff6f61", roughness: 0.9 });
    for (const a of this.tema.assentos.filter((s) => s.tipo === "espreguicadeira")) {
      const em = new THREE.Matrix4().makeRotationY(a.yaw).setPosition(a.x, 0, a.z);
      this.bloco(caixa(0.8, 0.08, 1.5, 0.03), madeira, 0, 0.3, -0.25, { em });
      this.bloco(caixa(0.72, 0.1, 1.44, 0.04), pano, 0, 0.36, -0.25, { em });
      this.bloco(caixa(0.8, 0.08, 0.9, 0.03), madeira, 0, 0.62, 0.72, { em, rx: -0.85 });
      this.bloco(caixa(0.72, 0.1, 0.86, 0.04), pano, 0, 0.67, 0.68, { em, rx: -0.85 });
      for (const x of [-0.34, 0.34]) for (const z of [-0.85, 0.4]) this.bloco(caixa(0.06, 0.3, 0.06), madeira, x, 0.15, z, { em });
      this.colisorGirado(a.x, a.z, 0.4, 0.6, 0);
    }
    // Guarda-sóis
    const cores = ["#ffd24d", "#4dc3d8", "#ff6f61"].map((color) => padrao({ color, side: THREE.DoubleSide, roughness: 0.8 }));
    [[-11.4, -4.1], [-11.4, 1.5], [11.4, -4.1], [11.4, 1.5]].forEach(([x, z], i) => {
      this.bloco(new THREE.CylinderGeometry(0.04, 0.04, 2.7), madeira, x, 1.35, z);
      this.bloco(new THREE.ConeGeometry(1.5, 0.6, 10, 1, true), cores[i % 3], x, 2.75, z);
    });
    // Bolas de praia: a própria pessoa empurra ao nadar.
    this.bolas = [[-1.6, 3.4], [2.8, -6.9], [5.6, -1.4]].map(([x, z]) => {
      const m = this.malha(new THREE.SphereGeometry(0.3, 20, 14), padrao({ map: T.listras(6), roughness: 0.4 }), x, AGUA + 0.18, z);
      return { m, vx: 0, vz: 0 };
    });
  }

  vegetacao() {
    const tronco = padrao({ color: "#8a6242", roughness: 1 });
    const folha = padrao({ color: "#3f9a5c", side: THREE.DoubleSide, roughness: 0.8 });
    const lugares = [[-14.2, -9], [14.2, -9], [-15, -1], [15, -1], [-15, 6.4], [15, 6.4], [-6, 14.4], [6, 14.4]];
    lugares.forEach(([x, z], n) => {
      const h = 5.4 + (n % 3) * 0.8, giro = n * 1.9, topo = [Math.cos(giro) * 0.8, h, Math.sin(giro) * 0.8];
      const curva = new THREE.CatmullRomCurve3([[0, 0, 0], [topo[0] * 0.2, h * 0.5, topo[2] * 0.2], topo].map((p) => new THREE.Vector3(...p)));
      this.bloco(new THREE.TubeGeometry(curva, 10, 0.17, 7), tronco, x, 0, z);
      for (let k = 0; k < 9; k++) {
        const g = new THREE.PlaneGeometry(0.75, 2.9, 2, 6);
        g.translate(0, 1.45, 0);
        const p = g.attributes.position;
        for (let i = 0; i < p.count; i++) {
          const d = p.getY(i) / 2.9;
          p.setXYZ(i, p.getX(i) * Math.sin(Math.PI * Math.min(1, d * 0.85 + 0.12)), 0.75 * Math.sin(d * 2.6) - d * d * 1.5 - Math.abs(p.getX(i)) * 0.4, d * 2.6);
        }
        g.computeVertexNormals();
        this.bloco(g, folha, x + topo[0], h, z + topo[2], { ry: k * 0.7 + n });
      }
    });
    const cerca = padrao({ color: "#2f7a4b", roughness: 1 });
    for (const x of [-15.4, 15.4]) this.bloco(caixa(0.9, 1.5, 30, 0.2), cerca, x, 0.7, -0.5);
    this.bloco(caixa(31, 1.5, 0.9, 0.2), cerca, 0, 0.7, 14.2);
  }

  varal() {
    const lista = [], cores = [];
    const fio = [];
    for (const z of [-6, -1, 4, 9]) for (const [xa, xb] of [[-14, 0], [0, 14]]) {
      for (let i = 0; i <= 18; i++) {
        const t = i / 18, x = xa + (xb - xa) * t, y = 5.6 + (xa < 0 ? 1 - t : t) * 0.2 - Math.sin(Math.PI * t) * 0.9;
        lista.push([x, y - 0.06, z]);
        cores.push(FESTA[(i + Math.abs(z)) % 6]);
        if (i) fio.push(...fio.ultimo, x, y, z);
        fio.ultimo = [x, y, z];
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([...fio], 3));
    this.cena.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: "#2a1d3a" })));
    this.lampadas = this.pontos(lista, { cores, tamanho: 0.55 });
    this.miolo = this.pontos(lista, { cor: "#fff3d8", tamanho: 0.18 });
  }

  holofotes() {
    const geo = new THREE.CylinderGeometry(0.1, 1.7, 17, 24, 1, true);
    geo.translate(0, -8.5, 0);
    const mapa = T.coluna();
    mapa.flipY = false; // mais forte perto do holofote
    this.fachos = FESTA.slice(0, this.leve ? 2 : 5).map((color, i) =>
      this.malha(geo, aditivo({ map: mapa, color, side: THREE.DoubleSide, opacity: 0.2, fog: false }), -8 + i * 4, 13.2, -14.3));
  }

  cabineDj() {
    const g = this.lugar(this.tema.computador);
    this.malha(new THREE.PlaneGeometry(2.6, 0.9), basico({ map: T.neon(["Cabine do DJ"], ["#ff7ad0"], 1024, 340), transparent: true, side: THREE.DoubleSide }), 0, 3.7, -0.55, g);
    for (const x of [-1.35, 1.35]) this.malha(new THREE.CylinderGeometry(0.05, 0.05, 4), padrao({ color: "#3a1f66" }), x, 2, -0.55, g);
  }

  quiosque() {
    const g = this.lugar(this.tema.petisco);
    const palha = padrao({ color: "#d9b167", roughness: 1, side: THREE.DoubleSide });
    for (const x of [-1.2, 1.2]) for (const z of [-0.8, 0.8]) this.malha(new THREE.CylinderGeometry(0.06, 0.07, 2.7, 10), padrao({ color: "#8a6242" }), x, 1.35, z, g);
    this.malha(new THREE.ConeGeometry(2.2, 1.1, 8, 1, true), palha, 0, 3.2, 0, g);
  }

  canhao() {
    const g = this.lugar(this.tema.brinquedo);
    this.malha(caixa(0.6, 0.5, 0.6, 0.06), padrao({ color: "#7b3fd1" }), 0, 0.25, 0, g);
    const tubo = this.malha(new THREE.CylinderGeometry(0.24, 0.16, 1, 20, 1, true), padrao({ map: T.listras(8), side: THREE.DoubleSide }), 0, 0.85, -0.1, g);
    tubo.rotation.x = -0.6;
    this.colisorGirado(...this.tema.brinquedo.movel, 0.35, 0.35, 0);
  }

  brincar() {
    const [x, z] = this.tema.brinquedo.movel;
    for (let i = 0; i < 160; i++) {
      const lado = i % 2 ? 1 : -1; // metade sai do outro lado da piscina
      this.confete.soltar(new THREE.Vector3(lado * x, 1.2, z),
        new THREE.Vector3(-lado * Math.sign(x) * (1 + Math.random() * 11), 9 + Math.random() * 8, -(2 + Math.random() * 13)), 7);
    }
    return "confete";
  }

  respingo(x, z) {
    for (let i = 0; i < 26; i++) {
      const a = Math.random() * 6.3, f = 0.6 + Math.random() * 1.8;
      this.gotas.soltar(new THREE.Vector3(x, AGUA + 0.1, z), new THREE.Vector3(Math.cos(a) * f, 2 + Math.random() * 2.6, Math.sin(a) * f), 0.9);
    }
  }

  flutuar(tempo, x, z, n) {
    return this.tema.nadavel(x, z) ? balanco(tempo, n) : 0;
  }

  /** A bola se afasta de quem encosta nela. */
  empurrarBolas(dt, tempo, jogador) {
    this.bolas.forEach((b, i) => {
      const p = b.m.position;
      if (jogador) {
        const dx = p.x - jogador.x, dz = p.z - jogador.z, d = Math.hypot(dx, dz);
        if (d < 0.75 && d > 0.01) { b.vx += (dx / d) * dt * 26; b.vz += (dz / d) * dt * 26; }
      }
      const atrito = Math.exp(-0.7 * dt);
      b.vx *= atrito;
      b.vz *= atrito;
      p.x += b.vx * dt;
      p.z += b.vz * dt;
      if (p.x < P.x0 + 0.35 || p.x > P.x1 - 0.35) b.vx *= -0.8;
      if (p.z < P.z0 + 0.35 || p.z > P.z1 - 0.35) b.vz *= -0.8;
      p.x = THREE.MathUtils.clamp(p.x, P.x0 + 0.35, P.x1 - 0.35);
      p.z = THREE.MathUtils.clamp(p.z, P.z0 + 0.35, P.z1 - 0.35);
      p.y = AGUA + 0.18 + balanco(tempo, i + 20);
      b.m.rotation.x += b.vz * dt * 3;
      b.m.rotation.z -= b.vx * dt * 3;
    });
  }

  animar(dt, tempo, sessao) {
    const l = 1 - sessao;
    this.ambiente.intensity = 0.85 + l * 0.8;
    this.geral.intensity = 14 + l * 46;
    this.luzAgua.intensity = 26 + l * 16;
    this.matAgua.uniforms.t.value = tempo;
    this.matAgua.uniforms.brilho.value = 0.35 + sessao * 0.65;
    for (const { g, i } of this.boias) {
      g.position.y = AGUA + balanco(tempo, i);
      g.rotation.set(Math.sin(tempo * 0.9 + i) * 0.035, 0, Math.cos(tempo * 0.8 + i * 2) * 0.035);
    }
    this.lampadas.material.opacity = 0.65 + 0.25 * Math.sin(tempo * 2.2);
    this.moldura.color.setHSL((tempo * 0.06) % 1, 0.9, 0.6);
    this.fachos.forEach((f, i) => {
      f.rotation.set(-0.75 - 0.35 * Math.sin(tempo * 0.5 + i), 0, 0.6 * Math.sin(tempo * 0.7 + i * 1.3), "ZXY");
      f.material.opacity = 0.04 + l * 0.14;
    });
    this.empurrarBolas(dt, tempo, this.jogador);
    this.confete.atualizar(dt, 6, this.tema);
    this.gotas.atualizar(dt, 9.8, this.tema);
  }
}
