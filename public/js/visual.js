// Tudo o que dá para escolher no personagem, usado pela entrada, pelo servidor e pelo boneco 3D.
// Cada parte guarda só um número: a posição na lista. Acrescente itens novos sempre no fim.

export const MULHER = 0, HOMEM = 1, ROBO = 2, ANDROID = 3;
const cores = (texto) => texto.split(" ").map((c) => `#${c}`);

/** `so`: tipos em que a parte aparece. `cores`: as opções são cores, com os nomes em `opcoes`. */
export const PARTES = [
  { id: "tipo", aba: "Corpo", nome: "Tipo", opcoes: ["Mulher", "Homem", "Robô", "Android"] },
  { id: "pele", aba: "Corpo", nome: "Pele", so: [MULHER, HOMEM, ANDROID], cores: cores("fbd8bd f7cfae eeba93 d99e72 b97a4e 8f5a38 6b4028 4a2c1d"),
    opcoes: ["Porcelana", "Clara", "Pêssego", "Dourada", "Bronze", "Marrom", "Castanha", "Ébano"] },
  { id: "metal", aba: "Corpo", nome: "Metal", so: [ROBO, ANDROID], cores: cores("c9d0da 5a606c e0b04a c77a4a e9eef5 3f7f8c b8455a"),
    opcoes: ["Prata", "Grafite", "Dourado", "Cobre", "Branco", "Petróleo", "Rubi"] },
  { id: "penteado", aba: "Cabelo", nome: "Penteado",
    opcoes: ["Espetado", "Curto", "Chiquinhas", "Longo", "Chanel", "Rabo de cavalo", "Coque", "Black power", "Cacheado", "Moicano", "Raspado", "Careca", "Topete", "Social", "Degradê"] },
  { id: "tinta", aba: "Cabelo", nome: "Cor do cabelo", cores: cores("1d1a22 4a2a1c 8a5a34 e2783c 5c1f2c e9c268 c9ccd4 ff77b8 8a5cf0 3d8bff 35c9a5 e0393e"),
    opcoes: ["Preto", "Castanho", "Mel", "Ruivo", "Vinho", "Loiro", "Grisalho", "Rosa", "Roxo", "Azul", "Verde-água", "Vermelho"] },
  { id: "olho", aba: "Rosto", nome: "Olhos", cores: cores("8a4b1f 6b7a2a 2f7a4a 6a3fa0 2b6fb3 3a3a44 e0393e 19d3ff"),
    opcoes: ["Castanhos", "Mel", "Verdes", "Violeta", "Azuis", "Pretos", "Vermelhos", "Neon"] },
  { id: "oculos", aba: "Rosto", nome: "Óculos", opcoes: ["Nenhum", "Redondos", "Escuros", "3D do cinema", "Visor"] },
  { id: "barba", aba: "Rosto", nome: "Barba", so: [HOMEM, MULHER, ANDROID], opcoes: ["Nenhuma", "Bigode", "Cavanhaque", "Barba cheia", "Por fazer"] },
  { id: "roupa", aba: "Roupa", nome: "Parte de cima",
    opcoes: ["Jaqueta aberta", "Jaqueta fechada", "Moletom", "Camisa e gravata", "Poncho", "Camiseta", "Regata", "Terno", "Macacão", "Camisa 10"] },
  { id: "baixo", aba: "Roupa", nome: "Parte de baixo", opcoes: ["Calça", "Calça cargo", "Saia", "Bermuda"] },
  { id: "corBaixo", aba: "Roupa", nome: "Cor de baixo", cores: cores("23232b 28304f b99a6b 4a3340 f1ede2 8d2033 3f6b45 5a7fb5"),
    opcoes: ["Preto", "Marinho", "Cáqui", "Uva", "Branco", "Vinho", "Musgo", "Jeans"] },
  { id: "tenis", aba: "Roupa", nome: "Tênis", cores: cores("1c1b22 f6f3ee c8323e 2f6fd6 f2b632 35a86b"),
    opcoes: ["Preto", "Branco", "Vermelho", "Azul", "Amarelo", "Verde"] },
  { id: "costas", aba: "Extras", nome: "Nas costas", opcoes: ["Nada", "Mochila", "Asas", "Foguete", "Capa longa"] },
];
export const PARTE = Object.fromEntries(PARTES.map((p) => [p.id, p]));
export const ABAS = ["Corpo", "Cabelo", "Rosto", "Roupa", "Extras"];

const montar = (...v) => Object.fromEntries(PARTES.map(({ id }, i) => [id, v[i]]));
// tipo, pele, metal, penteado, tinta, olho, óculos, barba, roupa, baixo, cor de baixo, tênis, costas
/** Os cinco personagens antigos, para quem já tinha escolhido um. */
const ANTIGOS = [
  montar(HOMEM, 1, 0, 0, 0, 0, 0, 0, 0, 1, 2, 0, 0),
  montar(HOMEM, 2, 0, 1, 1, 1, 0, 0, 2, 1, 0, 0, 0),
  montar(MULHER, 0, 0, 2, 3, 2, 0, 0, 3, 2, 0, 0, 0),
  montar(MULHER, 1, 0, 3, 4, 3, 0, 0, 1, 0, 1, 0, 0),
  montar(MULHER, 0, 0, 4, 5, 4, 0, 0, 4, 2, 3, 0, 0),
];
export const visualDoEstilo = (n) => ({ ...(ANTIGOS[n] ?? ANTIGOS[0]) });

/** Só números que existem nas listas; o que faltar vem do primeiro personagem. */
export function limparVisual(v) {
  return Object.fromEntries(PARTES.map(({ id, opcoes }) => [id, Number.isInteger(v?.[id]) && opcoes[v[id]] ? v[id] : ANTIGOS[0][id]]));
}

export const CARECA = PARTE.penteado.opcoes.indexOf("Careca");
/** Com o que cada um começa ao trocar entre mulher e homem no editor. */
export const FEITIO = { [MULHER]: { penteado: 3, barba: 0 }, [HOMEM]: { penteado: 12, barba: 4 } };
export function sortearVisual() {
  const v = Object.fromEntries(PARTES.map(({ id, opcoes }) => [id, Math.floor(Math.random() * opcoes.length)]));
  if (v.tipo === ROBO) v.penteado = CARECA;
  if (v.tipo !== HOMEM) v.barba = 0;
  else {
    v.penteado = [0, 1, 7, 8, 9, 10, 11, 12, 13, 14][Math.floor(Math.random() * 10)];
    if (v.baixo === 2) v.baixo = 0; // saia, só para quem escolher
  }
  return v;
}
