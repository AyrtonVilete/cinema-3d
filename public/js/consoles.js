// Consoles da área de emuladores: regras, botões e formato dos comandos. Usado pelo servidor e pelo cliente.

export const MAX_NOME_JOGO = 40;
export const CORES_CONTROLES = ["#d63a2f", "#3d8bff", "#4fbf5a", "#f2c230"];

const CRUZ = [["Cima", 4], ["Baixo", 5], ["Esquerda", 6], ["Direita", 7]];
const ANDAR = { KeyW: "Cima", KeyS: "Baixo", KeyA: "Esquerda", KeyD: "Direita" };
/** Direcional de um controle comum, na numeração padrão do navegador. */
const PAD_CRUZ = [[12, "Cima"], [13, "Baixo"], [14, "Esquerda"], [15, "Direita"]];

/**
 * `botoes`: [nome, índice no emulador]; a ordem é a dos bits enviados (até 16).
 * `teclas`: posição no teclado -> botão. `pad`: [botão do controle físico, botão do console],
 * pela posição: 0 é o de baixo (A no Xbox, ✕ no PlayStation), 1 direita, 2 esquerda, 3 cima.
 * `disco`: o jogo é um CD, às vezes em vários arquivos. `pacote`: o .zip vai inteiro para o emulador.
 * `bios`: nomes que o emulador procura e em quais núcleos ela é obrigatória.
 */
export const CONSOLES = {
  ps1: {
    nome: "Pipoca Station", imita: "PlayStation", cor: "#c3cad8", controles: 2, disco: true,
    nucleos: [["pcsx_rearmed", "PCSX ReARMed (recomendado)"], ["mednafen_psx_hw", "Beetle PSX (precisa da BIOS)"]], extensoes: ["cue", "bin", "img", "iso", "chd", "pbp"],
    bios: { arquivos: ["scph5500.bin", "scph5501.bin", "scph5502.bin"], exigida: ["mednafen_psx_hw"], dica: "scph5501.bin" },
    botoes: [["✕", 0], ["○", 8], ["□", 1], ["△", 9], ["L1", 10], ["R1", 11], ["L2", 12], ["R2", 13], ["Select", 2], ["Start", 3], ...CRUZ],
    teclas: { ...ANDAR, KeyK: "✕", KeyL: "○", KeyJ: "□", KeyI: "△", KeyQ: "L1", KeyE: "R1", Digit1: "L2", Digit3: "R2", Enter: "Start", Backspace: "Select" },
    pad: [[0, "✕"], [1, "○"], [2, "□"], [3, "△"], [4, "L1"], [5, "R1"], [6, "L2"], [7, "R2"], [8, "Select"], [9, "Start"], ...PAD_CRUZ],
  },
  n64: {
    nome: "Pipoca 64", imita: "Nintendo 64", cor: "#59d17a", controles: 4, analogico: true,
    nucleos: [["mupen64plus_next", "Mupen64Plus (recomendado)"], ["parallel_n64", "ParaLLEl N64 (se o jogo não abrir)"]], extensoes: ["z64", "n64", "v64"],
    botoes: [
      ["A", 0], ["B", 1], ["Z", 12], ["Start", 3], ["L", 10], ["R", 11], ...CRUZ,
      ["C cima", 23], ["C baixo", 22], ["C esquerda", 21], ["C direita", 20],
    ],
    teclas: {
      KeyJ: "A", KeyK: "B", Space: "Z", KeyL: "Z", KeyU: "L", KeyI: "R", Enter: "Start",
      ArrowUp: "C cima", ArrowDown: "C baixo", ArrowLeft: "C esquerda", ArrowRight: "C direita",
      Digit1: "Esquerda", Digit2: "Cima", Digit3: "Baixo", Digit4: "Direita",
    },
    pad: [[0, "A"], [2, "B"], [1, "C baixo"], [3, "C esquerda"], [4, "L"], [5, "R"], [6, "Z"], [7, "Z"], [9, "Start"], ...PAD_CRUZ],
  },
  saturn: {
    nome: "Pipoca Saturno", imita: "Sega Saturn", cor: "#ff7a59", controles: 2, disco: true,
    nucleos: [["yabause", "Yabause"]], extensoes: ["cue", "bin", "img", "iso", "chd"],
    bios: { arquivos: ["saturn_bios.bin"], exigida: [], dica: "saturn_bios.bin" },
    botoes: [["A", 0], ["B", 8], ["C", 11], ["X", 1], ["Y", 9], ["Z", 10], ["L", 12], ["R", 13], ["Start", 3], ...CRUZ],
    teclas: { ...ANDAR, KeyJ: "A", KeyK: "B", KeyL: "C", KeyU: "X", KeyI: "Y", KeyO: "Z", KeyQ: "L", KeyE: "R", Enter: "Start" },
    pad: [[2, "A"], [0, "B"], [1, "C"], [4, "X"], [3, "Y"], [5, "Z"], [6, "L"], [7, "R"], [9, "Start"], ...PAD_CRUZ],
  },
  snes: {
    nome: "Super Pipoca", imita: "Super Nintendo", cor: "#a98bff", controles: 2,
    nucleos: [["snes9x", "Snes9x"]], extensoes: ["sfc", "smc"],
    botoes: [["A", 8], ["B", 0], ["X", 9], ["Y", 1], ["L", 10], ["R", 11], ["Select", 2], ["Start", 3], ...CRUZ],
    teclas: { ...ANDAR, KeyJ: "Y", KeyK: "B", KeyL: "A", KeyI: "X", KeyQ: "L", KeyE: "R", Enter: "Start", Backspace: "Select" },
    pad: [[0, "B"], [1, "A"], [2, "Y"], [3, "X"], [4, "L"], [5, "R"], [6, "L"], [7, "R"], [8, "Select"], [9, "Start"], ...PAD_CRUZ],
  },
  mega: {
    nome: "Mega Pipoca", imita: "Mega Drive", cor: "#4aa8ff", controles: 2,
    nucleos: [["genesis_plus_gx", "Genesis Plus GX"]], extensoes: ["md", "gen", "smd", "bin"],
    botoes: [["A", 1], ["B", 0], ["C", 8], ["X", 10], ["Y", 9], ["Z", 11], ["Mode", 2], ["Start", 3], ...CRUZ],
    teclas: { ...ANDAR, KeyJ: "A", KeyK: "B", KeyL: "C", KeyU: "X", KeyI: "Y", KeyO: "Z", Enter: "Start", Backspace: "Mode" },
    pad: [[2, "A"], [0, "B"], [1, "C"], [4, "X"], [3, "Y"], [5, "Z"], [8, "Mode"], [9, "Start"], ...PAD_CRUZ],
  },
  neogeo: {
    nome: "Neo Pipoca", imita: "Neo Geo", cor: "#f2c230", controles: 2, pacote: true,
    nucleos: [["fbneo", "FinalBurn Neo"]], extensoes: ["zip"],
    bios: { arquivos: ["neogeo.zip"], exigida: ["fbneo"], dica: "neogeo.zip" },
    botoes: [["A", 0], ["B", 8], ["C", 1], ["D", 9], ["Ficha", 2], ["Start", 3], ...CRUZ],
    teclas: { ...ANDAR, KeyJ: "A", KeyK: "B", KeyL: "C", KeyI: "D", Enter: "Start", Backspace: "Ficha" },
    pad: [[0, "A"], [1, "B"], [2, "C"], [3, "D"], [8, "Ficha"], [9, "Start"], ...PAD_CRUZ],
  },
};
for (const [id, c] of Object.entries(CONSOLES)) {
  c.id = id;
  c.area = `emu-${id}`;
  c.bit = Object.fromEntries(c.botoes.map(([nome], i) => [nome, 1 << i]));
}
export const LISTA = Object.values(CONSOLES);
export const consoleDaArea = (area) => LISTA.find((c) => c.area === area);

/** `dono` é quem carregou a ROM: o jogo roda no computador dessa pessoa. */
export const novoConsole = (n = 0) => ({ dono: null, jogo: "", pronto: false, controles: Array(n).fill(null) });
export const novosConsoles = () => Object.fromEntries(LISTA.map((c) => [c.id, novoConsole(c.controles)]));
/** O estado guardado pode ser de quando a lista de consoles era outra. */
export const atualizarConsoles = (salvo) => Object.fromEntries(Object.entries(novosConsoles()).map(([id, novo]) => [id, salvo?.[id] ?? novo]));

export const controleDe = (c, id) => c.controles.indexOf(id);

/** Cada pessoa segura um controle por vez; pegar outro devolve o anterior. */
export function pegar(c, id, n) {
  if (!Number.isInteger(n) || n < 0 || n >= c.controles.length || c.controles[n]) return false;
  largar(c, id);
  c.controles[n] = id;
  return true;
}

export function largar(c, id) {
  const n = controleDe(c, id);
  if (n < 0) return false;
  c.controles[n] = null;
  return true;
}

export function ligar(c, id, jogo) {
  if (c.dono && c.dono !== id) return false;
  Object.assign(c, { dono: id, jogo, pronto: false });
  return true;
}

export function desligar(c, id) {
  if (!c.dono || c.dono !== id) return false;
  Object.assign(c, { dono: null, jogo: "", pronto: false });
  return true;
}

/** Alguém saiu da sala do console: solta o controle e, se era o dono, o jogo acaba. */
export function sair(c, id) {
  const soltou = largar(c, id);
  return desligar(c, id) || soltou;
}

// ---------- comandos ----------

/** Direcional analógico: índices de direita, esquerda, baixo e cima. */
const DIRECIONAL = { direita: 16, esquerda: 17, baixo: 18, cima: 19 };

/** Estado inteiro do controle em 4 bytes: uma mensagem perdida se corrige na seguinte. */
/** `ordem` numera as mensagens, que podem chegar trocadas. */
export function empacotar({ botoes, x, y }, ordem = 0) {
  const d = new DataView(new ArrayBuffer(6));
  d.setUint16(0, botoes);
  d.setInt8(2, Math.round(x * 127));
  d.setInt8(3, Math.round(y * 127));
  d.setUint16(4, ordem & 0xffff);
  return d.buffer;
}

export function desempacotar(dados) {
  if (!(dados instanceof ArrayBuffer) || dados.byteLength !== 6) return null;
  const d = new DataView(dados);
  return { botoes: d.getUint16(0), x: Math.max(-1, d.getInt8(2) / 127), y: Math.max(-1, d.getInt8(3) / 127), ordem: d.getUint16(4) };
}
/** A mensagem `nova` saiu depois da `ultima`? A conta aguenta a volta ao zero. */
export const maisNova = (nova, ultima) => ultima === undefined || (((nova - ultima) & 0xffff) - 1 >>> 0) < 0x7fff;

export const SOLTO = { botoes: 0, x: 0, y: 0 };

/** Só o que mudou entre dois estados, como [índice, valor]. `y` positivo é para baixo. */
export function diferencas(console, antes, depois) {
  const lista = [];
  console.botoes.forEach(([, indice], i) => {
    const [a, b] = [(antes.botoes >> i) & 1, (depois.botoes >> i) & 1];
    if (a !== b) lista.push([indice, b]);
  });
  if (console.analogico) for (const [eixo, mais, menos] of [["x", DIRECIONAL.direita, DIRECIONAL.esquerda], ["y", DIRECIONAL.baixo, DIRECIONAL.cima]]) {
    if (antes[eixo] === depois[eixo]) continue;
    lista.push([mais, Math.max(0, depois[eixo])], [menos, Math.max(0, -depois[eixo])]);
  }
  return lista;
}

// ---------- cartucho ----------

export const MAX_ROM = 128 * 1024 * 1024;

const texto = (bytes, onde, n) => String.fromCharCode(...bytes.subarray(onde, onde + n));

/** O cabeçalho do Super Nintendo traz a soma do cartucho e o seu complemento. */
function ehSnes(bytes) {
  const extra = bytes.length % 1024 === 512 ? 512 : 0; // cabeçalho dos antigos copiadores
  return [0x7fc0, 0xffc0, 0x40ffc0].some((base) => {
    const b = extra + base;
    if (bytes.length < b + 64) return false;
    const [complemento, soma] = [bytes[b + 28] | (bytes[b + 29] << 8), bytes[b + 30] | (bytes[b + 31] << 8)];
    return (complemento ^ soma) === 0xffff;
  });
}

/** Descobre o console pelo conteúdo do arquivo: [console, extensão certa]. */
export function reconhecer(bytes) {
  const marca = texto(bytes, 0, 4);
  const n64 = { "\x80\x37\x12\x40": "z64", "\x37\x80\x40\x12": "v64", "\x40\x12\x37\x80": "n64" }[marca];
  if (n64) return ["n64", n64];
  if (/^.?SEGA/.test(texto(bytes, 0x100, 5)) && !/32X/.test(texto(bytes, 0x100, 16))) return ["mega", "md"];
  if (bytes.length % 16384 === 512 && bytes[8] === 0xaa && bytes[9] === 0xbb) return ["mega", "smd"];
  return ehSnes(bytes) ? ["snes", "sfc"] : null;
}

/** CRC-32 do arquivo inteiro: liga o progresso guardado ao jogo, e não ao nome do arquivo. */
function crc32(bytes) {
  let c = ~0;
  for (const b of bytes) {
    c ^= b;
    for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
  }
  return (~c >>> 0).toString(16).padStart(8, "0");
}

/** Confere o arquivo para um console: { tipo, chave }, { outro: console certo } ou nulo. */
export function lerCartucho(bytes, console, arquivo = "") {
  if (texto(bytes, 0, 4) === "PK\x03\x04") return { tipo: "zip", chave: `zip-${crc32(bytes.subarray(0, 65536))}` };
  if (bytes.length < 0x1000) return null;
  let achado = reconhecer(bytes);
  // Alguns cartuchos caseiros de Super Nintendo não trazem a soma: aí vale a extensão.
  if (!achado && console.id === "snes" && /\.(sfc|smc)$/i.test(arquivo) && bytes.length >= 0x8000) achado = ["snes", "sfc"];
  if (!achado) return null;
  const [id, tipo] = achado;
  if (id !== console.id) return { outro: CONSOLES[id] };
  if (id !== "n64") return { tipo, chave: `${id}-${crc32(bytes)}` };
  // No Nintendo 64, o próprio cabeçalho identifica o jogo, em qualquer ordem de bytes.
  const troca = { z64: 0, v64: 1, n64: 3 }[tipo];
  return { tipo, chave: Array.from({ length: 8 }, (_, i) => bytes[(0x10 + i) ^ troca].toString(16).padStart(2, "0")).join("") };
}
