import { PISTAS_REAIS } from "./pistas-reais.js";

// Turbo Pipoca: pistas, direção dos karts e personalização. Sem dependências, usado pelo
// servidor (validação) e pelo cliente.

export const VOLTAS = 3;
const PASSO = 3; // metros entre os pontos do traçado
const VEL_MAX = 42, VEL_TURBO = 56, VEL_GRAMA = 17, VEL_RE = 9;
// Na chuva (`k.molhado`) os pneus agarram menos, o freio rende menos e o turbo arranca devagar.
const CHUVA = { agarre: 0.5, freio: 0.65, motor: 0.85 };

// Cada pista é uma linha fechada que passa pelos pontos [x, z].
const INVENTADAS = [
  {
    nome: "Anel do Milharal", largura: 13, aderencia: 9, turbos: [0.17, 0.62],
    cores: { ceu: "#8fd0f5", chao: "#5a9a3c", asfalto: "#555a63", enfeite: "#e8c24a" }, cenario: "milho",
    pontos: [[0, -50], [45, -48], [68, -20], [60, 12], [30, 20], [22, 40], [-10, 52], [-50, 42], [-66, 8], [-52, -34]],
  },
  {
    nome: "Porto Neon", largura: 12, aderencia: 9, turbos: [0.07, 0.45, 0.8],
    cores: { ceu: "#0b0c22", chao: "#181a2e", asfalto: "#2c2f45", enfeite: "#ff4dd2" }, cenario: "predios",
    pontos: [[-60, -45], [0, -52], [55, -45], [68, -22], [32, -10], [26, 6], [62, 20], [62, 46], [25, 54], [-5, 28], [-32, 52], [-64, 44], [-70, 0]],
  },
  {
    nome: "Serra Gelada", largura: 13, aderencia: 4.2, turbos: [0.3, 0.75],
    cores: { ceu: "#b8cfe6", chao: "#e9f1fa", asfalto: "#7c93ad", enfeite: "#2f6b52" }, cenario: "pinheiros",
    pontos: [[-55, -30], [-25, -55], [5, -32], [38, -56], [68, -34], [56, 0], [70, 36], [36, 54], [10, 26], [-20, 50], [-58, 42], [-42, 8]],
  },
  {
    nome: "Cânion do Cometa", largura: 14, aderencia: 8, turbos: [0.1, 0.38, 0.68, 0.9],
    cores: { ceu: "#f08a5a", chao: "#c98a4e", asfalto: "#6b5348", enfeite: "#8c3f24" }, cenario: "rochas",
    pontos: [[-75, -30], [-10, -45], [65, -48], [82, -24], [50, -8], [10, -6], [8, 14], [45, 18], [78, 30], [62, 52], [0, 46], [-55, 50], [-80, 20]],
  },
];
// As inventadas são ampliadas para a corrida durar.
export const PISTAS = [...PISTAS_REAIS, ...INVENTADAS.map((p) => ({ ...p, pontos: p.pontos.map(([x, z]) => [x * 3, z * 3]) }))];
export const pistaValida = (n) => Number.isInteger(n) && !!PISTAS[n];

const guardadas = [];

/** Curva suave (Catmull-Rom centrípeta) entre b e c. Não faz laços com pontos mal espaçados. */
function curva(a, b, c, d, u) {
  const no = (p, q) => Math.sqrt(Math.hypot(q[0] - p[0], q[1] - p[1])) || 1e-4;
  const t1 = no(a, b), t2 = t1 + no(b, c), t3 = t2 + no(c, d);
  const t = t1 + (t2 - t1) * u;
  const mix = (p, q, x, y) => [0, 1].map((e) => (p[e] * (y - t) + q[e] * (t - x)) / (y - x));
  const a1 = mix(a, b, 0, t1), a2 = mix(b, c, t1, t2), a3 = mix(c, d, t2, t3);
  return mix(mix(a1, a2, 0, t2), mix(a2, a3, t1, t3), t1, t2);
}

/** Pontos a cada poucos metros ao longo da pista, com a direção de cada um. */
export function tracado(n) {
  if (guardadas[n]) return guardadas[n];
  const p = PISTAS[n].pontos, total = p.length;
  const fina = [];
  for (let i = 0; i < total; i++) {
    const quatro = [-1, 0, 1, 2].map((k) => p[(i + k + total) % total]);
    for (let s = 0; s < 24; s++) fina.push(curva(...quatro, s / 24));
  }
  const soma = [0];
  for (let i = 1; i <= fina.length; i++) {
    const a = fina[i - 1], b = fina[i % fina.length];
    soma.push(soma[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1]));
  }
  const comprimento = soma.at(-1);
  const quantos = Math.round(comprimento / PASSO);
  let i = 0;
  const lista = Array.from({ length: quantos }, (_, k) => {
    const s = (k / quantos) * comprimento;
    while (soma[i + 1] < s) i++;
    const f = (s - soma[i]) / (soma[i + 1] - soma[i] || 1);
    const a = fina[i], b = fina[(i + 1) % fina.length];
    return { x: a[0] + (b[0] - a[0]) * f, z: a[1] + (b[1] - a[1]) * f };
  });
  lista.forEach((a, k) => {
    const de = lista[(k - 1 + quantos) % quantos], para = lista[(k + 1) % quantos];
    const d = Math.hypot(para.x - de.x, para.z - de.z) || 1;
    a.tx = (para.x - de.x) / d;
    a.tz = (para.z - de.z) / d;
  });
  const xs = lista.map((a) => a.x), zs = lista.map((a) => a.z);
  const borda = { x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  return (guardadas[n] = { ...PISTAS[n], lista, comprimento, borda });
}

/** Menor tempo possível de uma volta, em segundos (para recusar tempos impossíveis). */
export const voltaMinima = (n) => (tracado(n).comprimento * 0.85) / VEL_TURBO;

const vagaNaGrade = (quantos, vaga) => (quantos - 3 - Math.floor(vaga / 2) * 2) % quantos;

/** Lugar de largada: duas filas atrás da linha. */
export function largada(pista, vaga) {
  const { lista } = tracado(pista);
  const a = lista[vagaNaGrade(lista.length, vaga)];
  const lado = vaga % 2 ? 3 : -3;
  return { x: a.x - a.tz * lado, z: a.z + a.tx * lado, ang: Math.atan2(a.tx, a.tz) };
}

export function novoKart(pista, vaga) {
  const l = largada(pista, vaga);
  const { lista } = tracado(pista);
  return { ...l, rumo: l.ang, vel: 0, idx: vagaNaGrade(lista.length, vaga), total: lista.length, volta: 0, carga: 0, turbo: 0, derrapando: 0, rodando: 0, fora: false,
    pulo: PULO, apertado: false, patinando: 0, vacuo: 0, ex: 0, ez: 0 };
}

const limitar = (v, a, b) => Math.min(b, Math.max(a, v));
const diferenca = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));

export const PULO = 0.24; // duração do pulinho, em segundos
export const alturaDoPulo = (k) => (k.pulo < PULO ? Math.sin((k.pulo / PULO) * Math.PI) * 0.32 : 0);

// ---------- largada ----------

/**
 * Turbo de largada: `desde` é quantos segundos antes do "já" a pessoa apertou o acelerador
 * (e não soltou). No tempo certo dá turbo; cedo demais, o kart patina.
 */
export function largar(k, desde) {
  if (desde === null) return "";
  if (desde > 1.6) {
    k.patinando = 0.9;
    return "patinou";
  }
  if (desde > 1.1) return "";
  k.turbo = Math.max(k.turbo, 1.3);
  k.vel = Math.max(k.vel, 14);
  return "turbo";
}

// ---------- disputa ----------

/** Andar colado atrás de outro enche o vácuo; cheio, vira turbo. `outros`: [{x, z}]. */
export function vacuo(k, outros, dt) {
  const [fx, fz] = [Math.sin(k.rumo), Math.cos(k.rumo)];
  const atras = k.vel > 22 && k.turbo === 0 && outros.some((o) => {
    const frente = (o.x - k.x) * fx + (o.z - k.z) * fz;
    const lado = (o.x - k.x) * fz - (o.z - k.z) * fx;
    return frente > 2.2 && frente < 16 && Math.abs(lado) < 2.4;
  });
  k.vacuo = atras ? k.vacuo + dt : Math.max(0, k.vacuo - dt * 2);
  if (k.vacuo < 1.3) return false;
  k.vacuo = 0;
  k.turbo = 1.1;
  return true;
}

/**
 * Batida com outro kart (cada navegador só mexe no próprio). `novo`: primeiro instante do
 * toque. Quem vem atrás perde velocidade, quem leva por trás é empurrado para a frente.
 */
export function bater(k, outro, novo) {
  const dx = k.x - outro.x, dz = k.z - outro.z, d = Math.hypot(dx, dz);
  if (d < 0.01 || d >= 1.9) return false;
  const [nx, nz] = [dx / d, dz / d];
  k.x += nx * (1.9 - d) * 0.6;
  k.z += nz * (1.9 - d) * 0.6;
  if (novo) {
    const frente = -(nx * Math.sin(k.rumo) + nz * Math.cos(k.rumo)); // 1 = o outro está à frente
    if (frente > 0.5) k.vel *= 0.78;
    else if (frente < -0.5) k.vel += 5;
    else k.vel *= 0.93;
    k.ex += nx * 7;
    k.ez += nz * 7;
  }
  return true;
}

/** Chances de cada item conforme a posição: `atraso` vai de 0 (líder) a 1 (último). */
export function pesosDosItens(atraso) {
  const entre = (a, b) => a + (b - a) * limitar(atraso, 0, 1);
  return {
    turbo: entre(15, 45),
    foguete: atraso <= 0 ? 0 : entre(20, 40),
    manteiga: entre(45, 5),
    bolha: entre(40, 10),
  };
}

/** Avança um kart. `entrada`: { acel: -1..1, giro: -1..1 (direita positivo), derrapa }. */
export function dirigir(k, entrada, pista, dt) {
  const { lista, largura, aderencia, turbos } = tracado(pista);
  const quantos = lista.length;
  // Rodando depois de levar um item: sem controle e perdendo velocidade.
  if (k.rodando > 0) {
    k.rodando = Math.max(0, k.rodando - dt);
    entrada = { acel: 0, giro: 0 };
    k.turbo = 0;
    k.vel *= Math.exp(-1.8 * dt);
  }
  // Apertar a derrapagem dá um pulinho.
  if (entrada.derrapa && !k.apertado && k.vel > 11 && k.rodando === 0) k.pulo = 0;
  k.apertado = !!entrada.derrapa;
  k.pulo = Math.min(PULO, k.pulo + dt);
  k.patinando = Math.max(0, k.patinando - dt);
  const turbo = k.turbo > 0;
  k.turbo = Math.max(0, k.turbo - dt);
  const max = turbo ? VEL_TURBO : k.patinando > 0 ? 7 : k.fora ? VEL_GRAMA : VEL_MAX;
  if (turbo) k.vel += 36 * dt;
  else if (entrada.acel > 0 && k.molhado) k.vel += 19 * CHUVA.motor * entrada.acel * (1 - Math.max(0, k.vel) / (VEL_MAX * 1.25)) * dt;
  else if (entrada.acel > 0) k.vel += 19 * entrada.acel * (1 - Math.max(0, k.vel) / (VEL_MAX * 1.25)) * dt;
  else if (entrada.acel < 0) k.vel += 40 * (k.molhado ? CHUVA.freio : 1) * entrada.acel * dt;
  else k.vel -= Math.sign(k.vel) * Math.min(Math.abs(k.vel), 6 * dt);
  if (k.vel > max) k.vel = Math.max(max, k.vel - (k.fora ? 30 : 12) * dt);
  k.vel = Math.max(-VEL_RE, k.vel);

  const derrapa = !!entrada.derrapa && Math.abs(entrada.giro) > 0.25 && k.vel > 11;
  if (derrapa) {
    k.derrapando = Math.sign(entrada.giro);
    k.carga += dt;
  } else {
    // Soltar a derrapagem longa o bastante dá turbo.
    if (k.derrapando && k.carga > 0.7) k.turbo = Math.max(k.turbo, k.carga > 1.6 ? 1.4 : 0.8);
    k.derrapando = 0;
    k.carga = 0;
  }
  // Em alta velocidade o volante fica mais firme.
  const volante = (derrapa ? 2.7 : 2.1) * limitar(k.vel / 9, -1, 1) * (1 - 0.3 * limitar((k.vel - 20) / 25, 0, 1));
  k.ang -= entrada.giro * volante * dt;
  // O carro vai para onde estava indo até os pneus agarrarem.
  const agarre = (derrapa ? aderencia * 0.4 : aderencia) * (k.molhado ? CHUVA.agarre : 1);
  k.rumo += diferenca(k.ang, k.rumo) * Math.min(1, agarre * dt);
  // O empurrão de uma batida vai sumindo.
  k.x += (Math.sin(k.rumo) * k.vel + k.ex) * dt;
  k.z += (Math.cos(k.rumo) * k.vel + k.ez) * dt;
  k.ex *= Math.exp(-6 * dt);
  k.ez *= Math.exp(-6 * dt);

  // Ponto da pista mais próximo, procurando só perto do anterior (não corta caminho).
  let melhor = k.idx, menor = Infinity;
  for (let d = -8; d <= 8; d++) {
    const i = (k.idx + d + quantos) % quantos;
    const q = (lista[i].x - k.x) ** 2 + (lista[i].z - k.z) ** 2;
    if (q < menor) [melhor, menor] = [i, q];
  }
  if (k.idx > quantos * 0.75 && melhor < quantos * 0.25) k.volta++;
  else if (k.idx < quantos * 0.25 && melhor > quantos * 0.75) k.volta--;
  k.idx = melhor;
  const a = lista[melhor];
  const lado = (k.x - a.x) * -a.tz + (k.z - a.z) * a.tx;
  k.fora = Math.abs(lado) > largura / 2;
  const muro = largura / 2 + 4.5;
  if (Math.abs(lado) > muro) {
    const sobra = lado - Math.sign(lado) * muro;
    k.x += a.tz * sobra;
    k.z -= a.tx * sobra;
    k.vel *= 1 - Math.min(0.9, 2.5 * dt);
  }
  // Faixas de turbo, iguais para todo mundo.
  if (!k.fora && turbos.some((f) => Math.abs(melhor - Math.floor(f * quantos)) <= 2)) k.turbo = Math.max(k.turbo, 0.9);
}

/** Quanto já se andou, para saber quem está na frente. */
export const progresso = (k) => k.volta * k.total + k.idx;

// ---------- personalização (só aparência) ----------

export const CORES_KART = ["#e2373f", "#f28c28", "#f2d02c", "#3fb950", "#2f81f7", "#9a5cf0", "#f062b0", "#f4f1e6", "#23262d"];
export const MODELOS = ["Clássico", "Foguete", "Tratorzinho"];
export const ENFEITES = ["Nenhum", "Aerofólio", "Bandeira", "Balde de pipoca"];
export const CARRO_PADRAO = { cor: 0, cor2: 7, roda: 8, modelo: 0, enfeite: 1 };

export function limparCarro(c) {
  const item = (v, lista, padrao) => (Number.isInteger(v) && v >= 0 && v < lista.length ? v : padrao);
  return {
    cor: item(c?.cor, CORES_KART, CARRO_PADRAO.cor),
    cor2: item(c?.cor2, CORES_KART, CARRO_PADRAO.cor2),
    roda: item(c?.roda, CORES_KART, CARRO_PADRAO.roda),
    modelo: item(c?.modelo, MODELOS, 0),
    enfeite: item(c?.enfeite, ENFEITES, CARRO_PADRAO.enfeite),
  };
}
