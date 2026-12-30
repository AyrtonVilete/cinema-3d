// A cópia do CS 1.6 de cada pessoa, guardada só no navegador dela (IndexedDB). Nada sai daqui.
const BANCO = "cine-pipoca-cs16", ARQUIVOS = "arquivos", FICHA = "ficha";
const LOTE = 40;

const pedido = (r) => new Promise((ok, falhar) => {
  r.onsuccess = () => ok(r.result);
  r.onerror = () => falhar(r.error);
});
const fim = (t) => new Promise((ok, falhar) => {
  t.oncomplete = ok;
  t.onerror = t.onabort = () => falhar(t.error);
});
let banco = null;
function abrir() {
  banco ??= (() => {
    const r = indexedDB.open(BANCO, 1);
    r.onupgradeneeded = () => [ARQUIVOS, FICHA].forEach((n) => r.result.createObjectStore(n));
    return pedido(r);
  })().catch((e) => {
    banco = null;
    throw e;
  });
  return banco;
}

/** { caminhos, mapas } da cópia guardada, ou nulo. */
export async function ficha() {
  const b = await abrir();
  return (await pedido(b.transaction(FICHA).objectStore(FICHA).get("cs"))) ?? null;
}
export async function apagar() {
  const b = await abrir();
  const t = b.transaction([ARQUIVOS, FICHA], "readwrite");
  t.objectStore(FICHA).clear();
  t.objectStore(ARQUIVOS).clear();
  return fim(t);
}
export async function ler(caminho) {
  const b = await abrir();
  const blob = await pedido(b.transaction(ARQUIVOS).objectStore(ARQUIVOS).get(caminho));
  if (!blob) throw new Error(`Falta o arquivo ${caminho}`);
  return blob;
}
/** Troca a cópia guardada. A ficha é a última a entrar: uma cópia pela metade não conta. */
export async function guardar(arquivos, mapas, aoProgredir) {
  await navigator.storage?.persist?.().catch(() => {});
  await apagar();
  const b = await abrir();
  for (let i = 0; i < arquivos.length; i += LOTE) {
    const t = b.transaction(ARQUIVOS, "readwrite");
    for (const [caminho, arquivo] of arquivos.slice(i, i + LOTE)) t.objectStore(ARQUIVOS).put(arquivo, caminho);
    await fim(t);
    aoProgredir(Math.min(1, (i + LOTE) / arquivos.length));
  }
  const nova = { caminhos: arquivos.map(([c]) => c), mapas };
  const t = b.transaction(FICHA, "readwrite");
  t.objectStore(FICHA).put(nova, "cs");
  await fim(t);
  return nova;
}
