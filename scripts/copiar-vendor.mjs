// Copia o Three.js do node_modules para public/vendor (o projeto não tem etapa de build).
import { cp, mkdir, rm } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const raiz = join(dirname(fileURLToPath(import.meta.url)), "..");
const origem = join(raiz, "node_modules", "three");
const destino = join(raiz, "public", "vendor", "three");

const arquivos = [
  ["build/three.module.js", "three.module.js"],
  ["build/three.core.js", "three.core.js"],
  ["examples/jsm/geometries/RoundedBoxGeometry.js", "addons/geometries/RoundedBoxGeometry.js"],
  ["examples/jsm/utils/BufferGeometryUtils.js", "addons/utils/BufferGeometryUtils.js"],
  ["examples/jsm/utils/SkeletonUtils.js", "addons/utils/SkeletonUtils.js"],
  ["examples/jsm/loaders/GLTFLoader.js", "addons/loaders/GLTFLoader.js"],
  ["LICENSE", "LICENSE"],
];

await rm(destino, { recursive: true, force: true });
for (const [de, para] of arquivos) {
  const alvo = join(destino, para);
  await mkdir(dirname(alvo), { recursive: true });
  await cp(join(origem, de), alvo);
}
console.log(`Three.js copiado para ${destino}`);
