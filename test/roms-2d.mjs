// Cartuchos de Super Nintendo e Mega Drive feitos aqui, para testar sem depender de jogo nenhum.
// A tela inteira é de uma cor: azul parada; com o controle 1, branca no botão principal e amarela
// no direcional para a direita; com o controle 2, vermelha e verde. Botão principal: A e B.
// O de Mega Drive também toca um apito contínuo (no Super Nintendo o som exigiria outro programa).

/** Junta bytes; [nome] marca um lugar e { op, para } é um salto curto até ele. */
function montar(partes) {
  const saida = [], lugares = {}, saltos = [];
  for (const p of partes.flat(2)) {
    if (typeof p === "number") saida.push(p);
    else if (typeof p === "string") lugares[p] = saida.length;
    else {
      saltos.push([saida.length + 1, p.para]);
      saida.push(p.op, 0);
    }
  }
  for (const [onde, para] of saltos) saida[onde] = (lugares[para] - onde - 1) & 0xff;
  return saida;
}
const salto = (op, para) => ({ op, para });

export function romSnes() {
  const gravar = (e, v) => [0xa9, v, 0x8d, e & 0xff, e >> 8];
  const cor = (endereco, bit, baixo, alto, fim) => [0xad, endereco & 0xff, endereco >> 8, 0x29, bit, salto(0xf0, fim), 0xa0, baixo, 0xa2, alto, fim];
  const programa = montar([
    0x78, 0x18, 0xfb, 0xe2, 0x30, gravar(0x2100, 0x80),
    gravar(0x212c, 0), gravar(0x212d, 0), gravar(0x2130, 0x30), gravar(0x2131, 0), gravar(0x2133, 0), gravar(0x4200, 1), gravar(0x2100, 0x0f),
    "quadro", 0xad, 0x12, 0x42, salto(0x10, "quadro"),
    "leitura", 0xad, 0x12, 0x42, 0x4a, salto(0xb0, "leitura"),
    0xa0, 0x00, 0xa2, 0x50, // Y e X: azul, em BGR de 15 bits
    cor(0x4218, 0x80, 0xff, 0x7f, "c1"), cor(0x4219, 0x01, 0xff, 0x03, "c2"), cor(0x421a, 0x80, 0x1f, 0x00, "c3"), cor(0x421b, 0x01, 0xe0, 0x03, "c4"),
    0x9c, 0x21, 0x21, 0x8c, 0x22, 0x21, 0x8e, 0x22, 0x21,
    "fim", 0xad, 0x12, 0x42, salto(0x30, "fim"), salto(0x80, "quadro"),
  ]);
  const rom = Buffer.alloc(0x8000);
  Buffer.from(programa).copy(rom);
  rom[0x7000] = 0x40; // RTI
  rom.write("PIPOCA TESTE         ", 0x7fc0, "latin1");
  Buffer.from([0x20, 0, 5, 0, 1, 0x33, 0]).copy(rom, 0x7fd5);
  for (let v = 0x7fe4; v < 0x8000; v += 2) rom.writeUInt16LE(0xf000, v);
  rom.writeUInt16LE(0x8000, 0x7ffc);
  rom.writeUInt32LE(0x0000ffff, 0x7fdc);
  const soma = rom.reduce((s, b) => (s + b) & 0xffff, 0);
  rom.writeUInt16LE(soma ^ 0xffff, 0x7fdc);
  rom.writeUInt16LE(soma, 0x7fde);
  return rom;
}

export function romMega() {
  const p16 = (...v) => v.flatMap((x) => [(x >> 8) & 0xff, x & 0xff]);
  const p32 = (v) => p16(v >>> 16, v & 0xffff);
  const vdp = (v) => p16(0x30bc, v); // move.w #v,(a0)
  const byte = (e, v) => [...p16(0x13fc, v), ...p32(e)]; // move.b #v,(e).l
  // Botão em nível baixo quando apertado: se o bit está solto, pula a troca de cor.
  const cor = (bit, valor) => p16(0x0800, bit, 0x6604, 0x323c, valor);
  const ler = (e) => [...p16(0x1039), ...p32(e)];
  const programa = montar([
    ler(0xa10001), p16(0x0200, 0x000f, 0x670a, 0x23fc), p32(0x53454741), p32(0xa14000),
    p16(0x41f9), p32(0xc00004), p16(0x43f9), p32(0xc00000),
    vdp(0x8004), vdp(0x8144), vdp(0x8700), vdp(0x8c81), vdp(0x8f02), vdp(0x9001),
    byte(0xa10009, 0x40), byte(0xa1000b, 0x40), byte(0xa10003, 0x40), byte(0xa10005, 0x40),
    [0x8e, 0x0f, 0x90, 0xbf, 0xdf, 0xff].flatMap((v) => byte(0xc00011, v)),
    "quadro", p16(0x323c, 0x0c00),
    ler(0xa10003), cor(4, 0x0eee), cor(3, 0x00ee), ler(0xa10005), cor(4, 0x000e), cor(3, 0x00e0),
    p16(0x20bc), p32(0xc0000000), p16(0x3281), salto(0x60, "quadro"),
  ]);
  const rom = Buffer.alloc(0x20000);
  for (let v = 0; v < 0x100; v += 4) rom.writeUInt32BE(0x1fe00, v);
  rom.writeUInt32BE(0xfffe00, 0);
  rom.writeUInt32BE(0x200, 4);
  rom.write("SEGA MEGA DRIVE (C)PIPOCA 2026  ".padEnd(0x80) + "GM 00000000-00\0\0J6              ", 0x100, "latin1");
  rom.writeUInt32BE(0x1ffff, 0x1a4);
  rom.writeUInt32BE(0xff0000, 0x1a8);
  rom.writeUInt32BE(0xffffff, 0x1ac);
  rom.write("JUE".padEnd(16), 0x1f0, "latin1");
  rom.writeUInt16BE(0x4e73, 0x1fe00); // rte
  Buffer.from(programa).copy(rom, 0x200);
  return rom;
}
