// Mantém a partida viva com a aba escondida. O navegador freia os quadros de quem
// não está à vista, e o PC que é o servidor pararia o jogo de todos. Um Worker marca o tempo no
// lugar dele, um pulso por vez: o próximo só sai depois que este foi tratado.
const quadroNativo = window.requestAnimationFrame.bind(window);
const PULSO = 12;

const quadros = new Map();
let proximo = 0, visto = performance.now();
(function pulso() {
  visto = performance.now();
  quadroNativo(pulso);
})();
let atras = false, pedido = false;
/** Um pedido de quadro por vez: vários pendentes fariam o jogo rodar em dobro. */
const pedirQuadro = () => {
  if (pedido || atras) return;
  pedido = true;
  quadroNativo((t) => {
    pedido = false;
    if (quadros.size && !atras) rodarQuadros(t);
  });
};
/** A sala está na frente do jogo. Na volta, é preciso pedir o quadro que ficou esperando. */
export const esconder = (sim) => {
  atras = sim;
  if (quadros.size) pedirQuadro();
};
/** Ninguém está vendo esta página: nada do que ela desenhar aparece. */
export const escondida = () => atras || document.hidden || performance.now() - visto > 400;

const rodarQuadros = (t) => {
  const agora = [...quadros.values()];
  quadros.clear();
  for (const f of agora) f(t);
};
window.requestAnimationFrame = (f) => {
  quadros.set(++proximo, f);
  pedirQuadro();
  return proximo;
};
window.cancelAnimationFrame = (i) => quadros.delete(i);
// O motor se reagenda sem parar com setImmediate; preso aos quadros, ele não afoga a rede.
window.setImmediate = (f, ...args) => window.requestAnimationFrame(() => f(...args));

const gl = WebGL2RenderingContext.prototype;
let contexto = null;
const marcapasso = new Worker(URL.createObjectURL(new Blob([`onmessage = () => setTimeout(() => postMessage(0), ${PULSO}); postMessage(0);`])));
marcapasso.onmessage = () => {
  try {
    if (!escondida()) return;
    if (quadros.size) rodarQuadros(performance.now());
    contexto?.flush();
  } finally {
    marcapasso.postMessage(0);
  }
};

// Escondida, a partida segue mas nada é desenhado: sem quem mostrar os quadros, a fila da placa
// de vídeo crescia até derrubar a aba.
for (const nome of ["drawArrays", "drawElements", "drawRangeElements", "clear", "bufferSubData"]) {
  const original = gl[nome];
  gl[nome] = function (...args) {
    contexto = this;
    if (!escondida()) return original.apply(this, args);
  };
}
// Perguntar por erros obriga a esperar a placa de vídeo, que aqui está quase parada.
const { getError } = gl;
gl.getError = function () {
  return escondida() ? 0 : getError.call(this);
};
// O motor troca de buffer várias vezes por quadro; escondida, o que já existe serve.
const tamanhos = new WeakMap(), ligados = new Map();
const { bindBuffer, bufferData } = gl;
gl.bindBuffer = function (alvo, buffer) {
  ligados.set(alvo, buffer);
  return bindBuffer.call(this, alvo, buffer);
};
gl.bufferData = function (alvo, dados, ...resto) {
  const buffer = ligados.get(alvo), tamanho = typeof dados === "number" ? dados : dados?.byteLength ?? 0;
  if (buffer && escondida() && tamanhos.get(buffer) >= tamanho) return;
  if (buffer) tamanhos.set(buffer, tamanho);
  return bufferData.call(this, alvo, dados, ...resto);
};
