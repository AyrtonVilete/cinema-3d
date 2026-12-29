// Marcadores de paintball, usados pelo cliente (disparo) e pelo servidor (validação).
// cadencia e recarga em segundos; vel em m/s; gravidade e arrasto puxam a bolinha.
export const ARMAS = [
  { nome: "Marcador", auto: false, cadencia: 0.24, pente: 25, recarga: 1.4, vel: 58, gravidade: 7, arrasto: 0.25, desvio: 0.006, balas: 1, peso: 1, coice: 0.01, tamanho: 0.06 },
  { nome: "Metralhadora", auto: true, cadencia: 0.11, pente: 60, recarga: 2.6, vel: 52, gravidade: 8, arrasto: 0.35, desvio: 0.028, balas: 1, peso: 0.88, coice: 0.006, tamanho: 0.055 },
  { nome: "Escopeta", auto: false, cadencia: 0.85, pente: 6, recarga: 2.2, vel: 44, gravidade: 9, arrasto: 0.9, desvio: 0.075, balas: 7, peso: 0.95, coice: 0.05, tamanho: 0.045 },
  { nome: "Precisão", auto: false, cadencia: 1.1, pente: 5, recarga: 2.6, vel: 105, gravidade: 3, arrasto: 0.05, desvio: 0.0008, balas: 1, peso: 0.85, coice: 0.04, tamanho: 0.06, zoom: 24 },
  { nome: "Lançador", auto: false, cadencia: 1.2, pente: 3, recarga: 3.2, vel: 24, gravidade: 12, arrasto: 0.05, desvio: 0.004, balas: 1, peso: 0.85, coice: 0.04, tamanho: 0.16, raio: 2.6 },
];
export const armaValida = (n) => Number.isInteger(n) && !!ARMAS[n];
