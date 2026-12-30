// Regras da lan house, usadas pelo servidor da sala e pelo navegador: onde fica cada PC e o
// estado da partida. O PC de quem senta na cadeira n é o PC n.
import { MAPA_VALIDO } from "./csarquivos.js";

export const PCS = 8;
/** Duas fileiras de quatro, todas de frente para a parede do fundo. */
export const LUGARES_PC = Array.from({ length: PCS }, (_, n) => ({ x: ((n % 4) - 1.5) * 1.9, z: n < 4 ? -3.4 : -0.2 }));
export const CADEIRA = 0.78; // da mesa até a cadeira
export const TEXTO_PC = "Usar o PC";

export const novaLan = () => ({ dono: null, vaga: -1, mapa: "", codigo: 0, pronta: false, jogando: [], fim: 0 });
const codigoValido = (c) => Number.isInteger(c) && c > 0 && c <= 0xffffffff;

/** Quem cria a partida é o servidor dela. O código permite retomá-la depois de uma queda de conexão. */
export function criar(l, id, vaga, mapa, codigo) {
  if (l.dono || typeof mapa !== "string" || !MAPA_VALIDO.test(mapa) || !codigoValido(codigo)) return false;
  Object.assign(l, { dono: id, vaga, mapa, codigo, pronta: false, jogando: [id] });
  return true;
}
export function ficarPronta(l, id) {
  if (l.dono !== id || l.pronta) return false;
  return (l.pronta = true);
}
export function entrar(l, id, codigo) {
  if (!l.dono || !l.pronta || l.codigo !== codigo || l.jogando.includes(id)) return false;
  l.jogando.push(id);
  return true;
}
/** `quis` diz que a saída foi pedida: sem isso, o dono pode ter só perdido a conexão. */
export function sair(l, id, quis = false) {
  if (l.dono === id) {
    Object.assign(l, novaLan(), { fim: quis ? l.codigo : 0 });
    return true;
  }
  const i = l.jogando.indexOf(id);
  if (i < 0) return false;
  l.jogando.splice(i, 1);
  return true;
}
