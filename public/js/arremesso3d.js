// Controle dos jogos de arremesso: câmera no ponto de jogar, mira com o mouse ou o dedo,
// segurar enche a força (ela vai e volta) e soltar arremessa.
import * as THREE from "three";
import { JOGOS_DE_ARREMESSO, RAIO_ALVO, situacaoBoliche } from "./arremessos.js";
import { ALVO, BOLICHE, CESTA } from "./lugares.js";

const $ = (id) => document.getElementById(id);
const vetor = (x, y, z) => new THREE.Vector3(x, y, z);

const VISTAS = {
  dardos: {
    camera: vetor(ALVO.x - 1.9, ALVO.y, ALVO.z), olhar: vetor(ALVO.x, ALVO.y - 0.24, ALVO.z),
    mira: (x, y) => vetor(ALVO.x - 0.03, ALVO.y + y * RAIO_ALVO * 1.2, ALVO.z + x * RAIO_ALVO * 1.2),
    dica: "Mire no alvo, segure e solte com a força no meio.",
  },
  basquete: {
    camera: vetor(CESTA.x, 2.3, CESTA.z + 2.1), olhar: vetor(CESTA.x, 2.2, CESTA.z - CESTA.distancia),
    mira: (x) => vetor(CESTA.x + x * CESTA.abertura, CESTA.altura + 1.05, CESTA.z - CESTA.distancia),
    dica: "Ponha a marca em cima do aro, segure e solte com a força no meio.",
  },
  boliche: {
    camera: vetor(BOLICHE.x, 1.8, BOLICHE.z + 0.9), olhar: vetor(BOLICHE.x, 0, BOLICHE.z - 8),
    mira: (x) => vetor(BOLICHE.x + x * 0.85, 0.6, BOLICHE.z - 11),
    dica: "Escolha a direção, segure e solte: mais força, bola mais rápida.",
  },
};

export function criarArremesso(ctx) {
  let jogo = null, segurando = null, forca = 0, ocupadoAte = 0;
  const placares = { dardos: {}, basquete: {}, boliche: {} };
  const mira = new THREE.Vector2();
  const marca = new THREE.Mesh(new THREE.TorusGeometry(0.05, 0.009, 8, 24), new THREE.MeshBasicMaterial({ color: "#ffffff", depthTest: false }));
  marca.renderOrder = 20;
  marca.visible = false;
  ctx.cena.add(marca);
  const nome = (id) => (id === ctx.eu.id ? "você" : ctx.nomeDe(id) ?? "alguém");

  function pintar(aviso = "") {
    if (!jogo) return;
    const info = JOGOS_DE_ARREMESSO[jogo];
    const minha = placares[jogo][ctx.eu.id];
    const feitas = minha && !minha.fim ? minha.jogadas.length : 0;
    const passo = jogo === "boliche" ? `Quadro ${situacaoBoliche(minha && !minha.fim ? minha.jogadas : []).quadro} de 10` : `Arremesso ${feitas + 1} de ${info.serie}`;
    $("arremesso-titulo").textContent = `${info.nome} · ${passo}`;
    $("arremesso-placar").textContent = Object.entries(placares[jogo]).filter(([id]) => id === ctx.eu.id || ctx.nomeDe(id))
      .sort((a, b) => b[1].total - a[1].total)
      .map(([id, f]) => `${nome(id)}: ${f.total}${f.melhor ? ` (recorde ${f.melhor})` : ""}`).join(" · ") || "Ninguém pontuou ainda";
    $("arremesso-aviso").textContent = aviso || (minha?.fim ? `Série encerrada: ${minha.total} pontos. Arremesse para começar outra.` : VISTAS[jogo].dica);
  }

  function mirar(e) {
    mira.set(THREE.MathUtils.clamp((e.clientX - innerWidth / 2) / (innerWidth * 0.3), -1, 1),
      THREE.MathUtils.clamp((innerHeight / 2 - e.clientY) / (innerHeight * 0.3), -1, 1));
  }

  const canvas = $("cena");
  canvas.addEventListener("pointerdown", (e) => {
    if (!jogo || e.button !== 0) return;
    mirar(e);
    segurando = { id: e.pointerId, t: 0 };
    try {
      canvas.setPointerCapture(e.pointerId);
    } catch { /* ponteiro já solto */ }
  });
  canvas.addEventListener("pointermove", (e) => jogo && mirar(e));
  const soltar = (e) => {
    if (segurando?.id !== e.pointerId) return;
    segurando = null;
    if (e.type === "pointerup" && performance.now() > ocupadoAte) {
      ocupadoAte = performance.now() + JOGOS_DE_ARREMESSO[jogo].espera;
      ctx.enviar({ t: "jogar", jogo, x: +mira.x.toFixed(3), y: +mira.y.toFixed(3), forca: +forca.toFixed(3) });
    }
  };
  canvas.addEventListener("pointerup", soltar);
  canvas.addEventListener("pointercancel", soltar);

  function fechar() {
    jogo = segurando = null;
    marca.visible = false;
    document.body.classList.remove("jogando-sinuca");
    $("arremesso-hud").hidden = true;
  }
  $("arremesso-sair").onclick = fechar;

  return {
    abrir(qual) {
      jogo = qual;
      forca = 0;
      mira.set(0, 0);
      $("barra-arremesso").value = 0;
      document.body.classList.add("jogando-sinuca");
      $("arremesso-hud").hidden = false;
      const minha = placares[jogo][ctx.eu.id];
      if (qual === "basquete") ctx.mundo.cenario?.cestaDaVez?.(minha && !minha.fim ? minha.jogadas.length : 0);
      if (qual === "boliche" && minha && !minha.fim) ctx.mundo.cenario?.arrumarPinos?.(minha.dePe);
      pintar();
    },
    fechar,
    get aberta() { return !!jogo; },
    get placares() { return placares; },
    estado(todos) {
      for (const k of Object.keys(placares)) placares[k] = todos?.[k] ?? {};
      pintar();
    },
    /** Arremesso de qualquer pessoa, já com o resultado do servidor. */
    jogada(m) {
      placares[m.jogo][m.id] = m.ficha;
      if (ctx.eu.area !== JOGOS_DE_ARREMESSO[m.jogo].area) return;
      const cenario = ctx.mundo.cenario;
      if (m.jogo === "dardos") cenario?.dardos?.jogada(m);
      else cenario?.jogada?.(m);
      // O resultado aparece quando a animação chega lá.
      const atraso = { dardos: 350, basquete: 1000, boliche: 2200 }[m.jogo];
      setTimeout(() => {
        if (m.res.pontos) ctx.som.efeito(m.res.texto.includes("!") ? "comecou" : "entrou");
        if (jogo === m.jogo) pintar(`${m.id === ctx.eu.id ? "Você" : nome(m.id)}: ${m.res.texto}`);
      }, atraso);
    },
    atualizar(dt) {
      if (segurando) {
        segurando.t += dt;
        const c = (segurando.t / 1.5) % 2;
        forca = c < 1 ? c : 2 - c;
        $("barra-arremesso").value = forca;
      }
    },
    filmar(camera) {
      const v = VISTAS[jogo];
      camera.position.copy(v.camera);
      // Em tela estreita, afasta um pouco para caber tudo.
      if (camera.aspect < 1) camera.position.sub(v.olhar).multiplyScalar(1.35).add(v.olhar);
      camera.lookAt(v.olhar);
      // No boliche, a câmera vai atrás da bola até os pinos.
      const rolando = jogo === "boliche" && ctx.mundo.cenario?.rolagem;
      if (rolando) camera.position.z = Math.max(BOLICHE.z - 7.6, Math.min(camera.position.z, ctx.mundo.cenario.bola.position.z + 2.6));
      marca.visible = !rolando;
      marca.position.copy(v.mira(mira.x, mira.y));
      marca.lookAt(camera.position);
      marca.scale.setScalar(jogo === "boliche" ? 4 : jogo === "basquete" ? 1.8 : 0.7);
    },
  };
}
