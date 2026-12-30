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
  ["examples/jsm/objects/Reflector.js", "addons/objects/Reflector.js"],
  ["examples/jsm/postprocessing/EffectComposer.js", "addons/postprocessing/EffectComposer.js"],
  ["examples/jsm/postprocessing/RenderPass.js", "addons/postprocessing/RenderPass.js"],
  ["examples/jsm/postprocessing/ShaderPass.js", "addons/postprocessing/ShaderPass.js"],
  ["examples/jsm/postprocessing/MaskPass.js", "addons/postprocessing/MaskPass.js"],
  ["examples/jsm/postprocessing/Pass.js", "addons/postprocessing/Pass.js"],
  ["examples/jsm/postprocessing/UnrealBloomPass.js", "addons/postprocessing/UnrealBloomPass.js"],
  ["examples/jsm/postprocessing/OutputPass.js", "addons/postprocessing/OutputPass.js"],
  ["examples/jsm/shaders/CopyShader.js", "addons/shaders/CopyShader.js"],
  ["examples/jsm/shaders/LuminosityHighPassShader.js", "addons/shaders/LuminosityHighPassShader.js"],
  ["examples/jsm/shaders/OutputShader.js", "addons/shaders/OutputShader.js"],
  ["LICENSE", "LICENSE"],
];

await rm(destino, { recursive: true, force: true });
for (const [de, para] of arquivos) {
  const alvo = join(destino, para);
  await mkdir(dirname(alvo), { recursive: true });
  await cp(join(origem, de), alvo);
}
console.log(`Three.js copiado para ${destino}`);
