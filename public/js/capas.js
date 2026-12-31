// Capas dos jogos da locadora: a imagem guardada ou, sem ela, uma desenhada com o nome.
export const PROPORCAO = 0.73; // largura / altura
const TONS = [["#7a1f3d", "#ffcf6b"], ["#1d3f7a", "#8fe0ff"], ["#1f5a3c", "#d6ff8a"], ["#5a2a7a", "#ffb3f0"], ["#7a4a14", "#ffe9a8"], ["#14555a", "#9dfff0"]];

export const enderecoDaCapa = (j) => (j.capa ? `/api/locadora/capa?id=${j.id}&v=${j.capa}` : null);

/** A imagem da capa, ou null se o jogo não tem uma ou ela não abriu. */
export async function carregarCapa(j) {
  if (!j.capa) return null;
  const img = new Image();
  img.src = enderecoDaCapa(j);
  return img.decode().then(() => img, () => null);
}

/** Preenche o retângulo sem deformar a imagem: o que sobra é cortado. */
export function encaixar(g, img, x, y, l, a) {
  const [li, ai] = [img.naturalWidth || img.width, img.naturalHeight || img.height];
  const e = Math.max(l / li, a / ai);
  g.drawImage(img, (li - l / e) / 2, (ai - a / e) / 2, l / e, a / e, x, y, l, a);
}

function linhas(g, texto, max) {
  const saida = [];
  for (const palavra of texto.split(" ")) {
    const junto = saida.length ? `${saida.at(-1)} ${palavra}` : palavra;
    if (saida.length && g.measureText(junto).width <= max) saida[saida.length - 1] = junto;
    else saida.push(palavra);
  }
  return saida;
}

/** `jogo` null desenha uma caixa sem título, para a estante não ficar vazia. */
export function pintarCapa(g, x, y, l, a, jogo, img = null, n = 0) {
  g.save();
  g.beginPath();
  g.rect(x, y, l, a);
  g.clip();
  if (img) encaixar(g, img, x, y, l, a);
  else {
    const soma = jogo ? [...jogo.nome].reduce((s, c) => (s * 31 + c.codePointAt(0)) >>> 0, 7) : n;
    const [fundo, tinta] = TONS[soma % TONS.length];
    g.fillStyle = fundo;
    g.fillRect(x, y, l, a);
    g.fillStyle = tinta;
    g.globalAlpha = 0.22;
    for (let i = 0; i < 5; i++) {
      g.beginPath();
      g.arc(x + l * (0.15 + ((soma >> i) % 7) / 8), y + a * (0.62 + i * 0.09), l * (0.42 - i * 0.05), 0, 7);
      g.fill();
    }
    g.globalAlpha = 1;
    g.fillRect(x, y + a * 0.06, l, a * 0.012);
    g.fillRect(x, y + a * 0.93, l, a * 0.012);
    if (jogo) {
      g.textAlign = "center";
      g.textBaseline = "middle";
      let tamanho = l * 0.17, partes;
      do {
        g.font = `900 ${tamanho}px system-ui, sans-serif`;
        partes = linhas(g, jogo.nome.toUpperCase(), l * 0.86);
        tamanho *= 0.88;
      } while (tamanho > l * 0.05 && (partes.length > 4 || partes.some((p) => g.measureText(p).width > l * 0.88)));
      const passo = (tamanho / 0.88) * 1.12;
      partes.forEach((p, i) => g.fillText(p, x + l / 2, y + a * 0.38 + (i - (partes.length - 1) / 2) * passo));
      g.font = `600 ${l * 0.075}px system-ui, sans-serif`;
      g.fillText(jogo.plataforma, x + l / 2, y + a * 0.87, l * 0.86);
    }
  }
  g.restore();
}
