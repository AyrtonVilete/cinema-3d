// Personagens anime modelados no Blender (blender/personagens.py). Um só arquivo traz o
// esqueleto e todas as peças; cada pessoa fica com uma cópia só das que escolheu.
// As poses continuam vindo do boneco em código, do mesmo jeito que nos .vrm.
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { clone } from "three/addons/utils/SkeletonUtils.js";
import { CORES_VISUAL, PECAS } from "./comum.js";
import { ModeloVrm } from "./vrm.js";

const carregados = new Map();
/** O arquivo que este visual usa: o das peças montáveis ou o de um personagem pronto. */
export function carregarAnime(visual) {
  const proprio = PECAS.personagem.itens[visual?.personagem ?? 0]?.[0];
  const nome = proprio ?? "anime";
  if (!carregados.has(nome)) {
    carregados.set(nome, new GLTFLoader().loadAsync(`/personagens/${nome}.glb`).then((g) => {
      g.scene.traverse((o) => (o.userData.no = o.name));
      g.scene.userData.proprio = !!proprio;
      return g.scene;
    }).catch((e) => {
      console.warn(`Personagens: ${e.message}`);
      carregados.delete(nome);
      return null;
    }));
  }
  return carregados.get(nome);
}

// ---------- materiais ----------

// Sombra em três tons, como em desenho.
const tons = new THREE.DataTexture(new Uint8Array([150, 215, 255]), 3, 1, THREE.RedFormat);
tons.needsUpdate = true;

const FIXAS = { preto: "#22212a", branco: "#f6f3ee", sola: "#f4f1ec", ouro: "#f1c04f", metal: "#b9c0cc", vidro: "#6fb8d8", cima2: "#f4f1ec" };

/** Traço escuro em volta: a mesma peça do avesso, um dedinho maior. */
const contorno = new THREE.MeshBasicMaterial({ color: "#21121c", side: THREE.BackSide });
contorno.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace("#include <begin_vertex>", "vec3 transformed = position + normalize(normal) * 0.0032;");
};

// ---------- rosto ----------

const rostos = new Map();

/** Desenha o rosto no quadrado de 0,32 m que o modelo projeta de frente (1600 px por metro). */
function texturaRosto(pele, olho, cabelo, fechado, falando) {
  const chave = [pele, olho, cabelo, fechado, falando].join();
  if (rostos.has(chave)) return rostos.get(chave);
  const c = Object.assign(document.createElement("canvas"), { width: 512, height: 512 });
  const g = c.getContext("2d");
  g.fillStyle = pele;
  g.fillRect(0, 0, 512, 512);
  g.lineCap = "round";
  g.lineJoin = "round";
  const escuro = new THREE.Color(cabelo).multiplyScalar(0.45).getStyle();
  const oval = (x, y, rx, ry, tinta) => {
    g.fillStyle = tinta;
    g.beginPath();
    g.ellipse(x, y, rx, ry, 0, 0, 7);
    g.fill();
  };
  const linha = (grossura, tinta, x0, y0, cx, cy, x1, y1) => {
    g.strokeStyle = tinta;
    g.lineWidth = grossura;
    g.beginPath();
    g.moveTo(x0, y0);
    g.quadraticCurveTo(cx, cy, x1, y1);
    g.stroke();
  };
  for (const l of [-1, 1]) {
    const x = 256 + l * 82, y = 278;
    // bochecha
    const b = g.createRadialGradient(256 + l * 118, 330, 2, 256 + l * 118, 330, 34);
    b.addColorStop(0, "rgba(255,110,120,.38)");
    b.addColorStop(1, "rgba(255,110,120,0)");
    oval(256 + l * 118, 330, 34, 34, b);
    linha(8, escuro, x - l * 34, 215, x + l * 4, 198, x + l * 40, 214); // sobrancelha
    if (fechado) {
      linha(11, "#2a1620", x - 36, y + 4, x, y + 28, x + 36, y + 4);
      continue;
    }
    g.save();
    g.beginPath();
    g.ellipse(x, y, 37, 45, 0, 0, 7);
    g.clip();
    g.fillStyle = "#fdfbf8";
    g.fillRect(x - 45, y - 50, 90, 100);
    const iris = g.createLinearGradient(0, y - 40, 0, y + 46);
    iris.addColorStop(0, "#1a0e16");
    iris.addColorStop(0.45, olho);
    iris.addColorStop(1, new THREE.Color(olho).lerp(new THREE.Color("#fff2c8"), 0.65).getStyle());
    oval(x - l * 3, y + 3, 28, 42, iris);
    oval(x - l * 3, y + 2, 12, 20, "#180c14");
    const sombra = g.createLinearGradient(0, y - 45, 0, y - 10);
    sombra.addColorStop(0, "rgba(40,16,40,.55)");
    sombra.addColorStop(1, "rgba(40,16,40,0)");
    g.fillStyle = sombra;
    g.fillRect(x - 45, y - 50, 90, 45);
    oval(x - 12, y - 18, 10, 13, "#ffffff");
    oval(x + 12, y + 22, 5, 6, "#ffffff");
    g.restore();
    linha(13, "#2a1620", x - l * 37, y - 24, x, y - 62, x + l * 41, y - 26); // cílios de cima
    linha(8, "#2a1620", x + l * 36, y - 30, x + l * 44, y - 30, x + l * 52, y - 40);
    linha(4, "rgba(90,40,45,.7)", x - l * 16, y + 46, x + l * 6, y + 52, x + l * 27, y + 38);
    linha(3, "rgba(120,60,55,.45)", x - l * 24, y - 62, x + l * 4, y - 74, x + l * 34, y - 56); // dobra
  }
  if (falando) {
    oval(256, 366, 15, 18, "#8a2b3c");
    oval(256, 374, 10, 8, "#e0707c");
  } else linha(5, "#9a3b48", 232, 360, 256, 376, 280, 360);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.flipY = false; // o glTF mede o V de cima para baixo
  t.anisotropy = 4;
  rostos.set(chave, t);
  return t;
}

// ---------- montagem ----------

const escolha = (v, parte) => PECAS[parte].itens[v[parte]][0];
const tinta = (v, campo) => CORES_VISUAL[campo].cores[v[campo]];

/** Quais peças do arquivo formam este visual, e a cor de cada uma. */
function pecasDe(v) {
  const chapeu = escolha(v, "chapeu"), rosto = escolha(v, "rosto"), costas = escolha(v, "costas");
  const cima = escolha(v, "cima"), baixo = escolha(v, "baixo");
  let cabelo = escolha(v, "cabelo");
  // Cabelo alto atravessaria o chapéu.
  if (["bone", "touca", "cartola"].includes(chapeu) && ["espetado", "topete", "black", "coque"].includes(cabelo)) cabelo = "curto";
  const acess = tinta(v, "corAcess");
  const lista = new Map([["pele__cabeca"], ["pele__base"], ["pele__maos"]].map(([n]) => [n, {}]));
  if (["camiseta", "regata", "kimono"].includes(cima)) lista.set("pele__bracos", {});
  if (["regata", "kimono"].includes(cima)) lista.set("pele__tronco", {});
  if (["short", "saia", "longa"].includes(baixo)) lista.set("pele__pernas", {});
  if (cabelo) lista.set(`cabelo__${cabelo}`, { acess });
  lista.set(`cima__${cima}`, { cima: tinta(v, "corCima") });
  lista.set(`baixo__${baixo}`, { baixo: tinta(v, "corBaixo") });
  lista.set(`sapato__${escolha(v, "sapato")}`, { sapato: tinta(v, "corSapato") });
  if (chapeu) lista.set(`chapeu__${chapeu}`, { acess });
  if (rosto) lista.set(`rosto__${rosto}`, { acess });
  if (costas) lista.set(`costas__${costas}`, { acess });
  return lista;
}

/** Os prontos vêm de braços abertos; em repouso eles ficam junto do corpo. */
function baixarBracos(raiz) {
  raiz.updateMatrixWorld(true);
  for (const l of ["left", "right"]) {
    const cima = raiz.getObjectByName(`${l}UpperArm`), baixo = raiz.getObjectByName(`${l}LowerArm`);
    const de = cima.getWorldPosition(new THREE.Vector3());
    const agora = baixo.getWorldPosition(new THREE.Vector3()).sub(de).normalize();
    const alvo = new THREE.Vector3(Math.sign(agora.x) * 0.3, -1, 0).normalize();
    const mundo = cima.getWorldQuaternion(new THREE.Quaternion()).premultiply(new THREE.Quaternion().setFromUnitVectors(agora, alvo));
    cima.quaternion.copy(cima.parent.getWorldQuaternion(new THREE.Quaternion()).invert().multiply(mundo));
  }
  raiz.updateMatrixWorld(true);
}

/**
 * Cópia do modelo só com as peças do visual. A frente é o +z.
 * Devolve a raiz, os materiais criados e o material do rosto.
 */
export function montarAnime(base, v) {
  const raiz = clone(base);
  if (base.userData.proprio) {
    // Já vem pintado; formas e materiais são compartilhados entre as cópias.
    raiz.traverse((o) => o.isMesh && (o.frustumCulled = false));
    baixarBracos(raiz);
    return { raiz, materiais: [], expressao() {} };
  }
  const materiais = new Map();
  const pele = tinta(v, "pele"), cabelo = tinta(v, "corCabelo"), olho = tinta(v, "olho");
  let rosto = null;
  const material = (nome, cores) => {
    const cor = nome === "pele" ? pele : nome === "cabelo" ? cabelo
      : nome === "baixo2" ? new THREE.Color(cores.baixo ?? "#2b3252").multiplyScalar(0.55).getStyle()
        : cores[nome] ?? FIXAS[nome] ?? "#888888";
    const chave = `${nome}|${cor}`;
    if (!materiais.has(chave)) {
      materiais.set(chave, new THREE.MeshToonMaterial({
        color: cor, gradientMap: tons, side: THREE.DoubleSide,
        ...(nome === "vidro" && { transparent: true, opacity: 0.55 }),
      }));
    }
    return materiais.get(chave);
  };

  const quer = pecasDe(v);
  const malhas = [];
  raiz.traverse((o) => o.isSkinnedMesh && malhas.push(o));
  for (const m of malhas) {
    // Peça com mais de um material vira um grupo com o nome dela.
    const dono = m.name.includes("__") && quer.has(m.name) ? m : m.parent;
    const cores = quer.get(dono.name);
    if (!cores) {
      m.removeFromParent();
      continue;
    }
    const nome = m.material.name;
    if (nome === "rosto") {
      rosto ??= new THREE.MeshToonMaterial({ gradientMap: tons, map: texturaRosto(pele, olho, cabelo, false, false) });
      m.material = rosto;
    } else m.material = material(nome, cores);
    m.frustumCulled = false; // a caixa do modelo não acompanha a pose
    if (nome === "pele" && dono.name === "pele__base") continue; // no nariz, o traço vira uma argola
    const traco = new THREE.SkinnedMesh(m.geometry, contorno);
    traco.bind(m.skeleton, m.bindMatrix);
    traco.position.copy(m.position);
    traco.quaternion.copy(m.quaternion);
    traco.scale.copy(m.scale);
    traco.frustumCulled = false;
    traco.userData.traco = true;
    m.parent.add(traco);
  }
  const criados = [...materiais.values(), ...(rosto ? [rosto] : [])];
  return {
    raiz, materiais: criados,
    expressao(fechado, falando) {
      const t = texturaRosto(pele, olho, cabelo, fechado, falando);
      if (rosto && rosto.map !== t) rosto.map = t;
    },
  };
}

const nomeDoOsso = (n) => [n, n];
const OSSOS = ["hips", "head", ...["left", "right"].flatMap((l) => ["UpperArm", "LowerArm", "Hand", "UpperLeg", "LowerLeg", "Foot"].map((p) => l + p))];

export class ModeloAnime extends ModeloVrm {
  constructor(av, base, visual) {
    const m = montarAnime(base, visual);
    super(av, { cena: m.raiz, ossos: Object.fromEntries(OSSOS.map(nomeDoOsso)), piscar: [], boca: [], escala: 1, chao: 0, giro: Math.PI });
    this.anime = m;
    this.peSentado = -0.24; // as pernas são mais compridas que as do boneco em código
  }

  posar(av) {
    super.posar(av);
    this.anime.expressao(av.olhos[0].scale.y < 0.5, av.boca.scale.y > 0.55);
  }

  soltar(av) {
    av.corpo.remove(this.raiz);
    this.anime.materiais.forEach((m) => m.dispose());
  }
}
