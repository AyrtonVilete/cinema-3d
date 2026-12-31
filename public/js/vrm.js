// Personagens .vrm (VRoid Studio). O arquivo é um GLB com o mapa dos ossos numa extensão;
// o boneco feito em código continua calculando as poses e o modelo apenas as copia.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";

const ALTURA = 1.6;
// Medidas do boneco em código, de onde saem os alvos de mãos e pés.
const OMBRO = { x: 0.17, y: 0.98 };
const BRACO = 0.48;
const QUADRIL_Y = 0.6;

const OSSOS = ["hips", "head", ...["left", "right"].flatMap((l) => ["UpperArm", "LowerArm", "Hand", "UpperLeg", "LowerLeg", "Foot"].map((p) => l + p))];

/** Personagens do Cine Pipoca, modelados no Blender: já vêm pintados e com os ossos pelo nome. */
const DA_CASA = [["ruiva", "Ruiva"], ["maga", "Maga"], ["guerreiro", "Guerreiro"], ["urbano", "Urbano"]].map(([id, nome]) => ({ id, nome, arquivo: `${id}.glb`, daCasa: true }));

/** Os da casa e os .vrm publicados junto com o site (scripts/listar-personagens.mjs). */
export const lista = fetch("/personagens/lista.json").then((r) => (r.ok ? r.json() : [])).catch(() => [])
  .then((vrm) => [...DA_CASA, ...vrm.filter((m) => !DA_CASA.some((d) => d.id === m.id))]);

const carregados = new Map();

/** Lê ossos, piscada e boca nas duas versões do formato (VRM 0 e VRM 1). */
async function abrir(arquivo) {
  const gltf = await new GLTFLoader().loadAsync(`/personagens/${encodeURIComponent(arquivo)}`);
  const { json } = gltf.parser;
  const v1 = json.extensions?.VRMC_vrm;
  const v0 = json.extensions?.VRM;
  if (!v1 && !v0) throw new Error("não é um arquivo VRM");

  // Marca cada objeto com o número do nó, para achá-lo de novo nas cópias.
  for (const [objeto, ref] of gltf.parser.associations) if (ref.nodes !== undefined) objeto.userData.no = ref.nodes;

  const ossos = {};
  if (v1) for (const [nome, { node }] of Object.entries(v1.humanoid.humanBones)) ossos[nome] = node;
  else for (const { bone, node } of v0.humanoid.humanBones) ossos[bone] = node;
  const falta = OSSOS.filter((n) => ossos[n] === undefined);
  if (falta.length) throw new Error(`faltam ossos: ${falta.join(", ")}`);

  const expressao = (novo, antigo) => {
    if (v1) return (v1.expressions?.preset?.[novo]?.morphTargetBinds ?? []).map((b) => ({ no: b.node, indice: b.index, peso: b.weight ?? 1 }));
    const grupo = v0.blendShapeMaster?.blendShapeGroups?.find((g) => g.presetName === antigo);
    return (grupo?.binds ?? []).flatMap((b) => json.nodes.flatMap((n, no) => (n.mesh === b.mesh ? [{ no, indice: b.index, peso: b.weight / 100 }] : [])));
  };

  gltf.scene.updateMatrixWorld(true);
  const caixa = new THREE.Box3().setFromObject(gltf.scene);
  return {
    cena: gltf.scene, ossos, piscar: expressao("blink", "blink"), boca: expressao("aa", "a"),
    escala: ALTURA / (caixa.max.y - caixa.min.y || ALTURA), chao: caixa.min.y,
    giro: v1 ? Math.PI : 0, // VRM 1 olha para +z; o avatar olha para -z
  };
}

/** Os da casa vêm de braços abertos; em repouso eles ficam junto do corpo. */
function baixarBracos(raiz) {
  raiz.updateMatrixWorld(true);
  for (const l of ["left", "right"]) {
    const cima = raiz.getObjectByName(`${l}UpperArm`), baixo = raiz.getObjectByName(`${l}LowerArm`);
    const de = cima.getWorldPosition(new THREE.Vector3());
    const agora = baixo.getWorldPosition(new THREE.Vector3()).sub(de).normalize();
    const para = new THREE.Vector3(Math.sign(agora.x) * 0.3, -1, 0).normalize();
    girar(cima, new THREE.Quaternion().setFromUnitVectors(agora, para));
  }
}

async function abrirDaCasa(arquivo) {
  const { scene } = await new GLTFLoader().loadAsync(`/personagens/${arquivo}`);
  scene.traverse((o) => (o.userData.no = o.name));
  baixarBracos(scene);
  return {
    cena: scene, ossos: Object.fromEntries(OSSOS.map((n) => [n, n])), piscar: [], boca: [], escala: 1, chao: 0, giro: Math.PI,
    peSentado: -0.24, // as pernas são mais compridas que as do boneco em código
  };
}

export async function carregarModelo(id) {
  const item = (await lista).find((m) => m.id === id);
  if (!item) return null;
  if (!carregados.has(id)) {
    carregados.set(id, (item.daCasa ? abrirDaCasa : abrir)(item.arquivo).catch((e) => {
      console.warn(`Personagem ${item.nome}: ${e.message}`);
      return null;
    }));
  }
  return carregados.get(id);
}

const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), d = new THREE.Vector3();
const meio = new THREE.Vector3(), alvo = new THREE.Vector3(), lado = new THREE.Vector3();
const q = new THREE.Quaternion(), qPai = new THREE.Quaternion(), qGiro = new THREE.Quaternion();

/** Gira `osso` no mundo pela rotação `delta`. */
function girar(osso, delta) {
  osso.getWorldQuaternion(q).premultiply(delta);
  osso.quaternion.copy(osso.parent.getWorldQuaternion(qPai).invert().multiply(q));
  osso.updateMatrixWorld(true);
}

/** Vira `osso` até que o ponto `ponta` fique na direção de `destino`. */
function apontar(osso, ponta, destino) {
  osso.getWorldPosition(a);
  ponta.getWorldPosition(b).sub(a).normalize();
  c.copy(destino).sub(a).normalize();
  girar(osso, qGiro.setFromUnitVectors(b, c));
}

/** Braço ou perna: leva a ponta até `ate` (no mundo), dobrando para o lado `para`. */
function alcancar([cima, baixo, ponta], ate, para) {
  cima.getWorldPosition(a);
  const l1 = baixo.getWorldPosition(b).distanceTo(a);
  const l2 = ponta.getWorldPosition(c).distanceTo(b);
  d.subVectors(ate, a);
  const dist = THREE.MathUtils.clamp(d.length(), Math.abs(l1 - l2) + 1e-4, l1 + l2 - 1e-4);
  d.normalize();
  const x = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist);
  para.addScaledVector(d, -para.dot(d)).normalize();
  meio.copy(a).addScaledVector(d, x).addScaledVector(para, Math.sqrt(Math.max(0, l1 * l1 - x * x)));
  apontar(cima, baixo, meio);
  apontar(baixo, ponta, ate);
}

export class ModeloVrm {
  constructor(av, modelo) {
    this.modelo = modelo;
    this.raiz = new THREE.Group();
    const copia = clone(modelo.cena);
    copia.position.y = -modelo.chao;
    this.raiz.add(copia);
    this.raiz.scale.setScalar(modelo.escala);
    this.raiz.rotation.y = modelo.giro;

    const nos = new Map();
    copia.traverse((o) => {
      if (o.userData.no !== undefined && !nos.has(o.userData.no)) nos.set(o.userData.no, o);
      o.frustumCulled = false; // a caixa do modelo não acompanha a pose
    });
    this.ossos = Object.fromEntries(OSSOS.map((n) => [n, nos.get(modelo.ossos[n])]));
    this.repouso = Object.values(this.ossos).map((o) => [o, o.quaternion.clone()]);
    const malhas = (binds) => binds.flatMap(({ no, indice, peso }) => {
      const achadas = [];
      nos.get(no)?.traverse((o) => o.morphTargetInfluences && achadas.push({ lista: o.morphTargetInfluences, indice, peso }));
      return achadas;
    });
    this.piscar = malhas(modelo.piscar);
    this.boca = malhas(modelo.boca);

    // Alturas do ombro e do quadril, com o modelo parado na origem.
    this.raiz.updateMatrixWorld(true);
    const em = (osso) => osso.getWorldPosition(new THREE.Vector3());
    const o = this.ossos;
    this.ombro = em(o.leftUpperArm);
    this.quadrilY = em(o.leftUpperLeg).y;
    this.pe = em(o.leftFoot).y;
    this.braco = em(o.leftUpperArm).distanceTo(em(o.leftLowerArm)) + em(o.leftLowerArm).distanceTo(em(o.leftHand));
    this.coxa = Math.abs(em(o.leftUpperLeg).x);

    // Esconde o boneco em código, que continua se mexendo por baixo.
    for (const parte of av.partes) parte.visible = false;
    av.corpo.add(this.raiz);
  }

  posar(av) {
    // Sentado, o quadril do modelo desce até a altura do assento.
    this.raiz.position.y = av.sentado ? QUADRIL_Y - this.quadrilY : 0;
    const dy = this.ombro.y + this.raiz.position.y - OMBRO.y; // quanto o ombro subiu
    av.balde.position.y += dy; // somado, para não perder o gesto da mordida
    if (av.copo) av.copo.position.y += dy;
    if (av.marcador) av.marcador.position.y = 0.66 + dy;
    if (av.colete) av.colete.position.y = 0.84 + dy;

    for (const [osso, giro] of this.repouso) osso.quaternion.copy(giro);
    av.grupo.updateWorldMatrix(true, false);
    av.corpo.updateMatrixWorld(true);
    const giroCorpo = av.corpo.getWorldQuaternion(new THREE.Quaternion());
    const k = this.braco / BRACO;

    ["left", "right"].forEach((nome, i) => {
      const s = i ? 1 : -1;
      // O alvo da mão é medido a partir do ombro, na proporção do braço do modelo.
      const mao = av.maos[i].position;
      alvo.set(
        s * Math.abs(this.ombro.x) + (mao.x - s * OMBRO.x) * k,
        this.ombro.y + this.raiz.position.y + (mao.y - OMBRO.y) * k,
        (mao.z) * k,
      );
      av.corpo.localToWorld(alvo);
      lado.set(s * 0.6, -0.2, 0.8).applyQuaternion(giroCorpo);
      const o = this.ossos;
      // Nos modelos, "left" é a mão esquerda de quem olha para a frente (o -x do avatar).
      alcancar([o[`${nome}UpperArm`], o[`${nome}LowerArm`], o[`${nome}Hand`]], alvo, lado);

      av.pes[i].getWorldPosition(alvo);
      alvo.y += this.pe - 0.07;
      if (av.sentado) alvo.y += this.modelo.peSentado ?? 0;
      lado.set(s * (av.joelho ?? 0), 0, -1).applyQuaternion(giroCorpo);
      alcancar([o[`${nome}UpperLeg`], o[`${nome}LowerLeg`], o[`${nome}Foot`]], alvo, lado);
    });

    // A cabeça acompanha para onde a pessoa olha.
    qGiro.copy(giroCorpo).multiply(av.cabeca.quaternion).multiply(giroCorpo.clone().invert());
    girar(this.ossos.head, qGiro);

    const fechados = av.olhos[0].scale.y < 0.5;
    for (const m of this.piscar) m.lista[m.indice] = fechados ? m.peso : 0;
    const aberta = THREE.MathUtils.clamp((av.boca.scale.y - 0.25) / 1.1, 0, 1);
    for (const m of this.boca) m.lista[m.indice] = aberta * m.peso;
  }
}
