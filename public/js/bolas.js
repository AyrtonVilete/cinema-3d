// Medidas da quadra e física das bolas. Usado pelo servidor e pelo cliente.

export const CAMPO_QUADRA = { x0: -15, x1: 15, z0: -10, z1: 8, gol: 2.6, alturaGol: 2.3 };
export const CENTRO = { x: 0, z: -1 };
export const MODALIDADES = ["Futebol", "Queimada", "Pega-pega"];
export const RAIO_BOLA = { futebol: 0.36, queimada: 0.22 };
export const DURACAO_PEGA = 90;
export const GOLS_PARA_VENCER = 5;

/** Bola parada no chão. */
export const bolaEm = (x, z, r = RAIO_BOLA.futebol) => ({ x, z, y: r, vx: 0, vz: 0, vy: 0 });

/** Avança a bola de futebol; devolve o time que marcou (0 ou 1) ou nulo. */
export function passoFutebol(b, dt) {
  const { x0, x1, z0, z1, gol, alturaGol } = CAMPO_QUADRA;
  const r = RAIO_BOLA.futebol;
  b.vy -= 12 * dt;
  b.x += b.vx * dt;
  b.z += b.vz * dt;
  b.y += b.vy * dt;
  if (b.y < r) {
    b.y = r;
    b.vy = b.vy < -1.5 ? -b.vy * 0.6 : 0;
  }
  const atrito = Math.exp(-(b.y <= r + 0.01 ? 0.9 : 0.15) * dt);
  b.vx *= atrito;
  b.vz *= atrito;
  if (b.z < z0 + r) [b.z, b.vz] = [z0 + r, Math.abs(b.vz) * 0.75];
  if (b.z > z1 - r) [b.z, b.vz] = [z1 - r, -Math.abs(b.vz) * 0.75];
  const naBoca = Math.abs(b.z - CENTRO.z) < gol && b.y < alturaGol;
  for (const [linha, lado] of [[x0, -1], [x1, 1]]) {
    if ((b.x - linha) * lado < -r) continue;
    // Passou inteira da linha, entre as traves: gol do time do lado oposto.
    if (naBoca) {
      if ((b.x - linha) * lado > r) return lado > 0 ? 0 : 1;
    } else {
      b.x = linha - lado * r;
      b.vx = -lado * Math.abs(b.vx) * 0.75;
    }
  }
  return null;
}

/** Bola de queimada arremessada: voa até cair; depois rola devagar e pode ser pega. */
export function passoQueimada(b, dt) {
  const { x0, x1, z0, z1 } = CAMPO_QUADRA;
  const r = RAIO_BOLA.queimada;
  b.vy -= 7 * dt;
  b.x += b.vx * dt;
  b.z += b.vz * dt;
  b.y += b.vy * dt;
  if (b.y < r) {
    b.y = r;
    b.vy = b.vy < -2 ? -b.vy * 0.45 : 0;
    b.quente = false; // tocou o chão: não queima mais
    b.vx *= 0.7;
    b.vz *= 0.7;
  }
  if (b.y <= r + 0.01) {
    const atrito = Math.exp(-2.5 * dt);
    b.vx *= atrito;
    b.vz *= atrito;
  }
  if (b.x < x0 + r || b.x > x1 - r) [b.x, b.vx, b.quente] = [Math.min(x1 - r, Math.max(x0 + r, b.x)), -b.vx * 0.4, false];
  if (b.z < z0 + r || b.z > z1 - r) [b.z, b.vz, b.quente] = [Math.min(z1 - r, Math.max(z0 + r, b.z)), -b.vz * 0.4, false];
}
