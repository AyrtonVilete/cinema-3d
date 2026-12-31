import { alturaPulo, DURACAO_PULO } from "./comum.js";
// Ponto de partida: junta cena, rede, WebRTC, som e interface.
import * as THREE from "three";
import { QUALIDADES, tetoPorPessoa } from "./adaptador.js";
import { criarComida, criarGaiola, mostrarResto } from "./extras.js";
import { ACESSORIOS, COMIDAS, DORMIR, EMOTES, FECHOU, REACOES, REGEX_SALA, normalizarSala } from "./comum.js";
import { Avatar, criarBalde, criarCopo, criarMarcador } from "./avatar.js";
import { lista as listaVrm } from "./vrm.js";
import { criarCenario } from "./cenarios/index.js";
import { Controles } from "./controles.js";
import { criarPaintball } from "./paintball.js";
import { ARMAS } from "./armas.js";
import { Malha } from "./malha.js";
import { Rede } from "./rede.js";
import { Assinante, Publicador } from "./sfu.js";
import { Som } from "./som.js";
import { criarRealce } from "./realce.js";
import { ACOES, carregar, fixa, rotulo, trocar } from "./teclas.js";
import { TEMAS, TEMA_PADRAO, balanco, temaValido } from "./temas.js";
import { criarJogos } from "./jogos.js";
import { criarCorrida } from "./corrida.js";
import { criarArremesso } from "./arremesso3d.js";
import { criarQuadra } from "./quadra.js";
import { MODALIDADES } from "./bolas.js";
import { criarEmulador } from "./emulador.js";
import { criarEditor } from "./editor.js";
import { limparVisual, visualDoEstilo } from "./visual.js";
import { criarProvador } from "./provador.js";
import { criarSalas } from "./salas.js";
import { criarLan } from "./lan.js";
import { TEXTO_PC } from "./lanhouse.js";
import { criarLocadora } from "./locadora.js";
import { CORES_DOS_DRINKS } from "./cenarios/bartender.js";
import { CARRO_PADRAO, CORES_KART, ENFEITES, MODELOS, PISTAS, limparCarro } from "./kart.js";
import { LISTA } from "./consoles.js";
import { AREAS, ESPORTES, LUGARES, MAPAS, TIMES, areaValida } from "./lugares.js";

const $ = (id) => document.getElementById(id);
const CORES = ["#e8b04a", "#e2574c", "#ef8fb0", "#9a6bd6", "#4f8de0", "#3fb8a5", "#79b752", "#d9d2c4"];
const ALTURA_OLHOS = 1.5;
/** Gráficos simples para todos, sem opção nos Ajustes: roda bem mesmo em quem não configura nada. Os níveis "medio" e "alto" continuam prontos. */
const GRAFICO = "baixo";
const TOQUE = matchMedia("(pointer: coarse)").matches;
const corpo = document.body.classList;
const assistindo = () => corpo.contains("assistindo");

// ---------- preferências ----------

const prefs = {
  nome: "", cor: CORES[Math.floor(Math.random() * CORES.length)], acess: 0, modelo: "",
  medidor: false, volFilme: 0.9, volVoz: 1, ptt: false, sens: 1, qualidade: "auto", comMic: true, tema: TEMA_PADRAO,
};
try {
  Object.assign(prefs, JSON.parse(localStorage.getItem("cine-pipoca")));
} catch { /* armazenamento bloqueado ou inválido */ }
// Quem já tinha um dos cinco personagens antigos começa com ele, agora em partes.
prefs.visual = limparVisual(prefs.visual ?? visualDoEstilo(prefs.estilo ?? Math.floor(Math.random() * 5)));
delete prefs.estilo;
delete prefs.grafico; // já foi uma escolha
if (!ACESSORIOS[prefs.acess]) prefs.acess = 0;
if (!QUALIDADES[prefs.qualidade]) prefs.qualidade = "auto";
prefs.teclas = carregar(prefs.teclas);
if (!temaValido(prefs.tema)) prefs.tema = TEMA_PADRAO;
prefs.carro = limparCarro(prefs.carro ?? CARRO_PADRAO);
function salvar() {
  try {
    localStorage.setItem("cine-pipoca", JSON.stringify(prefs));
  } catch { /* navegação privada */ }
}

// ---------- cena ----------

const canvas = $("cena");
const render = new THREE.WebGLRenderer({ canvas, antialias: GRAFICO !== "baixo", powerPreference: "high-performance" });
render.toneMapping = THREE.ACESFilmicToneMapping;
render.toneMappingExposure = 1.05;
const cena = new THREE.Scene();
cena.background = new THREE.Color("#07090c");
const camera = new THREE.PerspectiveCamera(68, 1, 0.05, 160);
camera.rotation.order = "YXZ";
cena.add(camera);
/** Ambiente atual. `cenario` fica nulo só até o primeiro carregar. */
const mundo = { id: null, tema: TEMAS[prefs.tema], cenario: null };
let mapaDaArena = 0;
let pistaEscolhida = 0;
let climaEscolhido = 0; // 0 tempo seco, 1 chuva
let temaSala = prefs.tema; // ambiente do cinema desta sala
/**
 * Quem está sentado no cinema ganha a vista limpa: devolve a função que diz se alguém,
 * na posição `g`, fica na frente da tela. Fora da poltrona devolve nulo.
 */
function vistaDaPoltrona() {
  const { cenario } = mundo;
  if (!noCinema() || eu.assento < 0 || !cenario?.tela) return null;
  const centro = cenario.pontoDaTela(0, 0);
  const frente = Math.atan2(centro.x - camera.position.x, centro.z - camera.position.z);
  const vista = (x, y, z) => {
    const dx = x - camera.position.x, dz = z - camera.position.z, longe = Math.hypot(dx, dz);
    const lado = Math.atan2(dx, dz) - frente;
    return { lado: Math.atan2(Math.sin(lado), Math.cos(lado)), alto: Math.atan2(y - camera.position.y, longe), longe };
  };
  const cantos = [[-0.5, -0.5], [0.5, -0.5], [-0.5, 0.5], [0.5, 0.5]].map(([u, v]) => {
    const c = cenario.pontoDaTela(u, v);
    return vista(c.x, c.y, c.z);
  });
  const esquerda = Math.min(...cantos.map((c) => c.lado)), direita = Math.max(...cantos.map((c) => c.lado));
  const base = Math.min(...cantos.map((c) => c.alto)), fundo = Math.min(...cantos.map((c) => c.longe));
  return (g) => {
    const cabeca = vista(g.x, g.y + 1.75, g.z);
    const meio = Math.atan2(0.45, Math.max(0.3, cabeca.longe)); // meia largura de uma pessoa
    return cabeca.longe < fundo && cabeca.alto > base && cabeca.lado > esquerda - meio && cabeca.lado < direita + meio;
  };
}

const lugarAtual = () => (eu.area === "cinema" ? temaSala : eu.area);
const noCinema = () => eu.area === "cinema";
const aqui = (d) => (d.area ?? "cinema") === eu.area;
const baldeNaMao = new THREE.Group(); // o que se segura em primeira pessoa
baldeNaMao.position.set(0.3, -0.32, -0.62);
baldeNaMao.scale.setScalar(0.8);
baldeNaMao.visible = false;
camera.add(baldeNaMao);

let escalaAuto = 1; // cai sozinha quando a placa não acompanha
function redimensionar() {
  const teto = { alto: 2, medio: 1.25, baixo: TOQUE ? 1.25 : 1 }[GRAFICO];
  render.setPixelRatio(Math.min(devicePixelRatio, teto) * escalaAuto);
  render.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.fov = camera.aspect < 1 ? 82 : 68;
  camera.updateProjectionMatrix();
}
addEventListener("resize", redimensionar);
redimensionar();
const realce = criarRealce({ render, cena, camera });

/** Troca o cenário. O antigo continua visível até o novo estar pronto. */
async function carregarTema(id) {
  if (mundo.id === id) return;
  mundo.id = id;
  mundo.tema = LUGARES[id]; // posições e poltronas já valem para o novo ambiente
  const novo = await criarCenario(cena, id, { leve: GRAFICO === "baixo" });
  if (mundo.id !== id) return novo.remover(); // outra troca chegou no meio do caminho
  novo.definirMapa?.(mapaDaArena);
  novo.mostrar?.(prefs.carro, prefs.cor);
  novo.destacar?.(pistaEscolhida);
  quadra.pintar();
  mundo.cenario?.remover();
  mundo.cenario = novo;
  novo.definirMonitor(estadoDoMonitor());
  if (fluxoAtual) novo.exibirVideo(video);
  emulador.aoMontar();
  lan.aoMontar();
  locadora.aoMontar();
  for (const p of pessoas.values()) if (aqui(p.avatar.dados)) reposicionar(p.avatar);
}

/** Recoloca um avatar com as poltronas e o piso do lugar atual. */
function reposicionar(a) {
  a.definirAssento(a.dados.assento);
  a.posicionar(...a.dados.p);
  a.armar(a.dados.area === "arena" ? a.dados.time : null);
}

// ---------- estado ----------

const eu = { ag: 0,
  id: null, dentro: false, pos: { x: 0, z: 0 }, y: ALTURA_OLHOS, nadando: false,
  area: "cinema", time: null, fora: false, assento: -1, emote: -1, emoteYaw: 0, silenciado: false, falandoPtt: false, pipoca: false, comida: -1, resta: 0, mordida: null, castigoAte: 0, passo: 0,
};
const pessoas = new Map(); // id -> { avatar, situacao, item }
let palco = { id: null, aoVivo: false };
let telaLocal = null;
let esperaPalco = null;
let fluxoAtual = null;
let rede = null;
const video = $("video");

const som = new Som({ aoBloquear: () => ($("ativar-som").hidden = false) });
const malha = new Malha({
  enviarSinal: (para, dados) => rede.enviar({ t: "sinal", para, dados }),
  aoVoz: (id, fluxo) => som.adicionarVoz(id, fluxo),
  aoTela: (id) => id === palco.id && atualizarTela(),
  aoEstado: (id, situacao) => {
    const p = pessoas.get(id);
    if (!p) return;
    if (situacao === "falhou" && !p.avisado) {
      p.avisado = true;
      avisar(`Não foi possível conectar com ${p.avatar.dados.nome}. A rede de vocês pode precisar de um servidor TURN.`, 9000);
    }
    p.situacao = situacao;
    if (situacao === "falhou") avaliarSfu(); // pelo servidor de vídeo essa pessoa talvez consiga
    pintarPessoa(id);
  },
  aoQualidade: mostrarEnvio,
});
malha.qualidade = QUALIDADES[prefs.qualidade];

const controles = new Controles(canvas, { aoTecla, aoSoltarTecla });
controles.sensibilidade = prefs.sens;

// ---------- avisos e chat ----------

function avisar(texto, ms = 4500) {
  const p = document.createElement("p");
  p.textContent = texto;
  $("avisos").append(p);
  while ($("avisos").children.length > 3) $("avisos").firstElementChild.remove();
  setTimeout(() => p.remove(), ms);
}

function mensagem(texto, autor) {
  const p = document.createElement("p");
  if (autor) {
    const b = document.createElement("b");
    b.textContent = autor.nome;
    b.style.color = autor.cor;
    p.append(b);
  } else p.className = "sistema";
  p.append(texto);
  $("mensagens").append(p);
  while ($("mensagens").children.length > 40) $("mensagens").firstElementChild.remove();
  setTimeout(() => p.classList.add("velha"), 11_000);
}

function abrirChat(abrir) {
  $("form-chat").hidden = !abrir;
  corpo.toggle("conversando", abrir);
  if (abrir) {
    controles.soltar();
    $("texto-chat").focus();
  } else $("texto-chat").blur();
}
$("form-chat").addEventListener("submit", (e) => {
  e.preventDefault();
  const texto = $("texto-chat").value.trim();
  if (texto) rede.enviar({ t: "chat", texto });
  $("texto-chat").value = "";
  abrirChat(false);
});
$("texto-chat").addEventListener("keydown", (e) => {
  if (e.key === "Escape") abrirChat(false);
});
$("texto-chat").addEventListener("blur", () => setTimeout(() => {
  if (document.activeElement !== $("texto-chat")) abrirChat(false);
}, 150));

// ---------- lista de pessoas ----------

function criarItem(id, { nome, cor }) {
  const li = document.createElement("li");
  const bola = Object.assign(document.createElement("span"), { className: "bola" });
  bola.style.background = cor;
  const n = Object.assign(document.createElement("span"), { className: "nome", textContent: id ? nome : `${nome} (você)` });
  li.append(bola, n, document.createElement("small"));
  if (id) {
    const v = Object.assign(document.createElement("input"), { type: "range", min: 0, max: 1, step: 0.05 });
    v.value = 1;
    v.setAttribute("aria-label", `Volume de ${nome}`);
    v.title = `Volume de ${nome}`;
    v.oninput = () => som.definirVolumePessoa(id, +v.value);
    li.append(v);
    const castigo = Object.assign(document.createElement("button"), { type: "button", className: "castigar", textContent: "🔦" });
    castigo.title = `Chamar o lanterninha para ${nome}`;
    castigo.setAttribute("aria-label", castigo.title);
    castigo.onclick = () => rede.enviar({ t: "castigar", alvo: id });
    li.append(castigo);
  }
  $("lista").append(li);
  return li;
}

function pintarPessoa(id) {
  const p = pessoas.get(id);
  if (!p) return;
  const s = p.item.querySelector("small");
  s.className = p.situacao === "falhou" ? "falhou" : "";
  s.textContent = p.situacao === "falhou" ? "sem conexão"
    : p.situacao !== "conectado" ? "conectando…"
      : !aqui(p.avatar.dados) ? `em: ${AREAS[p.avatar.dados.area]?.nome ?? "Cinema"}`
      : id === palco.id && palco.aoVivo ? (viaSfu ? "transmitindo · servidor" : "transmitindo")
        : p.avatar.dados.mudo ? "mic desligado" : "na conversa";
}

function contar() {
  $("contagem").textContent = pessoas.size + 1;
  atualizarUpload();
}

$("abrir-pessoas").onclick = () => {
  const l = $("lista");
  l.hidden = !l.hidden;
  $("abrir-pessoas").setAttribute("aria-expanded", String(!l.hidden));
};

function adicionarPessoa(dados, iniciador) {
  removerPessoa(dados.id);
  pessoas.set(dados.id, { avatar: new Avatar(cena, dados, mundo), situacao: "conectando", desde: performance.now(), item: criarItem(dados.id, dados) });
  malha.adicionar(dados.id, iniciador);
  pintarPessoa(dados.id);
  contar();
}

function removerPessoa(id) {
  const p = pessoas.get(id);
  if (!p) return;
  malha.remover(id);
  som.removerVoz(id);
  p.avatar.remover();
  p.item.remove();
  pessoas.delete(id);
  contar();
}

// ---------- mensagens do servidor ----------

const receber = {
  bemvindo(m) {
    const voltando = eu.dentro;
    for (const id of [...pessoas.keys()]) removerPessoa(id);
    encerrarEmote();
    soltarCastigo(); // se ainda houver castigo a cumprir, o servidor avisa em seguida
    eu.id = m.id;
    sfuDisponivel = m.sfu;
    token = m.token;
    encerrarSfu();
    temaSala = m.tema;
    const antes = mundo.id;
    definirArea(m.area);
    const mudou = voltando && antes !== lugarAtual();
    mundo.pronto = carregarTema(lugarAtual());
    if (!voltando || mudou) chegar(m.p);
    eu.time = null;
    eu.fora = false;
    gelo = buscarGelo(m.token);
    malha.definirGelo(gelo);
    gelo.then((lista) => (listaDeGelo = lista));
    for (const p of m.pessoas) {
      adicionarPessoa(p, true);
      if (p.castigo > 0) som.calar(p.id, p.castigo);
    }
    definirPalco(m.apresentador);
    jogos.estado(m.jogos);
    emulador.estado(m.jogos.consoles);
    lan.estado(m.jogos.lan);
    definirMapa(m.jogos.mapa);
    definirPista(m.jogos.pista);
    definirClima(m.jogos.clima);
    arremesso.estado(m.jogos.placares);
    quadra.receber({ q: m.jogos.quadra, evento: "entrada" });
    corrida.encerrar();
    if (!voltando) {
      abrirSala();
      if (salas.tem(areaDoConvite)) salas.abrir(areaDoConvite); // a área é um menu, não um lugar
    }
    else {
      avisar("Conexão restabelecida.");
      if (eu.assento >= 0) rede.enviar({ t: "sentar", n: eu.assento });
      ultimoEnvio.chave = "";
      if (telaLocal) retomarPalco();
    }
    enviarEstado();
  },
  entrou({ pessoa }) {
    adicionarPessoa(pessoa, false);
    avaliarSfu();
    emulador.aoMudarGente();
    lan.aoMudarGente();
    mensagem(`${pessoa.nome} entrou na sala.`);
    som.efeito("entrou");
  },
  saiu({ id }) {
    const p = pessoas.get(id);
    if (!p) return;
    mensagem(`${p.avatar.dados.nome} saiu da sala.`);
    corrida.remover(id);
    removerPessoa(id);
    emulador.aoMudarGente();
    lan.aoMudarGente();
    som.efeito("saiu");
  },
  mover({ id, p, r, ag, arma }) {
    const d = pessoas.get(id)?.avatar.dados;
    if (d) Object.assign(d, { p, r, ag, arma });
  },
  assento({ id, n, p }) {
    if (id === eu.id) {
      ocuparAssento(n, p);
      return lan.aoMudarGente();
    }
    const a = pessoas.get(id)?.avatar;
    if (!a) return;
    a.dados.assento = n;
    if (aqui(a.dados)) a.definirAssento(n);
    else a.definirEmote(-1);
    if (p) a.dados.p = p;
    lan.aoMudarGente();
  },
  sinal: ({ de, dados, canal }) => ({ jogo: emulador, lan }[canal] ?? malha).receberSinal(de, dados),
  lan: (m) => lan.mensagem(m),
  lanocupada: (m) => lan.ocupada(m),
  console: (m) => emulador.mensagem(m),
  consoleocupado: (m) => emulador.ocupado(m),
  apresentador: definirPalco,
  sfu: ({ id }) => id === palco.id && assinarSfu(),
  semimagem: ({ id }) => malha.usarCodecPadrao(id),
  viasfu: ({ id, ok }) => malha.definirViaSfu(id, ok && !!malha.publicador),
  async area({ id, area, p }) {
    if (id !== eu.id) {
      const a = pessoas.get(id)?.avatar;
      if (!a) return;
      Object.assign(a.dados, { area, p, assento: -1, time: null, fora: false });
      a.definirEmote(-1);
      if (aqui(a.dados)) reposicionar(a);
      pintarPessoa(id);
      emulador.aoMudarGente();
      lan.aoMudarGente();
      return jogos.repintar();
    }
    cortina(AREAS[area]?.nome ?? TEMAS[temaSala].nome);
    definirArea(area);
    const pronto = carregarTema(lugarAtual());
    chegar(p);
    for (const outro of pessoas.keys()) pintarPessoa(outro);
    await abrirCortina(pronto);
  },
  sinuca: (m) => jogos.sinuca(m),
  mira: (m) => jogos.mira(m),
  carro({ id, c }) {
    const d = pessoas.get(id)?.avatar.dados;
    if (d) d.carro = c;
  },
  clima({ n, por }) {
    definirClima(n);
    if (eu.area === "kart") avisar(`${por === eu.id ? "Você" : pessoas.get(por)?.avatar.dados.nome ?? "Alguém"} ${n ? "chamou a chuva" : "pediu tempo seco"}.`);
  },
  pista({ n, por }) {
    definirPista(n);
    if (eu.area === "kart") avisar(`${por === eu.id ? "Você" : pessoas.get(por)?.avatar.dados.nome ?? "Alguém"} escolheu a pista ${PISTAS[n].nome}.`);
  },
  corrida(m) {
    if (eu.area !== "kart") return;
    fecharJanelas();
    encerrarEmote();
    corrida.iniciar(m);
  },
  kart: (m) => corrida.mover(m),
  chegou: (m) => corrida.chegou(m),
  item: (m) => corrida.item(m),
  acertou: (m) => corrida.acertou(m),
  largou: ({ id }) => id !== eu.id && corrida.remover(id),
  fimcorrida({ ordem }) {
    if (!corrida.ativa) return;
    corrida.encerrar();
    const podio = ordem.slice(0, 3).map((c, i) => `${i + 1}º ${c.id === eu.id ? "você" : pessoas.get(c.id)?.avatar.dados.nome ?? "alguém"} (${corrida.tempoTexto(c.tempo)})`);
    avisar(podio.length ? `Fim de corrida: ${podio.join(" · ")}` : "Corrida encerrada.", 9000);
  },
  cartas: (m) => jogos.cartas(m),
  domino: (m) => jogos.domino(m),
  toto: (m) => jogos.toto(m),
  totobola: (m) => jogos.totobola(m),
  mapa({ n, por }) {
    definirMapa(n);
    if (eu.area === "arena") avisar(`${por === eu.id ? "Você" : pessoas.get(por)?.avatar.dados.nome ?? "Alguém"} escolheu o mapa ${MAPAS[n].nome}.`);
  },
  partida({ jogadores }) {
    mundo.cenario?.limparManchas?.();
    if (destinoDaSaida) terminarSaida();
    for (const j of jogadores) {
      const dados = { area: "arena", time: j.time, fora: false, p: j.p, assento: -1 };
      if (j.id === eu.id) {
        encerrarEmote();
        Object.assign(eu, { time: j.time, fora: false, pos: { x: j.p[0], z: j.p[1] } });
        Object.assign(controles, { yaw: j.time ? Math.PI / 2 : -Math.PI / 2, pitch: 0 });
        camera.position.set(j.p[0], ALTURA_OLHOS, j.p[1]);
        paintball.reabastecer();
        armarNaMao(j.time);
        avisar(`Você é do time ${TIMES[j.time].nome}. ${controles.toque ? "Toque em Atirar." : "Clique para atirar."}`, 6000);
        continue;
      }
      const a = pessoas.get(j.id)?.avatar;
      if (!a) continue;
      Object.assign(a.dados, dados);
      a.definirEmote(-1);
      if (aqui(a.dados)) reposicionar(a);
    }
    if (eu.area === "arena") som.efeito("comecou");
    pintarBarra();
  },
  tiro(m) {
    if (eu.area === "arena") paintball.tiroDe(m);
  },
  eliminado({ id, por, p }) {
    const quem = por === eu.id ? "Você" : pessoas.get(por)?.avatar.dados.nome ?? "Alguém";
    if (id === eu.id) {
      eu.fora = true;
      armarNaMao(null);
      sairDeCampo(p, eu.time);
      avisar(`${quem} te acertou! Saindo de campo…`);
    } else {
      const a = pessoas.get(id)?.avatar;
      if (a) {
        Object.assign(a.dados, { fora: true, p });
        a.reagir("💥");
      }
      if (eu.area === "arena") mensagem(`${quem} acertou ${a?.dados.nome ?? "alguém"}.`);
    }
  },
  fimpartida({ vencedor }) {
    const estava = eu.time !== null;
    eu.time = null;
    armarNaMao(null);
    for (const { avatar } of pessoas.values()) {
      avatar.dados.time = null;
      if (!avatar.dados.fora) avatar.armar(null); // quem sai devolve o colete ao chegar
    }
    if (eu.area === "arena" || estava) {
      avisar(vencedor === null ? "Partida encerrada." : `Time ${TIMES[vencedor].nome} venceu a partida!`, 7000);
    }
    pintarBarra();
  },
  async tema({ tema, por, posicoes }) {
    temaSala = tema;
    if (!noCinema()) return mensagem(`O cinema agora é: ${TEMAS[tema].nome}.`);
    const nome = por === eu.id ? "Você" : pessoas.get(por)?.avatar.dados.nome ?? "Alguém";
    mensagem(`${nome} levou a sala para: ${TEMAS[tema].nome}.`);
    if ($("d-ambientes").open) $("d-ambientes").close();
    cortina(TEMAS[tema].nome);
    const pronto = carregarTema(tema);
    for (const [id, p] of pessoas) {
      if (!posicoes[id]) continue;
      p.avatar.definirAssento(-1); // também encerra a dança
      p.avatar.dados.p = posicoes[id];
      p.avatar.posicionar(...p.avatar.dados.p);
    }
    chegar(posicoes[eu.id]);
    await abrirCortina(pronto);
  },
  brinquedo({ id }) {
    const assento = id === eu.id ? eu.assento : pessoas.get(id)?.avatar.dados.assento ?? -1;
    const efeito = mundo.cenario?.brincar(assento);
    if (efeito) som.efeito(efeito);
  },
  palco(m) {
    esperaPalco?.(m);
    esperaPalco = null;
  },
  palcoperdido() {
    pararTransmissao("A escolha da tela demorou demais. Tente de novo.");
  },
  comer: ({ id }) => pessoas.get(id)?.avatar.comer(),
  voto({ alvo, por, tem, precisa }) {
    const nome = (id) => (id === eu.id ? "você" : pessoas.get(id)?.avatar.dados.nome ?? "alguém");
    avisar(`${nome(por)} chamou o lanterninha para ${nome(alvo)} (${tem} de ${precisa} votos).`, 6000);
  },
  castigo({ id, p, resta }) {
    if (id === eu.id) {
      cumprirCastigo(p, resta);
      return avisar("O lanterninha pegou você!", 6000);
    }
    const a = pessoas.get(id)?.avatar;
    if (!a) return;
    Object.assign(a.dados, { p, assento: -1, comida: -1, pipoca: false });
    a.definirAssento(-1);
    a.definirEstado(a.dados);
    a.posicionar(...p);
    a.castigar(resta);
    som.calar(id, resta);
    som.efeito("saiu");
    avisar(`O lanterninha levou ${a.dados.nome} para o castigo.`, 6000);
  },
  estado({ id, mudo, pipoca, comida, resta }) {
    const a = pessoas.get(id)?.avatar;
    if (a && comida !== a.servido && aqui(a.dados)) atenderNaBarraca(comida, ...a.dados.p);
    a?.definirEstado({ mudo, pipoca, comida, resta });
    pintarPessoa(id);
  },
  chat({ id, texto }) {
    const p = pessoas.get(id);
    if (!p && id !== eu.id) return;
    mensagem(texto, p?.avatar.dados ?? { nome: prefs.nome, cor: prefs.cor });
    p?.avatar.dizer(texto);
  },
  reacao({ id, e }) {
    const p = pessoas.get(id);
    p?.avatar.reagir(REACOES[e]);
    // A própria reação e as que chegam durante o filme sobem pela tela.
    if (id === eu.id || assistindo()) chover(REACOES[e], p?.avatar.dados.nome);
  },
  pipoca({ id }) {
    const a = pessoas.get(id)?.avatar;
    if (a) mundo.cenario?.jogarPipoca(a.mira(), a.yaw, a.pitch);
    else if (id === eu.id) {
      const origem = camera.position.clone();
      origem.y -= 0.25;
      mundo.cenario?.jogarPipoca(origem, controles.yaw, controles.pitch);
      gastarComida();
    }
    som.efeito("pipoca");
  },
  jogada: (m) => arremesso.jogada(m),
  quadra(m) {
    quadra.receber(m);
    vestirQuadra();
    pintarBarra();
  },
  bola: (m) => quadra.mover(m),
  arremesso: (m) => quadra.arremesso(m),
  drink: ({ id, n }) => servirDrink(id, n),
  pulo: ({ id }) => pessoas.get(id)?.avatar.pular(),
  emote: ({ id, e }) => pessoas.get(id)?.avatar.definirEmote(e),
  aviso: ({ texto }) => avisar(texto),
};

async function buscarGelo(token) {
  try {
    const r = await fetch(`/api/ice?sala=${encodeURIComponent(rede.sala)}`, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(8000),
    });
    if (!r.ok) throw new Error(`HTTP ${r.status}`);
    return (await r.json()).iceServers;
  } catch (e) {
    console.warn("Sem lista de servidores ICE", e);
    return [{ urls: "stun:stun.l.google.com:19302" }];
  }
}

function chover(simbolo, nome) {
  const s = document.createElement("span");
  s.append(simbolo);
  if (nome) s.append(Object.assign(document.createElement("small"), { textContent: nome }));
  s.style.left = `${30 + Math.random() * 40}%`;
  s.onanimationend = () => s.remove();
  $("chuva").append(s);
  if ($("chuva").children.length > 30) $("chuva").firstElementChild.remove();
}

// ---------- palco e transmissão ----------

function estadoDoMonitor() {
  const { id, aoVivo } = palco;
  const meu = id !== null && id === eu.id;
  const nome = pessoas.get(id)?.avatar.dados.nome;
  return aoVivo ? { titulo: "NO AR", linha: meu ? `aperte ${rotulo("KeyE")} para parar` : `com ${nome}`, aoVivo: true }
    : id ? { titulo: "RESERVADO", linha: `${meu ? "você" : nome} está escolhendo a tela`, aoVivo: false }
      : { titulo: "TRANSMITIR", linha: `chegue perto e aperte ${rotulo("KeyE")}`, aoVivo: false };
}

function definirPalco({ id, aoVivo, sfu = false }) {
  const antes = palco;
  palco = { id, aoVivo };
  const meu = id !== null && id === eu.id;
  const nome = meu ? prefs.nome : pessoas.get(id)?.avatar.dados.nome;
  if (aoVivo && !(antes.aoVivo && antes.id === id)) {
    som.efeito("comecou");
    mensagem(meu ? "Você começou a transmitir." : `${nome} começou a transmitir. Boa sessão!`);
  }
  if (!aoVivo && antes.aoVivo) mensagem("A transmissão terminou.");
  $("no-ar").hidden = !aoVivo;
  $("no-ar").textContent = meu ? "Você está no ar" : `No ar: ${nome}`;
  mundo.cenario?.definirMonitor(estadoDoMonitor());
  // Mudou de transmissor (ou acabou): o caminho pelo servidor de vídeo começa do zero.
  if (antes.id !== id || !aoVivo) encerrarSfu();
  atualizarTela();
  if (aoVivo && meu) avaliarSfu();
  if (aoVivo && !meu && sfu) assinarSfu();
  atualizarComputador();
  for (const p of [antes.id, id]) pintarPessoa(p);
}

function atualizarTela() {
  const meu = palco.id === eu.id;
  const fluxo = !palco.aoVivo ? null : meu ? telaLocal : viaSfu ? assinante.fluxo : malha.fluxoTelaDe(palco.id);
  if (fluxo === fluxoAtual) return;
  fluxoAtual = fluxo;
  video.srcObject = fluxo;
  video.muted = meu; // o próprio áudio já toca na origem
  video.volume = noCinema() ? prefs.volFilme : 0;
  trocouFluxoEm = performance.now();
  pediuOutroCodec = false;
  mundo.cenario?.exibirVideo(fluxo ? video : null);
  if (fluxo) tocarFilme();
  if (!fluxo && assistindo() && !palco.aoVivo && noCinema()) assistir(false);
}

// ---------- reprodução do filme ----------
//
// Celulares recusam som (e às vezes até vídeo mudo) sem um toque na página. O filme então
// começa mudo, com um botão para ligar o som; se nem isso puder, o botão inicia tudo.

let reproducao = "ok"; // "ok" | "mudo" | "bloqueado"
let trocouFluxoEm = 0;
let pediuOutroCodec = false;

async function tocarFilme() {
  const fluxo = fluxoAtual;
  const proprio = palco.id === eu.id;
  if (!fluxo) return;
  const tentar = async (mudo) => {
    video.muted = mudo;
    try {
      await video.play();
      return true;
    } catch (e) {
      return e.name === "AbortError" ? null : false; // interrompido por outra troca de fluxo
    }
  };
  let r = await tentar(proprio);
  let situacao = "ok";
  if (r === false && !proprio) {
    situacao = "mudo";
    r = await tentar(true);
  }
  if (fluxo !== fluxoAtual || r === null) return;
  reproducao = r ? situacao : "bloqueado";
  vigiarFilme();
}

/** Roda dentro de um toque: libera vídeo, som do filme e vozes de uma vez. */
function liberarMidia() {
  $("ativar-som").hidden = true;
  som.ativar();
  emulador.tocar();
  if (fluxoAtual) tocarFilme();
}
$("ativar-som").onclick = liberarMidia;

// Ligação telefônica, troca de app ou tela bloqueada pausam o vídeo no celular.
video.addEventListener("pause", () => setTimeout(() => {
  if (fluxoAtual && video.paused && !document.hidden) tocarFilme();
}, 300));
document.addEventListener("visibilitychange", () => {
  if (!document.hidden && fluxoAtual && video.paused) tocarFilme();
});

/** Nunca deixa o telão parado sem explicação. */
function vigiarFilme() {
  const caixa = $("aviso-filme");
  const p = pessoas.get(palco.id);
  const mostrar = (texto, botao, fazer) => {
    caixa.hidden = !texto;
    if (!texto) return;
    if (caixa.firstElementChild.textContent !== texto) caixa.firstElementChild.textContent = texto;
    const b = caixa.lastElementChild;
    b.hidden = !botao;
    b.textContent = botao ?? "";
    b.onclick = fazer;
  };
  const temImagem = !!fluxoAtual && !!p && video.videoWidth > 0 && video.readyState >= 2;
  corpo.toggle("filme-no-ar", temImagem);
  if (!palco.aoVivo || !p || !noCinema()) {
    reproducao = "ok";
    return mostrar(null);
  }
  const nome = p.avatar.dados.nome;
  const espera = performance.now() - Math.max(trocouFluxoEm, p.desde ?? 0);
  if (fluxoAtual && reproducao === "bloqueado") return mostrar(`${nome} está transmitindo.`, "Toque para assistir", liberarMidia);
  if (temImagem) {
    return reproducao === "mudo" ? mostrar("O navegador deixou o filme sem som.", "Tocar para ligar o som", liberarMidia) : mostrar(null);
  }
  const tentarDeNovo = () => {
    p.desde = performance.now();
    malha.tentarDeNovo(palco.id);
    tocarFilme();
    vigiarFilme();
  };
  if (!viaSfu && p.situacao !== "conectado" && (p.situacao === "falhou" || espera > 12_000)) {
    return mostrar(`Sua rede não conseguiu se conectar com ${nome}, então o filme não chega aqui. É comum em 4G/5G: tente pelo Wi-Fi.`, "Tentar de novo", tentarDeNovo);
  }
  if (p.situacao === "conectado" && espera > 8000) {
    if (!pediuOutroCodec) {
      pediuOutroCodec = true;
      rede.enviar({ t: "semimagem" }); // talvez este aparelho não abra o formato do vídeo
    }
    if (espera > 14_000) return mostrar("Você está conectado, mas a imagem do filme ainda não chegou.", "Tentar de novo", tentarDeNovo);
  }
  mostrar(espera > 2500 ? "Carregando o filme…" : null);
}
setInterval(vigiarFilme, 1000);

// ---------- filme pelo servidor (SFU), quando configurado ----------
//
// A transmissão sempre começa pela conexão direta. Com dois ou mais espectadores, o
// transmissor também publica no servidor; cada espectador troca de caminho só depois de
// receber imagem por lá, e volta sozinho se algo falhar.

let sfuDisponivel = false;
let token = null;
let gelo = Promise.resolve([]);
let listaDeGelo = []; // a mesma lista, já resolvida
let assinante = null;
let viaSfu = false;
let publicando = null;
let sfuFalhou = false;

async function chamarSfu(acao, corpo) {
  const r = await fetch(`/api/sfu/${acao}?sala=${encodeURIComponent(rede.sala)}`, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(corpo),
    signal: AbortSignal.timeout(15_000),
  });
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(dados.erro ?? `HTTP ${r.status}`);
  return dados;
}

function encerrarSfu() {
  assinante?.fechar();
  assinante = null;
  viaSfu = false;
  publicando?.fechar();
  publicando = null;
  sfuFalhou = false;
  if (malha.publicador) malha.definirPublicador(null);
}

async function avaliarSfu() {
  if (!sfuDisponivel || sfuFalhou || publicando || !telaLocal || palco.id !== eu.id || !palco.aoVivo) return;
  if (pessoas.size < 2 && ![...pessoas.values()].some((p) => p.situacao === "falhou")) return;
  const desistir = (e) => {
    if (publicando !== p) return;
    console.info("Servidor de vídeo indisponível; seguindo pela conexão direta.", e?.message ?? "");
    p.fechar();
    publicando = null;
    sfuFalhou = true;
    malha.definirPublicador(null);
  };
  const p = (publicando = new Publicador({ chamar: chamarSfu, iceServers: await gelo, aoCair: desistir }));
  try {
    await p.iniciar(telaLocal);
    if (publicando !== p) return;
    await malha.definirPublicador(p);
    rede.enviar({ t: "sfupronto" });
  } catch (e) {
    desistir(e);
  }
}

async function assinarSfu() {
  if (assinante) return;
  const largar = (e) => {
    if (assinante !== a) return;
    console.info("Voltando à conexão direta para o filme.", e?.message ?? "");
    a.fechar();
    assinante = null;
    viaSfu = false;
    rede.enviar({ t: "viasfu", ok: false });
    atualizarTela();
    pintarPessoa(palco.id);
  };
  const a = (assinante = new Assinante({ chamar: chamarSfu, iceServers: await gelo, aoCair: largar }));
  try {
    await a.iniciar();
    if (assinante !== a) return;
    viaSfu = true;
    atualizarTela();
    pintarPessoa(palco.id);
    rede.enviar({ t: "viasfu", ok: true });
  } catch (e) {
    largar(e);
  }
}

// ---------- como está o envio ----------

const SITUACOES = { boa: "Envio bom", regular: "Envio regular", fraca: "Envio fraco" };
function mostrarEnvio(leituras) {
  const ordem = ["boa", "regular", "fraca"];
  const pior = ordem[Math.max(0, ...leituras.map((l) => ordem.indexOf(l.situacao)))];
  const chip = $("sinal-envio");
  chip.hidden = !leituras.length || !telaLocal;
  chip.className = pior;
  chip.textContent = SITUACOES[pior];
  const limites = new Set(leituras.map((l) => l.limite));
  $("comp-resumo").textContent = !leituras.length ? "Ninguém está recebendo ainda."
    : limites.has("cpu") ? "Seu computador está no limite para codificar o vídeo, então a resolução foi reduzida."
      : pior === "boa" ? "A imagem está chegando bem para todo mundo."
        : pior === "regular" ? "A rede oscilou para alguém; a imagem dessa pessoa foi ajustada."
          : "A internet não está dando conta para alguém. Se for para todos, escolha uma qualidade menor.";
  $("comp-envios").replaceChildren(...leituras.map((l) => {
    const li = document.createElement("li");
    const nome = Object.assign(document.createElement("span"), { textContent: pessoas.get(l.id)?.avatar.dados.nome ?? "" });
    const dados = document.createElement("span");
    dados.textContent = !l.altura ? "começando…"
      : `${l.altura}p · ${l.fps} fps · ${l.via === "sfu" ? "pelo servidor" : `${(l.kbps / 1000).toFixed(1).replace(".", ",")} Mbps`}`;
    li.append(nome, dados);
    return li;
  }));
}

// ---------- medidor: o que está chegando de verdade ----------

const medida = { quando: 0, bytes: 0 };
async function medir() {
  const m = $("medidor");
  m.hidden = !prefs.medidor || !palco.aoVivo;
  $("b-medidor").classList.toggle("ligado", prefs.medidor);
  if (m.hidden) return;
  if (palco.id === eu.id) {
    const s = telaLocal?.getVideoTracks()[0]?.getSettings() ?? {};
    const l = [...malha.pares.values()].map((p) => (p.viaSfu ? null : p.adaptador?.leitura)).filter(Boolean);
    const total = l.reduce((soma, x) => soma + x.kbps, 0) / 1000;
    m.textContent = `Captura: ${s.width ?? "?"}x${s.height ?? "?"}\nEnviando ${total.toFixed(1).replace(".", ",")} Mbps${l[0]?.naPlaca ? " · pela placa de vídeo" : ""}`;
    return;
  }
  const pc = viaSfu ? assinante?.pc : malha.pares.get(palco.id)?.pc;
  const lista = pc ? [...(await pc.getStats()).values()] : [];
  const v = lista.find((x) => x.type === "inbound-rtp" && x.kind === "video");
  if (!v?.frameWidth) return void (m.textContent = "Esperando imagem…");
  const mbps = v.bytesReceived >= medida.bytes && medida.quando ? ((v.bytesReceived - medida.bytes) * 8) / (v.timestamp - medida.quando) / 1000 : 0;
  Object.assign(medida, { quando: v.timestamp, bytes: v.bytesReceived });
  const codec = lista.find((x) => x.id === v.codecId)?.mimeType?.replace("video/", "") ?? "";
  m.textContent = `Recebendo ${v.frameWidth}x${v.frameHeight} · ${Math.round(v.framesPerSecond ?? 0)} fps · ${mbps.toFixed(1).replace(".", ",")} Mbps${codec && ` · ${codec}`}`;
}
setInterval(() => medir().catch(() => {}), 1000);
function alternarMedidor() {
  prefs.medidor = !prefs.medidor;
  salvar();
  if (prefs.medidor && !palco.aoVivo) avisar("A qualidade aparece quando houver filme passando.");
  medir();
}

function pedirPalco() {
  return new Promise((ok) => {
    const prazo = setTimeout(() => ok({ ok: false, texto: "O servidor não respondeu. Tente de novo." }), 4000);
    esperaPalco = (m) => {
      clearTimeout(prazo);
      ok(m);
    };
    rede.enviar({ t: "apresentar" });
  });
}

async function transmitir() {
  const erro = $("comp-erro");
  erro.textContent = "";
  if (!navigator.mediaDevices?.getDisplayMedia) {
    erro.textContent = "Este navegador não permite compartilhar a tela. Use Chrome, Edge ou Firefox no computador.";
    return;
  }
  $("comecar").disabled = true;
  const q = QUALIDADES[prefs.qualidade];
  let fluxo;
  try {
    const r = await pedirPalco();
    if (!r.ok) {
      erro.textContent = r.texto ?? `${r.nome} já está usando o computador.`;
      return;
    }
    fluxo = await navigator.mediaDevices.getDisplayMedia({
      video: limitesVideo(q),
      audio: {
        echoCancellation: false, noiseSuppression: false, autoGainControl: false,
        suppressLocalAudioPlayback: false,
        restrictOwnAudio: true, // evita devolver a voz dos amigos ao capturar o som do sistema
      },
      systemAudio: "include",
      surfaceSwitching: "include",
      selfBrowserSurface: "exclude",
    });
  } catch (e) {
    rede.enviar({ t: "parar" });
    if (e.name !== "NotAllowedError") {
      console.warn("Falha ao capturar a tela", e);
      erro.textContent = "Não foi possível capturar a tela. Tente escolher outra janela ou aba.";
    }
    return;
  } finally {
    $("comecar").disabled = false;
  }
  const trilha = fluxo.getVideoTracks()[0];
  trilha.contentHint = "motion";
  // Dispara quando a pessoa usa o botão "Parar" da barra do navegador.
  trilha.addEventListener("ended", () => fluxo === telaLocal && pararTransmissao());
  telaLocal = fluxo;
  await malha.definirTela(fluxo);
  rede.enviar({ t: "aovivo" });
  $("d-computador").close();
  if (!fluxo.getAudioTracks().length) {
    avisar("Sua transmissão está sem som. Para enviar o áudio, compartilhe uma aba e marque a opção de áudio.", 9000);
  }
}

function limitesVideo(q) {
  return { height: { max: q.altura }, width: { max: Math.ceil((q.altura * 21) / 9) }, frameRate: { ideal: q.fps, max: q.fps } };
}

function pararTransmissao(motivo) {
  if (!telaLocal) return;
  telaLocal.getTracks().forEach((t) => t.stop());
  telaLocal = null;
  encerrarSfu();
  $("sinal-envio").hidden = true;
  malha.definirTela(null);
  rede.enviar({ t: "parar" });
  atualizarTela();
  if (motivo) avisar(motivo);
}

/** Depois de uma queda, reassume o palco sem pedir a tela de novo. */
async function retomarPalco() {
  const r = await pedirPalco();
  if (r.ok) rede.enviar({ t: "aovivo" });
  else if (r.nome) pararTransmissao(`${r.nome} assumiu a transmissão enquanto você estava sem conexão.`);
}

for (const id of ["qualidade", "qualidade-ao-vivo"]) {
  for (const [k, q] of Object.entries(QUALIDADES)) $(id).add(new Option(q.rotulo, k));
  $(id).value = prefs.qualidade;
  $(id).onchange = () => {
    prefs.qualidade = $("qualidade").value = $("qualidade-ao-vivo").value = $(id).value;
    salvar();
    const q = QUALIDADES[prefs.qualidade];
    malha.definirQualidade(q);
    // A captura acompanha a escolha, sem pedir a tela de novo.
    telaLocal?.getVideoTracks()[0].applyConstraints(limitesVideo(q)).catch(() => {});
    atualizarUpload();
  };
}
$("sinal-envio").onclick = () => abrirJanela("d-computador");

function atualizarUpload() {
  const n = Math.max(1, pessoas.size);
  const peloServidor = sfuDisponivel && n >= 2;
  const q = QUALIDADES[prefs.qualidade];
  const mbps = ((tetoPorPessoa(q, peloServidor ? 1 : n) + 160) * (peloServidor ? 1 : n)) / 1000;
  $("upload").textContent = `Usa até ${mbps.toFixed(1).replace(".", ",")} Mbps de upload para ${n} ${n === 1 ? "espectador" : "espectadores"}. ${peloServidor
    ? "O servidor de vídeo distribui para todos." : "O vídeo vai direto do seu computador para cada um."}`;
}

function atualizarComputador() {
  const meu = palco.id === eu.id && eu.id !== null;
  const noAr = meu && !!telaLocal;
  $("comp-meu").hidden = !noAr;
  $("comp-livre").hidden = noAr || (palco.id !== null && !meu);
  $("comp-ocupado").hidden = palco.id === null || meu;
  $("comp-ocupado").textContent = `${pessoas.get(palco.id)?.avatar.dados.nome ?? "Alguém"} está usando o computador agora. Espere a transmissão terminar para começar a sua.`;
  $("comp-som").textContent = telaLocal?.getAudioTracks().length ? "O som está indo junto." : "Sem som na transmissão.";
}

function abrirJanela(id) {
  controles.soltar();
  $("comp-erro").textContent = "";
  atualizarComputador();
  atualizarUpload();
  if (!$(id).open) $(id).showModal();
}
$("comecar").onclick = transmitir;
$("parar").onclick = () => {
  pararTransmissao();
  $("d-computador").close();
};
document.querySelectorAll("dialog .fechar").forEach((b) => (b.onclick = () => b.closest("dialog").close()));

// ---------- microfone ----------

async function ligarMicrofone() {
  try {
    const trilha = await som.abrirMicrofone();
    trilha.addEventListener("ended", () => {
      if (som.microfone !== trilha) return;
      som.fecharMicrofone();
      malha.definirMicrofone(null);
      aplicarMicrofone();
      avisar("O microfone foi desconectado.");
    });
    aplicarMicrofone();
    await malha.definirMicrofone(trilha);
  } catch (e) {
    avisar(e.name === "NotAllowedError"
      ? "Microfone bloqueado. Libere no cadeado da barra de endereço e aperte o botão do microfone."
      : "Nenhum microfone disponível. Você entrou só para ouvir.", 7000);
    aplicarMicrofone();
  }
}

function aplicarMicrofone() {
  const m = som.microfone;
  if (m) m.enabled = !eu.silenciado && !castigado() && (!prefs.ptt || eu.falandoPtt);
  const b = $("b-mic");
  const ligado = !!m && !eu.silenciado;
  b.classList.toggle("ligado", ligado && m.enabled);
  b.classList.toggle("desligado", !ligado);
  b.setAttribute("aria-pressed", String(ligado));
  b.lastElementChild.textContent = !m ? "Ligar microfone" : eu.silenciado ? "Mic desligado" : prefs.ptt ? `Segure ${rotulo("KeyV")}` : "Mic ligado";
  enviarEstado();
}

async function alternarMicrofone() {
  if (!som.microfone) {
    eu.silenciado = false;
    return ligarMicrofone();
  }
  eu.silenciado = !eu.silenciado;
  aplicarMicrofone();
}

let ultimoEstado = "";
function enviarEstado() {
  if (!eu.id) return;
  const estado = { t: "estado", mudo: !som.microfone || eu.silenciado || castigado(), comida: eu.comida, ...(eu.comida >= 0 && { resta: eu.resta }) };
  const chave = eu.id + JSON.stringify(estado);
  if (chave === ultimoEstado) return;
  ultimoEstado = chave;
  rede.enviar(estado);
}

// ---------- ações ----------

function ocuparAssento(n, p) {
  if (n >= 0 && eu.assento !== n) {
    controles.yaw = mundo.tema.assentos[n].yaw;
    controles.pitch = 0.1;
  }
  encerrarEmote();
  eu.assento = n;
  const { brinquedo, assentos } = mundo.tema;
  $("b-brinquedo").hidden = !(brinquedo?.noAssento && n >= 0);
  $("b-brinquedo").lastElementChild.textContent = brinquedo?.texto ?? "";
  if (n >= 0) eu.pos = { x: assentos[n].x, z: assentos[n].z };
  else if (p) eu.pos = { x: p[0], z: p[1] };
}

/** Coloca a própria pessoa no ponto de chegada do ambiente. */
function chegar([x, z]) {
  ocuparAssento(-1, [x, z]);
  Object.assign(eu, { y: mundo.tema.piso(x, z) + ALTURA_OLHOS, nadando: false });
  controles.yaw = controles.pitch = 0;
  camera.position.set(x, eu.y, z);
}

// ---------- barraca de pipoca ----------

function pintarBotoesDeComida() {
  const tem = eu.comida >= 0, pipoca = eu.comida === 0;
  $("b-pipoca").hidden = $("b-lixo").hidden = !tem;
  $("b-comer").hidden = !pipoca;
  $("b-pipoca").lastElementChild.textContent = pipoca ? `Jogar pipoca (${eu.resta})` : `Comer (${eu.resta})`;
}

function servirComida(n) {
  if (n === eu.comida && (n < 0 || eu.resta === COMIDAS[n].porcoes)) return;
  eu.comida = n;
  eu.resta = COMIDAS[n]?.porcoes ?? 0;
  eu.pipoca = n === 0;
  eu.mordida = null;
  baldeNaMao.clear();
  if (n >= 0) baldeNaMao.add(criarComida(n, criarBalde));
  baldeNaMao.visible = n >= 0 && !meuBoneco;
  meuBoneco?.servir(n);
  pintarBotoesDeComida();
  enviarEstado();
}

/** Uma mordida ou um punhado a menos; no último, a comida some da mão. */
function gastarComida() {
  if (eu.comida < 0) return;
  if (eu.resta <= 1) {
    const { nome } = COMIDAS[eu.comida];
    servirComida(-1);
    return avisar(`Acabou: ${nome.toLowerCase()}. A barraca fica na porta do cinema, no saguão.`);
  }
  eu.resta--;
  mostrarResto(baldeNaMao.children[0], eu.comida, eu.resta);
  meuBoneco?.servir(eu.comida, eu.resta);
  pintarBotoesDeComida();
  enviarEstado();
}

function morder() {
  if (castigado() || eu.comida < 0 || eu.mordida !== null) return;
  eu.mordida = 0;
  meuBoneco?.comer();
  rede.enviar({ t: "comer" });
  som.efeito("pipoca");
}

function jogarFora() {
  if (castigado() || eu.comida < 0) return;
  avisar(`${COMIDAS[eu.comida].nome} no lixo.`);
  servirComida(-1);
}

/** No saguão, a vendedora entrega o pedido de quem acabou de pegar algo. */
const atenderNaBarraca = (n, x, z) => n >= 0 && mundo.cenario?.barraca?.atender(n, x, z);

COMIDAS.forEach(({ nome, icone }, n) => {
  const b = Object.assign(document.createElement("button"), { type: "button", textContent: `${icone} ${nome}` });
  b.onclick = () => {
    $("d-comida").close();
    servirComida(n);
    atenderNaBarraca(n, eu.pos.x, eu.pos.z);
    if (controles.toque) avisar(n === 0 ? "Pipoca quentinha!" : `${nome} na mão!`);
    else if (n === 0) avisar(`Pipoca quentinha! ${rotulo("KeyP")} joga nos outros e ${rotulo("KeyX")} come.`);
    else avisar(`${nome} na mão! Aperte ${rotulo("KeyP")} para comer.`);
    som.efeito("pipoca");
  };
  $("comidas").append(b);
});
$("largar-comida").onclick = () => {
  $("d-comida").close();
  jogarFora();
};

// ---------- castigo ----------

const castigado = () => performance.now() < eu.castigoAte;
let minhaGaiola = null;

function cumprirCastigo(p, resta) {
  eu.castigoAte = performance.now() + resta;
  if (assistindo()) assistir(false);
  fecharJanelas();
  encerrarEmote();
  servirComida(-1);
  ocuparAssento(-1, p);
  camera.position.set(p[0], camera.position.y, p[1]);
  if (!minhaGaiola) cena.add((minhaGaiola = criarGaiola()));
  aplicarMicrofone();
  som.efeito("saiu");
}

/** Contagem na tela e fim do castigo. */
function quadroCastigo() {
  if (!eu.castigoAte) return;
  const falta = Math.ceil((eu.castigoAte - performance.now()) / 1000);
  if (falta > 0) {
    $("castigo").hidden = false;
    $("castigo").textContent = `🔦 De castigo por atrapalhar o filme: ${falta} s`;
    minhaGaiola?.position.set(eu.pos.x, mundo.tema.piso(eu.pos.x, eu.pos.z), eu.pos.z);
    return;
  }
  soltarCastigo();
  avisar("Castigo cumprido. Comporte-se!");
}

function soltarCastigo() {
  eu.castigoAte = 0;
  $("castigo").hidden = true;
  if (minhaGaiola) cena.remove(minhaGaiola);
  minhaGaiola = null;
  aplicarMicrofone();
}

function acaoDisponivel() {
  if (castigado()) return null;
  if (eu.assento >= 0) {
    const { tipo, controle, pc, jogo: daCadeira = "cartas" } = mundo.tema.assentos[eu.assento] ?? {};
    if (controle && emulador.podeJogar() && !emulador.console.controles[eu.assento]) return { texto: `Pegar o controle ${eu.assento + 1}`, fazer: () => emulador.pegar(eu.assento) };
    if (pc) return { texto: lan.local ? "Voltar ao jogo" : TEXTO_PC, fazer: lan.abrir };
    const jogo = tipo === "cadeira" ? mundo.tema.mesas?.find((m) => m.jogo === daCadeira) : null;
    if (jogo) return { texto: jogo.texto, fazer: () => abrirJogo(jogo.jogo) };
    return { texto: "Levantar", fazer: () => rede.enviar({ t: "levantar" }) };
  }
  const dist = (o) => Math.hypot(o.x - eu.pos.x, o.z - eu.pos.z);
  const { computador, petisco, brinquedo, assentos, piso, portas = [], mesas = [] } = mundo.tema;
  if (eu.time !== null) return null; // em partida, nada de sentar ou sair pela porta
  const saida = portas.find((p) => dist(p) < p.alcance);
  if (saida) return { texto: saida.texto, fazer: () => irPara(saida.destino) };
  const aoAlcance = mesas.filter((m) => dist(m) < m.alcance && emulador.livre(m));
  // As estantes da locadora ficam lado a lado: vale a mais próxima.
  const mesa = aoAlcance[0]?.jogo === "estante" ? aoAlcance.reduce((a, b) => (dist(b) < dist(a) ? b : a)) : aoAlcance[0];
  if (computador && dist(computador) < computador.alcance) {
    return { texto: palco.id === eu.id && telaLocal ? "Parar transmissão" : "Usar o computador", fazer: () => abrirJanela("d-computador") };
  }
  if (petisco && dist(petisco) < petisco.alcance) {
    return { texto: "Pedir na barraca", fazer: () => abrirJanela("d-comida") };
  }
  if (brinquedo && !brinquedo.noAssento && dist(brinquedo) < brinquedo.alcance) return { texto: brinquedo.texto, fazer: brincar };
  const ocupados = new Set([...pessoas.values()].filter((p) => aqui(p.avatar.dados)).map((p) => p.avatar.dados.assento));
  const [fx, fz] = [-Math.sin(controles.yaw), -Math.cos(controles.yaw)];
  let melhor = -1, menor = 1.35;
  const y = piso(eu.pos.x, eu.pos.z);
  assentos.forEach((a, i) => {
    if (ocupados.has(i) || Math.abs(a.y - y) > 0.65) return;
    // Conta a distância a partir de um ponto logo à frente, para respeitar o olhar.
    const d = Math.hypot(a.x - eu.pos.x - fx * 0.4, a.z - eu.pos.z - fz * 0.4);
    if (d < menor) [melhor, menor] = [i, d];
  });
  // Perto de uma mesa de jogo, jogar vale mais do que sentar.
  if (mesa) return { texto: mesa.texto, fazer: () => abrirJogo(mesa.jogo, mesa.n) };
  if (melhor < 0 && PERTO_DO_BALCAO()) return { texto: "Pedir um drink", fazer: pedirDrink };
  return melhor < 0 ? null : { texto: "Sentar", fazer: () => rede.enviar({ t: "sentar", n: melhor }) };
}

let acao = null;
$("acao").onclick = () => acao?.fazer();

const reagir = (e) => rede.enviar({ t: "reacao", e });
const brincar = () => rede.enviar({ t: "brinquedo" });
function jogar() {
  if (castigado()) return;
  if (eu.comida === 0) return rede.enviar({ t: "pipoca" });
  morder();
}

function assistir(ligar) {
  if (ligar && castigado()) return avisar("De castigo não tem tela cheia.");
  const noConsole = !!emulador.sala;
  if (ligar && noConsole && !emulador.temImagem) return avisar("Ainda não há nenhum jogo ligado.");
  if (ligar && !noCinema() && !noConsole) return avisar("O filme está na sala de cinema.");
  if (ligar && noCinema() && !fluxoAtual) return avisar("Ainda não há nada passando na tela.");
  corpo.toggle("assistindo", ligar);
  if (ligar && !noConsole && video.paused) liberarMidia();
  $("b-cheia").lastElementChild.textContent = ligar ? "Voltar à sala" : "Tela cheia";
  if (ligar) {
    controles.soltar();
    acordar();
    // Sem suporte (iPhone) ou sem permissão, o filme ocupa a janela inteira do navegador.
    document.documentElement.requestFullscreen?.()
      .then(() => controles.toque && screen.orientation?.lock?.("landscape"))
      .catch(() => {});
  } else if (document.fullscreenElement) document.exitFullscreen();
}
document.addEventListener("fullscreenchange", () => {
  if (!document.fullscreenElement && assistindo()) assistir(false);
});

// Durante o filme, os botões somem quando o ponteiro descansa.
let descanso;
function acordar() {
  corpo.remove("parado");
  clearTimeout(descanso);
  descanso = setTimeout(() => corpo.add("parado"), 2500);
}
addEventListener("pointermove", acordar);
addEventListener("pointerdown", acordar);

// ---------- áreas e jogos ----------

const jogos = criarJogos({
  eu, mundo, cena, camera, controles, som, avisar,
  toque: () => controles.toque,
  enviar: (m) => rede.enviar(m),
  nomeDe: (id) => pessoas.get(id)?.avatar.dados.nome,
});

function irPara(area) {
  if (area === eu.area || eu.time !== null || eu.fora) return;
  if (salas.tem(area)) return salas.abrir(area);
  if (assistindo()) assistir(false);
  rede.enviar({ t: "area", a: area });
}

const fecharJanelas = () => document.querySelectorAll("dialog[open]").forEach((d) => d.close());

const corrida = criarCorrida({
  eu, cena, camera, controles, som, avisar, render,
  grafico: () => GRAFICO,
  enviar: (m) => rede.enviar(m),
  nomeDe: (id) => pessoas.get(id)?.avatar.dados.nome,
  corDe: (id) => (id === eu.id ? prefs.cor : pessoas.get(id)?.avatar.dados.cor ?? "#e8b04a"),
  carroDe: (id) => (id === eu.id ? prefs.carro : pessoas.get(id)?.avatar.dados.carro),
  aoMudar() {
    if (mundo.cenario) mundo.cenario.cena.visible = !corrida.ativa;
    pintarBarra();
  },
});

function definirClima(n = 0) {
  climaEscolhido = n ? 1 : 0;
  $("b-clima").lastElementChild.textContent = climaEscolhido ? "Tempo: chuva 🌧️" : "Tempo: seco ☀️";
}

function trocarClima() {
  if (eu.area === "kart" && !corrida.ativa) rede.enviar({ t: "clima", n: 1 - climaEscolhido });
}
$("b-clima").onclick = trocarClima;

function definirPista(n) {
  pistaEscolhida = n;
  mundo.cenario?.destacar?.(n);
  pintarBarra();
}

// Opções da garagem: só aparência, nada muda o desempenho.
for (const [campo, rotulos] of [["cor", CORES_KART], ["cor2", CORES_KART], ["roda", CORES_KART], ["modelo", MODELOS], ["enfeite", ENFEITES]]) {
  const caixa = $(`kart-${campo}`);
  rotulos.forEach((r, i) => {
    const b = document.createElement("button");
    b.type = "button";
    if (rotulos === CORES_KART) {
      b.style.background = r;
      b.setAttribute("aria-label", `Cor ${i + 1}`);
    } else b.textContent = r;
    b.setAttribute("aria-pressed", String(prefs.carro[campo] === i));
    b.onclick = () => {
      prefs.carro[campo] = i;
      for (const x of caixa.children) x.setAttribute("aria-pressed", String(x === b));
      salvar();
      mundo.cenario?.mostrar?.(prefs.carro, prefs.cor);
      rede?.enviar({ t: "carro", c: prefs.carro });
    };
    caixa.append(b);
  });
}

const salas = criarSalas({
  eu, pessoas, controles, irPara,
  grupos: {
    emuladores: { titulo: "Em qual sala você quer entrar?", salas: () => emulador.salas() },
    esportes: { titulo: "Qual esporte você quer jogar?", salas: () => ESPORTES },
  },
});
const emulador = criarEmulador({
  pintarSalas: () => salas.pintar(),
  eu, pessoas, mundo, controles, som, avisar,
  irPara,
  enviar: (m) => rede.enviar(m),
  nomeDe: (id) => pessoas.get(id)?.avatar.dados.nome,
  meuNome: () => prefs.nome,
  geloAgora: () => listaDeGelo,
  volume: () => prefs.volFilme,
  telaCheia: () => assistir(!assistindo()),
  sairDaTelaCheia: () => assistindo() && assistir(false),
});
const lan = criarLan({
  eu, pessoas, mundo, controles, avisar,
  enviar: (m) => rede.enviar(m),
  nomeDe: (id) => pessoas.get(id)?.avatar.dados.nome,
  meuNome: () => prefs.nome,
  geloAgora: () => listaDeGelo,
  volume: () => prefs.volFilme,
});
const locadora = criarLocadora({ mundo });
const mesaAberta = () => lan.naTela || emulador.jogando || jogos.sinuca3d.aberta || jogos.domino3d.aberta || jogos.toto3d.aberta || arremesso.aberta;
const arremesso = criarArremesso({
  eu, mundo, cena, som,
  enviar: (m) => rede.enviar(m),
  nomeDe: (id) => pessoas.get(id)?.avatar.dados.nome,
});
const quadra = criarQuadra({
  eu, mundo, pessoas, controles, camera, som, avisar,
  enviar: (m) => rede.enviar(m),
  nomeDe: (id) => pessoas.get(id)?.avatar.dados.nome,
  teleportar([x, z], yaw) {
    encerrarEmote();
    Object.assign(eu, { pos: { x, z } });
    Object.assign(controles, { yaw, pitch: 0 });
    camera.position.set(x, ALTURA_OLHOS, z);
  },
});
/** Coletes dos times durante o jogo da quadra. */
function vestirQuadra() {
  const { ativa, times } = quadra.estado;
  for (const [id, { avatar }] of pessoas) {
    if (avatar.dados.area !== "quadra") continue;
    avatar.armar(ativa ? times[id] ?? null : null, true);
  }
}

function abrirJogo(jogo, n) {
  controles.soltar();
  if (jogo === "console") return emulador.abrir();
  if (jogo === "controle") {
    pararEmote();
    return emulador.pegar(n);
  }
  if (["dardos", "basquete", "boliche"].includes(jogo)) {
    pararEmote();
    controles.travado = true;
    return arremesso.abrir(jogo);
  }
  if (jogo === "garagem") return $("d-kart").showModal();
  if (jogo === "estante") return locadora.abrir(n);
  if (jogo === "acervo") return locadora.abrirPainel();
  if (jogo === "sinuca") {
    pararEmote();
    controles.travado = true;
    jogos.sinuca3d.abrir();
  } else if (jogo === "domino") {
    pararEmote();
    controles.travado = true;
    jogos.domino3d.abrir();
  } else if (jogo === "toto") {
    pararEmote();
    controles.travado = true;
    jogos.toto3d.abrir();
  }
  else jogos.abrirCartas();
}

/** Atualiza tudo o que depende de onde a pessoa está. */
function definirArea(area) {
  jogos.sinuca3d.fechar();
  jogos.domino3d.fechar();
  jogos.toto3d.fechar();
  arremesso.fechar();
  controles.travado = false;
  eu.area = areaValida(area) ? area : "cinema";
  rede.perfil = { ...rede.perfil, area: eu.area }; // ao reconectar, volta para o mesmo lugar
  emulador.aoMudarArea();
  lan.aoMudarArea();
  corrida.encerrar();
  fecharJanelas();
  corpo.toggle("fora", !noCinema());
  video.volume = noCinema() ? prefs.volFilme : 0;
  armarNaMao(null);
  $("b-drink").hidden = true;
  for (const { avatar } of pessoas.values()) avatar.armar(null);
  vestirQuadra();
  pintarBarra();
}

function definirMapa(n) {
  mapaDaArena = n;
  mundo.cenario?.definirMapa?.(n);
  pintarBarra();
}
function proximoMapa() {
  if (eu.area === "arena" && eu.time === null) rede.enviar({ t: "mapa", n: (mapaDaArena + 1) % MAPAS.length });
  else if (eu.area === "quadra") rede.enviar({ t: "modalidade", n: (quadra.estado.modo + 1) % MODALIDADES.length });
  else if (eu.area === "kart" && !corrida.ativa) rede.enviar({ t: "pista", n: (pistaEscolhida + 1) % PISTAS.length });
}

function pintarBarra() {
  const kart = eu.area === "kart";
  const naQuadra = eu.area === "quadra";
  const parada = naQuadra && !quadra.estado.ativa;
  $("b-chutar").hidden = !naQuadra || quadra.estado.modo === 2;
  $("b-chutar").lastElementChild.textContent = quadra.estado.modo === 1 ? "Arremessar" : "Chutar";
  $("b-mapa").hidden = !parada && !kart && (eu.area !== "arena" || eu.time !== null);
  $("b-mapa").lastElementChild.textContent = kart ? `Pista: ${PISTAS[pistaEscolhida].nome}` : naQuadra ? `Jogo: ${MODALIDADES[quadra.estado.modo]}` : `Mapa: ${MAPAS[mapaDaArena].nome}`;
  $("b-garagem").hidden = !kart;
  $("b-clima").hidden = !kart;
  $("b-ambientes").hidden = !noCinema();
  $("b-cheia").hidden = !noCinema() && !emulador.sala;
  $("b-saguao").hidden = eu.area === "saguao" || eu.time !== null;
  $("armas-hud").hidden = eu.area !== "arena" || eu.fora;
  corpo.toggle("na-arena", eu.area === "arena");
  if (eu.area === "arena") paintball.pintar();
  $("b-partida").hidden = !parada && !kart && (eu.area !== "arena" || eu.time !== null);
  $("b-partida").lastElementChild.textContent = kart ? "Começar corrida" : "Começar partida";
  corpo.toggle("em-partida", eu.time !== null && !eu.fora);
}

function cortina(texto) {
  $("cortina").firstElementChild.textContent = texto;
  $("cortina").classList.add("fechada");
}
async function abrirCortina(pronto) {
  await Promise.allSettled([pronto, new Promise((r) => setTimeout(r, 500))]);
  $("cortina").classList.remove("fechada");
}

// ---------- bar ----------

const PERTO_DO_BALCAO = () => eu.area === "bar" && (eu.assento >= 0
  ? mundo.tema.assentos[eu.assento]?.tipo === "banqueta"
  : eu.pos.z < -3.2 && Math.abs(eu.pos.x) < 6.4);
const pedirDrink = () => PERTO_DO_BALCAO() && rede.enviar({ t: "drink" });
let copoNaMao = null, gole = 0, enjoo = 0, bebedeira = 0;

function servirDrink(id, n) {
  const bar = mundo.cenario?.bartender;
  if (eu.area !== "bar" || !bar) return;
  const meu = id === eu.id;
  const avatar = meu ? null : pessoas.get(id)?.avatar;
  if (!meu && !avatar) return;
  if (meu) avisar(n > 3 ? `${n}º drink… isso não vai acabar bem.` : `Saindo o ${n}º drink!`);
  bar.servir(meu ? eu.pos.x : avatar.grupo.position.x, () => {
    const cor = CORES_DOS_DRINKS[n % CORES_DOS_DRINKS.length];
    som.efeito("pipoca");
    if (meu) {
      if (copoNaMao) camera.remove(copoNaMao);
      copoNaMao = criarCopo(cor);
      copoNaMao.scale.setScalar(0.6);
      camera.add(copoNaMao);
      gole = 0;
      meuBoneco?.beber(cor);
    } else avatar.beber(cor);
    if (n <= 3) return;
    // O enjoo vem depois do gole.
    setTimeout(() => {
      if (eu.area !== "bar") return;
      const boneco = meu ? meuBoneco : avatar;
      const yaw = meu ? controles.yaw : avatar.yaw;
      const p = meu ? eu.pos : avatar.grupo.position;
      const frente = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
      const altura = (meu ? eu.y : avatar.grupo.position.y + 1.3) - 0.35;
      bar.vomitar(new THREE.Vector3(p.x + frente.x * 0.4, altura, p.z + frente.z * 0.4), frente);
      boneco?.vomitar();
      som.efeito("agua");
      if (meu) {
        enjoo = 2.6;
        bebedeira = 45;
      }
    }, 1900);
  });
}

/** Copo na mão e tela turva. */
function atualizarBar(dt) {
  if (copoNaMao) {
    gole += dt;
    const sobe = Math.max(0, Math.min(1, (gole - 0.3) * 2.5, (1.8 - gole) * 3));
    copoNaMao.position.set(0.24 - sobe * 0.19, -0.24 + sobe * 0.05, -0.55 + sobe * 0.04);
    copoNaMao.rotation.x = sobe * 0.45;
    if (gole > 1.8) {
      camera.remove(copoNaMao);
      copoNaMao = null;
    }
  }
  bebedeira = Math.max(0, bebedeira - dt);
  enjoo = Math.max(0, enjoo - dt);
  corpo.toggle("turvo", bebedeira > 0);
}

/** Depois de posicionar a câmera: ela balança, e se abaixa na hora do enjoo. */
function cambalear(tempo) {
  if (!bebedeira || meuBoneco) return;
  const f = Math.min(1, bebedeira / 8);
  camera.rotation.z = Math.sin(tempo * 1.7) * 0.08 * f;
  camera.rotation.x += Math.sin(tempo * 1.1) * 0.035 * f;
  if (enjoo > 0) camera.rotation.x = -0.75 + Math.sin(tempo * 24) * 0.02;
}

let marcadorNaMao = null, armaNaMao = 0;
function armarNaMao(time) {
  if (marcadorNaMao) camera.remove(marcadorNaMao);
  marcadorNaMao = null;
  if (time == null) return;
  marcadorNaMao = criarMarcador(TIMES[time].cor, paintball.arma);
  armaNaMao = paintball.arma;
  marcadorNaMao.position.set(0.3, -0.29, -0.62);
  marcadorNaMao.scale.setScalar(0.7);
  camera.add(marcadorNaMao);
  baldeNaMao.visible = false;
}

const podeAtirar = () => eu.time !== null && !eu.fora && !assistindo();
/** Aperta ou solta o gatilho; a metralhadora continua enquanto estiver apertado. */
function atirar(apertado = true) {
  if (!apertado || podeAtirar()) paintball.gatilho(apertado);
}
const paintball = criarPaintball({
  cena, camera, mundo, eu, controles, som,
  enviar: (msg) => rede?.enviar(msg),
  alvos: (time) => [...pessoas.values()].map((p) => p.avatar)
    .filter((a) => aqui(a.dados) && a.dados.time != null && a.dados.time !== time && !a.dados.fora),
});

// ---------- agachar e deslizar ----------

let deslize = null, fimDoDeslize = 0, botaoAgachado = false;
const DURACAO_DESLIZE = 0.75;
/** Velocidade suavizada na arena: dá peso na arrancada e na freada. */
const impulso = { x: 0, z: 0 };

/** Apertou agachar: correndo, vira deslize. */
function pedirDeslize() {
  if (eu.area !== "arena" || eu.ag || eu.fora || !controles.correndo || performance.now() - fimDoDeslize < 600) return;
  const d = controles.direcao();
  if (d.x || d.z) deslize = { t: 0, x: d.x, z: d.z };
}

function andarNaArena(dt, d) {
  const quer = controles.teclas.has("KeyC") || botaoAgachado;
  if (deslize) {
    deslize.t += dt;
    const resta = 1 - deslize.t / DURACAO_DESLIZE;
    if (resta <= 0) {
      deslize = null;
      fimDoDeslize = performance.now();
    } else {
      eu.ag = 2;
      const v = 3 + 6.5 * resta;
      Object.assign(impulso, { x: deslize.x * v, z: deslize.z * v });
    }
  }
  if (!deslize) {
    eu.ag = quer ? 1 : 0;
    const v = (eu.ag ? 1.6 : controles.correndo ? 5.4 : 3.2) * (eu.time === null ? 1 : ARMAS[paintball.arma].peso);
    impulso.x = THREE.MathUtils.damp(impulso.x, d.x * v, 14, dt);
    impulso.z = THREE.MathUtils.damp(impulso.z, d.z * v, 14, dt);
    if (d.x || d.z) eu.passo += dt * v * 2.6;
  }
  mundo.cenario?.mover(eu.pos, impulso.x * dt, impulso.z * dt);
}
function comecarPartida() {
  if (eu.area === "arena" && eu.time === null) rede.enviar({ t: "partida" });
  else if (eu.area === "kart" && !corrida.ativa) rede.enviar({ t: "corrida", acao: "comecar" });
  else if (eu.area === "quadra") rede.enviar({ t: "quadra" });
}
const sairDaCorrida = () => rede.enviar({ t: "corrida", acao: "sair" });

/** Atingido: o próprio boneco aparece saindo de campo, visto de fora. */
let destinoDaSaida = null;
function sairDeCampo([x, z], time) {
  encerrarEmote();
  destinoDaSaida = { x, z };
  meuBoneco = new Avatar(cena, {
    id: eu.id, nome: prefs.nome, cor: prefs.cor, acess: prefs.acess, visual: prefs.visual, modelo: prefs.modelo, mudo: eu.silenciado, pipoca: false,
    p: [eu.pos.x, eu.pos.z], r: [controles.yaw, 0], assento: -1, area: eu.area, fora: true,
  }, mundo);
  meuBoneco.armar(time);
  eu.emoteYaw = controles.yaw;
  controles.pitch = -0.35;
  pintarBarra();
}
function terminarSaida() {
  destinoDaSaida = null;
  eu.fora = false;
  meuBoneco?.remover();
  meuBoneco = null;
  controles.pitch = 0;
}
function andarAteOBanco(dt) {
  const dx = destinoDaSaida.x - eu.pos.x, dz = destinoDaSaida.z - eu.pos.z;
  const falta = Math.hypot(dx, dz);
  if (falta < 0.05) return terminarSaida();
  const anda = Math.min(1, (3.2 * dt) / falta);
  eu.pos.x += dx * anda;
  eu.pos.z += dz * anda;
  eu.passo += dt * 8;
  eu.emoteYaw = Math.atan2(-dx, -dz);
}

// ---------- emotes ----------

/** O próprio boneco, que só existe enquanto se dança de pé, visto de fora. */
let meuBoneco = null;

function encerrarEmote() {
  eu.emote = -1;
  meuBoneco?.remover();
  meuBoneco = null;
  baldeNaMao.visible = eu.comida >= 0;
}

/** Para por vontade própria: avisa a sala e devolve o olhar para onde estava. */
function pararEmote() {
  if (eu.emote < 0) return;
  if (meuBoneco) Object.assign(controles, { yaw: eu.emoteYaw, pitch: 0 });
  encerrarEmote();
  rede.enviar({ t: "emote", e: -1 });
}

function fazerEmote(e) {
  $("emotes").hidden = true;
  if (!eu.dentro || assistindo() || eu.time !== null) return;
  if (eu.emote === e) return pararEmote();
  if (eu.assento < 0 && !meuBoneco) {
    eu.emoteYaw = controles.yaw;
    // A câmera dá a volta para mostrar o boneco de frente.
    Object.assign(controles, { yaw: controles.yaw + Math.PI, pitch: -0.2 });
    meuBoneco = new Avatar(cena, {
      id: eu.id, nome: prefs.nome, cor: prefs.cor, acess: prefs.acess, visual: prefs.visual, modelo: prefs.modelo, mudo: eu.silenciado, pipoca: eu.pipoca, comida: eu.comida, resta: eu.resta,
      p: [eu.pos.x, eu.pos.z], r: [eu.emoteYaw, 0], assento: -1, area: eu.area,
    }, mundo);
    baldeNaMao.visible = false;
  }
  eu.emote = e;
  meuBoneco?.definirEmote(e);
  rede.enviar({ t: "emote", e });
  if (e === DORMIR && !controles.toque) avisar(`Dormindo… aperte ${rotulo("KeyZ")} para acordar.`);
}

function abrirEmotes() {
  $("reacoes").hidden = true;
  $("emotes").hidden = !$("emotes").hidden;
}

let inicioPulo = -Infinity; // em segundos

function pular() {
  const agora = performance.now() / 1000;
  if (!eu.dentro || eu.assento >= 0 || assistindo() || agora - inicioPulo < DURACAO_PULO) return;
  pararEmote();
  inicioPulo = agora;
  rede.enviar({ t: "pulo" });
}

/** Esconde botões, nomes dos painéis e o ponto central. */
function alternarTelaLimpa() {
  const limpa = corpo.toggle("limpo");
  if (limpa && !controles.toque) avisar(`Tela limpa. Aperte ${rotulo("KeyH")} para mostrar os botões de novo.`);
}

function aoTecla(codigo, evento) {
  if (document.querySelector("dialog[open]")) return;
  // De castigo, só dá para olhar, mexer nos botões de tela e sair da sala.
  if (castigado() && (/^(Digit|Numpad)/.test(codigo) || ["KeyE", "KeyG", "KeyL", "KeyP", "KeyT", "KeyZ", "Space"].includes(codigo))) return;
  // Na pista, as teclas de andar são do volante.
  if (corrida.ativa) {
    if (codigo === "Escape") return sairDaCorrida();
    if (codigo === "KeyE") return corrida.usarItem();
    if (!["KeyM", "KeyV", "KeyH", "KeyT"].includes(codigo) && !/^Digit/.test(codigo)) return;
  }
  // Com um controle na mão, sobra do cinema só o que não atrapalha o jogo.
  if (emulador.jogando) {
    if (codigo === "Escape") return assistindo() ? assistir(false) : emulador.largar();
    if (!["KeyM", "KeyV", "KeyF", "KeyT", "KeyH", "KeyO"].includes(codigo)) return;
  }
  if (arremesso.aberta) {
    if (codigo === "Escape") {
      arremesso.fechar();
      return;
    }
    if (["KeyE", "KeyL", "KeyG", "KeyZ", "Space"].includes(codigo)) return;
  }
  if (jogos.toto3d.aberta) {
    if (codigo === "Escape") return jogos.toto3d.fechar();
    if (jogos.toto3d.teclar(codigo, true)) return;
    if (["KeyE", "KeyL", "KeyG", "KeyZ", "KeyC"].includes(codigo)) return;
  }
  if (jogos.domino3d.aberta) {
    if (codigo === "Escape") return jogos.domino3d.fechar();
    if (["KeyE", "KeyL", "KeyG", "KeyZ", "KeyC", "Space"].includes(codigo)) return;
  }
  if (jogos.sinuca3d.aberta) {
    if (codigo === "Escape") return jogos.sinuca3d.fechar();
    if (codigo === "KeyC") return jogos.sinuca3d.trocarVista();
    // Andar, sentar e sair da área esperam a mesa fechar.
    if (["KeyE", "KeyL", "KeyG", "KeyZ", "Space"].includes(codigo)) return;
  }
  const digito = /^(?:Digit|Numpad)([1-8])$/.exec(codigo);
  // Com o menu de emotes aberto, os números escolhem o emote.
  if (digito && !$("emotes").hidden && digito[1] <= EMOTES.length) return fazerEmote(digito[1] - 1);
  // Na arena, de 1 a 5 escolhem a arma.
  if (digito && eu.area === "arena" && digito[1] <= ARMAS.length) return paintball.escolher(digito[1] - 1);
  if (digito) return reagir(digito[1] - 1);
  switch (codigo) {
    case "KeyE":
      if (!assistindo()) acao?.fazer();
      break;
    case "KeyM": alternarMicrofone(); break;
    case "KeyG": abrirEmotes(); break;
    case "KeyL": irPara("saguao"); break;
    case "KeyK": comecarPartida(); break;
    case "KeyN": proximoMapa(); break;
    case "KeyY": trocarClima(); break;
    case "KeyC": pedirDeslize(); break;
    case "KeyQ": if (eu.area === "arena") paintball.escolher((paintball.arma + 1) % ARMAS.length); break;
    case "KeyU": pedirDrink(); break;
    case "KeyJ": if (eu.area === "kart") abrirJogo("garagem"); break;
    case "KeyX":
      if (eu.comida === 0 && !["arena", "quadra"].includes(eu.area)) morder();
      else (atirar(), quadra.agir());
      break;
    case "KeyZ": fazerEmote(DORMIR); break;
    case "KeyH": alternarTelaLimpa(); break;
    case "Space":
      if (!(evento.target instanceof HTMLButtonElement)) pular();
      break;
    case "KeyF": assistir(!assistindo()); break;
    case "KeyP": jogar(); break;
    case "Backspace": jogarFora(); break;
    case "KeyO": abrirJanela("d-ajustes"); break;
    case "KeyR":
      if (eu.area === "arena") paintball.recarregar();
      else if (noCinema()) abrirAmbientes();
      break;
    case "KeyI": alternarMedidor(); break;
    case "KeyB":
      if (!$("b-brinquedo").hidden) brincar();
      break;
    case "KeyT":
    case "Enter":
      if (evento.target instanceof HTMLButtonElement) break;
      evento.preventDefault();
      abrirChat(true);
      break;
    case "KeyV":
      if (prefs.ptt) {
        eu.falandoPtt = true;
        aplicarMicrofone();
      }
  }
}
function aoSoltarTecla(codigo) {
  if (codigo === "KeyX") atirar(false);
  if (codigo === "KeyV" && eu.falandoPtt) {
    eu.falandoPtt = false;
    aplicarMicrofone();
  }
}

$("b-mic").onclick = alternarMicrofone;
$("b-limpa").onclick = alternarTelaLimpa;
$("b-mostrar").onclick = alternarTelaLimpa;
$("b-pulo").onclick = pular;
$("b-chat").onclick = () => abrirChat(true);
$("b-reacao").onclick = () => {
  $("emotes").hidden = true;
  $("reacoes").hidden = !$("reacoes").hidden;
};
$("b-emote").onclick = abrirEmotes;
$("b-saguao").onclick = () => irPara("saguao");
$("b-partida").onclick = comecarPartida;
$("b-mapa").onclick = proximoMapa;
$("b-drink").onclick = pedirDrink;
$("b-garagem").onclick = () => abrirJogo("garagem");
$("kart-sair").onclick = sairDaCorrida;
$("b-atirar").addEventListener("pointerdown", () => atirar(true));
for (const ev of ["pointerup", "pointercancel", "pointerleave"]) $("b-atirar").addEventListener(ev, () => atirar(false));
$("b-agachar").onclick = () => {
  botaoAgachado = !botaoAgachado;
  if (botaoAgachado) pedirDeslize();
};
canvas.addEventListener("pointerdown", (e) => {
  if (!controles.preso) return;
  if (e.button === 2) return paintball.mirar(podeAtirar());
  if (e.button !== 0) return;
  atirar();
  quadra.agir();
});
addEventListener("pointerup", (e) => (e.button === 2 ? paintball.mirar(false) : atirar(false)));
// Apertar um botão do mouse com o outro já apertado não gera pointerdown.
canvas.addEventListener("mousedown", (e) => {
  if (controles.preso && e.buttons === 3) e.button === 2 ? paintball.mirar(podeAtirar()) : atirar();
});
canvas.addEventListener("mouseup", (e) => e.button === 2 ? paintball.mirar(false) : atirar(false));
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
addEventListener("blur", () => paintball.soltar());
$("b-chutar").onclick = () => quadra.agir();
EMOTES.forEach((nome, i) => {
  const b = document.createElement("button");
  b.append(Object.assign(document.createElement("kbd"), { textContent: i + 1 }), nome);
  b.onclick = () => fazerEmote(i);
  $("emotes").append(b);
});
$("b-pipoca").onclick = jogar;
$("b-comer").onclick = morder;
$("b-lixo").onclick = jogarFora;
$("ver-cheia").onclick = () => assistir(true);
$("b-cheia").onclick = () => assistir(!assistindo());
$("b-medidor").onclick = alternarMedidor;
$("b-ambientes").onclick = abrirAmbientes;
$("b-brinquedo").onclick = brincar;
$("b-ajustes").onclick = () => abrirJanela("d-ajustes");

// ---------- troca de teclas ----------

/** Escreve a tecla de cada um nos botões e na ajuda. */
function rotularTeclas() {
  for (const el of document.querySelectorAll("kbd, #teclas dt")) {
    // Na primeira vez, descobre pela letra escrita no HTML qual é a ação.
    const texto = el.textContent.trim();
    el.dataset.teclas ??= /^[A-Z]$/.test(texto) ? `Key${texto}` : texto === "Espaço" ? "Space" : "";
    if (el.dataset.teclas) el.textContent = el.dataset.teclas.split(" ").map(rotulo).join(" ");
  }
}

let esperando = null; // ação que aguarda a tecla nova

function listarTeclas() {
  $("lista-teclas").replaceChildren(...ACOES.map(([acao, nome]) => {
    const b = Object.assign(document.createElement("button"), { type: "button", className: "secundario" });
    b.dataset.acao = acao;
    b.append(Object.assign(document.createElement("span"), { textContent: nome }),
      Object.assign(document.createElement("strong"), { textContent: esperando === acao ? "aperte…" : rotulo(acao) }));
    b.classList.toggle("esperando", esperando === acao);
    b.onclick = () => {
      esperando = acao;
      listarTeclas();
    };
    return b;
  }));
}

function teclasMudaram(aviso) {
  esperando = null;
  controles.teclas.clear();
  salvar();
  listarTeclas();
  rotularTeclas();
  aplicarMicrofone();
  mundo.cenario?.definirMonitor(estadoDoMonitor());
  $("aviso-tecla").textContent = aviso;
}

addEventListener("keydown", (e) => {
  if (!esperando) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (e.code === "Escape") return teclasMudaram("Cancelado.");
  if (fixa(e.code) || !e.code) {
    $("aviso-tecla").textContent = "Essa tecla é fixa (números, Enter, Esc, Ctrl, Alt…). Escolha outra.";
    return;
  }
  const { trocas, outra } = trocar(esperando, e.code, e.key);
  prefs.teclas = trocas;
  teclasMudaram(outra ? `Feito. “${outra}” ficou com a tecla antiga.` : "Tecla trocada.");
}, true);

$("teclas-padrao").onclick = () => {
  prefs.teclas = carregar({});
  teclasMudaram("Teclas originais de volta.");
};
$("d-ajustes").addEventListener("close", () => {
  if (esperando) teclasMudaram("");
});
listarTeclas();
rotularTeclas();
REACOES.forEach((r, i) => {
  const b = Object.assign(document.createElement("button"), { textContent: r, title: `Tecla ${i + 1}` });
  b.onclick = () => reagir(i);
  $("reacoes").append(b);
});
// Depois do clique, o botão não deve ficar com o foco e reagir a espaço ou Enter.
$("hud").addEventListener("click", (e) => e.detail > 0 && e.target.closest("button")?.blur());

// ---------- ambientes ----------

function cartoes(caixa, escolhido, aoEscolher) {
  caixa.replaceChildren(...Object.entries(TEMAS).map(([id, t]) => {
    const b = Object.assign(document.createElement("button"), { type: "button" });
    b.dataset.tema = id;
    b.title = t.frase;
    b.append(Object.assign(document.createElement("img"), { src: `/ambientes/${id}.jpg`, alt: "", loading: "lazy" }), t.nome,
      Object.assign(document.createElement("small"), { textContent: t.frase }));
    b.setAttribute("aria-pressed", String(id === escolhido));
    b.onclick = () => {
      for (const x of caixa.children) x.setAttribute("aria-pressed", String(x === b));
      aoEscolher(id);
    };
    return b;
  }));
}

function abrirAmbientes() {
  const outro = palco.id !== null && palco.id !== eu.id ? pessoas.get(palco.id)?.avatar.dados.nome : null;
  $("ambientes-aviso").textContent = outro
    ? `${outro} está no computador, então só essa pessoa pode trocar de ambiente agora.`
    : "Todo mundo da sala vai junto. O filme continua passando.";
  const ir = $("ir-ambiente");
  ir.disabled = true;
  ir.textContent = "Escolha um ambiente";
  cartoes($("ambientes-sala"), mundo.id, (id) => {
    ir.disabled = !!outro || id === mundo.id;
    ir.textContent = id === mundo.id ? "Vocês já estão aqui" : `Levar todo mundo para: ${TEMAS[id].nome}`;
    ir.onclick = () => {
      rede.enviar({ t: "tema", id });
      $("d-ambientes").close();
    };
  });
  for (const b of $("ambientes-sala").children) b.disabled = !!outro;
  abrirJanela("d-ambientes");
}

// ---------- ajustes ----------

function ligarAjuste(id, chave, aplicar) {
  const el = $(id);
  const caixa = el.type === "checkbox";
  if (caixa) el.checked = prefs[chave];
  else el.value = prefs[chave];
  el.addEventListener("input", () => {
    prefs[chave] = caixa ? el.checked : el.type === "range" ? +el.value : el.value;
    aplicar(prefs[chave]);
    salvar();
  });
}
som.volumeVoz = prefs.volVoz;
ligarAjuste("v-filme", "volFilme", (v) => {
  video.volume = noCinema() ? v : 0;
  emulador.volume();
  lan.volume();
});
ligarAjuste("v-voz", "volVoz", (v) => som.definirVolumeVoz(v));
ligarAjuste("ptt", "ptt", aplicarMicrofone);
ligarAjuste("sens", "sens", (v) => (controles.sensibilidade = v));
$("sair").onclick = () => {
  rede.encerrar();
  location.href = `/?sala=${encodeURIComponent(rede.sala)}`;
};

// ---------- entrada ----------

function novaSala() {
  const letras = "abcdefghjkmnpqrstuvwxyz23456789"; // sem caracteres parecidos
  const n = crypto.getRandomValues(new Uint32Array(12));
  return [...n].map((v, i) => (i && i % 4 === 0 ? "-" : "") + letras[v % letras.length]).join("");
}

async function copiarConvite(codigo) {
  const link = `${location.origin}/?sala=${encodeURIComponent(codigo)}`;
  try {
    await navigator.clipboard.writeText(link);
    avisar("Link de convite copiado.");
  } catch {
    avisar(link, 15_000);
  }
}

$("nome").value = prefs.nome;
$("com-mic").checked = prefs.comMic;
const areaDoConvite = new URLSearchParams(location.search).get("area") ?? "saguao";
$("sala").value = normalizarSala(new URLSearchParams(location.search).get("sala")).slice(0, 40);

let escolheuTema = false;
$("ambiente-nota").hidden = !$("sala").value;
cartoes($("ambientes"), prefs.tema, (id) => {
  prefs.tema = id;
  escolheuTema = true;
  carregarTema(id); // o fundo da entrada já mostra o lugar
});
carregarTema(prefs.tema);

const provador = criarProvador($("provador"));
// No celular o personagem sobe para perto das escolhas.
const estreita = matchMedia("(max-width: 640px)");
const lugarDoProvador = () => (estreita.matches ? $("editor").prepend($("provador")) : $("ingresso").querySelector(".canhoto").prepend($("provador")));
estreita.addEventListener("change", lugarDoProvador);
lugarDoProvador();
criarEditor({ prefs, provador, cores: CORES, modelos: listaVrm });

function lerSala() {
  const codigo = normalizarSala($("sala").value) || novaSala();
  $("sala").value = codigo;
  const ok = REGEX_SALA.test(codigo);
  $("erro-entrada").textContent = ok ? "" : "O código precisa ter de 4 a 40 letras sem acento, números ou hífens.";
  return ok ? codigo : null;
}
$("copiar-entrada").onclick = () => {
  const codigo = lerSala();
  if (codigo) copiarConvite(codigo);
};

function liberarEntrada(frase) {
  $("erro-entrada").textContent = frase;
  $("entrar").disabled = false;
  $("entrar").textContent = "Entrar na sala";
  som.fecharMicrofone();
}

$("ingresso").addEventListener("submit", async (e) => {
  e.preventDefault();
  const nome = $("nome").value.trim();
  const codigo = lerSala();
  if (!nome || !codigo || $("entrar").disabled) return;
  Object.assign(prefs, { nome, comMic: $("com-mic").checked });
  salvar();
  $("entrar").disabled = true;
  $("entrar").textContent = "Entrando…";
  som.ativar(); // ainda dentro do clique
  if (prefs.comMic) await ligarMicrofone();
  rede = new Rede({
    sala: codigo,
    perfil: { carro: prefs.carro, area: areaDoConvite, nome, cor: prefs.cor, acess: prefs.acess, visual: prefs.visual, modelo: prefs.modelo, tema: prefs.tema, escolheu: escolheuTema },
    aoReceber: (m) => Object.hasOwn(receber, m.t) && receber[m.t](m),
    aoCair: (n) => {
      esperaPalco?.({ ok: false, texto: "A conexão caiu. Tente de novo." });
      esperaPalco = null;
      if (!eu.dentro) $("erro-entrada").textContent = "Sem resposta do servidor. Tentando de novo…";
      else if (n === 1) avisar("A conexão caiu. Reconectando…", 6000);
    },
    aoEncerrar: (motivo, texto) => {
      const frase = texto ?? (motivo === FECHOU.SUBSTITUIDA ? "Você entrou nesta sala por outra conexão." : "Você foi desconectado da sala.");
      if (!eu.dentro) return liberarEntrada(frase);
      pararTransmissao();
      avisar(`${frase} Recarregue a página para voltar.`, 60_000);
    },
  });
  rede.conectar();
});

function abrirSala() {
  rede.perfil = { ...rede.perfil, escolheu: false }; // ao reconectar, vale o ambiente da sala
  eu.dentro = true;
  controles.ativo = true;
  history.replaceState(null, "", `/?sala=${encodeURIComponent(rede.sala)}`);
  $("codigo").textContent = rede.sala;
  $("entrada").hidden = true;
  provador.fechar();
  $("hud").hidden = false;
  $("lista").prepend(criarItem(null, prefs));
  contar();
  aplicarMicrofone();
  document.activeElement?.blur?.();
  mensagem(controles.toque
    ? "Use o controle para andar e arraste para olhar."
    : `Clique na sala para olhar em volta e ande com ${["KeyW", "KeyA", "KeyS", "KeyD"].map(rotulo).join(" ")}. As teclas estão em Ajustes (${rotulo("KeyO")}).`);
}
$("convite").onclick = () => copiarConvite(rede.sala);
addEventListener("pagehide", () => rede?.ws?.close(1000));

// ---------- laço principal ----------

const ultimoEnvio = { em: 0, chave: "" };
function enviarPosicao(agora) {
  if (agora - ultimoEnvio.em < 100) return;
  const p = [+eu.pos.x.toFixed(2), +eu.pos.z.toFixed(2)];
  // Dançando, o boneco fica parado enquanto a câmera gira em volta dele.
  const [yaw, pitch] = meuBoneco ? [eu.emoteYaw, 0] : [controles.yaw, controles.pitch];
  const r = [+(yaw % (Math.PI * 2)).toFixed(2), +pitch.toFixed(2)];
  const chave = `${p}|${r}|${eu.ag}|${paintball.arma}`;
  if (chave === ultimoEnvio.chave) return;
  Object.assign(ultimoEnvio, { em: agora, chave });
  rede.enviar({ t: "mover", p, r, ag: eu.ag, arma: paintball.arma });
}

function andar(dt, tempo) {
  if (destinoDaSaida) andarAteOBanco(dt);
  else if (eu.assento < 0 && !assistindo() && !eu.fora && !mesaAberta() && !castigado()) {
    const d = enjoo > 0 ? { x: 0, z: 0 } : controles.direcao();
    if (meuBoneco && eu.emote >= 0 && (d.x || d.z)) pararEmote(); // andar interrompe a dança
    if (eu.area === "arena") andarNaArena(dt, d);
    else {
      const v = (controles.correndo ? 4.8 : 2.9) * (eu.nadando ? 0.6 : 1);
      mundo.cenario?.mover(eu.pos, d.x * v * dt, d.z * v * dt);
      if (eu.area === "quadra") quadra.prender(eu.pos);
      if (d.x || d.z) eu.passo += dt * v * 2.6;
    }
  }
  if (eu.area !== "arena" || eu.fora) {
    eu.ag = 0;
    deslize = null;
    impulso.x = impulso.z = 0;
  }
  const { tema, cenario } = mundo;
  const assento = tema.assentos[eu.assento];
  const alvo = assento ? assento.y + assento.olho : tema.piso(eu.pos.x, eu.pos.z) + ALTURA_OLHOS - [0, 0.5, 0.75][eu.ag ?? 0];
  eu.y = THREE.MathUtils.damp(eu.y, alvo, 11, dt);
  const nadando = !assento && !!tema.nadavel?.(eu.pos.x, eu.pos.z);
  if (nadando && !eu.nadando) {
    cenario?.respingo(eu.pos.x, eu.pos.z);
    som.efeito("agua");
  }
  eu.nadando = nadando;
  if (cenario) {
    cenario.jogador = assento ? null : eu.pos;
    const c = tema.computador;
    // A coluna de luz do computador some de perto, para não atrapalhar a leitura. Na troca de sala, o cenário antigo pode não ter essa coluna.
    if (c && cenario.pilar) cenario.pilar.material.opacity = 0.4 * THREE.MathUtils.clamp((Math.hypot(eu.pos.x - c.x, eu.pos.z - c.z) - 2) / 5, 0.12, 1);
  }
  const solto = assento?.boia ? balanco(tempo, eu.assento) : (cenario?.flutuar(tempo, eu.pos.x, eu.pos.z, 3) ?? 0) * (assento ? 0.4 : 1);
  const k = 1 - Math.exp(-(eu.assento >= 0 ? 7 : 30) * dt);
  camera.position.x += (eu.pos.x - camera.position.x) * k;
  camera.position.z += (eu.pos.z - camera.position.z) * k;
  camera.position.y = eu.y + solto + Math.sin(eu.passo) * 0.022 + (assento ? 0 : alturaPulo(tempo - inicioPulo));
  camera.rotation.set(controles.pitch, controles.yaw, eu.ag === 2 ? 0.06 : 0);
  // Luneta: aproxima e deixa a mira mais lenta, na mesma proporção.
  const fovNormal = camera.aspect < 1 ? 82 : 68;
  if (!podeAtirar()) paintball.soltar();
  const fov = THREE.MathUtils.damp(camera.fov, paintball.mirando ? ARMAS[paintball.arma].zoom : fovNormal, 18, dt);
  if (Math.abs(fov - camera.fov) > 0.01) {
    camera.fov = fov;
    camera.updateProjectionMatrix();
  }
  controles.sensibilidade = prefs.sens * Math.min(1, camera.fov / fovNormal);
  document.body.classList.toggle("mirando", paintball.mirando);
  cambalear(tempo);
  if (meuBoneco) filmarBoneco(dt, tempo);
  controles.travado = mesaAberta();
  if (eu.mordida !== null) {
    const antes = eu.mordida;
    eu.mordida += dt;
    if (antes < 0.6 && eu.mordida >= 0.6) gastarComida(); // some um pedaço quando chega à boca
    if (eu.mordida >= 1.2) eu.mordida = null;
  }
  const morde = eu.mordida === null ? 0 : Math.sin((eu.mordida / 1.2) * Math.PI);
  baldeNaMao.position.set(0.3 - morde * 0.27, -0.32 + morde * 0.13, -0.62 + morde * 0.2);
  quadroCastigo();
  if (jogos.sinuca3d.aberta) jogos.sinuca3d.filmar(camera, dt);
  if (jogos.domino3d.aberta) jogos.domino3d.filmar(camera, dt);
  if (jogos.toto3d.aberta) jogos.toto3d.filmar(camera, dt);
  if (emulador.jogando) emulador.filmar(camera, dt);
  else emulador.soltarCamera();
  emulador.atualizar();
  lan.atualizar(performance.now());
  if (arremesso.aberta) arremesso.filmar(camera);
  arremesso.atualizar(dt);
  quadra.atualizar(dt);
  paintball.atualizar(dt, podeAtirar());
  if (marcadorNaMao && armaNaMao !== paintball.arma) armarNaMao(eu.time);
  if (marcadorNaMao) marcadorNaMao.visible = !paintball.mirando;
  if (marcadorNaMao) marcadorNaMao.position.y = -0.29 + Math.sin(eu.passo) * 0.008;
}

/** Terceira pessoa: a câmera orbita o próprio boneco, sem sair da sala. */
function filmarBoneco(dt, tempo) {
  const { limites, piso } = mundo.tema;
  const { yaw, pitch } = controles;
  const chao = piso(eu.pos.x, eu.pos.z);
  const raio = 3 * Math.cos(pitch);
  camera.position.set(
    THREE.MathUtils.clamp(eu.pos.x + Math.sin(yaw) * raio, limites.x0 + 0.3, limites.x1 - 0.3),
    Math.max(chao + 0.4, chao + 0.95 - Math.sin(pitch) * 3),
    THREE.MathUtils.clamp(eu.pos.z + Math.cos(yaw) * raio, limites.z0 + 0.3, limites.z1 - 0.3));
  Object.assign(meuBoneco.dados, { p: [eu.pos.x, eu.pos.z], r: [eu.emoteYaw, 0] });
  meuBoneco.fala = 0;
  meuBoneco.atualizar(dt, tempo);
}

/** Se os quadros demoram demais, desenha com menos pixels em vez de travar. */
const ritmo = { soma: 0, n: 0 };
function vigiarRitmo(dt) {
  if (document.hidden || dt >= 0.1) return;
  ritmo.soma += dt;
  if (++ritmo.n < 120) return;
  const media = ritmo.soma / ritmo.n;
  ritmo.soma = ritmo.n = 0;
  const nova = media > 1 / 34 ? Math.max(0.5, escalaAuto * 0.85) : escalaAuto;
  if (nova !== escalaAuto) {
    escalaAuto = nova;
    redimensionar();
  }
}

let anterior = performance.now();
let dtSala = 0, quadrosPulados = 0;
function quadro(agora) {
  requestAnimationFrame(quadro);
  let dt = Math.min(0.1, Math.max(0, agora - anterior) / 1000);
  anterior = agora;
  const tempo = agora / 1000;

  if (eu.dentro) {
    vigiarRitmo(dt);
    atualizarBar(dt);
    if (corrida.ativa) {
      for (const [id, p] of pessoas) p.avatar.grupo.visible = false;
      for (const [id, p] of pessoas) p.item.classList.toggle("falando", som.nivel(id, agora) > 0);
      corrida.quadro(dt);
      if (corrida.ativa) {
        realce.pausar();
        return corrida.desenhar();
      }
      return render.render(cena, camera);
    }
    andar(dt, tempo);
    if (mundo.cenario) mundo.cenario.visitante = eu.pos; // a pipoqueira cumprimenta quem chega
    enviarPosicao(agora);
    const nova = acaoDisponivel();
    if (nova?.texto !== acao?.texto) {
      $("acao").hidden = !nova;
      if (nova) $("acao").lastElementChild.textContent = nova.texto;
      $("mira").style.transform = nova ? "scale(1.8)" : "";
    }
    acao = nova;
    $("b-drink").hidden = !PERTO_DO_BALCAO();
    $("b-mic").classList.toggle("captando", som.nivel(null, agora) > 0);
  } else {
    const { inicio, tela, piso } = mundo.tema;
    const giro = Math.sin(tempo * 0.12);
    camera.position.set(giro * 2.4, piso(0, inicio.z) + 2.7, inicio.z - 0.4);
    camera.lookAt(giro * -1.5, tela.y * 0.75, tela.z);
  }
  const taparia = vistaDaPoltrona();
  for (const [id, p] of pessoas) {
    p.avatar.fala = som.nivel(id, agora);
    if (!aqui(p.avatar.dados)) {
      p.avatar.grupo.visible = false;
      continue;
    }
    p.avatar.atualizar(dt, tempo);
    // Em partida, o nome do adversário não aparece: entregaria quem está escondido.
    const d = p.avatar.dados;
    p.avatar.nome.visible = eu.time === null || d.time == null || d.time === eu.time || !!d.fora;
    // Quem estiver colado na câmera não pode tampar a visão do próprio boneco.
    const g = p.avatar.grupo.position;
    p.avatar.grupo.visible = !(meuBoneco || mesaAberta()) || Math.hypot(g.x - camera.position.x, g.z - camera.position.z) > 1.4;
    // Na poltrona, sem nomes e sem quem estiver entre você e a tela (só para você).
    p.avatar.corpo.visible = !taparia?.(g);
    if (taparia) {
      p.avatar.nome.visible = false;
      if (!p.avatar.corpo.visible) p.avatar.sombra.visible = false;
    }
    p.item.classList.toggle("falando", p.avatar.falando);
  }
  if (lan.naTela) return; // o CS ocupa a tela inteira
  if (assistindo()) return; // só o vídeo na tela: a placa fica livre para ele
  // Quem roda um console desenha a sala menos vezes: o jogo de todos depende deste computador.
  dtSala += dt;
  if (emulador.local?.pronto && ++quadrosPulados < 3) return;
  dt = Math.min(0.1, dtSala);
  dtSala = quadrosPulados = 0;
  mundo.cenario?.atualizar(dt, tempo);
  jogos.atualizar(dt);
  if (mundo.cenario?.contar) {
    const porArea = {};
    for (const { avatar } of pessoas.values()) porArea[avatar.dados.area] = (porArea[avatar.dados.area] ?? 0) + 1;
    const somar = (areas) => areas.reduce((soma, { area }) => soma + (porArea[area] ?? 0), 0);
    porArea.emuladores = somar(LISTA);
    porArea.esportes = somar(ESPORTES);
    mundo.cenario.contar(porArea);
  }
  realce.desenhar(dt, {
    cenario: mundo.cenario, id: mundo.id, grafico: GRAFICO, toque: controles.toque,
    luz: mundo.cenario?.luz ?? 1, filme: !!(mundo.cenario?.video || mundo.cenario?.jogo), foco: camera.position,
  });
}
requestAnimationFrame(quadro);

// Acesso para os testes automatizados, só em desenvolvimento.
if (["localhost", "127.0.0.1"].includes(location.hostname)) {
  window.cine = {
    get meuBoneco() { return meuBoneco; },
    jogos, corrida, arremesso, quadra, paintball, emulador, lan, locadora,
    eu, pessoas, malha, som, controles, mundo, cena, camera, render, TEMAS,
    get cenario() { return mundo.cenario; },
    get viaSfu() { return viaSfu; },
    get assinante() { return assinante; },
    get publicando() { return publicando; },
    get rede() { return rede; },
    get palco() { return palco; },
    get telaLocal() { return telaLocal; },
  };
}
