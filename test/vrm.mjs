// Personagens .vrm: monta dois arquivos de teste (VRM 0 e VRM 1), entra no saguão e confere
// se os ossos acompanham o avatar. Os arquivos são apagados no fim.
import { execFileSync } from "node:child_process";
import { rm, writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateSync, crc32 } from "node:zlib";
import { CAPTURAS, ate, conferir, dormir, encerrar, entrar, teletransportar } from "./apoio.mjs";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const pasta = join(raiz, "public", "personagens");

function png() {
  const bloco = (tipo, dados) => {
    const corpo = Buffer.concat([Buffer.from(tipo), dados]);
    const n = Buffer.alloc(4), soma = Buffer.alloc(4);
    n.writeUInt32BE(dados.length);
    soma.writeUInt32BE(crc32(corpo));
    return Buffer.concat([n, corpo, soma]);
  };
  const ihdr = Buffer.from([0, 0, 0, 1, 0, 0, 0, 1, 8, 2, 0, 0, 0]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), bloco("IHDR", ihdr), bloco("IDAT", deflateSync(Buffer.from([0, 120, 220, 190]))), bloco("IEND", Buffer.alloc(0))]);
}

/** Boneco de caixas com esqueleto. No VRM 1 a frente é +z; no VRM 0, -z. */
function criarVrm(versao) {
  const f = versao === 1 ? 1 : -1; // o lado esquerdo do modelo é +x no VRM 1
  const ossos = [["hips", null, [0, 0.85, 0]], ["head", "hips", [0, 1.4, 0]]];
  for (const [l, s] of [["left", f], ["right", -f]]) {
    ossos.push([`${l}UpperArm`, "hips", [s * 0.15, 1.3, 0]], [`${l}LowerArm`, `${l}UpperArm`, [s * 0.4, 1.3, 0]], [`${l}Hand`, `${l}LowerArm`, [s * 0.63, 1.3, 0]]);
    ossos.push([`${l}UpperLeg`, "hips", [s * 0.09, 0.82, 0]], [`${l}LowerLeg`, `${l}UpperLeg`, [s * 0.09, 0.45, 0]], [`${l}Foot`, `${l}LowerLeg`, [s * 0.09, 0.08, 0]]);
  }
  const indice = Object.fromEntries(ossos.map(([n], i) => [n, i]));
  const pos = [], nor = [], uv = [], juntas = [], pesos = [], piscada = [], ind = [];

  const caixa = (min, max, osso, olho = false) => {
    for (let eixo = 0; eixo < 3; eixo++) {
      for (const lado of [0, 1]) {
        const [u, v] = [(eixo + 1) % 3, (eixo + 2) % 3];
        const base = pos.length / 3;
        for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 1]]) {
          const p = [0, 0, 0], n = [0, 0, 0];
          p[eixo] = (lado ? max : min)[eixo];
          p[u] = (a ? max : min)[u];
          p[v] = (b ? max : min)[v];
          n[eixo] = lado ? 1 : -1;
          pos.push(...p);
          nor.push(...n);
          uv.push(a, b);
          juntas.push(indice[osso], 0, 0, 0);
          pesos.push(1, 0, 0, 0);
          piscada.push(0, olho ? (min[1] + max[1]) / 2 - p[1] : 0, 0);
        }
        ind.push(...(lado ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]).map((i) => base + i));
      }
    }
  };
  const barra = (de, ate, g, osso) => {
    const a = ossos[indice[de]][2], b = ossos[indice[ate]][2];
    caixa(a.map((x, i) => Math.min(x, b[i]) - g), a.map((x, i) => Math.max(x, b[i]) + g), osso);
  };
  caixa([-0.15, 0.82, -0.08], [0.15, 1.36, 0.08], "hips");
  caixa([-0.13, 1.38, -0.12], [0.13, 1.65, 0.12], "head");
  for (const x of [-0.06, 0.06]) caixa([x - 0.025, 1.5, f * 0.13 - 0.006], [x + 0.025, 1.56, f * 0.13 + 0.006], "head", true);
  for (const l of ["left", "right"]) {
    barra(`${l}UpperArm`, `${l}LowerArm`, 0.045, `${l}UpperArm`);
    barra(`${l}LowerArm`, `${l}Hand`, 0.038, `${l}LowerArm`);
    barra(`${l}UpperLeg`, `${l}LowerLeg`, 0.065, `${l}UpperLeg`);
    barra(`${l}LowerLeg`, `${l}Foot`, 0.05, `${l}LowerLeg`);
    const [x] = ossos[indice[`${l}Foot`]][2];
    caixa([x - 0.06, 0, Math.min(-0.05 * f, 0.15 * f)], [x + 0.06, 0.09, Math.max(-0.05 * f, 0.15 * f)], `${l}Foot`);
  }

  const partes = [], vistas = [], acessores = [];
  let tamanho = 0;
  const vista = (dados) => {
    const b = Buffer.concat([dados, Buffer.alloc((4 - (dados.length % 4)) % 4)]);
    vistas.push({ buffer: 0, byteOffset: tamanho, byteLength: dados.length });
    partes.push(b);
    tamanho += b.length;
    return vistas.length - 1;
  };
  const acessor = (lista, Tipo, componentType, type, n, extra = {}) =>
    acessores.push({ bufferView: vista(Buffer.from(new Tipo(lista).buffer)), componentType, type, count: lista.length / n, ...extra }) - 1;
  const limites = (l) => ({ min: [0, 1, 2].map((e) => Math.min(...l.filter((_, i) => i % 3 === e))), max: [0, 1, 2].map((e) => Math.max(...l.filter((_, i) => i % 3 === e))) });

  const primitiva = {
    attributes: {
      POSITION: acessor(pos, Float32Array, 5126, "VEC3", 3, limites(pos)),
      NORMAL: acessor(nor, Float32Array, 5126, "VEC3", 3),
      TEXCOORD_0: acessor(uv, Float32Array, 5126, "VEC2", 2),
      JOINTS_0: acessor(juntas, Uint8Array, 5121, "VEC4", 4),
      WEIGHTS_0: acessor(pesos, Float32Array, 5126, "VEC4", 4),
    },
    indices: acessor(ind, Uint16Array, 5123, "SCALAR", 1),
    targets: [{ POSITION: acessor(piscada, Float32Array, 5126, "VEC3", 3, limites(piscada)) }],
    material: 0,
  };
  const inversas = acessor(ossos.flatMap(([, , [x, y, z]]) => [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, -x, -y, -z, 1]), Float32Array, 5126, "MAT4", 16);
  const imagem = vista(png());

  const nos = ossos.map(([nome, pai, p]) => ({ name: nome, translation: p.map((x, i) => x - (pai ? ossos[indice[pai]][2][i] : 0)) }));
  ossos.forEach(([, pai], i) => pai && (nos[indice[pai]].children ??= []).push(i));
  const malha = nos.push({ name: "malha", mesh: 0, skin: 0 }) - 1;

  const vrm = versao === 1
    ? { VRMC_vrm: { specVersion: "1.0", humanoid: { humanBones: Object.fromEntries(ossos.map(([n], i) => [n, { node: i }])) }, expressions: { preset: { blink: { morphTargetBinds: [{ node: malha, index: 0, weight: 1 }] } } } } }
    : { VRM: { humanoid: { humanBones: ossos.map(([n], i) => ({ bone: n, node: i })) }, blendShapeMaster: { blendShapeGroups: [{ presetName: "blink", binds: [{ mesh: 0, index: 0, weight: 100 }] }] } } };

  const json = Buffer.from(JSON.stringify({
    asset: { version: "2.0" }, scene: 0, scenes: [{ nodes: [0, malha] }], nodes: nos,
    meshes: [{ primitives: [primitiva] }], skins: [{ joints: ossos.map((_, i) => i), inverseBindMatrices: inversas }],
    materials: [{ pbrMetallicRoughness: { baseColorTexture: { index: 0 }, metallicFactor: 0 } }],
    textures: [{ source: 0 }], images: [{ bufferView: imagem, mimeType: "image/png" }],
    accessors: acessores, bufferViews: vistas, buffers: [{ byteLength: tamanho }],
    extensionsUsed: Object.keys(vrm), extensions: vrm,
  }));
  const texto = Buffer.concat([json, Buffer.alloc((4 - (json.length % 4)) % 4, " ")]);
  const cabecalho = (...n) => Buffer.from(new Uint32Array(n).buffer);
  return Buffer.concat([cabecalho(0x46546c67, 2, 28 + texto.length + tamanho), cabecalho(texto.length, 0x4e4f534a), texto, cabecalho(tamanho, 0x004e4942), ...partes]);
}

const arquivos = [["Teste Zero.vrm", 0], ["Teste Um.vrm", 1]];
const listar = () => execFileSync(process.execPath, [join(raiz, "scripts", "listar-personagens.mjs")]);
for (const [nome, v] of arquivos) await writeFile(join(pasta, nome), criarVrm(v));
listar();

try {
  await dormir(2500); // o servidor local percebe os arquivos novos
  const p = await entrar("Ana", { area: "saguao" });
  const botoes = await p.locator("#personagens button").allTextContents();
  conferir("os .vrm aparecem na entrada", botoes.includes("Teste Zero") && botoes.includes("Teste Um"), botoes.join(", "));

  await p.evaluate(async () => {
    const { Avatar } = await import("/js/avatar.js");
    window.v = ["teste-zero", "teste-um"].map((modelo, i) => new Avatar(cine.cena, { id: "b" + i, nome: modelo, cor: "#3d8bff", estilo: 0, acess: 0, modelo, p: [-0.7 + i * 1.4, 3.6], r: [Math.PI, 0], assento: -1, mudo: false, pipoca: i === 1, area: "saguao" }, cine.mundo));
    let antes = performance.now();
    const laco = (t) => { const dt = Math.min(0.05, (t - antes) / 1000); antes = t; window.v.forEach((a) => a.atualizar(dt, t / 1000)); requestAnimationFrame(laco); };
    requestAnimationFrame(laco);
  });
  conferir("os dois modelos carregam", await ate(p, () => window.v.every((a) => a.vrm)));
  await dormir(500);

  /** Distância entre cada mão/pé do modelo e o alvo, e para que lado está o nariz. */
  const medir = () => p.evaluate(() => window.v.map((a) => {
    const V = a.grupo.position.constructor;
    const local = (o) => a.corpo.worldToLocal(o.getWorldPosition(new V()));
    const o = a.vrm.ossos;
    const pes = ["leftFoot", "rightFoot"].map((n, i) => local(o[n]).distanceTo(local(a.pes[i])));
    return { esquerda: local(o.leftHand).x, direita: local(o.rightHand).x, pes, mao: local(o.leftHand).y, quadril: local(o.hips).y, escondido: a.partes.every((x) => !x.visible) };
  }));
  const em = await medir();
  conferir("mão esquerda do lado certo nas duas versões", em.every((m) => m.esquerda < 0 && m.direita > 0), JSON.stringify(em.map((m) => [m.esquerda, m.direita])));
  conferir("pés seguem o avatar", em.every((m) => m.pes.every((d) => d < 0.08)), JSON.stringify(em.map((m) => m.pes)));
  conferir("braços abaixados, fora da pose em T", em.every((m) => m.mao < 1.1), JSON.stringify(em.map((m) => m.mao)));
  conferir("boneco em código fica escondido", em.every((m) => m.escondido));

  await teletransportar(p, 0, 6, 0, -0.16);
  await dormir(900);
  await p.screenshot({ path: join(CAPTURAS, "vrm.png") });

  await p.evaluate(() => window.v.forEach((a) => a.definirEmote(4))); // dormir
  await dormir(700);
  conferir("dormindo, os olhos fecham", await p.evaluate(() => window.v.every((a) => a.vrm.piscar.length === 1 && a.vrm.piscar[0].lista[0] === 1)));
  await p.evaluate(() => window.v.forEach((a) => a.remover()));
} finally {
  for (const [nome] of arquivos) await rm(join(pasta, nome), { force: true });
  listar();
}
await encerrar();
