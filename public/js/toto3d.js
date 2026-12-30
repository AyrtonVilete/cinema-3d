// Totó na mesa do bar: câmera do seu lado da mesa, mouse move as varas e clique chuta.
import * as THREE from "three";
import { rotulo, traduzir } from "./teclas.js";
import { MESA_TOTO } from "./lugares.js";
import { CAMPO, CHUTE, CORES_TIMES, GOLS, NOMES_TIMES, VARAS, avancoDoPe, donoDaVara, timeDaVaga } from "./toto.js";

const $ = (id) => document.getElementById(id);
const botao = (texto, fazer, classe = "secundario") => {
  const b = Object.assign(document.createElement("button"), { type: "button", textContent: texto, className: classe });
  b.onclick = fazer;
  return b;
};
const ALTO = MESA_TOTO.altura; // gramado
const EIXO = 0.13; // altura das varas acima do gramado
const limitar = (v) => Math.min(1, Math.max(-1, v));

/** A mesa com as varas e a bola; a origem é o meio do gramado. */
function montar() {
  const g = new THREE.Group();
  g.position.set(MESA_TOTO.x, ALTO, MESA_TOTO.z);
  const material = (color, roughness = 0.6, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
  const madeira = material("#5b3119", 0.45), metal = material("#cfd4da", 0.25, { metalness: 0.85 });
  const preto = material("#141414", 0.7), linha = material("#e9f3e6", 0.8);
  const peca = (geo, mat, x, y, z, pai = g) => {
    const m = new THREE.Mesh(geo, mat);
    m.position.set(x, y, z);
    pai.add(m);
    return m;
  };
  const caixa = (a, b, c) => new THREE.BoxGeometry(a, b, c);
  const { l, w, gol, canto } = CAMPO;
  peca(caixa(l, 0.02, w), material("#1c7a43", 0.95), 0, -0.01, 0);
  // Linhas do campo.
  peca(caixa(0.008, 0.002, w), linha, 0, 0.001, 0);
  peca(new THREE.RingGeometry(0.15, 0.158, 40).rotateX(-Math.PI / 2), linha, 0, 0.002, 0);
  for (const s of [-1, 1]) {
    // Paredes compridas e de fundo, com a boca do gol aberta.
    peca(caixa(l + 0.2, 0.2, 0.06), madeira, 0, 0.02, s * (w / 2 + 0.03));
    const ponta = (w - gol) / 2;
    for (const t of [-1, 1]) peca(caixa(0.06, 0.2, ponta), madeira, s * (l / 2 + 0.03), 0.02, t * (gol / 2 + ponta / 2));
    for (const t of [-1, 1]) peca(caixa(canto * 1.45, 0.05, 0.03), madeira, s * (l / 2 - canto / 2), 0.025, t * (w / 2 - canto / 2)).rotation.y = (s * t * Math.PI) / 4;
    peca(caixa(0.02, 0.05, gol), preto, s * (l / 2 + 0.11), -0.03, 0);
    peca(caixa(0.1, 0.01, gol), preto, s * (l / 2 + 0.06), -0.06, 0);
    peca(caixa(0.012, 0.004, gol), material(CORES_TIMES[s < 0 ? 0 : 1]), s * (l / 2), 0.002, 0);
  }
  // Caixa e pés.
  peca(caixa(l + 0.18, 0.16, w + 0.12), madeira, 0, -0.1, 0);
  for (const x of [-1, 1]) for (const z of [-1, 1]) peca(caixa(0.12, ALTO - 0.18, 0.12), preto, x * (l / 2 - 0.02), -(ALTO + 0.18) / 2, z * (w / 2 - 0.02));

  const eixo = new THREE.CylinderGeometry(0.013, 0.013, w + 0.5, 10).rotateX(Math.PI / 2);
  const punho = new THREE.CylinderGeometry(0.03, 0.03, 0.14, 12).rotateX(Math.PI / 2);
  const corpos = CORES_TIMES.map((c) => material(c, 0.4));
  const tronco = caixa(0.045, 0.08, 0.055), perna = caixa(0.032, 0.085, 0.045), pe = caixa(0.05, 0.03, 0.06);
  const cabeca = new THREE.SphereGeometry(0.027, 14, 10);
  const varas = VARAS.map((vara) => {
    const grupo = new THREE.Group();
    grupo.position.set(vara.x, EIXO, 0);
    g.add(grupo);
    peca(eixo, metal, 0, 0, 0, grupo);
    // O punho fica do lado do time.
    peca(punho, preto, 0, 0, (vara.time ? -1 : 1) * (w / 2 + 0.29), grupo);
    const bonecos = vara.bonecos.map((z) => {
      const b = new THREE.Group(); // gira em torno da vara
      b.position.z = z;
      grupo.add(b);
      const mat = corpos[vara.time];
      peca(tronco, mat, 0, 0, 0, b);
      peca(cabeca, material("#f1c9a0"), 0, 0.064, 0, b);
      peca(perna, mat, 0, -0.072, 0, b);
      peca(pe, preto, 0, -0.112, 0, b);
      return b;
    });
    return { grupo, bonecos };
  });
  const bola = peca(new THREE.SphereGeometry(CAMPO.raio, 20, 14), material("#fdfdf5", 0.3), 0, CAMPO.raio, 0);
  return { grupo: g, varas, bola };
}

export function criarToto3d(ctx) {
  let mesa = null, aberta = false, chegou = false, ultimoEnvio = 0, pendente = null;
  let recebida = null, idade = 0; // última posição da bola vinda do servidor
  let meuU = 0, tecla = 0;
  const u = [0, 0, 0, 0], alvo = [0, 0, 0, 0], chute = [CHUTE, CHUTE, CHUTE, CHUTE];
  const { grupo, varas, bola } = montar();
  grupo.visible = false;
  ctx.cena.add(grupo);

  const nome = (id) => (id === ctx.eu.id ? "você" : ctx.nomeDe(id) ?? "alguém");
  const eu = () => mesa?.jogadores.find((j) => j.id === ctx.eu.id);
  const meuTime = () => (eu() ? timeDaVaga(eu().vaga) : null);
  /** Lado de quem olha: +1 é o lado do time azul (e de quem só assiste). */
  const lado = () => (meuTime() === 1 ? -1 : 1);
  const enviar = (acao, extra) => ctx.enviar({ t: "toto", acao, ...extra });

  function pintar() {
    if (!mesa) return;
    const { jogadores, ativa, placar, vencedor, aviso } = mesa;
    const j = eu();
    const time = (t) => jogadores.filter((x) => timeDaVaga(x.vaga) === t).map((x) => nome(x.id)).join(" e ") || "vazio";
    $("toto-placar").textContent = `🔵 ${time(0)}  ${placar[0]} × ${placar[1]}  ${time(1)} 🔴`;
    const comoJogar = ctx.toque() ? "Arraste para mover as varas e toque em Chutar." : `Mouse (ou ${rotulo("KeyW")} e ${rotulo("KeyS")}) move as varas; clique ou ${rotulo("Space")} chuta.`;
    const parceiro = j && jogadores.find((x) => x !== j && timeDaVaga(x.vaga) === timeDaVaga(j.vaga));
    const posicao = parceiro ? (j.vaga < parceiro.vaga ? "Você defende. " : "Você ataca. ") : "";
    $("toto-vez").textContent = ativa ? `${aviso ? `${aviso} ` : ""}${j ? `${posicao}${comoJogar}` : "Partida em andamento."}`
      : vencedor !== null ? `Time ${NOMES_TIMES[vencedor]} venceu!`
        : !jogadores.length ? `Escolha um time. Ganha quem fizer ${GOLS} gols; sozinho dá para treinar.`
          : j ? comoJogar : "Entre num time.";
    $("b-toto").hidden = !(aberta && j && ativa && ctx.toque());
    $("toto-botoes").replaceChildren(
      ...(!j ? [0, 1].filter((t) => jogadores.filter((x) => timeDaVaga(x.vaga) === t).length < 2)
        .map((t) => botao(`Jogar no ${NOMES_TIMES[t]}`, () => enviar("sentar", { time: t }), "principal")) : []),
      ...(j && !ativa ? [botao(vencedor === null ? "Começar partida" : "Nova partida", () => enviar("iniciar"), "principal")] : []),
      ...(j ? [botao("Sair da mesa", () => enviar("sair"))] : []),
      botao("Voltar ao bar (Esc)", fechar),
    );
  }

  /** Fica em pé do lado do seu time, para os outros verem você na mesa. */
  function irParaOLugar() {
    const j = eu();
    if (!j || !aberta) return;
    const parceiro = mesa.jogadores.some((x) => x !== j && timeDaVaga(x.vaga) === timeDaVaga(j.vaga));
    const s = lado();
    ctx.eu.pos = { x: MESA_TOTO.x + (parceiro ? (j.vaga < 2 ? -0.45 : 0.45) * s : 0), z: MESA_TOTO.z + s * 1.05 };
    ctx.controles.yaw = s > 0 ? 0 : Math.PI;
  }

  function abrir() {
    aberta = true;
    chegou = false;
    tecla = 0;
    document.body.classList.add("jogando-sinuca", "jogando-domino");
    $("toto-hud").hidden = false;
    irParaOLugar();
    pintar();
  }

  function fechar() {
    if (!aberta) return;
    aberta = false;
    tecla = 0;
    document.body.classList.remove("jogando-sinuca", "jogando-domino");
    $("toto-hud").hidden = true;
    $("b-toto").hidden = true;
    ctx.camera.zoom = 1;
    ctx.camera.updateProjectionMatrix();
  }

  // ---------- controles ----------

  function mover(novo) {
    if (!eu() || novo === meuU) return;
    meuU = novo;
    const mandar = () => {
      ultimoEnvio = performance.now();
      enviar("mover", { u: Math.round(meuU * 1000) / 1000 });
    };
    clearTimeout(pendente);
    // A última posição sempre chega, mesmo que caia dentro do intervalo.
    if (performance.now() - ultimoEnvio < 33) pendente = setTimeout(mandar, 35);
    else mandar();
  }

  function chutar() {
    const j = eu();
    if (!j || !mesa.ativa || chute[j.vaga] < CHUTE) return;
    chute[j.vaga] = 0; // o seu aparece na hora, sem esperar o servidor
    enviar("chutar");
  }

  $("b-toto").addEventListener("pointerdown", chutar);
  const canvas = $("cena");
  let arrasto = null;
  canvas.addEventListener("pointermove", (e) => {
    if (!aberta) return;
    canvas.style.cursor = "";
    if (e.pointerType === "touch") {
      if (arrasto?.id === e.pointerId) mover(limitar(arrasto.u + ((e.clientY - arrasto.y) / (innerHeight * 0.18)) * lado()));
    } else mover(limitar(((e.clientY - innerHeight / 2) / (innerHeight * 0.22)) * lado()));
  });
  canvas.addEventListener("pointerdown", (e) => {
    if (!aberta) return;
    if (e.pointerType === "touch") arrasto = { id: e.pointerId, y: e.clientY, u: meuU };
    else if (e.button === 0) chutar();
  });

  /** Teclas: W/S ou setas movem; Espaço chuta. Devolve se a tecla era daqui. */
  function teclar(codigo, apertada) {
    const sobe = codigo === "KeyW" || codigo === "ArrowUp", desce = codigo === "KeyS" || codigo === "ArrowDown";
    if (sobe || desce) {
      if (apertada) tecla = sobe ? -1 : 1;
      else if (tecla === (sobe ? -1 : 1)) tecla = 0;
      return true;
    }
    if (codigo === "Space") {
      if (apertada) chutar();
      return true;
    }
    return false;
  }
  addEventListener("keyup", (e) => aberta && teclar(traduzir(e.code), false));

  function receber(nova) {
    mesa = nova;
    if (!mesa.ativa) recebida = null;
    pintar();
  }

  const olho = new THREE.Vector3(), olhar = new THREE.Vector3();
  return {
    abrir,
    fechar,
    pintar,
    chutar,
    teclar,
    get aberta() { return aberta; },
    get mesa() { return mesa; },
    /** Para os testes: onde estão as varas e a bola. */
    get vista() { return { u: [...u], bola: [bola.position.x, bola.position.z], chute: [...chute] }; },
    estado(nova) {
      meuU = 0;
      u.fill(0);
      alvo.fill(0);
      receber(nova);
    },
    mensagem({ mesa: nova, evento }) {
      receber(nova);
      if (evento === "lugares") irParaOLugar();
      if (ctx.eu.area !== "bar") return;
      if (evento === "gol") ctx.som.efeito("pipoca");
    },
    /** Posições vindas do servidor, várias vezes por segundo. */
    bola({ b, u: varasDeTodos, c }) {
      recebida = b;
      idade = 0;
      const j = eu();
      for (let v = 0; v < 4; v++) {
        if (j?.vaga !== v) alvo[v] = varasDeTodos[v];
        // Chute dos outros: acompanha o relógio do servidor.
        if (j?.vaga !== v && c[v] < chute[v]) chute[v] = c[v];
      }
    },
    atualizar(dt) {
      grupo.visible = ctx.eu.area === "bar";
      if (!grupo.visible) return;
      const j = eu();
      if (aberta && tecla) mover(limitar(meuU + tecla * lado() * dt * 2.6));
      if (j) alvo[j.vaga] = meuU;
      idade += dt;
      for (let v = 0; v < 4; v++) {
        u[v] += Math.max(-7 * dt, Math.min(7 * dt, alvo[v] - u[v]));
        chute[v] = Math.min(CHUTE, chute[v] + dt);
      }
      VARAS.forEach((vara, i) => {
        const vaga = mesa ? donoDaVara(mesa, i) : null;
        varas[i].grupo.position.z = vaga === null ? 0 : u[vaga] * vara.curso;
        // O pé vai para a frente girando a vara.
        const giro = vaga === null ? 0 : Math.asin(Math.min(1, avancoDoPe(chute[vaga]) / 0.112));
        const ang = (vara.time ? -1 : 1) * giro;
        for (const b of varas[i].bonecos) b.rotation.z = ang;
      });
      // Entre uma mensagem e outra, a bola segue o rumo que tinha.
      bola.visible = !!recebida;
      if (recebida) {
        const [x, z, vx, vz] = recebida;
        const t = Math.min(0.09, idade);
        const alvoX = x + vx * t, alvoZ = z + vz * t;
        const longe = Math.hypot(alvoX - bola.position.x, alvoZ - bola.position.z) > 0.45;
        const k = longe ? 1 : 1 - Math.exp(-28 * dt);
        bola.position.x += (alvoX - bola.position.x) * k;
        bola.position.z = THREE.MathUtils.clamp(bola.position.z + (alvoZ - bola.position.z) * k, -CAMPO.w / 2, CAMPO.w / 2);
      }
    },
    /** Enquanto a mesa está aberta, a câmera é daqui. */
    filmar(camera, dt) {
      if (!chegou) olho.copy(camera.position);
      const s = lado();
      // Em tela em pé, sobe para o campo inteiro caber na largura.
      const longe = camera.aspect < 1 ? 1.25 / Math.max(0.4, camera.aspect) : 1;
      olhar.set(MESA_TOTO.x, ALTO, MESA_TOTO.z + s * 0.08);
      olho.lerp(new THREE.Vector3(MESA_TOTO.x, ALTO + 1.45 * longe, MESA_TOTO.z + s * 0.75 * longe), chegou ? 1 - Math.exp(-9 * dt) : 1);
      chegou = true;
      camera.position.copy(olho);
      camera.lookAt(olhar);
      if (camera.zoom !== 1.15) {
        camera.zoom = 1.15;
        camera.updateProjectionMatrix();
      }
    },
  };
}
