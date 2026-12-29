// Dominó (dobrado de seis). As regras rodam no servidor, para ninguém ver a mão alheia;
// o desenho da corrente na mesa é o mesmo cálculo para todo mundo.
// Peça = número 0..27. Com 4 pessoas, joga-se em duplas: quem senta de frente é parceiro.

export const PECAS = [];
for (let a = 0; a <= 6; a++) for (let b = a; b <= 6; b++) PECAS.push([a, b]);
export const MAX_JOGADORES = 4;
const MAO_INICIAL = 7;

export const novaMesa = () => ({
  jogadores: [], iniciada: false, monte: [], cadeia: [], centro: 0, vez: 0,
  obrigatoria: null, ganhou: null, vencedores: [], aviso: "", placar: {},
});

const duplo = (p) => PECAS[p][0] === PECAS[p][1];
const pontos = (mao) => mao.reduce((s, p) => s + PECAS[p][0] + PECAS[p][1], 0);
export const emDuplas = (mesa) => mesa.jogadores.length === MAX_JOGADORES;

/** Números livres nas duas pontas, ou null com a mesa vazia. */
export const pontas = (cadeia) => (cadeia.length ? [cadeia[0].v[0], cadeia.at(-1).v[1]] : null);

/** Em quais pontas a peça entra: "e" (esquerda) e/ou "d" (direita). */
export function ladosDe(cadeia, p, obrigatoria = null) {
  if (obrigatoria !== null && p !== obrigatoria) return [];
  const fim = pontas(cadeia);
  if (!fim) return ["d"];
  const lados = [];
  if (PECAS[p].includes(fim[0])) lados.push("e");
  // Com o mesmo número nas duas pontas, tanto faz o lado, mas a escolha continua valendo.
  if (PECAS[p].includes(fim[1])) lados.push("d");
  return lados;
}

/** Coloca a peça numa ponta, virada do jeito certo. */
export function encaixar(mesa, p, lado) {
  const fim = pontas(mesa.cadeia);
  const [a, b] = PECAS[p];
  if (!fim) mesa.cadeia.push({ p, v: [a, b] });
  else if (lado === "e") {
    mesa.cadeia.unshift({ p, v: b === fim[0] ? [a, b] : [b, a] });
    mesa.centro++;
  } else mesa.cadeia.push({ p, v: a === fim[1] ? [a, b] : [b, a] });
}

function embaralhar(lista, sorte) {
  for (let i = lista.length - 1; i > 0; i--) {
    const j = Math.floor(sorte() * (i + 1));
    [lista[i], lista[j]] = [lista[j], lista[i]];
  }
  return lista;
}

export function sentar(mesa, id) {
  if (mesa.iniciada || mesa.jogadores.length >= MAX_JOGADORES || mesa.jogadores.some((j) => j.id === id)) return false;
  const lugar = [0, 2, 1, 3].find((n) => !mesa.jogadores.some((j) => j.lugar === n));
  mesa.jogadores.push({ id, lugar, mao: [] });
  mesa.jogadores.sort((x, y) => x.lugar - y.lugar);
  return true;
}

export function iniciar(mesa, sorte = Math.random) {
  if (mesa.iniciada || mesa.jogadores.length < 2) return false;
  const monte = embaralhar(PECAS.map((_, i) => i), sorte);
  for (const j of mesa.jogadores) j.mao = monte.splice(0, MAO_INICIAL);
  // Quem venceu a última começa com o que quiser; senão, sai o maior duplo.
  let vez = mesa.jogadores.findIndex((j) => j.id === mesa.ganhou);
  let obrigatoria = null;
  if (vez < 0) {
    const peso = (p) => (duplo(p) ? 100 : 0) + PECAS[p][0] + PECAS[p][1];
    let melhor = -1;
    mesa.jogadores.forEach((j, i) => {
      for (const p of j.mao) if (peso(p) > melhor) [melhor, vez, obrigatoria] = [peso(p), i, p];
    });
  }
  Object.assign(mesa, { iniciada: true, monte, cadeia: [], centro: 0, vez, obrigatoria, vencedores: [], aviso: "" });
  return true;
}

function terminar(mesa, vencedores, aviso) {
  mesa.iniciada = false;
  mesa.vencedores = vencedores.map((j) => j.id);
  mesa.ganhou = mesa.vencedores[0] ?? null;
  for (const id of mesa.vencedores) mesa.placar[id] = (mesa.placar[id] ?? 0) + 1;
  mesa.aviso = aviso;
}

const parceiros = (mesa, j) => (emDuplas(mesa) ? mesa.jogadores.filter((x) => x.lugar % 2 === j.lugar % 2) : [j]);

/** Monte vazio e ninguém com peça que sirva: ganha quem tem menos pontos na mão. */
function conferirFechado(mesa) {
  if (mesa.monte.length || mesa.jogadores.some((j) => j.mao.some((p) => ladosDe(mesa.cadeia, p).length))) return false;
  const times = emDuplas(mesa) ? [0, 1].map((t) => mesa.jogadores.filter((j) => j.lugar % 2 === t)) : mesa.jogadores.map((j) => [j]);
  const soma = times.map((t) => t.reduce((s, j) => s + pontos(j.mao), 0));
  const menor = Math.min(...soma);
  const melhores = times.filter((_, i) => soma[i] === menor);
  terminar(mesa, melhores.length === 1 ? melhores[0] : [], melhores.length === 1 ? `Jogo fechado com ${menor} pontos.` : "Jogo fechado e empatado.");
  return true;
}

const passarVez = (mesa) => { mesa.vez = (mesa.vez + 1) % mesa.jogadores.length; };

/** `acao`: "jogar" (peça e lado), "comprar" ou "passar". Devolve se valeu. */
export function agir(mesa, id, acao, p, lado) {
  const j = mesa.jogadores[mesa.vez];
  if (!mesa.iniciada || j?.id !== id) return false;
  const pode = j.mao.some((x) => ladosDe(mesa.cadeia, x, mesa.obrigatoria).length);
  if (acao === "comprar") {
    if (pode || !mesa.monte.length) return false;
    j.mao.push(mesa.monte.pop());
    mesa.aviso = "";
    conferirFechado(mesa);
    return true;
  }
  if (acao === "passar") {
    if (pode || mesa.monte.length) return false;
    mesa.aviso = "Passou a vez.";
    passarVez(mesa);
    return true;
  }
  if (acao !== "jogar" || !j.mao.includes(p) || !ladosDe(mesa.cadeia, p, mesa.obrigatoria).includes(lado)) return false;
  j.mao.splice(j.mao.indexOf(p), 1);
  encaixar(mesa, p, lado);
  mesa.obrigatoria = null;
  mesa.aviso = "";
  if (!j.mao.length) terminar(mesa, parceiros(mesa, j), "Bateu!");
  else {
    passarVez(mesa);
    conferirFechado(mesa);
  }
  return true;
}

export function sair(mesa, id) {
  const i = mesa.jogadores.findIndex((j) => j.id === id);
  if (i < 0) return false;
  const eraDupla = emDuplas(mesa);
  const [j] = mesa.jogadores.splice(i, 1);
  delete mesa.placar[id];
  if (mesa.ganhou === id) mesa.ganhou = null;
  if (mesa.iniciada) {
    if (eraDupla || mesa.jogadores.length < 2) {
      Object.assign(mesa, { iniciada: false, cadeia: [], centro: 0, monte: [], aviso: "A partida acabou: alguém saiu da mesa." });
      for (const x of mesa.jogadores) x.mao = [];
    } else {
      mesa.monte.unshift(...j.mao);
      if (j.mao.includes(mesa.obrigatoria)) mesa.obrigatoria = null;
      if (i < mesa.vez) mesa.vez--;
      mesa.vez %= mesa.jogadores.length;
    }
  }
  if (!mesa.jogadores.length) Object.assign(mesa, novaMesa());
  return true;
}

/** O que uma pessoa pode ver da mesa; no fim da partida, todas as mãos aparecem. */
export function visao(mesa, id) {
  const eu = mesa.jogadores.find((j) => j.id === id);
  const fim = !mesa.iniciada && mesa.cadeia.length > 0;
  return {
    jogadores: mesa.jogadores.map((j) => ({ id: j.id, lugar: j.lugar, pecas: j.mao.length, mao: fim ? j.mao : null, vitorias: mesa.placar[j.id] ?? 0 })),
    iniciada: mesa.iniciada,
    cadeia: mesa.cadeia,
    centro: mesa.centro,
    monte: mesa.monte.length,
    vez: mesa.iniciada ? mesa.jogadores[mesa.vez]?.id : null,
    obrigatoria: mesa.obrigatoria,
    vencedores: mesa.vencedores,
    aviso: mesa.aviso,
    mao: eu?.mao ?? [],
  };
}

// ---------- desenho da corrente ----------

export const PECA = { c: 0.18, l: 0.09, e: 0.034 }; // comprimento, largura, espessura (m)
const MARGEM = 0.64;

/**
 * Onde fica cada peça, em metros a partir do meio da mesa: {x, z, giro, v}, na ordem
 * da corrente. `giro` é a direção do eixo comprido que vai de v[0] para v[1].
 */
export function disposicao(cadeia, centro) {
  const { c, l } = PECA;
  const lista = new Array(cadeia.length);
  if (!cadeia.length) return lista;
  const inicial = cadeia[centro];
  const meio = inicial.v[0] === inicial.v[1] ? l / 2 : c / 2;
  lista[centro] = { x: 0, z: 0, giro: inicial.v[0] === inicial.v[1] ? Math.PI / 2 : 0, v: inicial.v };
  // Braço da direita cresce para +x e desce; o da esquerda é o mesmo, girado 180°.
  for (const lado of [1, -1]) {
    let x = meio, fileira = 0, dir = 1, depoisDaQuina = false;
    for (let i = centro + lado; i >= 0 && i < cadeia.length; i += lado) {
      const { v } = cadeia[i];
      const eDuplo = v[0] === v[1];
      const comp = eDuplo ? l : c;
      // Logo depois da quina, a peça deitada passa por baixo dela; um duplo não cabe ali.
      if (depoisDaQuina) {
        if (eDuplo) x += dir * l;
        depoisDaQuina = false;
      }
      let px, pz, ang;
      if ((x + dir * comp) * dir > MARGEM) {
        px = x + (dir * l) / 2;
        pz = fileira + c / 2 - l / 2;
        ang = Math.PI / 2;
        fileira += c;
        x += dir * l;
        dir = -dir;
        depoisDaQuina = true;
      } else {
        px = x + (dir * comp) / 2;
        pz = fileira;
        ang = eDuplo ? Math.PI / 2 : dir > 0 ? 0 : Math.PI;
        x += dir * comp;
      }
      // No braço da esquerda a corrente é lida ao contrário: v[1] é o lado de dentro.
      lista[i] = { x: lado * px, z: lado * pz, giro: ang, v };
    }
  }
  return lista;
}
