// Painel do ateliê: escolher peças e cores, girar o boneco e enquadrar a câmera nele.
import { CORES_VISUAL, PECAS } from "./comum.js";
import { PALCO_ATELIE } from "./lugares.js";

const ABAS = [
  ["personagem", "Personagem", ["personagem"], []],
  ["cabelo", "Cabelo", ["cabelo"], ["corCabelo"], true],
  ["cima", "Blusa", ["cima"], ["corCima"]],
  ["baixo", "Baixo", ["baixo"], ["corBaixo"]],
  ["sapato", "Calçado", ["sapato"], ["corSapato"]],
  ["chapeu", "Cabeça", ["chapeu"], ["corAcess"], true],
  ["rosto", "Rosto", ["rosto"], ["corAcess"], true],
  ["costas", "Costas", ["costas"], ["corAcess"]],
  ["corpo", "Pele e olhos", [], ["pele", "olho"], true],
];

const $ = (id) => document.getElementById(id);
const botao = (texto, apertado, clicar) => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = texto;
  if (apertado !== null) b.setAttribute("aria-pressed", String(apertado));
  b.onclick = clicar;
  return b;
};

/** `ler` devolve o visual atual, `gravar` aplica o novo, `fechar` é chamado ao sair. */
export function criarAtelie({ canvas, ler, gravar, fechar }) {
  let aba = 0, aberto = false, arrasto = null, cenario = null;
  const painel = $("atelie-hud");

  function escolher(campo, valor) {
    // Mexer numa peça volta para o boneco montável.
    gravar({ ...ler(), ...(campo !== "personagem" && { personagem: 0 }), [campo]: valor });
    pintar();
  }

  function pintar() {
    const v = ler();
    $("atelie-abas").replaceChildren(...ABAS.map((a, i) => botao(a[1], i === aba, () => {
      aba = i;
      pintar();
    })));
    const [, , partes, cores] = ABAS[aba];
    const conteudo = [];
    for (const parte of partes) {
      const lista = document.createElement("div");
      lista.className = "escolhas";
      lista.append(...PECAS[parte].itens.map(([, nome], i) => botao(nome, v[parte] === i, () => escolher(parte, i))));
      conteudo.push(lista);
    }
    for (const campo of cores) {
      const titulo = document.createElement("p");
      titulo.textContent = CORES_VISUAL[campo].nome;
      const lista = document.createElement("div");
      lista.className = "amostras";
      lista.append(...CORES_VISUAL[campo].cores.map((cor, i) => {
        const b = botao("", v[campo] === i, () => escolher(campo, i));
        b.style.background = cor;
        b.setAttribute("aria-label", `${CORES_VISUAL[campo].nome} ${i + 1}`);
        return b;
      }));
      conteudo.push(titulo, lista);
    }
    $("atelie-itens").replaceChildren(...conteudo);
  }

  const girar = (quanto) => cenario && (cenario.angulo += quanto);
  $("atelie-esquerda").onclick = () => girar(-Math.PI / 4);
  $("atelie-direita").onclick = () => girar(Math.PI / 4);
  $("atelie-pronto").onclick = () => api.fechar();
  $("atelie-surpresa").onclick = () => {
    const sorteio = (n) => Math.floor(Math.random() * n);
    const v = Object.fromEntries([...Object.entries(PECAS).map(([k, p]) => [k, sorteio(p.itens.length)]),
      ...Object.entries(CORES_VISUAL).map(([k, c]) => [k, sorteio(c.cores.length)])]);
    // Enfeite sobra fácil: na maioria das vezes, nada no rosto e nas costas.
    v.personagem = 0;
    for (const k of ["chapeu", "rosto", "costas"]) if (Math.random() < 0.65) v[k] = 0;
    if (PECAS.cabelo.itens[v.cabelo][0] === null) v.cabelo = 0;
    gravar(v);
    pintar();
  };
  canvas.addEventListener("pointerdown", (e) => aberto && (arrasto = e.clientX));
  addEventListener("pointermove", (e) => {
    if (arrasto === null) return;
    girar((e.clientX - arrasto) * 0.01);
    arrasto = e.clientX;
  });
  addEventListener("pointerup", () => (arrasto = null));

  const api = {
    get aberto() {
      return aberto;
    },
    abrir(novo) {
      cenario = novo;
      cenario.angulo = 0;
      aberto = true;
      painel.hidden = false;
      document.body.classList.add("no-atelie");
      cenario.provar(ler());
      pintar();
    },
    fechar() {
      if (!aberto) return;
      aberto = false;
      arrasto = null;
      painel.hidden = true;
      document.body.classList.remove("no-atelie");
      fechar();
    },
    /** Põe a câmera de frente para o palco, deixando o boneco ao lado do painel. */
    enquadrar(camera) {
      const perto = ABAS[aba][4];
      const emPe = camera.aspect < 1; // no celular em pé, o painel fica embaixo
      const longe = perto ? 0.95 : 2.05;
      const meiaLargura = longe * Math.tan((camera.fov * Math.PI) / 360) * camera.aspect;
      const x = PALCO_ATELIE.x + (emPe ? 0 : meiaLargura * 0.36);
      const y = (perto ? 1.6 : 1.04) - (emPe ? (perto ? 0.25 : 0.55) : 0);
      camera.position.set(x, y, PALCO_ATELIE.z + longe + (emPe ? 0.5 : 0));
      camera.rotation.set(0, 0, 0);
    },
  };
  return api;
}
