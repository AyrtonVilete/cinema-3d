// Efeitos da corrida: céu com nuvens, anoitecer com refletores, sombras, torcida,
// asfalto áspero e espelhado, brilho e chuva. O nível de "Gráficos" dosa o peso.
import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { Reflector } from "three/addons/objects/Reflector.js";
import { VOLTAS, voltaMinima } from "./kart.js";

export function ajustes(grafico, toque) {
  if (grafico === "baixo") return { torcida: 6000, sombra: 0, espelho: 0, brilho: false, nuvens: 0, gotas: 1200 };
  if (grafico === "medio" || toque) return { torcida: 20000, sombra: 1024, espelho: toque ? 0 : 512, brilho: !toque, nuvens: 10, gotas: 2500 };
  return { torcida: 20000, sombra: 2048, espelho: 1024, brilho: true, nuvens: 18, gotas: 4500 };
}

const suave = (a, b, x) => THREE.MathUtils.smoothstep(x, a, b);
const sorteador = (semente) => () => (semente = (semente * 16807) % 2147483647) / 2147483647;

// ---------- asfalto ----------

/** Mapa de normais de brita, repetido sobre a pista. */
export function normaisDoAsfalto() {
  const n = 256, alto = new Float32Array(n * n), sorte = sorteador(4321);
  // Pedrinhas: bolinhas de tamanhos diferentes somadas.
  for (let i = 0; i < 5200; i++) {
    const cx = sorte() * n, cy = sorte() * n, r = 1 + sorte() * sorte() * 4, h = 0.3 + sorte();
    for (let y = -5; y <= 5; y++) {
      for (let x = -5; x <= 5; x++) {
        const d = Math.hypot(x, y) / r;
        if (d >= 1) continue;
        const p = ((Math.floor(cy) + y + n) % n) * n + ((Math.floor(cx) + x + n) % n);
        alto[p] = Math.max(alto[p], h * (1 - d * d));
      }
    }
  }
  const dados = new Uint8Array(n * n * 4);
  const h = (x, y) => alto[((y + n) % n) * n + ((x + n) % n)];
  const v = new THREE.Vector3();
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      v.set((h(x - 1, y) - h(x + 1, y)) * 1.6, (h(x, y - 1) - h(x, y + 1)) * 1.6, 1).normalize();
      dados.set([(v.x + 1) * 127.5, (v.y + 1) * 127.5, (v.z + 1) * 127.5, 255], (y * n + x) * 4);
    }
  }
  const t = new THREE.DataTexture(dados, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 8;
  t.needsUpdate = true;
  return t;
}

/** Veste a faixa do asfalto: textura pelas coordenadas do chão, seca ou molhada. */
export function asfaltar(malha, cor, chuva) {
  const p = malha.geometry.attributes.position, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) uv.set([p.getX(i) / 3.5, -p.getZ(i) / 3.5], i * 2);
  malha.geometry.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  malha.material.dispose();
  malha.material = new THREE.MeshStandardMaterial({
    color: new THREE.Color(cor).multiplyScalar(chuva ? 0.55 : 1), side: THREE.DoubleSide,
    normalMap: normaisDoAsfalto(), normalScale: new THREE.Vector2(0.9, 0.9), roughness: chuva ? 0.28 : 0.82, metalness: chuva ? 0.15 : 0,
  });
  malha.receiveShadow = true;
}

/** Riscos de borracha por onde os carros passam. */
export function marcas(lista) {
  const pos = [], alfa = [];
  const n = lista.length;
  for (const lado of [-1.1, 1.1]) {
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      // A marca vai e volta de leve e some em alguns trechos.
      const d = (k) => lado + Math.sin(k * 0.07) * 1.4;
      const forca = (k) => Math.max(0, 0.34 * Math.sin(k * 0.045 + lado) + 0.2);
      const p = (k, e) => [lista[k % n].x - lista[k % n].tz * (d(k % n) + e), 0.004, lista[k % n].z + lista[k % n].tx * (d(k % n) + e)];
      for (const [k, e] of [[i, -0.22], [i, 0.22], [j, -0.22], [j, -0.22], [i, 0.22], [j, 0.22]]) {
        pos.push(...p(k, e));
        alfa.push(0, 0, 0, forca(k));
      }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(alfa, 4));
  return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
}

/** Espelho plano sobre o asfalto: fraco no seco, forte e com poças na chuva. */
function espelho(lista, meia, tamanho, chuva) {
  const pos = [];
  const ponto = (i, d) => [lista[i].x - lista[i].tz * d, -(lista[i].z + lista[i].tx * d), 0];
  for (let i = 0; i < lista.length; i++) {
    const j = (i + 1) % lista.length;
    pos.push(...ponto(i, -meia), ...ponto(i, meia), ...ponto(j, -meia), ...ponto(j, -meia), ...ponto(i, meia), ...ponto(j, meia));
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  return vidro(geo, tamanho, chuva);
}

/** Espelho sobre a geometria dada (desenhada no plano XY, deitada aqui). */
export function vidro(geo, tamanho, chuva, forca = chuva ? 0.92 : 0.27) {
  const m = new Reflector(geo, {
    textureWidth: tamanho, textureHeight: tamanho / 2, multisample: 0,
    shader: {
      uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, forca: { value: forca }, molhado: { value: chuva ? 1 : 0 }, tempo: { value: 0 } },
      vertexShader: `
        uniform mat4 textureMatrix; varying vec4 vUv; varying vec3 vMundo;
        void main() {
          vUv = textureMatrix * vec4(position, 1.0);
          vec4 m = modelMatrix * vec4(position, 1.0);
          vMundo = m.xyz;
          gl_Position = projectionMatrix * viewMatrix * m;
        }`,
      fragmentShader: `
        uniform sampler2D tDiffuse; uniform float forca, molhado, tempo; varying vec4 vUv; varying vec3 vMundo;
        float h(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float ruido(vec2 p) {
          vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
          return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y);
        }
        void main() {
          vec3 olho = normalize(cameraPosition - vMundo);
          float rasante = pow(1.0 - clamp(olho.y, 0.0, 1.0), 3.0);
          float poca = smoothstep(0.35, 0.65, ruido(vMundo.xz * 0.12));
          vec2 treme = vec2(ruido(vMundo.xz * 3.0 + tempo * molhado * 3.0), ruido(vMundo.zx * 3.0 - tempo * molhado * 3.0)) - 0.5;
          vec4 c = vUv; c.xy += treme * c.w * mix(0.012, 0.004, poca);
          vec3 cor = texture2DProj(tDiffuse, c).rgb;
          float base = mix(0.22, 0.5, molhado);
          float alfa = forca * (base + (1.0 - base) * rasante) * mix(1.0, 0.55 + 0.45 * poca, molhado);
          gl_FragColor = vec4(cor, alfa);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  });
  m.material.transparent = true;
  m.material.depthWrite = false;
  m.rotation.x = -Math.PI / 2;
  m.position.y = 0.006;
  return m;
}

// ---------- torcida ----------

/** Material de torcedor: pula, cada um num tempo, direto na placa de vídeo. */
export function pessoaQuePula(relogio, roughness = 0.9) {
  const m = new THREE.MeshStandardMaterial({ roughness });
  m.onBeforeCompile = (s) => {
    s.uniforms.relogio = relogio;
    s.vertexShader = "uniform float relogio;\n" + s.vertexShader.replace("#include <begin_vertex>",
      `#include <begin_vertex>
       float fase = instanceMatrix[3][0] * 1.7 + instanceMatrix[3][2] * 2.3 + instanceMatrix[3][1] * 5.1;
       transformed.y += max(0.0, sin(relogio * 5.0 + fase)) * step(0.55, fract(fase * 0.37)) * 0.16;`);
  };
  return m;
}

/** Arquibancadas em volta da pista, começando pela reta de largada, até lotar `total` lugares. */
export function arquibancadas(lista, muro, longe, total, cor, relogio) {
  const grupo = new THREE.Group(), trechos = [], usados = [];
  const n = lista.length, passo = 6; // 6 pontos de 3 m = 18 m por lance
  const comprimento = 17, porFila = Math.floor(comprimento / 0.62);
  const ordem = [];
  for (let k = 0; k * passo < n / 2; k++) ordem.push(k * passo, -(k + 1) * passo);
  const livre = (x, z) => usados.every(([a, b]) => (a - x) ** 2 + (b - z) ** 2 > 18.5 ** 2);
  for (const i of ordem) {
    for (const l of [-1, 1]) {
      const a = lista[(i + n) % n];
      const d = (muro + 8) * l;
      const x = a.x - a.tz * d, z = a.z + a.tx * d;
      // A frente, o meio e o fundo do lance têm de estar fora da pista.
      const ok = [-8, 0, 8].every((s) => [-5.5, 5.5].every((f) => longe(x + a.tx * s - a.tz * f, z + a.tz * s + a.tx * f, muro - 1)));
      if (ok && livre(x, z)) {
        usados.push([x, z]);
        trechos.push({ x, z, l, giro: Math.atan2(a.tx, a.tz) });
      }
    }
  }
  if (!trechos.length) return { grupo, ocupa: () => false, quantos: 0 };
  const filas = Math.min(18, Math.max(10, Math.ceil(total / (trechos.length * porFila))));
  const lances = trechos.slice(0, Math.ceil(total / (filas * porFila)));
  usados.length = lances.length;

  const corpo = new THREE.BoxGeometry(0.4, 0.55, 0.26).translate(0, 0.28, 0);
  const cabeca = new THREE.IcosahedronGeometry(0.16, 0).translate(0, 0.72, 0);
  const roupa = pessoaQuePula(relogio, 0.9), pele = pessoaQuePula(relogio, 0.8);
  const degrau = new THREE.MeshStandardMaterial({ color: "#8b919c", roughness: 0.85 });
  const encosto = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.6 });
  const camisas = ["#e2373f", "#f2d02c", "#2f81f7", "#f4f1e6", "#3fb950", "#f062b0", "#f28c28", "#23262d"].map((c) => new THREE.Color(c));
  const peles = ["#f2c7a5", "#d99c72", "#b9774f", "#8d5a3b", "#f7d8bd"].map((c) => new THREE.Color(c));
  const sorte = sorteador(99), o = new THREE.Object3D();
  let quantos = 0;
  for (const t of lances) {
    const lance = new THREE.Group();
    lance.position.set(t.x, 0, t.z);
    lance.rotation.y = t.giro;
    const cabem = Math.min(filas * porFila, total - quantos);
    const corpos = new THREE.InstancedMesh(corpo, roupa, cabem);
    const cabecas = new THREE.InstancedMesh(cabeca, pele, cabem);
    const degraus = new THREE.InstancedMesh(new THREE.BoxGeometry(0.62, 1, comprimento), degrau, filas);
    for (let f = 0; f < filas; f++) {
      const x = -t.l * (-4.6 + f * 0.62), topo = 0.6 + f * 0.42;
      o.position.set(x, topo / 2, 0);
      o.scale.set(1, topo, 1);
      o.updateMatrix();
      degraus.setMatrixAt(f, o.matrix);
    }
    o.scale.set(1, 1, 1);
    for (let i = 0; i < cabem; i++) {
      const f = Math.floor(i / porFila), c = i % porFila;
      o.position.set(-t.l * (-4.6 + f * 0.62) + (sorte() - 0.5) * 0.08, 0.6 + f * 0.42, -comprimento / 2 + 0.35 + c * 0.62);
      o.updateMatrix();
      corpos.setMatrixAt(i, o.matrix);
      cabecas.setMatrixAt(i, o.matrix);
      corpos.setColorAt(i, camisas[Math.floor(sorte() * camisas.length)]);
      cabecas.setColorAt(i, peles[Math.floor(sorte() * peles.length)]);
    }
    // Camada 1: a câmera vê, o espelho do chão não (seriam 20 mil a mais por quadro).
    corpos.layers.set(1);
    cabecas.layers.set(1);
    const fundo = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.4, comprimento), encosto);
    fundo.position.set(-t.l * (-4.6 + filas * 0.62), 0.6 + filas * 0.42, 0);
    const teto = new THREE.Mesh(new THREE.BoxGeometry(filas * 0.62 + 0.6, 0.18, comprimento + 0.4), encosto);
    teto.position.set(-t.l * (-4.6 + filas * 0.31), 0.6 + filas * 0.42 + 3, 0);
    teto.rotation.z = -t.l * 0.12;
    for (const z of [-comprimento / 2, comprimento / 2]) {
      const coluna = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.2, 0.18), degrau);
      coluna.position.set(-t.l * (-4.6 + filas * 0.62), 0.6 + filas * 0.42 + 1.4, z);
      lance.add(coluna);
    }
    lance.add(degraus, corpos, cabecas, fundo, teto);
    grupo.add(lance);
    quantos += cabem;
  }
  const ocupa = (x, z) => usados.some(([a, b]) => (a - x) ** 2 + (b - z) ** 2 < 15 ** 2);
  return { grupo, ocupa, quantos };
}

// ---------- céu ----------

function ruido3d() {
  const n = 32, dados = new Uint8Array(n ** 3), sorte = sorteador(7);
  for (let i = 0; i < dados.length; i++) dados[i] = sorte() * 255;
  const t = new THREE.Data3DTexture(dados, n, n, n);
  t.format = THREE.RedFormat;
  t.minFilter = t.magFilter = THREE.LinearFilter;
  t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping;
  t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

/** Cúpula do céu com nuvens de volume (marcha de raios por uma camada). */
function ceu(passos, sol) {
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, defines: { PASSOS: passos },
    uniforms: {
      ruido: { value: ruido3d() }, sol: { value: sol }, tempo: { value: 0 }, cobertura: { value: 0.5 },
      alto: { value: new THREE.Color() }, baixo: { value: new THREE.Color() }, luzNuvem: { value: new THREE.Color() }, sombraNuvem: { value: new THREE.Color() },
      brilhoSol: { value: 1 }, estrelas: { value: 0 },
    },
    vertexShader: `
      varying vec3 vDir;
      void main() {
        vec4 m = modelMatrix * vec4(position, 1.0);
        vDir = m.xyz - cameraPosition;
        gl_Position = projectionMatrix * viewMatrix * m;
      }`,
    fragmentShader: `
      precision highp sampler3D;
      uniform sampler3D ruido; uniform vec3 sol, alto, baixo, luzNuvem, sombraNuvem;
      uniform float tempo, cobertura, brilhoSol, estrelas;
      varying vec3 vDir;
      float densidade(vec3 p) {
        p = p * 0.0024 + vec3(tempo * 0.006, 0.0, tempo * 0.002);
        float d = texture(ruido, p).r * 0.66 + texture(ruido, p * 2.7).r * 0.27 + texture(ruido, p * 5.3).r * 0.07;
        return smoothstep(1.0 - cobertura, 1.0 - cobertura + 0.22, d);
      }
      void main() {
        vec3 d = normalize(vDir);
        vec3 cor = mix(baixo, alto, pow(clamp(d.y, 0.0, 1.0), 0.55));
        float aoSol = max(dot(d, sol), 0.0);
        cor += vec3(1.0, 0.72, 0.4) * (pow(aoSol, 900.0) * 14.0 + pow(aoSol, 12.0) * 0.25) * brilhoSol;
        vec3 q = floor(d * 260.0);
        cor += vec3(step(0.9975, fract(sin(dot(q, vec3(12.9, 78.2, 37.7))) * 43758.5))) * estrelas * step(0.05, d.y) * 1.3;
        #if PASSOS > 0
        if (d.y > 0.02) {
          float t0 = 140.0 / d.y, passo = 90.0 / d.y / float(PASSOS);
          float t = t0 + passo * 0.4 * fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
          float livre = 1.0; vec3 soma = vec3(0.0);
          for (int i = 0; i < PASSOS; i++) {
            vec3 p = d * t;
            float dens = densidade(p);
            if (dens > 0.01) {
              // Menos nuvem na direção do sol = mais clara.
              float luz = clamp(dens - densidade(p + sol * 22.0) * 0.8 + 0.25, 0.0, 1.0);
              float a = 1.0 - exp(-dens * passo * 0.05);
              soma += livre * a * mix(sombraNuvem, luzNuvem, luz);
              livre *= 1.0 - a;
              if (livre < 0.04) break;
            }
            t += passo;
          }
          float some = smoothstep(0.02, 0.2, d.y);
          cor = mix(cor, cor * livre + soma, some);
        }
        #endif
        gl_FragColor = vec4(cor, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const m = new THREE.Mesh(new THREE.SphereGeometry(760, 32, 16), material);
  m.renderOrder = -10;
  m.frustumCulled = false;
  return m;
}

/** Mapa de ambiente para a tinta e o carbono terem o que refletir. */
export function ambiente(render, corCeu, corChao) {
  const cena = new THREE.Scene();
  const bola = new THREE.SphereGeometry(10, 24, 12);
  const cores = [], alto = new THREE.Color(corCeu), baixo = new THREE.Color(corChao).multiplyScalar(0.4), c = new THREE.Color();
  for (let i = 0; i < bola.attributes.position.count; i++) {
    const y = bola.attributes.position.getY(i) / 10;
    c.copy(baixo).lerp(alto, THREE.MathUtils.smoothstep(y, -0.1, 0.25));
    cores.push(c.r, c.g, c.b);
  }
  bola.setAttribute("color", new THREE.Float32BufferAttribute(cores, 3));
  cena.add(new THREE.Mesh(bola, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide })));
  const luz = new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 4, 4) });
  for (const [x, y, z] of [[5, 6, 3], [-6, 4, -2], [0, 8, -5]]) {
    const p = new THREE.Mesh(new THREE.PlaneGeometry(3, 1.2), luz);
    p.position.set(x, y, z);
    p.lookAt(0, 0, 0);
    cena.add(p);
  }
  const gerador = new THREE.PMREMGenerator(render);
  const alvo = gerador.fromScene(cena, 0.02);
  gerador.dispose();
  cena.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose();
  });
  return alvo;
}

// ---------- refletores ----------

/** Luz no ar: some nas bordas e perto de quem olha, para não parecer um cone sólido. */
export function materialFacho() {
  return new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { forca: { value: 0 } },
    vertexShader: `
      varying float vAlto; varying vec3 vN, vOlho;
      void main() {
        vAlto = uv.y;
        vec4 m = modelViewMatrix * instanceMatrix * vec4(position, 1.0);
        vN = normalize(normalMatrix * mat3(instanceMatrix) * normal);
        vOlho = -m.xyz;
        gl_Position = projectionMatrix * m;
      }`,
    fragmentShader: `
      uniform float forca; varying float vAlto; varying vec3 vN, vOlho;
      void main() {
        float borda = pow(abs(dot(normalize(vN), normalize(vOlho))), 2.0);
        float perto = smoothstep(2.0, 14.0, length(vOlho));
        gl_FragColor = vec4(vec3(1.0, 0.93, 0.72), forca * borda * perto * (0.1 + 0.45 * vAlto * vAlto));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function mancha() {
  const tela = Object.assign(document.createElement("canvas"), { width: 64, height: 64 });
  const c = tela.getContext("2d");
  const g = c.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(tela);
}

/** Postes dos dois lados, com lâmpada que brilha, facho no ar e clarão no asfalto. */
function refletores(lista, muro, meia, longe) {
  const grupo = new THREE.Group(), lugares = [];
  for (let i = 4, l = 1; i < lista.length; i += 16, l = -l) {
    const a = lista[i], d = (muro + 1.4) * l;
    const x = a.x - a.tz * d, z = a.z + a.tx * d;
    if (longe(x, z, meia + 2)) lugares.push({ x, z, px: a.x - a.tz * meia * 0.3 * l, pz: a.z + a.tx * meia * 0.3 * l });
  }
  const n = lugares.length;
  const poste = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.14, 0.2, 11, 6), new THREE.MeshStandardMaterial({ color: "#4a505c", metalness: 0.8, roughness: 0.4 }), n);
  const lampada = new THREE.MeshBasicMaterial({ color: "#3a3d44" });
  const lampadas = new THREE.InstancedMesh(new THREE.BoxGeometry(1.5, 0.5, 0.6), lampada, n);
  const facho = materialFacho();
  const fachos = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.5, 5, 1, 20, 1, true), facho, n);
  const clarao = new THREE.MeshBasicMaterial({ map: mancha(), color: "#ffe6a8", transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
  const claroes = new THREE.InstancedMesh(new THREE.PlaneGeometry(17, 17).rotateX(-Math.PI / 2), clarao, n);
  const o = new THREE.Object3D(), cima = new THREE.Vector3(0, 1, 0);
  lugares.forEach((p, i) => {
    o.scale.set(1, 1, 1);
    o.quaternion.identity();
    o.position.set(p.x, 5.5, p.z);
    o.updateMatrix();
    poste.setMatrixAt(i, o.matrix);
    o.position.set(p.x, 11.1, p.z);
    o.rotation.set(0, Math.atan2(p.px - p.x, p.pz - p.z), 0);
    o.updateMatrix();
    lampadas.setMatrixAt(i, o.matrix);
    const de = new THREE.Vector3(p.x, 11, p.z), ate = new THREE.Vector3(p.px, 0, p.pz), eixo = de.clone().sub(ate);
    o.position.copy(de).add(ate).multiplyScalar(0.5);
    o.scale.set(1, eixo.length(), 1);
    o.quaternion.setFromUnitVectors(cima, eixo.normalize());
    o.updateMatrix();
    fachos.setMatrixAt(i, o.matrix);
    o.scale.set(1, 1, 1);
    o.quaternion.identity();
    o.position.set(p.px, 0.03, p.pz);
    o.updateMatrix();
    claroes.setMatrixAt(i, o.matrix);
  });
  fachos.layers.set(1);
  claroes.layers.set(1);
  grupo.add(poste, lampadas, fachos, claroes);
  return {
    grupo,
    acender(f) {
      lampada.color.setRGB(0.23 + f * 6, 0.24 + f * 5.4, 0.27 + f * 4);
      facho.uniforms.forca.value = f;
      clarao.opacity = f * 0.42;
    },
  };
}

// ---------- chuva ----------

function chuvaCaindo(gotas) {
  const pos = new Float32Array(gotas * 6), ponta = new Float32Array(gotas * 2), sorte = sorteador(31);
  for (let i = 0; i < gotas; i++) {
    const p = [sorte() * 50, sorte() * 24, sorte() * 50];
    pos.set([...p, ...p], i * 6);
    ponta[i * 2 + 1] = 1;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("ponta", new THREE.BufferAttribute(ponta, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { tempo: { value: 0 } },
    vertexShader: `
      attribute float ponta; uniform float tempo; varying float vA;
      void main() {
        vec3 caixa = vec3(50.0, 24.0, 50.0);
        vec3 p = position + vec3(tempo * 3.0, -tempo * 30.0, 0.0);
        // A caixa de chuva acompanha a câmera sem as gotas andarem junto.
        p = mod(p - cameraPosition + caixa * 0.5, caixa) + cameraPosition - caixa * 0.5;
        p += vec3(0.09, -0.9, 0.0) * ponta;
        vA = 1.0 - ponta;
        gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
      }`,
    fragmentShader: `
      varying float vA;
      void main() { gl_FragColor = vec4(0.75, 0.82, 0.95, 0.1 + 0.32 * vA); }`,
  });
  const m = new THREE.LineSegments(geo, material);
  m.frustumCulled = false;
  m.layers.set(1);
  return m;
}

/** Água levantada pelas rodas traseiras: um só lote de partículas para todos os carros. */
function spray() {
  const max = 1400, pos = new Float32Array(max * 3), vida = new Float32Array(max), vel = new Float32Array(max * 3);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("vida", new THREE.BufferAttribute(vida, 1));
  const material = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { luz: { value: 1 } },
    vertexShader: `
      attribute float vida; varying float vVida;
      void main() {
        vVida = vida;
        vec4 m = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = vida > 0.0 ? min(120.0, (1.3 - vida) * 420.0 / -m.z) : 0.0;
        gl_Position = projectionMatrix * m;
      }`,
    fragmentShader: `
      uniform float luz; varying float vVida;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        if (d > 0.5 || vVida <= 0.0) discard;
        gl_FragColor = vec4(vec3(0.78, 0.84, 0.92) * luz, (0.5 - d) * vVida * 0.7);
      }`,
  });
  const m = new THREE.Points(geo, material);
  m.frustumCulled = false;
  m.layers.set(1);
  let proxima = 0;
  const p = new THREE.Vector3();
  return {
    objeto: m,
    material,
    soltar(modelo, andar) {
      const [fx, fz] = [Math.sin(modelo.rotation.y), Math.cos(modelo.rotation.y)];
      for (const lado of [-0.76, 0.76]) {
        p.set(lado, 0.1, -0.95);
        modelo.localToWorld(p);
        const i = proxima;
        proxima = (proxima + 1) % max;
        pos.set([p.x + (Math.random() - 0.5) * 0.3, p.y, p.z + (Math.random() - 0.5) * 0.3], i * 3);
        vel.set([fx * andar * 0.35 + (Math.random() - 0.5) * 2, 1.5 + Math.random() * andar * 0.08, fz * andar * 0.35 + (Math.random() - 0.5) * 2], i * 3);
        vida[i] = 1;
      }
    },
    quadro(dt) {
      for (let i = 0; i < max; i++) {
        if (vida[i] <= 0) continue;
        vida[i] -= dt * 1.7;
        vel[i * 3 + 1] -= 6 * dt;
        for (let e = 0; e < 3; e++) pos[i * 3 + e] += vel[i * 3 + e] * dt;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.vida.needsUpdate = true;
    },
  };
}

/** Faíscas do assoalho raspando em alta velocidade: traços que brilham. */
function faiscas() {
  const max = 260, pos = new Float32Array(max * 6), vel = new Float32Array(max * 3), vida = new Float32Array(max);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  const m = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: new THREE.Color(9, 3.6, 0.7), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
  m.frustumCulled = false;
  m.layers.set(1);
  let proxima = 0;
  const p = new THREE.Vector3();
  return {
    objeto: m,
    soltar(modelo, andar) {
      const [fx, fz] = [Math.sin(modelo.rotation.y), Math.cos(modelo.rotation.y)];
      for (let k = 0; k < 3; k++) {
        p.set((Math.random() - 0.5) * 0.7, 0.12, -1);
        modelo.localToWorld(p);
        const i = proxima;
        proxima = (proxima + 1) % max;
        pos.set([p.x, p.y, p.z], i * 6);
        vel.set([fx * andar * 0.5 + (Math.random() - 0.5) * 6, 0.5 + Math.random() * 3, fz * andar * 0.5 + (Math.random() - 0.5) * 6], i * 3);
        vida[i] = 0.25 + Math.random() * 0.25;
      }
    },
    quadro(dt) {
      for (let i = 0; i < max; i++) {
        const j = i * 6;
        if ((vida[i] -= dt) <= 0) {
          pos[j + 3] = pos[j]; pos[j + 4] = pos[j + 1]; pos[j + 5] = pos[j + 2];
          continue;
        }
        vel[i * 3 + 1] -= 14 * dt;
        for (let e = 0; e < 3; e++) {
          pos[j + e] += vel[i * 3 + e] * dt;
          pos[j + 3 + e] = pos[j + e] - vel[i * 3 + e] * 0.022;
        }
        if (pos[j + 1] < 0.02) vel[i * 3 + 1] = Math.abs(vel[i * 3 + 1]) * 0.4;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

// ---------- tudo junto ----------

const C = (c) => new THREE.Color(c);

export function criarVisual({ render, cena, camera, grupo, pista, numero, chuva, nivel, relogio }) {
  const { lista, largura, cores } = pista;
  const meia = largura / 2, muro = meia + 5.2;
  const escuro = C(cores.ceu).getHSL({}).l < 0.2; // pista que já começa de noite
  const solDir = new THREE.Vector3(0.45, 0.55, 0.35).normalize();

  const cupula = ceu(nivel.nuvens, solDir);
  cupula.material.uniforms.cobertura.value = chuva ? 0.72 : 0.42;
  grupo.add(cupula);

  const hemi = new THREE.HemisphereLight("#ffffff", cores.chao, 0.8);
  const sol = new THREE.DirectionalLight("#ffe7c2", 2);
  if (nivel.sombra) {
    sol.castShadow = true;
    sol.shadow.mapSize.set(nivel.sombra, nivel.sombra);
    Object.assign(sol.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 10, far: 130 });
    sol.shadow.bias = -0.0004;
    sol.shadow.normalBias = 0.03;
  }
  grupo.add(hemi, sol, sol.target);

  const celulas = lista;
  const longe = (x, z, raio) => celulas.every((a) => (a.x - x) ** 2 + (a.z - z) ** 2 >= raio * raio);
  const postes = refletores(lista, muro, meia, longe);
  grupo.add(postes.grupo);

  const vidro = nivel.espelho ? espelho(lista, meia, nivel.espelho, chuva) : null;
  if (vidro) grupo.add(vidro);
  const gotas = chuva ? chuvaCaindo(nivel.gotas) : null;
  const agua = chuva ? spray() : null;
  if (chuva) grupo.add(gotas, agua.objeto);
  const raspar = faiscas();
  grupo.add(raspar.objeto, marcas(lista));

  const antes = { ambiente: cena.environment, forca: cena.environmentIntensity, sombra: render.shadowMap.enabled };
  const mapa = ambiente(render, escuro ? "#3a4170" : cores.ceu, cores.chao);
  cena.environment = mapa.texture;
  render.shadowMap.enabled = !!nivel.sombra;
  render.shadowMap.type = THREE.PCFShadowMap;
  camera.layers.enable(1);

  let compositor = null, brilho = null;
  const tamanho = new THREE.Vector2(), usado = new THREE.Vector2();
  if (nivel.brilho) {
    compositor = new EffectComposer(render, new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 }));
    compositor.addPass(new RenderPass(cena, camera));
    brilho = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.6, 0.45, 1.5);
    compositor.addPass(brilho);
    compositor.addPass(new OutputPass());
  }

  // Do começo ao fim da corrida o dia vira noite.
  const duracao = voltaMinima(numero) * VOLTAS * 1.2;
  const tarde = { alto: C(cores.ceu).multiplyScalar(0.45), baixo: C(cores.ceu).multiplyScalar(0.9) };
  const poente = { alto: C("#3b3f7a"), baixo: C("#ff8a4c") };
  const noite = { alto: C("#03050f"), baixo: C("#141a3c") };
  if (chuva) {
    tarde.alto.lerp(C("#4c5566"), 0.75);
    tarde.baixo.lerp(C("#8a93a3"), 0.75);
    poente.baixo.lerp(C("#6d5a62"), 0.6);
  }
  const misturar = (alvo, campo, p, n) => alvo.copy(tarde[campo]).lerp(poente[campo], p).lerp(noite[campo], n);
  const freios = new WeakMap(); // modelo -> { x, z, vel, calor }

  return {
    escurecer: 0,
    /** `carros`: [{ modelo, freando? }]; `foco`: o kart de quem joga. */
    quadro(dt, { tempo, foco, carros }) {
      const fim = escuro ? 1 : suave(0.12, 0.72, tempo / duracao);
      const p = suave(0, 0.55, fim), n = suave(0.45, 1, fim);
      this.escurecer = fim;
      const u = cupula.material.uniforms;
      relogio.value += dt;
      u.tempo.value = relogio.value;
      misturar(u.alto.value, "alto", p, n);
      misturar(u.baixo.value, "baixo", p, n);
      u.luzNuvem.value.set(chuva ? "#9aa3b2" : "#e9eef5").lerp(C("#ff9e6b"), p * (chuva ? 0.3 : 1)).lerp(C("#28305c"), n);
      u.sombraNuvem.value.set(chuva ? "#3f4758" : "#8894ad").lerp(C("#4a3458"), p).lerp(C("#080b1c"), n);
      u.brilhoSol.value = chuva ? 0 : 1 - n;
      u.estrelas.value = chuva ? 0 : n;
      cupula.position.set(foco.x, 0, foco.z);
      // O sol desce e vira luar (a luz branca dos refletores entra no lugar).
      solDir.set(0.45, THREE.MathUtils.lerp(0.62, 0.16, p) + n * 0.55, 0.35).normalize();
      sol.color.set("#ffe7c2").lerp(C("#ff8f4a"), p).lerp(C("#cfd8ff"), n);
      sol.intensity = THREE.MathUtils.lerp(chuva ? 0.7 : 1.7, 1, n);
      sol.position.copy(foco).addScaledVector(solDir, 60);
      sol.target.position.copy(foco);
      hemi.intensity = THREE.MathUtils.lerp(chuva ? 0.9 : 0.75, 0.5, n);
      cena.environmentIntensity = THREE.MathUtils.lerp(0.5, 0.3, n);
      postes.acender(escuro ? 1 : suave(0.4, 0.66, fim));
      if (vidro) vidro.material.uniforms.tempo.value = relogio.value;
      if (gotas) gotas.material.uniforms.tempo.value = relogio.value;
      if (agua) {
        agua.material.uniforms.luz.value = 1 - n * 0.55;
        agua.quadro(dt);
      }
      raspar.quadro(dt);
      for (const c of carros) {
        const m = c.modelo;
        const f = freios.get(m) ?? { x: m.position.x, z: m.position.z, vel: 0, calor: 0 };
        freios.set(m, f);
        const vel = dt > 0 ? Math.hypot(m.position.x - f.x, m.position.z - f.z) / dt : 0;
        const nova = f.vel + (vel - f.vel) * Math.min(1, dt * 8);
        // Dos outros não chegam as teclas: perder velocidade depressa é estar freando.
        const freando = c.freando ?? (dt > 0 && (f.vel - nova) / dt > 9);
        Object.assign(f, { x: m.position.x, z: m.position.z, vel: nova });
        f.calor = THREE.MathUtils.clamp(f.calor + (freando ? dt * 2.2 : -dt * 0.6), 0, 1);
        m.userData.freio.emissiveIntensity = f.calor * f.calor * 6;
        // Na chuva a luz traseira pisca, como nas corridas de verdade.
        m.userData.lanterna.emissiveIntensity = freando || (chuva && relogio.value % 0.5 < 0.25) ? 5 : 0.4 + n;
        if (nova > 44 && m.position.y < 0.05 && Math.random() < dt * 14) {
          m.updateMatrixWorld();
          raspar.soltar(m, nova);
        }
        if (agua && nova > 5 && m.position.y < 0.05) {
          m.updateMatrixWorld();
          if (Math.random() < Math.min(1, nova / 25)) agua.soltar(m, nova);
        }
      }
    },
    desenhar() {
      if (!compositor) return render.render(cena, camera);
      render.getSize(tamanho);
      const r = render.getPixelRatio();
      if (usado.x !== tamanho.x * r || usado.y !== tamanho.y * r) {
        usado.set(tamanho.x * r, tamanho.y * r);
        compositor.setPixelRatio(r);
        compositor.setSize(tamanho.x, tamanho.y);
      }
      compositor.render();
    },
    fim() {
      cena.environment = antes.ambiente;
      cena.environmentIntensity = antes.forca;
      render.shadowMap.enabled = antes.sombra;
      camera.layers.disable(1);
      mapa.dispose();
      sol.shadow.dispose();
      cupula.material.uniforms.ruido.value.dispose();
      vidro?.dispose();
      brilho?.dispose();
      compositor?.passes.forEach((p) => p.dispose?.());
      compositor?.dispose();
    },
  };
}
