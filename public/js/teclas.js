// Teclas configuráveis. O resto do jogo continua falando a língua das teclas
// originais ("KeyE", "KeyW"…): aqui a tecla apertada é traduzida para a original
// da ação em que a pessoa a colocou.

export const ACOES = [
  ["KeyW", "Andar para frente / acelerar"],
  ["KeyS", "Andar para trás / frear"],
  ["KeyA", "Andar para a esquerda / virar"],
  ["KeyD", "Andar para a direita / virar"],
  ["ShiftLeft", "Correr"],
  ["Space", "Pular / derrapar / chutar no totó"],
  ["KeyE", "Usar, sentar, levantar, item do kart"],
  ["KeyM", "Ligar ou desligar o microfone"],
  ["KeyV", "Apertar para falar"],
  ["KeyT", "Escrever no chat"],
  ["KeyG", "Emotes"],
  ["KeyZ", "Dormir ou acordar"],
  ["KeyP", "Comer / jogar pipoca"],
  ["KeyF", "Tela cheia"],
  ["KeyH", "Esconder os botões"],
  ["KeyI", "Qualidade recebida"],
  ["KeyO", "Ajustes"],
  ["KeyL", "Voltar ao saguão"],
  ["KeyR", "Ambientes / recarregar a arma"],
  ["KeyB", "Buzinar"],
  ["KeyK", "Começar partida"],
  ["KeyN", "Trocar mapa, pista ou jogo"],
  ["KeyJ", "Personalizar o kart"],
  ["KeyY", "Chuva ou tempo seco no kart"],
  ["KeyU", "Pedir um drink"],
  ["KeyX", "Chutar / atirar / comer a pipoca"],
  ["Backspace", "Jogar a comida fora"],
  ["KeyC", "Agachar, deslizar, vista da sinuca"],
  ["KeyQ", "Trocar de arma"],
];

/** Teclas que continuam fixas: menus, chat, reações e atalhos do navegador. */
export const fixa = (codigo) => /^(Escape|Enter|Tab|Digit\d|Numpad|Control|Alt|Meta|OS|ContextMenu|CapsLock|F\d)/.test(codigo);

const NOMES = {
  Space: "Espaço", ShiftLeft: "Shift", ShiftRight: "Shift dir.", ArrowUp: "↑", ArrowDown: "↓",
  ArrowLeft: "←", ArrowRight: "→", Backspace: "Apagar",
};

/** Só o que foi trocado: { original: { c: código, r: rótulo } }. */
let trocas = {};
const atual = (acao) => trocas[acao]?.c ?? acao;

export function carregar(salvas) {
  trocas = {};
  for (const [acao] of ACOES) {
    const t = salvas?.[acao];
    if (typeof t?.c === "string" && typeof t.r === "string" && !fixa(t.c)) trocas[acao] = { c: t.c, r: t.r };
  }
  return trocas;
}

export function traduzir(codigo) {
  const dona = ACOES.find(([a]) => atual(a) === codigo);
  if (dona) return dona[0];
  // A tecla original de uma ação que mudou de lugar não faz mais nada.
  return trocas[codigo] ? null : codigo;
}

export function rotulo(acao) {
  return trocas[acao]?.r ?? NOMES[acao] ?? acao.replace(/^Key/, "");
}

/** Põe `acao` na tecla apertada; quem estava nela fica com a tecla antiga. */
export function trocar(acao, codigo, tecla) {
  const antiga = { c: atual(acao), r: rotulo(acao) };
  const outra = ACOES.find(([a]) => a !== acao && atual(a) === codigo);
  const nova = { c: codigo, r: NOMES[codigo] ?? (tecla.length === 1 && tecla.trim() ? tecla.toUpperCase() : codigo.replace(/^Key/, "")) };
  const guardar = (a, t) => (t.c === a ? delete trocas[a] : (trocas[a] = t));
  guardar(acao, nova);
  if (outra) guardar(outra[0], antiga);
  return { trocas, outra: outra?.[1] };
}
