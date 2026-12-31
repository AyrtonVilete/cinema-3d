// Jogos em mais de um arquivo ou que dependem de uma BIOS: CDs de PlayStation e Saturn e os
// pacotes de Neo Geo. Aqui só se confere e organiza o que a pessoa escolheu; nada sai do computador.
import { CONSOLES, reconhecer } from "./consoles.js";

export const MAX_DISCO = 900 * 1024 * 1024; // um CD cheio tem uns 750 MB
const TAMANHO_BIOS = 512 * 1024;

const extensao = (nome) => nome.split(".").pop().toLowerCase();
const base = (nome) => nome.split(/[\\/]/).pop();
/** O nome vira caminho dentro do emulador e linha do .cue. */
const limpo = (nome) => base(nome).replace(/["<>|*?:\p{Cc}]/gu, "_");
const texto = (bytes, onde, n) => String.fromCharCode(...bytes.subarray(onde, onde + n));

const ehBios = (arquivo, console) => (console.pacote
  ? console.bios.arquivos.includes(base(arquivo.name).toLowerCase())
  : arquivo.size === TAMANHO_BIOS && ["bin", "rom"].includes(extensao(arquivo.name)));

/** Pelo começo da trilha de dados: { console, setor }, ou nulo se não for um disco. */
export function lerTrilha(bytes) {
  const cru = bytes[0] === 0 && bytes[11] === 0 && bytes.subarray(1, 11).every((b) => b === 0xff);
  const setor = cru ? 2352 : 2048;
  const dados = cru ? (bytes[15] === 2 ? 24 : 16) : 0;
  if (texto(bytes, dados, 15) === "SEGA SEGASATURN") return { console: "saturn", setor };
  const volume = 16 * setor + dados;
  if (texto(bytes, volume, 6) !== "\x01CD001") return cru ? { console: null, setor } : null;
  return { console: texto(bytes, volume + 8, 11) === "PLAYSTATION" ? "ps1" : null, setor };
}

const comeco = async (arquivo, n = 0xa000) => new Uint8Array(await arquivo.slice(0, n).arrayBuffer());
const erro = (texto) => ({ erro: texto });
const deOutro = (id) => erro(`Este é um jogo de ${CONSOLES[id].imita}. Vá à sala ${CONSOLES[id].nome} para jogar.`);

/**
 * Separa a BIOS do jogo e monta o que o emulador vai abrir:
 * { bios, erro } ou { bios, nome, principal, arquivos: [{ nome, dados }] }, com `zip` se for para extrair.
 */
export async function prepararJogo(escolhidos, console) {
  const bios = escolhidos.find((a) => ehBios(a, console)) ?? null;
  const jogo = escolhidos.filter((a) => !ehBios(a, console));
  if (!jogo.length) return { bios };
  if (jogo.reduce((n, a) => n + a.size, 0) > MAX_DISCO) return { bios, ...erro("Esses arquivos são grandes demais para um jogo só.") };
  return { bios, ...(await (console.pacote ? prepararPacote : prepararDisco)(jogo, console)) };
}

async function prepararPacote(jogo, console) {
  for (const a of jogo) {
    const inicio = await comeco(a);
    if (texto(inicio, 0, 4) === "PK\x03\x04") continue;
    const outro = reconhecer(new Uint8Array(await a.arrayBuffer()));
    return outro ? deOutro(outro[0]) : erro(`Isso não parece um jogo de ${console.imita}. Use o .zip do jogo, sem extrair e sem mudar o nome.`);
  }
  // Uma versão alternativa precisa do pacote do jogo original junto, e é sempre a menor dos dois.
  const [principal] = jogo.toSorted((a, b) => a.size - b.size);
  return { nome: principal.name, principal: principal.name, arquivos: jogo.map((a) => ({ nome: a.name, dados: a })) };
}

async function prepararDisco(jogo, console) {
  const zip = jogo.find((a) => extensao(a.name) === "zip");
  if (zip) return jogo.length > 1 ? erro("Escolha só o .zip, ou os arquivos do disco já extraídos.") : { nome: zip.name, principal: zip.name, zip: true, arquivos: [{ nome: zip.name, dados: zip }] };
  const cues = jogo.filter((a) => extensao(a.name) === "cue");
  if (cues.length > 1) return erro("Escolha um disco por vez: só um arquivo .cue.");
  const trilhas = jogo.filter((a) => a !== cues[0]);
  if (cues.length) return comCue(cues[0], trilhas, console);
  if (trilhas.length > 1) return erro("Este disco tem vários arquivos: escolha também o .cue dele.");

  const [arquivo] = trilhas, tipo = extensao(arquivo.name), nome = limpo(arquivo.name);
  if (!console.extensoes.includes(tipo)) return naoParece(arquivo, console);
  const inicio = await comeco(arquivo);
  if (tipo === "chd" || tipo === "pbp") {
    if (texto(inicio, 0, 8) !== "MComprHD" && texto(inicio, 0, 4) !== "\0PBP") return naoParece(arquivo, console);
    return { nome, principal: nome, arquivos: [{ nome, dados: arquivo }] };
  }
  const trilha = lerTrilha(inicio);
  if (!trilha) return naoParece(arquivo, console);
  if (trilha.console && trilha.console !== console.id) return deOutro(trilha.console);
  // Sem .cue, faz um: o disco é uma trilha só.
  const modo = trilha.setor === 2048 ? "MODE1/2048" : inicio[15] === 2 ? "MODE2/2352" : "MODE1/2352";
  const cue = nome.replace(/\.[^.]+$/, "") + ".cue";
  return { nome, principal: cue, arquivos: [{ nome, dados: arquivo }, { nome: cue, dados: new Blob([`FILE "${nome}" BINARY\n  TRACK 01 ${modo}\n    INDEX 01 00:00:00\n`]) }] };
}

async function comCue(cue, trilhas, console) {
  const linhas = (await cue.text()).split(/\r?\n/);
  const pedidos = linhas.map((l) => /^\s*FILE\s+(?:"([^"]+)"|(\S+))\s+(\S+)/i.exec(l));
  const nomes = pedidos.filter(Boolean).map((p) => base(p[1] ?? p[2]));
  if (!nomes.length) return erro("Não consegui ler esse .cue.");
  const achar = (nome) => trilhas.find((t) => t.name.toLowerCase() === nome.toLowerCase())
    ?? (nomes.length === 1 && trilhas.length === 1 ? trilhas[0] : null); // renomeado, mas só há um
  const faltam = nomes.filter((n) => !achar(n));
  if (faltam.length) return erro(`Falta escolher junto: ${faltam.slice(0, 3).join(", ")}${faltam.length > 3 ? ` e mais ${faltam.length - 3}` : ""}. Selecione o .cue e todos os arquivos do disco de uma vez.`);
  const trilha = lerTrilha(await comeco(achar(nomes[0])));
  if (trilha?.console && trilha.console !== console.id) return deOutro(trilha.console);
  const novo = linhas.map((l, i) => (pedidos[i] ? `FILE "${limpo(achar(base(pedidos[i][1] ?? pedidos[i][2])).name)}" ${pedidos[i][3]}` : l)).join("\n");
  const usados = [...new Set(nomes.map(achar))];
  const principal = limpo(cue.name);
  return { nome: principal, principal, arquivos: [...usados.map((t) => ({ nome: limpo(t.name), dados: t })), { nome: principal, dados: new Blob([novo]) }] };
}

async function naoParece(arquivo, console) {
  const outro = arquivo.size < 128 * 1024 * 1024 && reconhecer(new Uint8Array(await arquivo.arrayBuffer()));
  return outro ? deOutro(outro[0]) : erro(`Isso não parece um jogo de ${console.imita}. Use ${console.extensoes.map((e) => `.${e}`).join(", ")} ou um .zip com o disco dentro.`);
}

// ---------- a BIOS de cada console, guardada só neste navegador ----------

const pedido = (r) => new Promise((ok, falhar) => {
  r.onsuccess = () => ok(r.result);
  r.onerror = () => falhar(r.error);
});
async function caixa(modo, usar) {
  const abertura = indexedDB.open("cine-pipoca-bios", 1);
  abertura.onupgradeneeded = () => abertura.result.createObjectStore("bios");
  const banco = await pedido(abertura);
  try {
    return await pedido(usar(banco.transaction("bios", modo).objectStore("bios")));
  } finally {
    banco.close();
  }
}
/** Sem armazenamento (navegação privada), a BIOS só precisa ser escolhida de novo. */
export const guardarBios = (id, arquivo) => caixa("readwrite", (c) => c.put(arquivo, id)).catch((e) => console.warn("Não deu para guardar a BIOS", e));
export const biosGuardada = (id) => caixa("readonly", (c) => c.get(id)).catch(() => null);
