// Um cartucho de Nintendo 64 feito aqui, para testar o Pipoca 64 sem depender de jogo nenhum.
// A tela se divide em quatro, um quadrante por controle: escuro parado, branco com A apertado e
// amarelo com o direcional para a direita. Toca um apito contínuo de 441 Hz.
// O programa cabe no espaço do boot (0x40 a 0x1000 do cartucho) e fala direto com o hardware.

const R = { zero: 0, a0: 4, a1: 5, a2: 6, a3: 7, t0: 8, t1: 9, t2: 10, t3: 11, t4: 12, t5: 13, t6: 14, t7: 15, s0: 16, s1: 17, s2: 18, s3: 19, s4: 20, s5: 21 };

export function montar(escrever) {
  const codigo = [], rotulos = {}, saltos = [];
  const i = (op, rs, rt, imm) => codigo.push(((op << 26) | (R[rs] << 21) | (R[rt] << 16) | (imm & 0xffff)) >>> 0);
  const desvio = (op, rs, rt, alvo) => {
    saltos.push([codigo.length, alvo]);
    i(op, rs, rt, 0);
    codigo.push(0); // espaço do desvio
  };
  const m = {
    rotulo: (n) => (rotulos[n] = codigo.length),
    li(r, v) {
      i(0x0f, "zero", r, v >>> 16);
      i(0x0d, r, r, v);
    },
    addiu: (rt, rs, n) => i(0x09, rs, rt, n),
    andi: (rt, rs, n) => i(0x0c, rs, rt, n),
    slti: (rt, rs, n) => i(0x0a, rs, rt, n),
    lw: (rt, d, rs) => i(0x23, rs, rt, d),
    lb: (rt, d, rs) => i(0x20, rs, rt, d),
    lhu: (rt, d, rs) => i(0x25, rs, rt, d),
    sw: (rt, d, rs) => i(0x2b, rs, rt, d),
    nop: () => codigo.push(0),
    lbu: (rt, d, rs) => i(0x24, rs, rt, d),
    /** Chama a rotina `n` da tabela `t` do BIOS do PlayStation. */
    bios(t, n) {
      i(0x09, "zero", "t2", t);
      codigo.push((R.t2 << 21) | (31 << 11) | 9); // jalr t2
      i(0x09, "zero", "t1", n);
    },
    mover: (rd, rs) => i(0x09, rs, rd, 0),
    beq: (a, b, alvo) => desvio(0x04, a, b, alvo),
    bne: (a, b, alvo) => desvio(0x05, a, b, alvo),
    bltz: (a, alvo) => desvio(0x01, a, "zero", alvo),
    /** Escreve uma palavra em um registrador do hardware. */
    gravar(endereco, valor) {
      m.li("t0", endereco);
      m.li("t1", valor);
      m.sw("t1", 0, "t0");
    },
  };
  escrever(m);
  for (const [onde, alvo] of saltos) codigo[onde] |= (rotulos[alvo] - onde - 1) & 0xffff;
  return codigo;
}

const TELA = 0x100000, PIF = 0x200000, SOM = 0x300000, SEM_CACHE = 0xa0000000;
const cor = (r, g, b) => { const c = (r << 11) | (g << 6) | (b << 1) | 1; return ((c << 16) | c) >>> 0; };
const PARADO = [cor(12, 0, 0), cor(0, 12, 0), cor(0, 0, 14), cor(12, 0, 12)];

export function romDeTeste() {
  const codigo = montar((m) => {
    // Vídeo: 320 x 240, 16 bits.
    [0x3202, TELA, 320, 0x200, 0, 0x03e52239, 0x20d, 0xc15, 0x0c150c15, 0x006c02ec, 0x002501ff, 0x000e0204, 0x200, 0x400]
      .forEach((v, n) => n !== 4 && m.gravar(0xa4400000 + n * 4, v));
    // Onda quadrada: 1600 amostras estéreo a 44,1 kHz, invertendo a cada 50.
    m.li("t0", SEM_CACHE + SOM);
    m.li("t1", 0x18001800);
    m.li("t4", 32);
    m.rotulo("onda");
    m.li("t3", 50);
    m.rotulo("amostra");
    m.sw("t1", 0, "t0");
    m.addiu("t0", "t0", 4);
    m.addiu("t3", "t3", -1);
    m.bne("t3", "zero", "amostra");
    m.li("t5", 0x18001800);
    m.li("t6", 0xe800e800);
    m.bne("t1", "t5", "volta");
    m.mover("t5", "t6");
    m.rotulo("volta");
    m.mover("t1", "t5");
    m.addiu("t4", "t4", -1);
    m.bne("t4", "zero", "onda");
    m.gravar(0xa4500010, 1103);
    m.gravar(0xa4500014, 15);
    m.gravar(0xa4500008, 1);

    m.rotulo("quadro");
    // Som: espera caber mais um pedaço na fila; é isso que dá o ritmo.
    m.li("s0", 0xa4500000);
    m.rotulo("fila");
    m.lw("t0", 12, "s0");
    m.bltz("t0", "fila");
    m.li("t1", SOM);
    m.sw("t1", 0, "s0");
    m.li("t1", 6400);
    m.sw("t1", 4, "s0");

    // Lê os quatro controles pelo PIF.
    m.li("s1", SEM_CACHE + PIF);
    const pedido = [...Array(4).fill([0xff010401, 0xffffffff]).flat(), 0xfe000000, 0, 0, 0, 0, 0, 0, 1];
    pedido.forEach((v, n) => {
      m.li("t1", v);
      m.sw("t1", n * 4, "s1");
    });
    m.li("s2", 0xa4800000);
    for (const registro of [0x10, 0x04]) {
      m.li("t1", PIF);
      m.sw("t1", 0, "s2");
      m.li("t1", 0x1fc007c0);
      m.sw("t1", registro, "s2");
      m.rotulo(`si${registro}`);
      m.lw("t0", 0x18, "s2");
      m.andi("t0", "t0", 3);
      m.bne("t0", "zero", `si${registro}`);
      m.sw("zero", 0x18, "s2");
    }

    // Pinta um quadrante por controle.
    for (let n = 0; n < 4; n++) {
      m.li("s3", PARADO[n]);
      m.lb("t0", 6 + n * 8, "s1");
      m.slti("t0", "t0", 40);
      m.bne("t0", "zero", `semdir${n}`);
      m.li("s3", cor(31, 31, 0));
      m.rotulo(`semdir${n}`);
      m.lhu("t0", 4 + n * 8, "s1");
      m.andi("t0", "t0", 0x8000);
      m.beq("t0", "zero", `semA${n}`);
      m.li("s3", cor(31, 31, 31));
      m.rotulo(`semA${n}`);
      m.li("t0", SEM_CACHE + TELA + (n % 2) * 320 + (n > 1 ? 120 * 640 : 0));
      m.li("t1", 120);
      m.rotulo(`linha${n}`);
      m.li("t2", 80);
      m.rotulo(`ponto${n}`);
      m.sw("s3", 0, "t0");
      m.addiu("t0", "t0", 4);
      m.addiu("t2", "t2", -1);
      m.bne("t2", "zero", `ponto${n}`);
      m.addiu("t0", "t0", 320);
      m.addiu("t1", "t1", -1);
      m.bne("t1", "zero", `linha${n}`);
    }
    m.beq("zero", "zero", "quadro");
  });
  if (codigo.length * 4 > 0xfc0) throw new Error("O programa não cabe no boot.");
  const rom = new DataView(new ArrayBuffer(1024 * 1024));
  [0x80371240, 0xf, 0x80000400, 0x1444, 0x50495043, 0x4f434136].forEach((v, n) => rom.setUint32(n * 4, v));
  [..."PIPOCA TESTE        "].forEach((c, n) => rom.setUint8(0x20 + n, c.charCodeAt(0)));
  [..."NPTE"].forEach((c, n) => rom.setUint8(0x3b + n, c.charCodeAt(0)));
  codigo.forEach((v, n) => rom.setUint32(0x40 + n * 4, v));
  return Buffer.from(rom.buffer);
}
