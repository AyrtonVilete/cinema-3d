// Discos de PlayStation e Saturn e um pacote de Neo Geo feitos aqui, para testar sem depender de
// jogo nem de BIOS de ninguém. Mesmas cores de roms-2d.mjs: azul parada; controle 1, branca no botão
// principal e amarela para a direita; controle 2, vermelha e verde. Principal: ✕, A e A.
import { montar as mips } from "./rom-teste.mjs";

// ---------- CD ----------

const dois = (n, tam) => { // número nas duas ordens de bytes, como pede o ISO 9660
  const b = Buffer.alloc(tam * 2);
  b.writeUIntLE(n, 0, tam);
  b.writeUIntBE(n, tam, tam);
  return b;
};
const registro = (nome, lba, tamanho, pasta) => {
  const b = Buffer.alloc((33 + nome.length + 1) & ~1);
  b[0] = b.length;
  dois(lba, 4).copy(b, 2);
  dois(tamanho, 4).copy(b, 10);
  b[25] = pasta ? 2 : 0;
  dois(1, 2).copy(b, 28);
  b[32] = nome.length;
  b.write(nome, 33, "latin1");
  return b;
};

/** Imagem crua (2352 bytes por setor) com os arquivos na raiz. `inicio` ocupa os 16 primeiros setores. */
function cd(sistema, arquivos, { inicio, modo2 }) {
  let lba = 21;
  const pasta = [registro("\0", 20, 2048, true), registro("\x01", 20, 2048, true)];
  const setores = new Map();
  for (const [nome, dados] of arquivos) {
    pasta.push(registro(`${nome};1`, lba, dados.length));
    for (let i = 0; i < dados.length; i += 2048) setores.set(lba++, dados.subarray(i, i + 2048));
  }
  lba += 150;
  const volume = Buffer.alloc(2048);
  volume.write("\x01CD001\x01", 0, "latin1");
  volume.write(sistema.padEnd(32) + "PIPOCA".padEnd(32), 8, "latin1");
  dois(lba, 4).copy(volume, 80);
  for (const onde of [120, 124]) dois(1, 2).copy(volume, onde);
  dois(2048, 2).copy(volume, 128);
  dois(10, 4).copy(volume, 132);
  volume.writeUInt32LE(18, 140);
  volume.writeUInt32BE(19, 148);
  registro("\0", 20, 2048, true).copy(volume, 156);
  setores.set(16, volume);
  setores.set(17, Buffer.from("\xffCD001\x01", "latin1"));
  setores.set(18, Buffer.from([1, 0, 20, 0, 0, 0, 1, 0, 0, 0]));
  setores.set(19, Buffer.from([1, 0, 0, 0, 0, 20, 0, 1, 0, 0]));
  setores.set(20, Buffer.concat(pasta));
  if (inicio) for (let i = 0; i < 16; i++) setores.set(i, inicio.subarray(i * 2048, (i + 1) * 2048));

  const bcd = (n) => ((n / 10) | 0) * 16 + (n % 10);
  const imagem = Buffer.alloc(lba * 2352);
  for (let i = 0; i < lba; i++) {
    const s = imagem.subarray(i * 2352, (i + 1) * 2352), t = i + 150;
    s.fill(0xff, 1, 11);
    s.set([bcd((t / 4500) | 0), bcd(((t / 75) | 0) % 60), bcd(t % 75), modo2 ? 2 : 1], 12);
    if (modo2) s.set([0, 0, 8, 0, 0, 0, 8, 0], 16);
    setores.get(i)?.copy(s, modo2 ? 24 : 16);
  }
  return imagem;
}

// ---------- PlayStation ----------

export function discoPs1() {
  const PAD1 = 0x80018000, PAD2 = 0x80018040, GP0 = 0x1f801810;
  const codigo = mips((m) => {
    for (const v of [0, 0x08000001, 0x05000000, 0x06c60260, 0x07040010, 0x03000000]) m.gravar(GP0 + 4, v);
    m.li("a0", PAD1);
    m.addiu("a1", "zero", 34);
    m.li("a2", PAD2);
    m.addiu("a3", "zero", 34);
    m.bios(0xb0, 0x12); // InitPad
    m.bios(0xb0, 0x13); // StartPad
    m.rotulo("quadro");
    m.li("s3", 0x02d00000); // azul, em BGR
    for (const [pad, byte, bit, cor] of [[PAD1, 3, 0x40, 0x02ffffff], [PAD1, 2, 0x20, 0x0200ffff], [PAD2, 3, 0x40, 0x020000ff], [PAD2, 2, 0x20, 0x0200ff00]]) {
      const fim = `c${pad}${byte}`;
      m.li("t0", pad);
      m.lbu("t3", 1, "t0"); // 0x41 quando há um controle ligado
      m.lbu("t4", byte, "t0");
      m.addiu("t5", "zero", 0x41);
      m.bne("t3", "t5", fim);
      m.andi("t4", "t4", bit);
      m.bne("t4", "zero", fim);
      m.li("s3", cor);
      m.rotulo(fim);
    }
    m.li("t0", GP0);
    m.sw("s3", 0, "t0");
    m.sw("zero", 0, "t0");
    m.li("t1", (240 << 16) | 320);
    m.sw("t1", 0, "t0");
    m.li("t1", 60000);
    m.rotulo("espera");
    m.addiu("t1", "t1", -1);
    m.bne("t1", "zero", "espera");
    m.beq("zero", "zero", "quadro");
  });
  const exe = Buffer.alloc(2048 + 2048 * Math.ceil(codigo.length / 512));
  exe.write("PS-X EXE", 0, "latin1");
  exe.writeUInt32LE(0x80010000, 0x10);
  exe.writeUInt32LE(0x80010000, 0x18);
  exe.writeUInt32LE(exe.length - 2048, 0x1c);
  exe.writeUInt32LE(0x801fff00, 0x30);
  codigo.forEach((v, i) => exe.writeUInt32LE(v >>> 0, 2048 + i * 4));
  return cd("PLAYSTATION", [["SYSTEM.CNF", Buffer.from("BOOT = cdrom:\\PIPO_000.00;1\r\nTCB = 4\r\nEVENT = 10\r\nSTACK = 801FFF00\r\n")], ["PIPO_000.00", exe]], { modo2: true });
}

// ---------- Saturn ----------

/** Um montador mínimo de SH-2: constantes ficam no fim e são lidas em relação ao programa. */
function sh2(escrever) {
  const codigo = [], numeros = [], rotulos = {}, acertos = [];
  const m = {
    op: (...v) => codigo.push(...v),
    rotulo: (n) => (rotulos[n] = codigo.length),
    li(r, v) {
      if (!numeros.includes(v)) numeros.push(v);
      acertos.push([codigo.length, "numero", v]);
      codigo.push(0xd000 | (r << 8));
    },
    /** bt (0x89) ou bf (0x8b). */
    se(op, alvo) {
      acertos.push([codigo.length, "salto", alvo]);
      codigo.push(op << 8);
    },
    bra(alvo) {
      acertos.push([codigo.length, "longe", alvo]);
      codigo.push(0xa000, 0x0009);
    },
    byte(endereco, valor) {
      m.li(1, endereco);
      codigo.push(0xe000 | (valor & 0xff), 0x2100); // mov #v,r0; mov.b r0,@r1
    },
    palavra(endereco, valor) {
      m.li(1, endereco);
      m.li(0, valor);
      codigo.push(0x2101); // mov.w r0,@r1
    },
  };
  escrever(m);
  if (codigo.length % 2) codigo.push(0x0009);
  const fim = codigo.length;
  for (const v of numeros) codigo.push(v >>> 16, v & 0xffff);
  for (const [onde, tipo, v] of acertos) {
    if (tipo === "numero") codigo[onde] |= (fim + numeros.indexOf(v) * 2 - ((onde & ~1) + 2)) / 2;
    else codigo[onde] |= (rotulos[v] - onde - 2) & (tipo === "salto" ? 0xff : 0xfff);
  }
  const b = Buffer.alloc(codigo.length * 2);
  codigo.forEach((v, i) => b.writeUInt16BE(v & 0xffff, i * 2));
  return b;
}

export function discoSaturn() {
  const SMPC = 0x20100000, VDP2 = 0x25f80000, VRAM = 0x25e00000;
  const programa = sh2((m) => {
    m.li(0, 0xf0);
    m.op(0x400e); // ldc r0,sr: sem interrupções
    m.palavra(VDP2, 0x8000);
    m.palavra(VDP2 + 0x20, 0); // nenhum plano: só a cor de fundo
    m.palavra(VDP2 + 0xac, 0);
    m.palavra(VDP2 + 0xae, 0);
    const pronto = (n) => {
      m.rotulo(n);
      m.li(1, SMPC + 0x63);
      m.op(0x6010, 0xc801); // mov.b @r1,r0; tst #1,r0
      m.se(0x8b, n);
    };
    m.rotulo("quadro");
    pronto("livre");
    m.byte(SMPC + 1, 0x40); // encerra a leitura anterior
    m.byte(SMPC + 0x63, 1);
    m.byte(SMPC + 1, 0);
    m.byte(SMPC + 3, 8); // só os controles
    m.byte(SMPC + 5, 0xf0);
    m.byte(SMPC + 0x1f, 0x10); // INTBACK
    pronto("lido");
    m.li(4, 0x5000); // azul
    for (const [i, bit, cor] of [[2, 0x04, 0x7fff], [2, 0x80, 0x03ff], [6, 0x04, 0x001f], [6, 0x80, 0x03e0]]) {
      m.li(1, SMPC + 0x21 + i * 2);
      m.op(0x6010, 0xc800 | bit);
      m.se(0x8b, `solto${i}${bit}`);
      m.li(4, cor);
      m.rotulo(`solto${i}${bit}`);
    }
    m.li(1, VRAM);
    m.op(0x2141); // mov.w r4,@r1
    m.li(2, 20000);
    m.rotulo("espera");
    m.op(0x4210); // dt r2
    m.se(0x8b, "espera");
    m.bra("quadro");
  });
  const inicio = Buffer.alloc(16 * 2048);
  inicio.write("SEGA SEGASATURN SEGA TP PIPOCA  T-00000G  V1.00020261230CD-1/1  JTUBKAEL        J               PIPOCA TESTE".padEnd(0xd0), 0, "latin1");
  inicio.writeUInt32BE(0x1800, 0xe0);
  inicio.writeUInt32BE(0x06004000, 0xf0);
  inicio.writeUInt32BE(programa.length, 0xf4);
  programa.copy(inicio, 0xe00);
  return cd("SEGA SEGASATURN", [["0.BIN", programa]], { inicio });
}

// ---------- Neo Geo ----------

/** Um .zip sem compressão. */
export function zip(arquivos) {
  const partes = [], indice = [];
  let onde = 0;
  const crc = (b) => {
    let c = ~0;
    for (const x of b) {
      c ^= x;
      for (let i = 0; i < 8; i++) c = (c >>> 1) ^ (0xedb88320 & -(c & 1));
    }
    return ~c >>> 0;
  };
  for (const [nome, dados] of Object.entries(arquivos)) {
    const c = Buffer.alloc(30);
    c.writeUInt32LE(0x04034b50, 0);
    c.writeUInt16LE(20, 4);
    c.writeUInt32LE(crc(dados), 14);
    c.writeUInt32LE(dados.length, 18);
    c.writeUInt32LE(dados.length, 22);
    c.writeUInt16LE(nome.length, 26);
    const d = Buffer.alloc(46);
    d.writeUInt32LE(0x02014b50, 0);
    d.writeUInt16LE(20, 4);
    c.copy(d, 6, 4, 30);
    d.writeUInt32LE(onde, 42);
    partes.push(c, Buffer.from(nome), dados);
    indice.push(d, Buffer.from(nome));
    onde += 30 + nome.length + dados.length;
  }
  const fim = Buffer.alloc(22), n = Object.keys(arquivos).length, i = Buffer.concat(indice);
  fim.writeUInt32LE(0x06054b50, 0);
  fim.writeUInt16LE(n, 8);
  fim.writeUInt16LE(n, 10);
  fim.writeUInt32LE(i.length, 12);
  fim.writeUInt32LE(onde, 16);
  return Buffer.concat([...partes, i, fim]);
}

/** O emulador só abre pacotes com nomes e tamanhos conhecidos: usa os do NAM-1975, com tudo zerado. */
export function pacoteNeoGeo() {
  const p16 = (...v) => v.flatMap((x) => [(x >> 8) & 0xff, x & 0xff]);
  const p32 = (v) => p16(v >>> 16, v & 0xffff);
  const cor = (bit, valor) => p16(0x0800, bit, 0x6604, 0x323c, valor);
  const ler = (e) => [...p16(0x1039), ...p32(e)];
  const quadro = [
    ...p16(0x13c0), ...p32(0x300001), // alimenta o cão de guarda
    ...p16(0x323c, 0x100f), // azul
    ...ler(0x300000), ...cor(4, 0x7fff), ...cor(3, 0x6ff0), ...ler(0x340000), ...cor(4, 0x4f00), ...cor(3, 0x20f0),
    ...p16(0x33c1), ...p32(0x401ffe),
  ];
  const programa = [...p16(0x4239), ...p32(0x3a001f), ...quadro, ...p16(0x6000, -(quadro.length + 2) & 0xffff)];
  const placa = Buffer.alloc(0x20000);
  for (let v = 0; v < 0x400; v += 4) placa.writeUInt32BE(0xc00400, v);
  placa.writeUInt32BE(0x10f300, 0);
  Buffer.from(programa).copy(placa, 0x400);
  placa.swap16();
  const vazio = (n) => Buffer.alloc(n);
  return {
    bios: zip({ "sp-s2.sp1": placa, "sp-s3.sp1": placa, "sm1.sm1": vazio(0x20000), "sfix.sfix": vazio(0x20000), "000-lo.lo": vazio(0x20000) }),
    jogo: zip({
      "001-p1.p1": vazio(0x80000), "001-s1.s1": vazio(0x20000), "001-m1.m1": vazio(0x40000),
      ...Object.fromEntries(["c1", "c2", "c3", "c4", "c5", "c6", "v11", "v21", "v22", "v23", "v24"].map((n) => [`001-${n}.${n}`, vazio(0x80000)])),
    }),
  };
}
