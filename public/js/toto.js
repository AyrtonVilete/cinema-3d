// Totó (pebolim). A mesa vista de cima: x vai de um gol ao outro, z atravessa o campo.
// O servidor calcula a bola; o navegador usa as mesmas medidas para desenhar.

export const CAMPO = { l: 2, w: 1.2, gol: 0.4, raio: 0.03, canto: 0.1 };
export const GOLS = 5;
export const CHUTE = 0.3; // duração do chute, em segundos
export const NOMES_TIMES = ["Azul", "Vermelho"];
export const CORES_TIMES = ["#3d8bff", "#ff4a4a"];

// Do gol azul (x negativo) ao vermelho. `linha`: 0 goleiro, 1 zaga, 2 meio, 3 ataque.
const BONECOS = [1, 2, 5, 3], ESPACO = [0, 0.4, 0.22, 0.34];
export const VARAS = [[0, 0], [0, 1], [1, 3], [0, 2], [1, 2], [0, 3], [1, 1], [1, 0]].map(([time, linha], i) => {
  const n = BONECOS[linha], espaco = ESPACO[linha];
  // Quanto a vara corre para cada lado, até o boneco da ponta encostar na parede.
  const curso = linha === 0 ? 0.24 : CAMPO.w / 2 - ((n - 1) / 2) * espaco - 0.04;
  return { x: -0.875 + i * 0.25, time, linha, curso, bonecos: Array.from({ length: n }, (_, k) => (k - (n - 1) / 2) * espaco) };
});

// ---------- mesa ----------

export const novaMesa = () => ({ jogadores: [], ativa: false, placar: [0, 0], vencedor: null, aviso: "" });
export const timeDaVaga = (vaga) => vaga % 2;

export function sentar(mesa, id, time) {
  if (mesa.jogadores.some((j) => j.id === id)) return false;
  const livres = [0, 1, 2, 3].filter((v) => !mesa.jogadores.some((j) => j.vaga === v));
  // Sem time pedido, entra no que tiver menos gente.
  const quantos = (t) => mesa.jogadores.filter((j) => timeDaVaga(j.vaga) === t).length;
  const quer = time === 0 || time === 1 ? time : quantos(1) < quantos(0) ? 1 : 0;
  const vaga = livres.find((v) => timeDaVaga(v) === quer);
  if (vaga === undefined) return false;
  mesa.jogadores.push({ id, vaga });
  return true;
}

export function sair(mesa, id) {
  const i = mesa.jogadores.findIndex((j) => j.id === id);
  if (i < 0) return false;
  mesa.jogadores.splice(i, 1);
  if (!mesa.jogadores.length) Object.assign(mesa, novaMesa());
  return true;
}

/** Vaga de quem move a vara. Sozinho no time, move tudo; em dupla, um defende e o outro ataca. */
export function donoDaVara(mesa, vara) {
  const { time, linha } = VARAS[vara];
  const dupla = mesa.jogadores.filter((j) => timeDaVaga(j.vaga) === time).sort((a, b) => a.vaga - b.vaga);
  if (!dupla.length) return null;
  return dupla.length === 1 || linha < 2 ? dupla[0].vaga : dupla[1].vaga;
}

// ---------- física ----------

const VEL_VARA = 7; // o quanto `u` (-1 a 1) muda por segundo
const VEL_MAX = 3.4;

export function novaBola(sorte = Math.random) {
  const lado = sorte() < 0.5 ? -1 : 1;
  return { x: 0, z: lado * (CAMPO.w / 2 - 0.08), vx: (sorte() - 0.5) * 0.5, vz: -lado * (0.5 + sorte() * 0.3), parada: 0 };
}

/** Estado que só existe enquanto se joga. `u` e `alvo`: posição das varas de cada vaga. */
export const novaSimulacao = (sorte) => ({ bola: novaBola(sorte), u: [0, 0, 0, 0], alvo: [0, 0, 0, 0], chute: [CHUTE, CHUTE, CHUTE, CHUTE], espera: 1 });

export function chutar(sim, vaga) {
  if (sim.chute[vaga] < CHUTE) return false;
  sim.chute[vaga] = 0;
  return true;
}

/** Quanto o pé avançou, em metros, `t` segundos depois do começo do chute. */
export function avancoDoPe(t) {
  if (t >= CHUTE) return 0;
  return 0.085 * (t < 0.08 ? t / 0.08 : 1 - (t - 0.08) / (CHUTE - 0.08));
}

const limitar = (v, a, b) => Math.min(b, Math.max(a, v));

function baterNosBonecos(mesa, sim, antes) {
  const b = sim.bola;
  // Boneco de cantos redondos: quase todo toque desvia a bola um pouco para a frente ou para trás.
  const r = CAMPO.raio + 0.018, mx = 0.006, mz = 0.016;
  for (let i = 0; i < VARAS.length; i++) {
    const vara = VARAS[i];
    if (Math.abs(b.x - vara.x) > 0.16) continue;
    const vaga = donoDaVara(mesa, i);
    const u = vaga === null ? 0 : sim.u[vaga];
    const vz = vaga === null ? 0 : (sim.u[vaga] - antes[vaga]) * vara.curso * 240;
    const t = vaga === null ? CHUTE : sim.chute[vaga];
    const frente = vara.time ? -1 : 1;
    const px = vara.x + frente * avancoDoPe(t);
    const vx = t < 0.08 ? frente * 1.1 : 0;
    for (const z of vara.bonecos) {
      const bz = z + u * vara.curso;
      let [nx, nz] = [b.x - limitar(b.x, px - mx, px + mx), b.z - limitar(b.z, bz - mz, bz + mz)];
      let d = Math.hypot(nx, nz);
      if (d >= r) continue;
      if (d < 1e-6) [nx, nz, d] = [Math.sign(b.x - px) || frente, 0, 1];
      else [nx, nz] = [nx / d, nz / d];
      b.x = limitar(b.x, px - mx, px + mx) + nx * r;
      b.z = limitar(b.z, bz - mz, bz + mz) + nz * r;
      const chegando = (b.vx - vx) * nx + (b.vz - vz) * nz;
      if (chegando < 0) {
        b.vx -= 1.6 * chegando * nx;
        b.vz -= 1.6 * chegando * nz;
      }
      // Pé indo para a frente: chute forte, e o ponto do toque dá a direção.
      if (vx && (b.x - px) * frente > -0.01) {
        b.vx = frente * Math.max(Math.abs(b.vx), 2.6);
        b.vz = b.vz * 0.3 + vz * 0.4 + (b.z - bz) * 22;
      }
    }
  }
}

function paredes(b) {
  const meioL = CAMPO.l / 2 - CAMPO.raio, meioW = CAMPO.w / 2 - CAMPO.raio;
  if (Math.abs(b.z) > meioW) {
    b.z = Math.sign(b.z) * meioW;
    b.vz *= -0.82;
  }
  // Na boca do gol não há parede.
  if (Math.abs(b.x) > meioL && Math.abs(b.z) > CAMPO.gol / 2 - CAMPO.raio * 0.5) {
    b.x = Math.sign(b.x) * meioL;
    b.vx *= -0.75;
  }
  // Cantos chanfrados, para a bola não morrer neles.
  const sx = Math.sign(b.x), sz = Math.sign(b.z);
  const passou = (b.x * sx - meioL + b.z * sz - meioW + CAMPO.canto) / Math.SQRT2;
  if (passou > 0) {
    const n = Math.SQRT1_2;
    b.x -= sx * n * passou;
    b.z -= sz * n * passou;
    const indo = b.vx * sx * n + b.vz * sz * n;
    if (indo > 0) {
      b.vx -= 1.8 * indo * sx * n;
      b.vz -= 1.8 * indo * sz * n;
    }
  }
}

/** Avança `dt` segundos. Devolve o time que fez gol (0 ou 1), ou null. */
export function passo(mesa, sim, dt, sorte = Math.random) {
  for (let resto = Math.round(dt * 240); resto > 0; resto--) {
    const h = 1 / 240;
    const antes = [...sim.u];
    for (let v = 0; v < 4; v++) {
      sim.u[v] += limitar(sim.alvo[v] - sim.u[v], -VEL_VARA * h, VEL_VARA * h);
      sim.chute[v] = Math.min(CHUTE, sim.chute[v] + h);
    }
    if (sim.espera > 0) {
      sim.espera -= h;
      continue;
    }
    const b = sim.bola;
    b.x += b.vx * h;
    b.z += b.vz * h;
    const freio = 1 - 0.28 * h;
    b.vx *= freio;
    b.vz *= freio;
    baterNosBonecos(mesa, sim, antes);
    paredes(b);
    const vel = Math.hypot(b.vx, b.vz);
    if (vel > VEL_MAX) {
      b.vx *= VEL_MAX / vel;
      b.vz *= VEL_MAX / vel;
    }
    // Bola que não avança (parada fora de alcance, ou indo e vindo de lado) ganha um empurrão.
    b.parada = Math.abs(b.vx) < 0.15 ? b.parada + h : 0;
    if (b.parada > 1.6) Object.assign(b, { vx: sorte() < 0.5 ? -0.7 : 0.7, vz: b.vz * 0.4 + (sorte() - 0.5) * 0.4, parada: 0 });
    if (Math.abs(b.x) > CAMPO.l / 2 + CAMPO.raio) {
      const time = b.x > 0 ? 0 : 1;
      sim.bola = novaBola(sorte);
      sim.espera = 1.6;
      return time;
    }
  }
  return null;
}
