// Desenho do kart e do piloto. A frente é o +z.
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { CORES_KART, limparCarro } from "./kart.js";

const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.4, ...extra });

export function criarKart(carro, corPiloto = "#e8b04a") {
  const c = limparCarro(carro);
  const g = new THREE.Group();
  const lata = mat(CORES_KART[c.cor]), faixa = mat(CORES_KART[c.cor2]), aro = mat(CORES_KART[c.roda], { metalness: 0.3 });
  const pneu = mat("#16171b", { roughness: 0.9 }), pele = mat(corPiloto, { roughness: 0.6 }), preto = mat("#15131a"), branco = mat("#ffffff");
  const por = (geo, m, x, y, z, pai = g) => {
    const p = new THREE.Mesh(geo, m);
    p.position.set(x, y, z);
    pai.add(p);
    return p;
  };
  const caixa = (l, a, f, r = 0.08) => new RoundedBoxGeometry(l, a, f, 2, r);
  por(caixa(1.15, 0.28, 2), lata, 0, 0.38, 0);
  if (c.modelo === 1) {
    // Foguete: bico comprido e turbinas.
    por(new THREE.ConeGeometry(0.36, 1, 20), faixa, 0, 0.48, 1.4).rotation.x = Math.PI / 2;
    for (const x of [-0.35, 0.35]) por(new THREE.CylinderGeometry(0.16, 0.2, 0.7, 16), faixa, x, 0.55, -0.95).rotation.x = Math.PI / 2;
  } else if (c.modelo === 2) {
    // Tratorzinho: capô alto e chaminé.
    por(caixa(0.8, 0.45, 0.8), faixa, 0, 0.7, 0.62);
    por(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 12), preto, 0.28, 1.15, 0.7);
  } else {
    por(caixa(0.9, 0.22, 0.55), faixa, 0, 0.55, 0.85);
  }
  por(caixa(0.16, 0.03, 1.5, 0.01), faixa, 0, 0.53, 0.1);
  por(caixa(0.8, 0.55, 0.18), lata, 0, 0.72, -0.6);

  // Rodas: o tratorzinho tem as traseiras grandes.
  g.userData.rodas = [];
  g.userData.frente = [];
  for (const [x, z] of [[-0.72, 0.68], [0.72, 0.68], [-0.74, -0.68], [0.74, -0.68]]) {
    const r = c.modelo === 2 && z < 0 ? 0.46 : 0.3;
    const eixo = new THREE.Group();
    eixo.position.set(x, r, z);
    g.add(eixo);
    const roda = new THREE.Group();
    eixo.add(roda);
    por(new THREE.CylinderGeometry(r, r, 0.28, 20), pneu, 0, 0, 0, roda).rotation.z = Math.PI / 2;
    por(new THREE.CylinderGeometry(r * 0.55, r * 0.55, 0.3, 12), aro, 0, 0, 0, roda).rotation.z = Math.PI / 2;
    por(new THREE.BoxGeometry(0.32, r * 0.9, 0.07), pneu, 0, 0, 0, roda);
    g.userData.rodas.push(roda);
    if (z > 0) g.userData.frente.push(eixo);
  }
  por(new THREE.TorusGeometry(0.17, 0.035, 8, 20), preto, 0, 0.82, 0.3).rotation.x = -0.5;

  // Piloto na cor do avatar.
  por(new THREE.CapsuleGeometry(0.24, 0.22, 6, 16), pele, 0, 0.78, -0.22);
  const cabeca = new THREE.Group();
  cabeca.position.set(0, 1.34, -0.22);
  g.add(cabeca);
  por(new THREE.SphereGeometry(0.31, 24, 16), pele, 0, 0, 0, cabeca);
  for (const x of [-0.11, 0.11]) {
    por(new THREE.SphereGeometry(0.075, 14, 10), branco, x, 0.04, 0.26, cabeca);
    por(new THREE.SphereGeometry(0.038, 10, 8), preto, x, 0.04, 0.325, cabeca);
  }
  for (const x of [-0.27, 0.27]) por(new THREE.SphereGeometry(0.085, 12, 8), pele, x, 0.82, 0.12);

  if (c.enfeite === 1) {
    for (const x of [-0.4, 0.4]) por(new THREE.BoxGeometry(0.07, 0.4, 0.14), preto, x, 0.82, -0.98);
    por(caixa(1.3, 0.07, 0.36, 0.03), faixa, 0, 1.04, -1);
  } else if (c.enfeite === 2) {
    por(new THREE.CylinderGeometry(0.02, 0.02, 1.4, 8), preto, -0.48, 1.2, -0.85);
    por(new THREE.BoxGeometry(0.02, 0.32, 0.48), faixa, -0.48, 1.72, -1.1);
  } else if (c.enfeite === 3) {
    por(new THREE.CylinderGeometry(0.24, 0.17, 0.4, 18), mat("#d63a2f"), 0, 0.92, -0.95);
    const milho = mat("#fff0c4");
    for (let i = 0; i < 9; i++) por(new THREE.SphereGeometry(0.09, 8, 6), milho, Math.cos(i * 2.4) * 0.15 * (i / 9), 1.14 + (i % 3) * 0.04, -0.95 + Math.sin(i * 2.4) * 0.15 * (i / 9));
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
