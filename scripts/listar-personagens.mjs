// Gera public/personagens/lista.json com os arquivos .vrm da pasta.
import { mkdir, readdir, stat, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const LIMITE = 25 * 1024 * 1024; // maior arquivo que o Cloudflare aceita publicar
const pasta = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "personagens");
await mkdir(pasta, { recursive: true });

const lista = [];
for (const arquivo of (await readdir(pasta)).filter((a) => /\.vrm$/i.test(a)).sort()) {
  const { size } = await stat(join(pasta, arquivo));
  const mb = (size / 1048576).toFixed(1);
  if (size > LIMITE) {
    console.error(`${arquivo} tem ${mb} MB; o limite é 25 MB. No VRoid Studio, exporte reduzindo texturas e polígonos.`);
    process.exit(1);
  }
  const nome = arquivo.replace(/\.vrm$/i, "");
  const id = nome.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
  if (!id || lista.some((m) => m.id === id)) {
    console.error(`Renomeie ${arquivo}: o nome precisa ser diferente dos outros e ter letras ou números.`);
    process.exit(1);
  }
  lista.push({ id, nome: nome.slice(0, 20), arquivo });
  console.log(`personagem: ${nome} (${mb} MB)`);
}
await writeFile(join(pasta, "lista.json"), JSON.stringify(lista));
console.log(`${lista.length} personagem(ns) .vrm`);
