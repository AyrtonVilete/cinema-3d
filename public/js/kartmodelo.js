// Desenho do kart e do piloto. A frente é o +z.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { CORES_KART, limparCarro } from "./kart.js";

let trama = null; // textura da fibra de carbono, uma para todos
function carbono() {
  if (trama) return trama;
  const tela = Object.assign(document.createElement("canvas"), { width: 64, height: 64 });
  const c = tela.getContext("2d");
  for (let x = 0; x < 8; x++) {
    for (let y = 0; y < 8; y++) {
      const deitado = (x + y) % 2 === 0;
      const g = c.createLinearGradient(x * 8, y * 8, x * 8 + (deitado ? 0 : 8), y * 8 + (deitado ? 8 : 0));
      g.addColorStop(0, "#0d0e11");
      g.addColorStop(0.5, "#4a4e57");
      g.addColorStop(1, "#0d0e11");
      c.fillStyle = g;
      c.fillRect(x * 8, y * 8, 8, 8);
    }
  }
  trama = new THREE.CanvasTexture(tela);
  trama.colorSpace = THREE.SRGBColorSpace;
  trama.wrapS = trama.wrapT = THREE.RepeatWrapping;
  trama.repeat.set(4, 4);
  return trama;
}

const tinta = (color) => new THREE.MeshPhysicalMaterial({ color, metalness: 0.35, roughness: 0.34, clearcoat: 1, clearcoatRoughness: 0.06 });

/** Carroceria lisa feita de fatias: cada estação é [z, meia largura, base, topo]. */
function casco(estacoes, lados = 20) {
  const pos = [], uv = [], ind = [];
  estacoes.forEach(([z, w, y0, y1], i) => {
    for (let s = 0; s <= lados; s++) {
      const a = (s / lados) * Math.PI * 2;
      const forma = (v) => Math.sign(v) * Math.abs(v) ** 0.6; // quadrado de cantos redondos
      pos.push(forma(Math.cos(a)) * w, (y0 + y1) / 2 + forma(Math.sin(a)) * ((y1 - y0) / 2), z);
      uv.push(s / lados, i / estacoes.length);
    }
  });
  for (let i = 0; i < estacoes.length - 1; i++) {
    for (let s = 0; s < lados; s++) {
      const a = i * (lados + 1) + s, b = a + lados + 1;
      ind.push(a, a + 1, b, a + 1, b + 1, b);
    }
  }
  // Tampas na frente e atrás.
  for (const [i, virar] of [[0, true], [estacoes.length - 1, false]]) {
    const [z, , y0, y1] = estacoes[i], centro = pos.length / 3;
    pos.push(0, (y0 + y1) / 2, z);
    uv.push(0.5, 0.5);
    for (let s = 0; s < lados; s++) {
      const a = i * (lados + 1) + s;
      ind.push(...(virar ? [centro, a + 1, a] : [centro, a, a + 1]));
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(ind);
  g.computeVertexNormals();
  return g;
}

/** Junta peças do mesmo material numa malha só. */
function montador() {
  const lotes = new Map();
  return {
    por(geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
      const g = geo.index ? geo.toNonIndexed() : geo.clone();
      geo.dispose();
      g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
      (lotes.get(m) ?? lotes.set(m, []).get(m)).push(g);
    },
    fechar(pai) {
      for (const [m, lista] of lotes) {
        const malha = new THREE.Mesh(mergeGeometries(lista), m);
        lista.forEach((g) => g.dispose());
        malha.castShadow = true;
        malha.receiveShadow = true;
        pai.add(malha);
      }
    },
  };
}

const caixa = (l, a, f, r = 0.04) => new RoundedBoxGeometry(l, a, f, 2, Math.min(r, l / 2, a / 2, f / 2));
const cil = (r, h, n = 16, r2 = r) => new THREE.CylinderGeometry(r, r2, h, n);

/** Braço de suspensão ou tubo entre dois pontos. */
function tubo(m, mat, de, ate, r = 0.025) {
  const a = new THREE.Vector3(...de), b = new THREE.Vector3(...ate);
  const geo = cil(r, a.distanceTo(b), 8);
  geo.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
  const meio = a.add(b).multiplyScalar(0.5);
  m.por(geo, mat, meio.x, meio.y, meio.z);
}

export function criarKart(carro, corPiloto = "#e8b04a") {
  const c = limparCarro(carro);
  const g = new THREE.Group();
  const lata = tinta(CORES_KART[c.cor]), faixa = tinta(CORES_KART[c.cor2]);
  const aro = new THREE.MeshStandardMaterial({ color: CORES_KART[c.roda], metalness: 0.9, roughness: 0.28 });
  const fibra = new THREE.MeshPhysicalMaterial({ map: carbono(), roughness: 0.45, metalness: 0.2, clearcoat: 0.7, clearcoatRoughness: 0.15 });
  const borracha = new THREE.MeshStandardMaterial({ color: "#121216", roughness: 0.96, metalness: 0 });
  const metal = new THREE.MeshStandardMaterial({ color: "#b9bfc8", metalness: 1, roughness: 0.3 });
  const macacao = new THREE.MeshStandardMaterial({ color: corPiloto, roughness: 0.75 });
  const capacete = tinta(corPiloto);
  const viseira = new THREE.MeshPhysicalMaterial({ color: "#0a0d14", metalness: 0.9, roughness: 0.05, clearcoat: 1 });
  const farol = new THREE.MeshStandardMaterial({ color: "#fff6d0", emissive: "#fff1b8", emissiveIntensity: 1.6 });
  // Os dois esquentam e apagam durante a corrida.
  const brasa = new THREE.MeshStandardMaterial({ color: "#5b5f68", metalness: 0.8, roughness: 0.45, emissive: "#ff4a08", emissiveIntensity: 0 });
  const lanterna = new THREE.MeshStandardMaterial({ color: "#7a0f12", emissive: "#ff1a1a", emissiveIntensity: 0.5 });
  Object.assign(g.userData, { rodas: [], frente: [], freio: brasa, lanterna });

  const m = montador();
  // Assoalho e carroceria.
  m.por(caixa(1.12, 0.07, 1.9, 0.03), fibra, 0, 0.2, 0);
  const foguete = c.modelo === 1, trator = c.modelo === 2;
  m.por(casco([
    [-1.0, 0.3, 0.3, 0.6], [-0.7, 0.42, 0.24, 0.7], [-0.3, 0.44, 0.23, 0.56], [0.15, 0.4, 0.23, 0.5],
    [0.55, 0.3, 0.25, trator ? 0.8 : 0.62], [0.95, 0.21, 0.26, trator ? 0.76 : 0.52], [foguete ? 1.75 : 1.28, foguete ? 0.04 : 0.13, 0.27, 0.4],
  ]), lata);
  m.por(casco([[-0.72, 0.09, 0.62, 0.74], [-0.2, 0.001, 0.5, 0.57]]), faixa);
  m.por(casco([[0.3, 0.08, 0.5, trator ? 0.86 : 0.66], [1.1, 0.05, 0.4, trator ? 0.8 : 0.52]]), faixa);
  // Caixas laterais com entradas de ar.
  for (const l of [-1, 1]) {
    m.por(casco([[-0.55, 0.1, 0.24, 0.44], [-0.1, 0.17, 0.23, 0.52], [0.35, 0.15, 0.23, 0.48]]), lata, l * 0.52, 0, 0);
    m.por(caixa(0.22, 0.16, 0.04), fibra, l * 0.52, 0.37, 0.37);
    m.por(caixa(0.06, 0.02, 0.6), faixa, l * 0.6, 0.53, -0.1);
    // Suspensão.
    for (const z of [0.68, -0.68]) {
      tubo(m, fibra, [l * 0.25, 0.34, z - 0.14], [l * 0.62, 0.3, z]);
      tubo(m, fibra, [l * 0.25, 0.34, z + 0.14], [l * 0.62, 0.3, z]);
      tubo(m, metal, [l * 0.2, 0.5, z], [l * 0.6, 0.34, z], 0.018);
    }
    // Retrovisores.
    tubo(m, fibra, [l * 0.34, 0.55, 0.3], [l * 0.52, 0.72, 0.34], 0.015);
    m.por(caixa(0.13, 0.07, 0.05), lata, l * 0.54, 0.74, 0.34);
    m.por(cil(0.075, 0.55, 14), metal, l * 0.17, 0.46, -1.02, Math.PI / 2);
    m.por(cil(0.052, 0.04, 14), borracha, l * 0.17, 0.46, -1.3, Math.PI / 2);
  }
  // Asa dianteira.
  m.por(caixa(1.34, 0.035, 0.26, 0.015), fibra, 0, 0.19, 1.22);
  m.por(caixa(1.2, 0.03, 0.14, 0.012), faixa, 0, 0.26, 1.18, -0.28);
  for (const l of [-1, 1]) m.por(caixa(0.035, 0.17, 0.34), lata, l * 0.67, 0.25, 1.2);
  // Santantônio e volante.
  m.por(new THREE.TorusGeometry(0.3, 0.04, 8, 24, Math.PI), fibra, 0, 0.66, -0.55);
  m.por(new THREE.TorusGeometry(0.15, 0.03, 8, 22), borracha, 0, 0.76, 0.28, -0.5);
  tubo(m, metal, [0, 0.76, 0.28], [0, 0.45, 0.55], 0.02);
  m.por(caixa(0.22, 0.09, 0.05), lanterna, 0, 0.42, -1.02);
  for (const x of [-0.09, 0.09]) m.por(new THREE.SphereGeometry(0.045, 10, 8), farol, x, 0.37, foguete ? 1.5 : 1.29);

  if (foguete) {
    for (const x of [-0.38, 0.38]) {
      m.por(cil(0.15, 0.72, 20, 0.19), faixa, x, 0.62, -0.85, Math.PI / 2);
      m.por(new THREE.TorusGeometry(0.16, 0.028, 8, 20), metal, x, 0.62, -0.49);
      m.por(cil(0.12, 0.05, 16), lanterna, x, 0.62, -1.22, Math.PI / 2);
    }
  } else if (trator) {
    m.por(cil(0.06, 0.62, 12), metal, 0.24, 1.05, 0.7);
    m.por(cil(0.085, 0.07, 12), borracha, 0.24, 1.38, 0.7);
  }

  // Piloto na cor do avatar.
  m.por(new THREE.CapsuleGeometry(0.21, 0.24, 6, 16), macacao, 0, 0.74, -0.24, -0.12);
  for (const l of [-1, 1]) {
    tubo(m, macacao, [l * 0.22, 0.9, -0.2], [l * 0.25, 0.76, 0.06], 0.06);
    tubo(m, macacao, [l * 0.25, 0.76, 0.06], [l * 0.13, 0.79, 0.27], 0.05);
    m.por(new THREE.SphereGeometry(0.06, 10, 8), borracha, l * 0.13, 0.79, 0.28);
  }
  m.por(new THREE.SphereGeometry(0.27, 24, 18), capacete, 0, 1.22, -0.22);
  m.por(new THREE.SphereGeometry(0.276, 24, 12, Math.PI * 0.18, Math.PI * 0.64, Math.PI * 0.36, Math.PI * 0.22), viseira, 0, 1.22, -0.22);
  m.por(new THREE.TorusGeometry(0.262, 0.02, 8, 30), faixa, 0, 1.22, -0.22, 0, Math.PI / 2);

  if (c.enfeite === 1) {
    for (const x of [-0.34, 0.34]) m.por(caixa(0.05, 0.42, 0.16), fibra, x, 0.82, -0.98);
    m.por(caixa(1.24, 0.045, 0.34, 0.02), faixa, 0, 1.04, -1.02, 0.14);
    for (const x of [-0.63, 0.63]) m.por(caixa(0.04, 0.24, 0.42), lata, x, 1.02, -1.02);
  } else if (c.enfeite === 2) {
    tubo(m, metal, [-0.42, 0.55, -0.85], [-0.42, 1.9, -0.95], 0.016);
    m.por(new THREE.BoxGeometry(0.02, 0.32, 0.48), faixa, -0.42, 1.72, -1.19);
  } else if (c.enfeite === 3) {
    m.por(cil(0.24, 0.4, 18, 0.17), tinta("#d63a2f"), 0, 0.92, -0.9);
    const milho = new THREE.MeshStandardMaterial({ color: "#fff0c4", roughness: 0.9 });
    for (let i = 0; i < 9; i++) m.por(new THREE.IcosahedronGeometry(0.09, 0), milho, Math.cos(i * 2.4) * 0.15 * (i / 9), 1.14 + (i % 3) * 0.04, -0.9 + Math.sin(i * 2.4) * 0.15 * (i / 9));
  }
  m.fechar(g);

  // Rodas: o tratorzinho tem as traseiras grandes.
  for (const [x, z] of [[-0.74, 0.68], [0.74, 0.68], [-0.76, -0.68], [0.76, -0.68]]) {
    const r = trator && z < 0 ? 0.46 : 0.3, fora = Math.sign(x);
    const eixo = new THREE.Group();
    eixo.position.set(x, r, z);
    g.add(eixo);
    const roda = new THREE.Group();
    eixo.add(roda);
    const gira = montador();
    // Pneu de ombros redondos, feito por rotação do perfil.
    const perfil = [[r * 0.62, -0.13], [r * 0.9, -0.15], [r * 0.99, -0.11], [r, -0.05], [r, 0.05], [r * 0.99, 0.11], [r * 0.9, 0.15], [r * 0.62, 0.13]]
      .map(([a, b]) => new THREE.Vector2(a, b));
    gira.por(new THREE.LatheGeometry(perfil, 28), borracha, 0, 0, 0, 0, 0, Math.PI / 2);
    gira.por(new THREE.TorusGeometry(r * 0.6, 0.028, 8, 28), aro, fora * 0.12, 0, 0, 0, Math.PI / 2);
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2;
      gira.por(new THREE.BoxGeometry(0.035, r * 0.56, 0.055), aro, fora * 0.12, Math.cos(a) * r * 0.3, Math.sin(a) * r * 0.3, a);
    }
    gira.por(cil(r * 0.14, 0.07, 10), metal, fora * 0.14, 0, 0, 0, 0, Math.PI / 2);
    // Disco de freio, visível por entre os raios.
    gira.por(cil(r * 0.5, 0.035, 24), brasa, fora * 0.05, 0, 0, 0, 0, Math.PI / 2);
    gira.fechar(roda);
    const pinca = new THREE.Mesh(caixa(0.07, r * 0.28, r * 0.42), faixa);
    pinca.position.set(fora * 0.08, r * 0.3, -r * 0.25);
    eixo.add(pinca);
    g.userData.rodas.push(roda);
    if (z > 0) g.userData.frente.push(eixo);
  }
  return g;
}

export function soltarKart(g) {
  g.traverse((o) => {
    o.geometry?.dispose();
    o.material?.dispose?.();
  });
  g.removeFromParent();
}
