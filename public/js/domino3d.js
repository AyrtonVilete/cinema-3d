// Dominó na mesa do bar: peças 3D, sua mão de frente para você e a corrente no feltro.
import * as THREE from "three";
import { MAX_JOGADORES, PECA, PECAS, disposicao, emDuplas, encaixar, ladosDe } from "./domino.js";
import { MESA_DOMINO } from "./lugares.js";

const $ = (id) => document.getElementById(id);
const botao = (texto, fazer, classe = "secundario") => {
  const b = Object.assign(document.createElement("button"), { type: "button", textContent: texto, className: classe });
  b.onclick = fazer;
  return b;
};
const TOPO = MESA_DOMINO.altura;
const CENTRO = new THREE.Vector3(MESA_DOMINO.x, TOPO, MESA_DOMINO.z);
const CIMA = new THREE.Vector3(0, 1, 0), LADO = new THREE.Vector3(1, 0, 0);
const giroY = (a) => new THREE.Quaternion().setFromAxisAngle(CIMA, a);
// Peça em pé com a face para +z: comprimento na vertical.
const EM_PE = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(
  new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, 1), new THREE.Vector3(1, 0, 0)));
/** Posição vista por quem está no lugar `a` (radianos), com z na direção da pessoa. */
const noLugar = (a, x, y, z) => new THREE.Vector3(x, y, z).applyAxisAngle(CIMA, a).add(CENTRO);
const emPe = (a, inclinar) => giroY(a).multiply(new THREE.Quaternion().setFromAxisAngle(LADO, -inclinar)).multiply(EM_PE);

const PINTAS = [[], [4], [0, 8], [0, 4, 8], [0, 2, 6, 8], [0, 2, 4, 6, 8], [0, 2, 3, 5, 6, 8]];

function textura(p) {
  const c = Object.assign(document.createElement("canvas"), { width: 256, height: 128 });
  const g = c.getContext("2d");
  g.fillStyle = "#f6efdc";
  g.fillRect(0, 0, 256, 128);
  if (p !== null) {
    g.fillStyle = "#8a7a60";
    g.fillRect(125, 14, 6, 100);
    g.fillStyle = "#171310";
    PECAS[p].forEach((n, metade) => {
      for (const i of PINTAS[n]) {
        g.beginPath();
        g.arc(metade * 128 + 28 + (i % 3) * 36, 28 + Math.floor(i / 3) * 36, 13.5, 0, 7);
        g.fill();
      }
    });
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

export function criarDomino3d(ctx) {
  let mesa = null, aberta = false, escolhida = null, sobre = null, chegou = false, ultimoDaVez = null;
  const grupo = new THREE.Group();
  grupo.visible = false;
  ctx.cena.add(grupo);
  const geo = new THREE.BoxGeometry(PECA.c * 0.97, PECA.e, PECA.l * 0.93);
  const marfim = new THREE.MeshStandardMaterial({ color: "#e9dfc6", roughness: 0.4 });
  const verso = new THREE.MeshStandardMaterial({ color: "#7c1f2e", roughness: 0.35 });
  const branco = textura(null);

  function novaPeca(p) {
    const face = new THREE.MeshStandardMaterial({ map: p === null ? branco : textura(p), roughness: 0.35 });
    const m = new THREE.Mesh(geo, [marfim, marfim, face, verso, marfim, marfim]);
    m.visible = false;
    m.userData = { p, face, alvo: new THREE.Vector3(), giro: new THREE.Quaternion(), escala: 1 };
    grupo.add(m);
    return m;
  }
  let abertas = null, fechadas = null; // criadas na primeira vez que há o que mostrar
  const fantasmas = ["e", "d"].map((lado) => {
    const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: "#7dffb4", transparent: true, opacity: 0.55, depthWrite: false }));
    m.userData.lado = lado;
    m.visible = false;
    grupo.add(m);
    return m;
  });

  const nome = (id) => (id === ctx.eu.id ? "você" : ctx.nomeDe(id) ?? "alguém");
  const eu = () => mesa?.jogadores.find((j) => j.id === ctx.eu.id);
  const minhaVez = () => !!mesa?.iniciada && mesa.vez === ctx.eu.id;
  const lados = (p) => (minhaVez() ? ladosDe(mesa.cadeia, p, mesa.obrigatoria) : []);
  const enviar = (acao, extra) => ctx.enviar({ t: "domino", acao, ...extra });

  function jogar(p, lado) {
    escolhida = null;
    enviar("jogar", { p, lado });
    arrumar();
    pintar();
  }

  /** De que lado da mesa a pessoa olha, em radianos. */
  function meuAngulo() {
    const j = eu();
    if (j) return (j.lugar * Math.PI) / 2;
    const a = Math.atan2(ctx.eu.pos.x - MESA_DOMINO.x, ctx.eu.pos.z - MESA_DOMINO.z);
    return (Math.round(a / (Math.PI / 2)) * Math.PI) / 2;
  }

  function por(m, pos, giro, escala = 1, origem = null) {
    if (!m.visible) {
      m.position.copy(origem ?? pos);
      m.quaternion.copy(giro);
      m.visible = true;
    }
    m.userData.alvo.copy(pos);
    m.userData.giro.copy(giro);
    m.userData.escala = escala;
  }

  /** Recalcula o lugar de cada peça a partir do estado da mesa. */
  function arrumar() {
    if (!mesa) return;
    if (!abertas) {
      if (!mesa.jogadores.length) return;
      abertas = PECAS.map((_, p) => novaPeca(p));
      fechadas = PECAS.map(() => novaPeca(null));
    }
    const usadas = new Set();
    let n = 0; // próxima peça virada
    // As viradas mudam de lugar na hora: deslizando, cruzariam a mesa a cada compra.
    const virada = (pos, giro) => {
      const m = fechadas[n++];
      m.visible = false;
      por(m, pos, giro);
      m.quaternion.copy(giro);
      m.scale.setScalar(1);
    };
    const deFrente = (p, pos, giro, escala, origem) => {
      usadas.add(p);
      por(abertas[p], pos, giro, escala, origem);
    };
    // A corrente. Peça nova sai da mão de quem jogou.
    const anterior = mesa.jogadores.find((j) => j.id === ultimoDaVez);
    const origem = anterior ? noLugar((anterior.lugar * Math.PI) / 2, 0, 0.2, 0.8) : null;
    disposicao(mesa.cadeia, mesa.centro).forEach((d, i) => {
      const { p, v } = mesa.cadeia[i];
      const giro = giroY(-(v[0] === PECAS[p][0] ? d.giro : d.giro + Math.PI));
      deFrente(p, new THREE.Vector3(d.x, PECA.e / 2, d.z).add(CENTRO), giro, 1, origem);
    });
    // As mãos.
    for (const j of mesa.jogadores) {
      const a = (j.lugar * Math.PI) / 2;
      if (j.id === ctx.eu.id) {
        const porFileira = 11, total = mesa.mao.length;
        const ordem = [...mesa.mao].sort((x, y) => x - y);
        ordem.forEach((p, i) => {
          const fileira = Math.floor(i / porFileira), nesta = Math.min(porFileira, total - fileira * porFileira);
          const x = ((i % porFileira) - (nesta - 1) / 2) * (PECA.l * 1.25 + 0.012);
          const serve = lados(p).length > 0;
          const sobe = serve ? (p === escolhida ? 0.09 : p === sobre ? 0.06 : 0.03) : 0;
          deFrente(p, noLugar(a, x, PECA.c * 0.55 + sobe, 0.82 - fileira * 0.2), emPe(a, 0.75), 1.25);
          const { face } = abertas[p].userData;
          face.emissive.set(serve ? (p === escolhida ? "#2c8a55" : "#3a3413") : "#000000");
          face.color.set(minhaVez() && !serve ? "#8d8779" : "#ffffff");
        });
      } else if (j.mao) {
        // Fim de jogo: as mãos aparecem deitadas.
        j.mao.forEach((p, i) => deFrente(p, noLugar(a, (i - (j.mao.length - 1) / 2) * (PECA.l + 0.01), PECA.e / 2, 0.82),
          giroY(a + Math.PI / 2)));
      } else {
        const passo = Math.min(PECA.l + 0.008, 1.3 / Math.max(1, j.pecas));
        for (let i = 0; i < j.pecas; i++) virada(noLugar(a, (i - (j.pecas - 1) / 2) * passo, PECA.c / 2, 0.86), emPe(a, 0.12));
      }
    }
    // Monte: pilhas viradas num canto.
    const deBruços = giroY(Math.PI / 2).multiply(new THREE.Quaternion().setFromAxisAngle(LADO, Math.PI));
    for (let i = 0; i < mesa.monte; i++) {
      virada(new THREE.Vector3(-0.8 + (i % 4) * 0.1, PECA.e * (0.5 + Math.floor(i / 4)), -0.77).add(CENTRO), deBruços);
    }
    abertas.forEach((m, p) => {
      if (!usadas.has(p)) m.visible = false;
      else if (!mesa.mao.includes(p)) {
        m.userData.face.emissive.set("#000000");
        m.userData.face.color.set("#ffffff");
      }
    });
    for (; n < fechadas.length; n++) fechadas[n].visible = false;
    // Onde a peça escolhida pode entrar.
    for (const f of fantasmas) {
      const { lado } = f.userData;
      f.visible = aberta && escolhida !== null && lados(escolhida).includes(lado);
      if (!f.visible) continue;
      const teste = { cadeia: [...mesa.cadeia], centro: mesa.centro };
      encaixar(teste, escolhida, lado);
      const d = disposicao(teste.cadeia, teste.centro).at(lado === "e" ? 0 : -1);
      f.position.set(d.x, PECA.e / 2 + 0.01, d.z).add(CENTRO);
      f.quaternion.copy(giroY(-d.giro));
    }
  }

  function textoDaVez() {
    const { jogadores, iniciada, vencedores, aviso, cadeia, monte } = mesa;
    if (!iniciada) {
      const quem = vencedores.length ? `${vencedores.map(nome).join(" e ")} ${vencedores.length > 1 ? "venceram" : "venceu"}!` : "";
      if (cadeia.length || aviso) return `${aviso} ${quem}`.trim();
      return jogadores.length < 2 ? "Sentem de 2 a 4 pessoas e comecem a partida." : "Podem começar.";
    }
    const antes = aviso ? `${aviso} ` : "";
    if (!minhaVez()) return `${antes}Vez de ${nome(mesa.vez)}.`;
    if (mesa.obrigatoria !== null) return `Você começa: jogue o ${PECAS[mesa.obrigatoria].join("-")}.`;
    if (mesa.mao.some((p) => lados(p).length)) return `${antes}${escolhida === null ? "Sua vez: clique numa peça acesa." : "Clique no lado verde da mesa."}`;
    return `${antes}${monte ? "Nenhuma peça serve: compre do monte." : "Nenhuma peça serve: passe a vez."}`;
  }

  function pintar() {
    if (!mesa) return;
    const { jogadores, iniciada, monte } = mesa;
    const j = eu();
    const parceiro = j && emDuplas(mesa) ? jogadores.find((x) => x !== j && x.lugar % 2 === j.lugar % 2) : null;
    $("domino-placar").textContent = jogadores.map((x) => {
      const vitorias = x.vitorias ? ` · ${x.vitorias} ${x.vitorias === 1 ? "vitória" : "vitórias"}` : "";
      return `${x === parceiro ? "🤝 " : ""}${nome(x.id)}${iniciada ? ` (${x.pecas})` : ""}${vitorias}`;
    }).join("  |  ") || "Mesa de dominó livre";
    $("domino-vez").textContent = textoDaVez();
    const semJogada = minhaVez() && !mesa.mao.some((p) => lados(p).length);
    $("domino-botoes").replaceChildren(
      ...(!j && !iniciada && jogadores.length < MAX_JOGADORES ? [botao("Sentar à mesa", () => enviar("sentar"), "principal")] : []),
      ...(j && !iniciada && jogadores.length >= 2 ? [botao(mesa.cadeia.length ? "Nova partida" : "Começar partida", () => enviar("iniciar"), "principal")] : []),
      ...(semJogada && monte ? [botao(`Comprar (${monte} no monte)`, () => enviar("comprar"), "principal")] : []),
      ...(semJogada && !monte ? [botao("Passar a vez", () => enviar("passar"), "principal")] : []),
      ...(escolhida !== null ? lados(escolhida).map((l) => botao(l === "e" ? "◀ Ponta esquerda" : "Ponta direita ▶", () => jogar(escolhida, l), "principal")) : []),
      ...(j ? [botao("Sair da mesa", () => enviar("sair"))] : []),
      botao("Voltar ao bar (Esc)", fechar),
    );
  }

  function abrir() {
    aberta = true;
    chegou = false;
    escolhida = sobre = null;
    document.body.classList.add("jogando-sinuca", "jogando-domino");
    $("domino-hud").hidden = false;
    arrumar();
    pintar();
  }

  function fechar() {
    if (!aberta) return;
    aberta = false;
    escolhida = sobre = null;
    document.body.classList.remove("jogando-sinuca", "jogando-domino");
    $("domino-hud").hidden = true;
    ctx.camera.zoom = 1;
    ctx.camera.updateProjectionMatrix();
    arrumar();
  }

  // ---------- clique nas peças ----------

  const raio = new THREE.Raycaster();
  function apontado(e) {
    raio.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), ctx.camera);
    const alvos = [...fantasmas.filter((f) => f.visible), ...(mesa?.mao ?? []).map((p) => abertas?.[p]).filter((m) => m?.visible)];
    grupo.updateMatrixWorld();
    return raio.intersectObjects(alvos, false)[0]?.object ?? null;
  }
  const canvas = $("cena");
  canvas.addEventListener("pointermove", (e) => {
    if (!aberta || e.pointerType === "touch") return;
    const m = apontado(e);
    const p = m?.userData.p ?? null;
    canvas.style.cursor = m && (m.userData.lado || lados(p).length) ? "pointer" : "";
    if (p !== sobre) {
      sobre = p;
      arrumar();
    }
  });
  canvas.addEventListener("pointerdown", (e) => {
    if (!aberta || e.button !== 0 || !minhaVez()) return;
    const m = apontado(e);
    if (!m) return;
    if (m.userData.lado) return jogar(escolhida, m.userData.lado);
    const { p } = m.userData;
    const onde = lados(p);
    if (!onde.length) return;
    // Duas pontas com números diferentes: a pessoa escolhe; senão, joga direto.
    const fim = mesa.cadeia.length ? [mesa.cadeia[0].v[0], mesa.cadeia.at(-1).v[1]] : null;
    if (onde.length === 1 || fim[0] === fim[1]) return jogar(p, onde.at(-1));
    escolhida = escolhida === p ? null : p;
    arrumar();
    pintar();
  });

  function receber(nova) {
    const cresceu = nova.cadeia.length > (mesa?.cadeia.length ?? 0);
    ultimoDaVez = cresceu ? mesa?.vez : null;
    mesa = nova;
    if (escolhida !== null && !lados(escolhida).length) escolhida = null;
    arrumar();
    pintar();
    if (cresceu && ctx.eu.area === "bar") ctx.som.efeito("pipoca");
  }

  const olho = new THREE.Vector3();
  return {
    abrir,
    fechar,
    pintar,
    get aberta() { return aberta; },
    get mesa() { return mesa; },
    /** Onde a peça (ou a ponta "e"/"d") aparece na tela, para os testes. */
    naTela(alvo) {
      const m = typeof alvo === "string" ? fantasmas.find((f) => f.userData.lado === alvo) : abertas?.[alvo];
      if (!m?.visible) return null;
      const v = m.position.clone().project(ctx.camera);
      return [((v.x + 1) / 2) * innerWidth, ((1 - v.y) / 2) * innerHeight];
    },
    estado(nova) {
      mesa = null;
      escolhida = sobre = null;
      receber(nova);
    },
    mensagem({ mesa: nova }) {
      const eraMinha = minhaVez();
      receber(nova);
      if (!eraMinha && minhaVez() && !aberta && ctx.eu.area === "bar") ctx.avisar("É a sua vez no dominó.");
    },
    atualizar(dt) {
      grupo.visible = ctx.eu.area === "bar";
      if (!grupo.visible || !abertas) return;
      const k = 1 - Math.exp(-14 * dt);
      for (const m of [...abertas, ...fechadas]) {
        if (!m.visible) continue;
        m.position.lerp(m.userData.alvo, k);
        m.quaternion.slerp(m.userData.giro, k);
        m.scale.setScalar(THREE.MathUtils.lerp(m.scale.x, m.userData.escala, k));
      }
    },
    /** Enquanto a mesa está aberta, a câmera é daqui. */
    filmar(camera, dt) {
      if (!chegou) olho.copy(camera.position);
      const a = meuAngulo();
      // Em tela em pé, afasta para a mesa caber na largura.
      const longe = camera.aspect < 1 ? 1.6 : 1;
      olho.lerp(noLugar(a, 0, 1.25 * longe, 1.32 * longe), chegou ? 1 - Math.exp(-9 * dt) : 1);
      chegou = true;
      camera.position.copy(olho);
      camera.lookAt(noLugar(a, 0, 0, 0.18));
      if (camera.zoom !== 1.2) {
        camera.zoom = 1.2;
        camera.updateProjectionMatrix();
      }
    },
  };
}
