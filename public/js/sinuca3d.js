// Sinuca jogada na própria mesa do bar: câmera atrás da branca, taco que se puxa e solta.
import * as THREE from "three";
import { rotulo } from "./teclas.js";
import { SINUCA_3D } from "./lugares.js";
import { MESA, passo, taco } from "./sinuca.js";

const $ = (id) => document.getElementById(id);
const ESCALA = SINUCA_3D.largura / MESA.l;
const ALTURA = 0.86 + MESA.r * ESCALA; // centro das bolas
const PUXADA_PX = 190; // arrasto, em pixels, para a força máxima
const FORCA_MIN = 0.06;
const BATIDA = 0.13; // segundos do golpe
const botao = (texto, fazer, classe = "secundario") => {
  const b = Object.assign(document.createElement("button"), { type: "button", textContent: texto, className: classe });
  b.onclick = fazer;
  return b;
};
const noMundo = (b) => new THREE.Vector3(SINUCA_3D.x - SINUCA_3D.largura / 2 + b.x * ESCALA, ALTURA,
  SINUCA_3D.z - SINUCA_3D.fundo / 2 + b.y * ESCALA);

function criarTaco() {
  const g = new THREE.Group();
  g.rotation.order = "YXZ";
  const vara = new THREE.Group(); // anda para a frente e para trás
  g.add(vara);
  const peca = (r1, r2, comp, cor, z, rugoso = 0.4) => {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r1, r2, comp, 14),
      new THREE.MeshStandardMaterial({ color: cor, roughness: rugoso }));
    m.rotation.x = Math.PI / 2;
    m.position.z = z + comp / 2;
    vara.add(m);
  };
  // Da ponta (z = 0) para o cabo. O topo do cilindro fica do lado do cabo.
  peca(0.012, 0.011, 0.018, "#3f7fd0", 0, 0.9);
  peca(0.012, 0.012, 0.03, "#f3efe2", 0.018);
  peca(0.019, 0.012, 0.85, "#e6c38a", 0.048);
  peca(0.021, 0.019, 0.05, "#d2a552", 0.898, 0.25);
  peca(0.028, 0.021, 0.5, "#5a2414", 0.948);
  g.userData.vara = vara;
  return g;
}

export function criarSinuca3d(ctx) {
  let jogo = null, animacao = null, aberta = false, deCima = false;
  let angulo = 0, puxada = 0, golpe = null, arrasto = null, ultimoX = null, miraDeFora = null, enviadaEm = 0;
  const vara = criarTaco();
  vara.visible = false;
  ctx.cena.add(vara);
  // Linha de mira pontilhada sobre o feltro.
  const linha = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(), new THREE.Vector3(0, 0, -1)]),
    new THREE.LineDashedMaterial({ color: "#ffffff", dashSize: 0.05, gapSize: 0.035, transparent: true, opacity: 0.75 }));
  linha.computeLineDistances();
  ctx.cena.add(linha);
  const olhar = new THREE.Vector3(), alvo = new THREE.Vector3(), lugar = new THREE.Vector3(), olho = new THREE.Vector3();
  let chegou = false;

  const nome = (id) => (id === ctx.eu.id ? "você" : ctx.nomeDe(id) ?? "alguém");
  const rolando = () => !!animacao || !!golpe;
  const minhaVez = () => !!jogo && !rolando() && jogo.vencedor === null && jogo.jogadores[jogo.vez] === ctx.eu.id;
  const bolas = () => animacao?.v ?? jogo?.bolas ?? [];
  const direcao = () => [Math.cos(angulo), Math.sin(angulo)];

  function pintar() {
    if (!jogo) return;
    const { jogadores, vez, grupos, vencedor, aviso } = jogo;
    const sentado = jogadores.includes(ctx.eu.id);
    $("sinuca-placar").textContent = jogadores.map((id, i) => `${nome(id)}${grupos[i] ? ` (${grupos[i]})` : ""}`).join(" × ") || "Mesa livre";
    $("sinuca-vez").textContent = vencedor !== null ? `${aviso} Venceu: ${nome(jogadores[vencedor])}.`
      : !jogadores.length ? "Sente para jogar. Sozinho dá para treinar."
        : `${aviso ? `${aviso} ` : ""}${minhaVez() ? (ctx.toque() ? "Sua vez: arraste para o lado para mirar; puxe para baixo e solte." : "Sua vez: mova o mouse para mirar; segure, puxe para baixo e solte.") : `Vez de ${nome(jogadores[vez])}.`}`;
    $("sinuca-botoes").replaceChildren(
      ...(!sentado && jogadores.length < 2 ? [botao("Sentar à mesa", () => ctx.enviar({ t: "sinuca", acao: "sentar" }), "principal")] : []),
      botao(deCima ? `Ver de trás do taco (${rotulo("KeyC")})` : `Ver de cima (${rotulo("KeyC")})`, trocarVista),
      ...(sentado ? [botao("Nova partida", () => ctx.enviar({ t: "sinuca", acao: "novo" })), botao("Sair da mesa", () => ctx.enviar({ t: "sinuca", acao: "sair" }))] : []),
      botao("Voltar ao bar (Esc)", fechar),
    );
  }

  function trocarVista() {
    deCima = !deCima;
    ultimoX = null;
    pintar();
  }

  function abrir() {
    aberta = true;
    chegou = false;
    deCima = false;
    ultimoX = null;
    const branca = jogo?.bolas[0];
    // Começa mirando no monte de bolas.
    if (branca) angulo = Math.atan2(50 - branca.y, 140 - branca.x);
    document.body.classList.add("jogando-sinuca");
    $("sinuca-hud").hidden = false;
    pintar();
  }

  function fechar() {
    aberta = false;
    arrasto = null;
    puxada = 0;
    $("barra-forca").value = 0;
    document.body.classList.remove("jogando-sinuca");
    $("sinuca-hud").hidden = true;
  }

  // ---------- mira e puxada ----------

  let pendente = null;
  function contarMira() {
    const agora = performance.now();
    clearTimeout(pendente);
    // A última posição sempre é enviada, mesmo que chegue dentro do intervalo.
    if (agora - enviadaEm < 90) return void (pendente = setTimeout(() => minhaVez() && contarMira(), 100));
    enviadaEm = agora;
    const [dx, dy] = direcao();
    ctx.enviar({ t: "mira", dx, dy, forca: puxada });
  }

  const raio = new THREE.Raycaster(), feltro = new THREE.Plane(new THREE.Vector3(0, 1, 0), -ALTURA);
  function mirarNoPonto(e, camera) {
    const branca = jogo?.bolas[0];
    if (!branca) return;
    raio.setFromCamera(new THREE.Vector2((e.clientX / innerWidth) * 2 - 1, 1 - (e.clientY / innerHeight) * 2), camera);
    const p = raio.ray.intersectPlane(feltro, new THREE.Vector3());
    if (!p) return;
    const b = noMundo(branca);
    angulo = Math.atan2(p.z - b.z, p.x - b.x);
  }

  const canvas = $("cena");
  canvas.addEventListener("pointerdown", (e) => {
    if (!aberta || e.button !== 0) return;
    arrasto = { id: e.pointerId, x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, modo: e.pointerType === "touch" ? null : "puxar" };
    if (deCima && minhaVez()) mirarNoPonto(e, ctx.camera);
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch { /* ponteiro já solto */ }
  });
  canvas.addEventListener("pointermove", (e) => {
    if (!aberta) return;
    const passoX = ultimoX === null ? 0 : e.clientX - ultimoX;
    ultimoX = e.clientX;
    if (!minhaVez()) return;
    if (!arrasto) {
      if (deCima) mirarNoPonto(e, ctx.camera);
      else angulo += passoX * (e.shiftKey ? 0.0008 : 0.004);
      return contarMira();
    }
    // No toque, o primeiro movimento decide: para o lado mira, para baixo puxa o taco.
    const [tx, ty] = [e.clientX - arrasto.x0, e.clientY - arrasto.y0];
    if (!arrasto.modo && Math.hypot(tx, ty) > 12) arrasto.modo = Math.abs(ty) > Math.abs(tx) ? "puxar" : "mirar";
    if (arrasto.modo === "mirar") {
      if (deCima) mirarNoPonto(e, ctx.camera);
      else angulo += passoX * 0.006;
    } else if (arrasto.modo === "puxar") puxada = THREE.MathUtils.clamp((e.clientY - arrasto.y0) / PUXADA_PX, 0, 1);
    $("barra-forca").value = puxada;
    contarMira();
  });
  const soltar = (e) => {
    if (arrasto?.id !== e.pointerId) return;
    arrasto = null;
    ultimoX = null;
    if (e.type === "pointerup" && minhaVez() && puxada >= FORCA_MIN) {
      const [dx, dy] = direcao();
      ctx.enviar({ t: "sinuca", acao: "tacada", dx, dy, forca: puxada });
      // O taco fica puxado até o servidor responder.
      setTimeout(() => { if (!golpe && !animacao) puxada = 0; }, 1500);
    } else puxada = 0;
    $("barra-forca").value = puxada;
    contarMira();
  };
  canvas.addEventListener("pointerup", soltar);
  canvas.addEventListener("pointercancel", soltar);

  return {
    abrir,
    fechar,
    pintar,
    trocarVista,
    get aberta() { return aberta; },
    get jogo() { return jogo; },
    get puxada() { return puxada; },
    get taco() { return vara; },
    estado(novo) {
      jogo = novo;
      animacao = golpe = miraDeFora = null;
      puxada = 0;
      pintar();
    },
    mensagem({ jogo: novo, tacada }) {
      jogo = novo;
      miraDeFora = null;
      animacao = null;
      // Primeiro o taco bate; só então as bolas saem.
      golpe = tacada ? { t: 0, forca: tacada.forca, tacada } : null;
      if (tacada) angulo = Math.atan2(tacada.dy, tacada.dx);
      else puxada = 0;
      pintar();
    },
    /** Mira de quem está jogando, vista pelos outros. */
    mira({ dx, dy, forca }) {
      miraDeFora = { angulo: Math.atan2(dy, dx), forca };
    },
    atualizar(dt) {
      let recuo = puxada;
      if (golpe) {
        golpe.t += dt;
        const f = Math.min(1, golpe.t / BATIDA);
        recuo = golpe.forca * (1 - f * f) - 0.04 * f;
        if (f === 1) {
          const { antes, dx, dy, forca } = golpe.tacada;
          animacao = { v: taco(antes, dx, dy, forca), caidas: [], sobra: 0 };
          golpe = null;
          puxada = 0;
          $("barra-forca").value = 0;
          ctx.som.efeito("pipoca");
        }
      }
      if (animacao) {
        animacao.sobra += dt * 90; // passo fixo: dura o mesmo em qualquer monitor
        let movendo = true;
        for (; animacao.sobra >= 1 && movendo; animacao.sobra--) movendo = passo(animacao.v, animacao.caidas);
        if (!movendo) {
          animacao = null;
          pintar();
        }
      }
      if (miraDeFora && !minhaVez() && !golpe) {
        angulo += Math.atan2(Math.sin(miraDeFora.angulo - angulo), Math.cos(miraDeFora.angulo - angulo)) * Math.min(1, dt * 14);
        recuo = miraDeFora.forca;
      }
      const noBar = ctx.eu.area === "bar";
      if (noBar && jogo) ctx.mundo.cenario?.porBolas?.(animacao?.v ?? (golpe ? golpe.tacada.antes : jogo.bolas));
      const branca = golpe ? golpe.tacada.antes[0] : bolas()[0];
      const mostrar = noBar && !!branca && !branca.fora && !animacao && jogo.vencedor === null && jogo.jogadores.length > 0;
      vara.visible = mostrar;
      linha.visible = mostrar && !golpe && (aberta || !!miraDeFora);
      if (!mostrar) return;
      const b = noMundo(branca);
      const [dx, dy] = direcao();
      vara.position.copy(b);
      vara.rotation.set(-0.1, Math.atan2(-dx, -dy), 0);
      vara.userData.vara.position.z = MESA.r * ESCALA + 0.015 + recuo * 0.5;
      linha.position.copy(b);
      linha.rotation.y = Math.atan2(-dx, -dy);
      linha.scale.z = 1.1;
    },
    /** Enquanto a mesa está aberta, a câmera é daqui. */
    filmar(camera, dt) {
      // Guarda a própria posição: o movimento do jogador reescreve a câmera a cada quadro.
      if (!chegou) olho.copy(camera.position);
      const branca = jogo?.bolas[0];
      const centro = lugar.set(SINUCA_3D.x, ALTURA, SINUCA_3D.z);
      if (deCima || !branca || jogo.vencedor !== null) {
        const alto = camera.aspect < 1 ? 5.6 : 2.6;
        alvo.copy(centro);
        lugar.set(SINUCA_3D.x, ALTURA + alto, SINUCA_3D.z + 0.75);
      } else if (rolando()) {
        // Com as bolas rolando, a câmera espera onde estava e acompanha a mesa.
        alvo.copy(centro);
        lugar.copy(olho);
      } else {
        const b = noMundo(branca);
        const [dx, dy] = direcao();
        alvo.set(b.x + dx * 0.55, ALTURA, b.z + dy * 0.55);
        lugar.set(b.x - dx * (1.25 + puxada * 0.2), ALTURA + 0.68, b.z - dy * (1.25 + puxada * 0.2));
      }
      const k = chegou ? 1 - Math.exp(-9 * dt) : 1;
      chegou = true;
      camera.position.copy(olho.lerp(lugar, k));
      olhar.lerp(alvo, k);
      camera.lookAt(olhar);
    },
  };
}
