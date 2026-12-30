// O que todo ambiente tem: telão, luz do filme, feixe do projetor, computador,
// pipoqueira, partículas e colisão. Cada tema herda daqui e monta o próprio cenário.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { geometriaGrao } from "../avatar.js";
import * as T from "../texturas.js";

const RAIO = 0.28;

/**
 * VideoTexture que não depende só de requestVideoFrameCallback: alguns navegadores de
 * celular deixam de avisar os quadros de um vídeo que não está visível na página.
 */
export class TexturaDoFilme extends THREE.VideoTexture {
  update() {
    const v = this.image, agora = performance.now();
    if (this.version !== this.versaoVista) {
      this.versaoVista = this.version;
      this.avisadoEm = this.copiadoEm = agora;
    } else if (agora - (this.avisadoEm ?? 0) > 500 && agora - (this.copiadoEm ?? 0) > 32 && v.readyState >= 2 && v.currentTime !== this.instante) {
      this.instante = v.currentTime;
      this.needsUpdate = true;
      this.versaoVista = this.version;
      this.copiadoEm = agora;
    }
  }
}
export const LATAO = { color: "#c79a4b", metalness: 0.6, roughness: 0.35 };
export const padrao = (o) => new THREE.MeshStandardMaterial({ roughness: 0.7, ...o });
export const basico = (o) => new THREE.MeshBasicMaterial(o);
export const aditivo = (o) => basico({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, ...o });
// Ruído 3D das nuvens, um só para todos os céus.
let ruido = null;
function ruidoDasNuvens() {
  if (ruido) return ruido;
  const n = 32, dados = new Uint8Array(n ** 3);
  for (let i = 0, s = 7; i < dados.length; i++) dados[i] = ((s = (s * 16807) % 2147483647) / 2147483647) * 255;
  ruido = new THREE.Data3DTexture(dados, n, n, n);
  ruido.format = THREE.RedFormat;
  ruido.minFilter = ruido.magFilter = THREE.LinearFilter;
  ruido.wrapS = ruido.wrapT = ruido.wrapR = THREE.RepeatWrapping;
  ruido.unpackAlignment = 1;
  ruido.needsUpdate = true;
  return ruido;
}

export const caixa = (l, a, p, r = 0) => (r ? new RoundedBoxGeometry(l, a, p, 2, r) : new THREE.BoxGeometry(l, a, p));

/** Une peças com e sem índice em uma geometria só. */
export const juntar = (geos) => mergeGeometries(geos.map((g) => (g.index ? g.toNonIndexed() : g)));

export class CenarioBase {
  /** `leve` reduz enfeites em aparelhos fracos. */
  constructor(cena, tema, { leve = false } = {}) {
    this.tema = tema;
    this.leve = leve;
    this.pai = cena;
    this.cena = new THREE.Group();
    this.colisores = []; // [x0, x1, z0, z1]
    this.lotes = new Map(); // material -> geometrias paradas, unidas no fim
    this.luz = 1; // 1 = acesas, 0 = sessão em andamento
    this.luzAlvo = 1;
    this.branco = new THREE.Color("#ffffff");
    this.corEspera = new THREE.Color("#ffd9a0");
    this.corTela = this.corEspera.clone();
    this.corAlvo = this.corEspera.clone();
    this.gravidade = 9.8;
    this.halo = T.halo();
    this.ambiente = new THREE.HemisphereLight("#ffffff", "#444444", 1);
    this.cena.add(this.ambiente);
    this.pipocas = new Particulas(this.cena, geometriaGrao(0.05),
      padrao({ color: "#fff3cf", roughness: 0.9, emissive: "#fff0c0", emissiveIntensity: 0.12 }), 240);
    this.construir();
    this.unirLotes();
    this.definirMonitor({ titulo: "TRANSMITIR", linha: "chegue perto e aperte E", aoVivo: false });
    this.atualizar(0, 0);
    cena.add(this.cena);
  }

  // ---------- montagem ----------

  malha(geo, mat, x = 0, y = 0, z = 0, pai = this.cena) {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    pai.add(m);
    return m;
  }

  /** Peça parada: todas as que usam o mesmo material viram um desenho só. */
  bloco(geo, mat, x = 0, y = 0, z = 0, { rx = 0, ry = 0, rz = 0, em = null } = {}) {
    const g = geo.index ? geo.toNonIndexed() : geo.clone();
    for (const nome of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(nome)) g.deleteAttribute(nome);
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz)).setPosition(x, y, z));
    if (em) g.applyMatrix4(em);
    if (!this.lotes.has(mat)) this.lotes.set(mat, []);
    this.lotes.get(mat).push(g);
  }

  unirLotes() {
    for (const [mat, geos] of this.lotes) this.cena.add(new THREE.Mesh(mergeGeometries(geos), mat));
    this.lotes.clear();
  }

  /** Várias cópias de um conjunto de [geometria, material] nas transformações dadas. */
  instancias(partes, matrizes) {
    return partes.map(([geo, mat]) => {
      const inst = new THREE.InstancedMesh(geo, mat, matrizes.length);
      matrizes.forEach((m, i) => inst.setMatrixAt(i, m));
      this.cena.add(inst);
      return inst;
    });
  }

  matrizesDosAssentos(filtro = () => true) {
    return this.tema.assentos.filter(filtro).map((a) =>
      new THREE.Matrix4().makeRotationY(a.yaw).setPosition(a.x, a.y, a.z));
  }

  /** Retângulo no chão com UV em metros, para a textura não esticar. */
  chao(x0, x1, z0, z1, y, mat, escala = 1) {
    const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
    g.rotateX(-Math.PI / 2);
    g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
    const { position: p, uv } = g.attributes;
    for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) * escala, p.getZ(i) * escala);
    return this.malha(g, mat);
  }

  /** Pontos de luz: um desenho só para centenas de lâmpadas ou estrelas. */
  pontos(lista, { cor = "#ffffff", tamanho = 0.2, cores = null, opacidade = 1 } = {}) {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(lista.flat(), 3));
    if (cores) g.setAttribute("color", new THREE.Float32BufferAttribute(cores.flatMap((c) => new THREE.Color(c).toArray()), 3));
    const p = new THREE.Points(g, new THREE.PointsMaterial({
      map: this.halo, color: cor, size: tamanho, vertexColors: !!cores, transparent: true, opacity: opacidade,
      depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    }));
    this.cena.add(p);
    return p;
  }

  ceu(topo, meio, horizonte, raio = 55) {
    const mat = new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false, fog: false, defines: { PASSOS: this.leve ? 0 : 16 },
      uniforms: { a: { value: new THREE.Color(topo) }, b: { value: new THREE.Color(meio) }, c: { value: new THREE.Color(horizonte) },
        ruido: { value: ruidoDasNuvens() }, tempo: { value: 0 } },
      vertexShader: "varying vec3 v; void main(){ v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }",
      fragmentShader: `precision highp sampler3D;
        uniform vec3 a,b,c; uniform sampler3D ruido; uniform float tempo; varying vec3 v;
        float densidade(vec3 p){
          p = p * 0.0015 + vec3(tempo * 0.004, 0., tempo * 0.0015);
          float d = texture(ruido, p).r * 0.76 + texture(ruido, p * 2.3).r * 0.2 + texture(ruido, p * 4.7).r * 0.04;
          return smoothstep(0.56, 0.86, d);
        }
        void main(){ float h = clamp(v.y,0.,1.); vec3 k = mix(c,b,smoothstep(0.,.22,h)); k = mix(k,a,smoothstep(.15,.75,h));
          #if PASSOS > 0
          if (v.y > 0.03) {
            // Nuvens de volume: cor tirada do próprio céu, mais clara onde são finas.
            float claro = dot(b, vec3(0.3, 0.6, 0.1));
            vec3 cima = mix(mix(b, c, 0.55) * 1.1, vec3(1.), claro), baixo = mix(a, b, 0.6);
            float t = 140. / v.y, passo = 90. / v.y / float(PASSOS), livre = 1.;
            vec3 soma = vec3(0.);
            for (int i = 0; i < PASSOS; i++) {
              vec3 p = v * t;
              float d = densidade(p);
              if (d > 0.01) {
                float al = 1. - exp(-d * passo * 0.04);
                soma += livre * al * mix(baixo, cima, clamp(d - densidade(p + vec3(8., 20., 8.)) * 0.8 + 0.3, 0., 1.));
                livre *= 1. - al;
              }
              t += passo;
            }
            k = mix(k, k * livre + soma, smoothstep(0.05, 0.4, v.y) * 0.75);
          }
          #endif
          gl_FragColor = vec4(k,1.);
          #include <colorspace_fragment>
        }`,
    });
    const m = this.malha(new THREE.SphereGeometry(raio, 32, 18), mat);
    m.renderOrder = -10;
    m.onBeforeRender = () => (mat.uniforms.tempo.value = performance.now() / 1000);
    return m;
  }

  estrelasNoCeu(n, raio = 52, minimo = 0.12) {
    return [0, 1].map((k) => this.pontos(Array.from({ length: n / 2 }, () => {
      const a = Math.random() * Math.PI * 2, y = minimo + Math.random() * (1 - minimo), r = Math.sqrt(1 - y * y);
      return [Math.cos(a) * r * raio, y * raio, Math.sin(a) * r * raio];
    }), { tamanho: k ? 0.5 : 0.85, cor: "#fff4dd" }));
  }

  colisorGirado(x, z, meiaL, meiaP, giro) {
    // Móvel na diagonal vira uma escadinha de caixas, para não ocupar espaço demais.
    const [s, c] = [Math.sin(giro), Math.cos(giro)];
    const n = Math.abs(s * c) > 0.1 ? 6 : 1;
    const l = meiaL / n;
    const ex = l * Math.abs(c) + meiaP * Math.abs(s), ez = l * Math.abs(s) + meiaP * Math.abs(c);
    for (let i = 0; i < n; i++) {
      const d = (2 * i + 1 - n) * l;
      const [cx, cz] = [x + d * c, z - d * s];
      this.colisores.push([cx - ex, cx + ex, cz - ez, cz + ez]);
    }
  }

  // ---------- telão ----------

  criarTela({ cartaz, luz = 85, espera = 10, angulo = 1.25 }) {
    const { largura, altura, y, z } = this.tema.tela;
    this.forcaTela = [espera, luz];
    this.cartaz = T.cartaz({ dica: this.tema.computador.dica, proporcao: largura / altura, ...cartaz });
    this.propCartaz = this.cartaz.image.width / this.cartaz.image.height;
    // Desenhada depois do feixe do projetor, para a luz não lavar as cores do filme.
    this.matTela = basico({ map: this.cartaz, toneMapped: false, transparent: true, fog: false });
    this.tela = this.malha(new THREE.BufferGeometry(), this.matTela, 0, y, z);
    this.tela.renderOrder = 2;
    this.ajustarTela(this.propCartaz);
    this.luzTela = new THREE.SpotLight("#ffffff", 1, 0, angulo, 1, 1.3);
    this.luzTela.position.set(0, y, z + 0.4);
    this.luzTela.target.position.set(0, 0.6, z + 19);
    this.cena.add(this.luzTela, this.luzTela.target);
  }

  /** Posição na superfície da tela; u e v vão de -0,5 a 0,5. */
  pontoDaTela(u, v) {
    const { raio } = this.tema.tela;
    const [l, a] = [this.larguraTela, this.larguraTela / this.proporcao];
    const p = new THREE.Vector3(u * l, v * a, 0);
    if (raio) p.set(raio * Math.sin(p.x / raio), p.y, raio * (1 - Math.cos((u * l) / raio)));
    return this.tela.localToWorld(p);
  }

  ajustarTela(proporcao) {
    if (!(proporcao > 0) || proporcao === this.proporcao) return;
    this.proporcao = proporcao;
    const { largura, altura, raio } = this.tema.tela;
    this.larguraTela = Math.min(largura, altura * proporcao);
    const g = new THREE.PlaneGeometry(this.larguraTela, this.larguraTela / proporcao, raio ? 48 : 1, 1);
    if (raio) {
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) {
        const a = p.getX(i) / raio;
        p.setX(i, raio * Math.sin(a));
        p.setZ(i, raio * (1 - Math.cos(a)));
      }
    }
    this.tela.geometry.dispose();
    this.tela.geometry = g;
  }

  criarFeixe(origem, forca = 1) {
    const { largura, altura, y, z } = this.tema.tela;
    const [l, a] = [largura / 2 - 0.4, altura / 2 - 0.2];
    const o = new THREE.Vector3(...origem);
    const cantos = [[-l, a], [l, a], [l, -a], [-l, -a]].map(([x, k]) => new THREE.Vector3(x, y + k, z + 0.1));
    const pos = [];
    for (let i = 0; i < 4; i++) pos.push(...o, ...cantos[i], ...cantos[(i + 1) % 4]);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute("dist", new THREE.Float32BufferAttribute([0, 1, 1, 0, 1, 1, 0, 1, 1, 0, 1, 1], 1));
    this.forcaFeixe = forca;
    this.matFeixe = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      uniforms: { cor: { value: this.corTela }, forca: { value: 0 }, tempo: { value: 0 } },
      vertexShader: `attribute float dist; varying float vD; varying vec3 vP;
        void main(){ vD = dist; vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }`,
      fragmentShader: `uniform vec3 cor; uniform float forca, tempo; varying float vD; varying vec3 vP;
        void main(){
          float n = .8 + .2 * sin(vP.x*3. + tempo*.4) * sin(vP.y*4. - tempo*.3 + vP.z);
          gl_FragColor = vec4(mix(vec3(1.), cor, .6) * n, forca * (pow(1. - vD, 3.) * .3 + .014));
        }`,
    });
    this.cena.add(new THREE.Mesh(geo, this.matFeixe));
    this.lente = this.malha(new THREE.CircleGeometry(0.14, 24), basico({ color: "#ffffff" }), o.x, o.y, o.z);
    this.lente.rotation.y = Math.PI;
    if (this.leve) return;
    this.poeira = this.pontos(Array.from({ length: 160 }, () => {
      const t = 0.03 + Math.random() * 0.75;
      return [(Math.random() * 2 - 1) * l * t, THREE.MathUtils.lerp(o.y, y, t) + (Math.random() * 2 - 1) * a * t,
        THREE.MathUtils.lerp(o.z, z, t)];
    }), { tamanho: 0.05 });
  }

  // ---------- objetos ----------

  /** Grupo no lugar de um móvel do tema; a frente dele é o +z local. */
  lugar({ movel: [x, z], giro }) {
    const g = new THREE.Group();
    g.position.set(x, this.tema.piso(x, z), z);
    g.rotation.y = giro;
    this.cena.add(g);
    return g;
  }

  criarComputador({ tampo = "#6b4424", corpo = "#17181c", detalhe = "#c79a4b", luminaria = true, luz = "#ffc27a", facho = "#ffcf6b" } = {}) {
    const alvo = this.tema.computador;
    const g = this.lugar(alvo);
    const madeira = padrao({ color: tampo, roughness: 0.45 });
    const preto = padrao({ color: corpo, roughness: 0.5 });
    const escuro = padrao({ color: "#17181c", roughness: 0.5 });
    const claro = padrao({ color: "#d9d2c2", roughness: 0.6 });
    this.malha(caixa(2.3, 0.08, 0.9, 0.03), madeira, 0, 0.78, 0, g);
    for (const x of [-1.05, 1.05]) this.malha(caixa(0.08, 0.76, 0.8), preto, x, 0.38, 0, g);
    this.malha(caixa(2, 0.5, 0.04), preto, 0, 0.5, -0.38, g);
    this.malha(caixa(1.12, 0.7, 0.07, 0.03), escuro, 0, 1.32, -0.18, g);
    this.malha(caixa(0.09, 0.25, 0.06), escuro, 0, 0.95, -0.2, g);
    this.malha(new THREE.CylinderGeometry(0.17, 0.19, 0.025, 24), escuro, 0, 0.835, -0.2, g);
    const c = Object.assign(document.createElement("canvas"), { width: 480, height: 288 });
    this.ctxMonitor = c.getContext("2d", { willReadFrequently: true }); // ver texturas.js
    this.texMonitor = new THREE.CanvasTexture(c);
    this.texMonitor.colorSpace = THREE.SRGBColorSpace;
    this.malha(new THREE.PlaneGeometry(1.04, 0.62), basico({ map: this.texMonitor, toneMapped: false }), 0, 1.32, -0.141, g);
    this.malha(caixa(0.62, 0.03, 0.2, 0.012), claro, -0.05, 0.835, 0.2, g);
    this.malha(new THREE.SphereGeometry(0.045, 16, 10), claro, 0.42, 0.83, 0.2, g).scale.set(1, 0.6, 1.4);
    this.malha(caixa(0.24, 0.5, 0.5, 0.03), escuro, 0.86, 1.07, -0.05, g);
    this.ledGabinete = this.malha(caixa(0.015, 0.36, 0.01), basico({ color: "#5fe0ff" }), 0.8, 1.07, 0.205, g);
    this.malha(new THREE.CylinderGeometry(0.05, 0.045, 0.12, 18), padrao({ color: "#b3202e" }), -0.72, 0.88, 0.16, g);
    if (luminaria) {
      const lum = padrao({ ...LATAO, color: detalhe });
      this.malha(new THREE.CylinderGeometry(0.012, 0.012, 0.5), lum, -0.9, 1.07, -0.22, g);
      this.malha(new THREE.CylinderGeometry(0.1, 0.11, 0.02, 20), lum, -0.9, 0.83, -0.22, g);
      this.malha(new THREE.ConeGeometry(0.17, 0.18, 24, 1, true),
        padrao({ color: "#1d6b5a", side: THREE.DoubleSide, emissive: "#ffb45e", emissiveIntensity: 0.25 }), -0.9, 1.36, -0.22, g);
    }
    this.luzMesa = new THREE.PointLight(luz, 3.2, 5, 1.8);
    this.luzMesa.position.set(-0.6, 1.5, 0.35);
    g.add(this.luzMesa);

    // Sinalização visível de longe enquanto ninguém transmite.
    this.sinal = new THREE.Group();
    this.sinal.position.set(alvo.x, this.tema.piso(alvo.x, alvo.z), alvo.z);
    this.cena.add(this.sinal);
    this.seta = this.malha(new THREE.ConeGeometry(0.16, 0.32, 4), basico({ color: facho }), 0, 2.45, 0, this.sinal);
    this.seta.rotation.x = Math.PI;
    const anel = this.malha(new THREE.RingGeometry(0.5, 0.6, 40), aditivo({ color: facho, opacity: 0.7 }), 0, 0.02, 0, this.sinal);
    anel.rotation.x = -Math.PI / 2;
    this.pilar = this.malha(new THREE.CylinderGeometry(0.55, 0.55, 5, 32, 1, true),
      aditivo({ map: T.coluna(), color: facho, side: THREE.DoubleSide, opacity: 0.4 }), 0, 2.5, 0, this.sinal);
    const nome = new THREE.Sprite(new THREE.SpriteMaterial({ map: T.etiqueta("Transmitir aqui", { cor: facho }), depthWrite: false, toneMapped: false }));
    nome.scale.set((0.26 * nome.material.map.image.width) / nome.material.map.image.height, 0.26, 1);
    nome.position.y = 2.85;
    nome.renderOrder = 4;
    this.sinal.add(nome);
    this.colisorGirado(...alvo.movel, 1.15, 0.45, alvo.giro);
    return g;
  }

  definirMonitor(estado) {
    const { canvas } = this.ctxMonitor;
    T.desenharMonitor(this.ctxMonitor, canvas.width, canvas.height, estado);
    this.texMonitor.needsUpdate = true;
    this.sinal.visible = !estado.aoVivo && estado.titulo === "TRANSMITIR";
    this.ledGabinete.material.color.set(estado.aoVivo ? "#ff5546" : "#5fe0ff");
  }

  criarPipoqueira(cor = "#a8202c") {
    const alvo = this.tema.petisco;
    const g = this.lugar(alvo);
    const pintura = padrao({ color: cor, roughness: 0.4 });
    const latao = padrao({ ...LATAO, color: "#d2a552" });
    this.malha(caixa(1.3, 0.8, 0.8, 0.04), pintura, 0, 0.5, 0, g);
    this.malha(caixa(1.36, 0.05, 0.86), latao, 0, 0.92, 0, g);
    for (const x of [-0.6, 0.6]) for (const z of [-0.36, 0.36]) {
      this.malha(new THREE.CylinderGeometry(0.022, 0.022, 0.95), latao, x, 1.4, z, g);
    }
    this.malha(caixa(1.2, 0.92, 0.72), padrao({ color: "#fff3d6", transparent: true, opacity: 0.13, roughness: 0.05, depthWrite: false }), 0, 1.4, 0, g);
    this.malha(caixa(1.42, 0.3, 0.9, 0.05), pintura, 0, 2, 0, g);
    this.malha(new THREE.PlaneGeometry(1.2, 0.28), basico({ map: T.letreiroPipoca(cor) }), 0, 2, 0.456, g);
    this.malha(new THREE.CylinderGeometry(0.17, 0.12, 0.18, 24), latao, 0, 1.68, 0, g);
    const n = this.leve ? 120 : 260;
    const milho = new THREE.InstancedMesh(geometriaGrao(0.06),
      padrao({ color: "#fff0c0", roughness: 0.9, emissive: "#ffb040", emissiveIntensity: 0.22 }), n);
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), um = new THREE.Vector3(1, 1, 1);
    for (let i = 0; i < n; i++) {
      const x = (Math.random() * 2 - 1) * 0.54, z = (Math.random() * 2 - 1) * 0.3;
      q.setFromEuler(e.set(Math.random() * 6, Math.random() * 6, 0));
      milho.setMatrixAt(i, m.compose(new THREE.Vector3(x, 0.96 + Math.random() * (0.4 - Math.abs(x) * 0.45), z), q, um));
    }
    g.add(milho);
    const luz = new THREE.PointLight("#ffbe62", 3, 4.5, 1.8);
    luz.position.set(0, 1.75, 0.6);
    g.add(luz);
    this.colisorGirado(...alvo.movel, 0.72, 0.45, alvo.giro);
  }

  jogarPipoca(origem, yaw, pitch) {
    const lento = this.gravidade < 5 ? 0.45 : 1;
    for (let i = 0; i < 14; i++) {
      const a = yaw + (Math.random() - 0.5) * 0.45;
      const f = (4 + Math.random() * 2.5) * lento;
      this.pipocas.soltar(origem.clone(), new THREE.Vector3(-Math.sin(a) * f,
        (2.2 + Math.sin(pitch) * 4 + Math.random() * 1.4) * lento, -Math.cos(a) * f), 5 / lento);
    }
  }

  // ---------- pontos de extensão dos temas ----------

  /** Brinquedo do tema, acionado por alguém. Recebe o avatar ou nulo (a própria pessoa). */
  brincar() {}
  /** Alguém entrou na água. */
  respingo() {}
  /** Altura extra de quem está boiando ou sem gravidade. */
  flutuar() { return 0; }
  animar() {}

  // ---------- transmissão ----------

  /** Passa a exibir o elemento de vídeo na tela; nulo volta ao cartaz. */
  exibirVideo(video) {
    this.video = video;
    this.texVideo?.dispose();
    this.texVideo = null;
    this.luzAlvo = video ? 0 : 1;
    this.matTela.map = this.cartaz;
    this.matTela.needsUpdate = true;
    this.corAlvo.copy(this.corEspera);
    this.ajustarTela(this.propCartaz);
  }

  atualizarVideo(tempo) {
    const v = this.video;
    if (!v || v.readyState < 2 || !v.videoWidth) return;
    const tamanho = `${v.videoWidth}x${v.videoHeight}`;
    if (!this.texVideo || tamanho !== this.tamanhoVideo) {
      // Também recria quando o vídeo muda de resolução. Não basta chamar dispose():
      // ele encerra a atualização automática dos quadros da VideoTexture.
      this.tamanhoVideo = tamanho;
      this.texVideo?.dispose();
      this.texVideo = new TexturaDoFilme(v);
      this.texVideo.colorSpace = THREE.SRGBColorSpace;
      this.matTela.map = this.texVideo;
      // Vídeo e canvas decodificam sRGB de formas diferentes: o shader precisa ser refeito.
      this.matTela.needsUpdate = true;
    }
    // Resoluções reduzidas arredondam a proporção; diferenças mínimas não refazem a tela.
    const prop = v.videoWidth / v.videoHeight;
    if (Math.abs(prop / this.proporcao - 1) > 0.01) this.ajustarTela(prop);
    if (tempo - (this.ultimaAmostra ?? 0) > 0.18) {
      this.ultimaAmostra = tempo;
      this.amostrarCor(v);
    }
  }

  /** Cor média do quadro, a partir de uma miniatura de 8x5 pixels. */
  amostrarCor(video) {
    this.mini ??= Object.assign(document.createElement("canvas"), { width: 8, height: 5 })
      .getContext("2d", { willReadFrequently: true });
    this.mini.drawImage(video, 0, 0, 8, 5);
    const d = this.mini.getImageData(0, 0, 8, 5).data;
    let r = 0, g = 0, b = 0;
    for (let i = 0; i < d.length; i += 4) { r += d[i]; g += d[i + 1]; b += d[i + 2]; }
    const n = (d.length / 4) * 255;
    this.corAlvo.setRGB(r / n, g / n, b / n, THREE.SRGBColorSpace);
  }

  atualizar(dt, tempo) {
    this.atualizarVideo(tempo);
    this.luz = THREE.MathUtils.damp(this.luz, this.luzAlvo, 1.6, dt);
    this.corTela.lerp(this.corAlvo, 1 - Math.exp(-7 * dt));
    const sessao = 1 - this.luz;
    // Um pouco de branco na mistura evita que uma cena de cor única apague o resto.
    this.luzTela.color.copy(this.corTela).lerp(this.branco, 0.25 * Math.min(1, this.corTela.r + this.corTela.g + this.corTela.b));
    this.luzTela.intensity = THREE.MathUtils.lerp(...this.forcaTela, sessao);
    if (this.matFeixe) {
      this.matFeixe.uniforms.forca.value = sessao * this.forcaFeixe;
      this.matFeixe.uniforms.tempo.value = tempo;
      this.lente.material.color.setScalar(0.12 + sessao * 0.95);
    }
    if (this.poeira) {
      this.poeira.material.opacity = sessao * 0.5;
      this.poeira.position.set(Math.sin(tempo * 0.13) * 0.2, Math.sin(tempo * 0.21) * 0.12, 0);
    }
    this.luzMesa.intensity = 1.1 + this.luz * 2.2;
    this.seta.position.y = 2.45 + Math.sin(tempo * 2.6) * 0.08;
    this.seta.rotation.y = tempo * 1.5;
    this.pipocas.atualizar(dt, this.gravidade, this.tema);
    this.animar(dt, tempo, sessao);
  }

  // ---------- colisão ----------

  /** Move (x, z) por (dx, dz) deslizando nos obstáculos. */
  mover(pos, dx, dz) {
    const { x0, x1, z0, z1 } = this.tema.limites;
    const livre = (x, z) => this.colisores.every(([a, b, c, d]) =>
      x < a - RAIO || x > b + RAIO || z < c - RAIO || z > d + RAIO);
    // Quem já está dentro de um obstáculo (ex.: acabou de levantar) pode sair dele.
    const preso = !livre(pos.x, pos.z);
    const x = THREE.MathUtils.clamp(pos.x + dx, x0 + RAIO, x1 - RAIO);
    if (preso || livre(x, pos.z)) pos.x = x;
    const z = THREE.MathUtils.clamp(pos.z + dz, z0 + RAIO, z1 - RAIO);
    if (preso || livre(pos.x, z)) pos.z = z;
  }

  /** Tira o cenário da cena e devolve a memória da GPU. */
  remover() {
    this.pai.remove(this.cena);
    const soltar = new Set([this.halo, this.cartaz, this.texVideo]);
    this.cena.traverse((o) => {
      o.geometry?.dispose();
      if (o.isInstancedMesh) o.dispose();
      for (const m of [o.material].flat().filter(Boolean)) {
        for (const v of Object.values(m)) if (v?.isTexture) soltar.add(v);
        m.dispose();
      }
    });
    for (const t of soltar) t?.dispose();
  }
}

/** Partículas com gravidade: pipoca, confete e respingos. */
export class Particulas {
  constructor(cena, geo, mat, maximo, { atrito = 0, quica = 0.3, cores = null } = {}) {
    Object.assign(this, { maximo, atrito, quica, cores, itens: [] });
    this.malha = new THREE.InstancedMesh(geo, mat, maximo);
    if (cores) this.malha.setColorAt(0, new THREE.Color("#fff")); // cria o atributo antes de compilar
    this.malha.count = 0;
    this.malha.frustumCulled = false;
    cena.add(this.malha);
  }

  soltar(p, v, vida) {
    const cor = this.cores && new THREE.Color(this.cores[Math.floor(Math.random() * this.cores.length)]);
    this.itens.push({ p, v, vida, r: Math.random() * 6, cor });
    if (this.itens.length > this.maximo) this.itens.shift();
  }

  atualizar(dt, gravidade, tema) {
    if (!this.itens.length && !this.malha.count) return;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), s = new THREE.Vector3();
    this.itens = this.itens.filter((g) => (g.vida -= dt) > 0);
    const freio = Math.exp(-this.atrito * dt);
    const L = tema.limites;
    this.itens.forEach((g, i) => {
      const chao = Math.max(tema.piso(g.p.x, g.p.z), tema.nadavel?.(g.p.x, g.p.z) ? -0.3 : -9) + 0.04;
      g.v.y -= gravidade * dt;
      g.v.multiplyScalar(freio);
      g.p.addScaledVector(g.v, dt);
      g.p.x = THREE.MathUtils.clamp(g.p.x, L.x0 + 0.1, L.x1 - 0.1);
      g.p.z = THREE.MathUtils.clamp(g.p.z, L.z0 + 0.1, L.z1 - 0.1);
      if (g.p.y < chao) {
        g.p.y = chao;
        g.v.set(g.v.x * 0.4, Math.abs(g.v.y) * this.quica, g.v.z * 0.4);
      } else g.r += dt * 8;
      q.setFromEuler(e.set(g.r, g.r * 0.7, 0));
      this.malha.setMatrixAt(i, m.compose(g.p, q, s.setScalar(Math.min(1, g.vida))));
      if (g.cor) this.malha.setColorAt(i, g.cor);
    });
    this.malha.count = this.itens.length;
    this.malha.instanceMatrix.needsUpdate = true;
    if (this.malha.instanceColor) this.malha.instanceColor.needsUpdate = true;
  }
}

/** Degraus retos com espelho e fita de LED (cinema e IMAX). */
export function degrausRetos(c, { matPiso, matEspelho, matLed, escala, leds }) {
  const { zDegrau, profDegrau, altDegrau, fileiras } = c.tema.medidas;
  const { x0, x1, z0: frente, z1: fundo } = c.tema.limites;
  for (let f = 0; f <= fileiras; f++) {
    // O primeiro trecho vai da tela até a segunda fileira, tudo no nível zero.
    const z0 = f === 0 ? frente : zDegrau + f * profDegrau;
    const z1 = f === fileiras ? fundo : zDegrau + (f + 1) * profDegrau;
    const y = f * altDegrau;
    c.chao(x0, x1, z0, z1, y, matPiso, escala);
    if (!f) continue;
    c.bloco(new THREE.PlaneGeometry(x1 - x0, altDegrau), matEspelho, 0, y - altDegrau / 2, z0, { ry: Math.PI });
    for (const [x, l] of leds) c.bloco(caixa(l, 0.03, 0.04), matLed, x, y + 0.005, z0);
  }
}

/** Obstáculos das fileiras retas, um por bloco de poltronas. */
export function colisoresDasFileiras(c, folga) {
  const { zDegrau, profDegrau, fileiras, porBloco, passo, inicioX, recuo } = c.tema.medidas;
  const [ini, fim] = [inicioX - folga, inicioX + (porBloco - 1) * passo + folga];
  for (let f = 0; f < fileiras; f++) {
    const z = zDegrau + f * profDegrau + recuo;
    c.colisores.push([ini, fim, z - 0.3, z + 0.45], [-fim, -ini, z - 0.3, z + 0.45]);
  }
}
