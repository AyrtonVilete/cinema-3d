// Lado do navegador da quadra. Cada um simula as bolas e avisa o que o PRÓPRIO boneco fez
// (chutou, pegou, arremessou, foi queimado); o servidor guarda o placar e repassa.
import * as THREE from "three";
import { rotulo } from "./teclas.js";
import { CAMPO_QUADRA as C, CENTRO, DURACAO_PEGA, MODALIDADES, RAIO_BOLA, bolaEm, passoFutebol, passoQueimada } from "./bolas.js";

/** `ctx`: eu, pessoas, controles, camera, som, avisar, enviar, nomeDe, mundo, teleportar. */
export function criarQuadra(ctx) {
  let q = { modo: 0, ativa: false, times: {}, fora: [], placar: [0, 0], pegador: null, resta: 0 };
  let bola = bolaEm(CENTRO.x, CENTRO.z), bolas = [], mao = null;
  let fimPega = 0, ultimoToque = 0, golAvisado = 0, ultimaPegada = 0, pedidoFim = 0;
  const na = () => ctx.eu.area === "quadra";
  const nome = (id) => (id === ctx.eu.id ? "você" : ctx.nomeDe(id) ?? "alguém");
  const meuTime = () => q.times[ctx.eu.id];
  const queimado = () => q.ativa && q.modo === 1 && q.fora.includes(ctx.eu.id);
  const cenario = () => (na() ? ctx.mundo.cenario : null);
  const frente = () => ({ x: -Math.sin(ctx.controles.yaw), z: -Math.cos(ctx.controles.yaw) });

  function pintar() {
    const c = cenario();
    if (!c?.definirModo) return;
    c.definirModo(q.modo);
    const placar = `Azul ${q.placar[0]} × ${q.placar[1]} Vermelho`;
    if (!q.ativa) c.escrever(MODALIDADES[q.modo].toUpperCase(), q.modo === 0 ? `${placar} · K começa, N troca de jogo` : "K começa, N troca de jogo");
    else if (q.modo === 0) c.escrever(placar, `Futebol: clique ou ${rotulo("KeyX")} para chutar`);
    else if (q.modo === 1) c.escrever("QUEIMADA", `Passe na bola para pegar, clique ou ${rotulo("KeyX")} para arremessar`);
    else c.escrever(`${nome(q.pegador) === "você" ? "VOCÊ está" : `${nome(q.pegador)} está`} pegando`, `Faltam ${Math.max(0, Math.ceil((fimPega - performance.now()) / 1000))} s`);
  }

  /** Bola mandada por mim: aplica aqui e conta aos outros. */
  function chutar(nova) {
    Object.assign(bola, nova);
    ultimoToque = performance.now();
    const n = (v) => +v.toFixed(2);
    ctx.enviar({ t: "bola", b: [n(bola.x), n(bola.z), n(bola.y), n(bola.vx), n(bola.vz), n(bola.vy)] });
  }

  function agir() {
    if (!na()) return;
    const eu = ctx.eu.pos, f = frente();
    if (q.modo === 0) {
      if (Math.hypot(bola.x - eu.x, bola.z - eu.z) > 1.7 || bola.y > 1.6) return;
      const forca = 13 + (ctx.controles.correndo ? 3 : 0);
      chutar({ vx: f.x * forca, vz: f.z * forca, vy: Math.max(0.5, 3 + ctx.controles.pitch * 9) });
      ctx.som.efeito("pipoca");
    } else if (q.modo === 1 && mao !== null && !queimado()) {
      const v = 17, sobe = Math.sin(ctx.controles.pitch);
      ctx.enviar({ t: "arremesso", i: mao, b: [eu.x + f.x * 0.6, eu.z + f.z * 0.6, 1.25, f.x * v, f.z * v, 1.4 + sobe * 8].map((n) => +n.toFixed(2)) });
      mao = null;
      ctx.som.efeito("pipoca");
    }
  }

  function atualizar(dt) {
    const c = cenario();
    if (!c?.definirModo) return;
    const eu = ctx.eu.pos, agora = performance.now();
    if (q.modo === 0) {
      // Encostar na bola conduz; o chute forte é no clique.
      const dx = bola.x - eu.x, dz = bola.z - eu.z, d = Math.hypot(dx, dz);
      if (d < 0.75 && bola.y < 1.2 && agora - ultimoToque > 160) {
        const f = d > 0.05 ? { x: dx / d, z: dz / d } : frente();
        const v = ctx.controles.correndo ? 6.5 : 4.2;
        chutar({ vx: f.x * v, vz: f.z * v, vy: 0 });
      }
      let gol = null;
      for (let resto = dt; resto > 1e-4 && gol === null; resto -= 1 / 120) gol = passoFutebol(bola, Math.min(resto, 1 / 120));
      if (gol !== null) {
        if (agora - golAvisado > 4000) {
          golAvisado = agora;
          ctx.enviar({ t: "gol", time: gol });
        }
        bola.vx = bola.vy = bola.vz = 0;
      }
      c.bolaFutebol.position.set(bola.x, bola.y, bola.z);
      c.bolaFutebol.rotation.x += bola.vz * dt / RAIO_BOLA.futebol;
      c.bolaFutebol.rotation.z -= bola.vx * dt / RAIO_BOLA.futebol;
    } else if (q.modo === 1) {
      bolas.forEach((b, i) => {
        const malha = c.bolasQueimada[i];
        malha.visible = true;
        if (b.dono) {
          const p = b.dono === ctx.eu.id ? null : ctx.pessoas.get(b.dono)?.avatar.grupo.position;
          if (p) malha.position.set(p.x + 0.4, 1.1, p.z);
          else {
            // A minha aparece na mão, em primeira pessoa.
            const cam = ctx.camera;
            malha.position.set(0.32, -0.28, -0.75).applyQuaternion(cam.quaternion).add(cam.position);
          }
          return;
        }
        for (let resto = dt; resto > 1e-4; resto -= 1 / 120) {
          passoQueimada(b, Math.min(resto, 1 / 120));
          const atingiu = b.quente && b.por !== ctx.eu.id && q.ativa && !queimado() && meuTime() !== undefined && q.times[b.por] !== meuTime()
            && Math.hypot(b.x - eu.x, b.z - eu.z) < 0.55 && b.y < 1.7;
          if (atingiu) {
            b.quente = false;
            b.vx *= -0.2;
            b.vz *= -0.2;
            ctx.enviar({ t: "queimado", por: b.por });
          }
        }
        malha.position.set(b.x, b.y, b.z);
        // Pegar: passar por cima de uma bola que já não está voando.
        if (mao === null && !b.quente && b.y < 0.8 && !queimado() && agora - ultimaPegada > 500 && Math.hypot(b.x - eu.x, b.z - eu.z) < 0.9) {
          ultimaPegada = agora;
          ctx.enviar({ t: "pegabola", i });
        }
      });
    } else if (q.ativa) {
      if (q.pegador === ctx.eu.id && agora - ultimaPegada > 400) {
        for (const [id, p] of ctx.pessoas) {
          const a = p.avatar;
          if (a.dados.area !== "quadra" || Math.hypot(a.grupo.position.x - eu.x, a.grupo.position.z - eu.z) > 1) continue;
          ultimaPegada = agora;
          ctx.enviar({ t: "pegar", alvo: id });
          break;
        }
      }
      const p = q.pegador === ctx.eu.id ? null : ctx.pessoas.get(q.pegador)?.avatar.grupo.position;
      c.coroa.visible = !!p;
      if (p) c.coroa.position.set(p.x, 2.35 + Math.sin(agora / 200) * 0.08, p.z);
      if (agora > fimPega && agora - pedidoFim > 1500) {
        pedidoFim = agora;
        ctx.enviar({ t: "fimpega" });
      }
      if (Math.floor((fimPega - agora) / 1000) !== Math.floor((fimPega - agora + dt * 1000) / 1000)) pintar();
    }
  }

  /** Onde o meu boneco pode estar durante a queimada: no próprio lado ou no banco. */
  function prender(pos) {
    if (!q.ativa || q.modo !== 1 || meuTime() === undefined) return;
    if (queimado()) {
      pos.z = C.z1 + 1.4;
      pos.x = THREE.MathUtils.clamp(pos.x, meuTime() ? 2 : -12, meuTime() ? 12 : -2);
    } else pos.x = meuTime() ? Math.max(0.4, pos.x) : Math.min(-0.4, pos.x);
  }

  return {
    agir,
    atualizar,
    prender,
    pintar,
    get estado() { return q; },
    get bola() { return bola; },
    get bolas() { return bolas; },
    get mao() { return mao; },
    /** Estado completo do servidor. `evento` conta o que acabou de acontecer. */
    receber({ q: novo, evento, texto }) {
      const antes = q;
      q = novo;
      fimPega = performance.now() + q.resta;
      // As bolas só recomeçam quando o servidor as reposiciona.
      if (evento === "entrada" || evento === "modo" || evento === "inicio" || evento === "gol") {
        const b = q.bola;
        bola = bolaEm(b?.[0] ?? CENTRO.x, b?.[1] ?? CENTRO.z);
        if (b?.length === 6) Object.assign(bola, { y: b[2], vx: b[3], vz: b[4], vy: b[5] });
      }
      if (evento === "entrada" || evento === "modo" || evento === "inicio") {
        bolas = [-5, -1, 3].map((z, i) => ({ ...bolaEm(i === 1 ? 0 : (i - 1) * 3, z, RAIO_BOLA.queimada), dono: q.donos?.[i] ?? null, quente: false, por: null }));
        mao = null;
      }
      bolas.forEach((b, i) => (b.dono = q.donos?.[i] ?? null));
      const i = bolas.findIndex((b) => b.dono === ctx.eu.id);
      mao = i < 0 ? null : i;
      if (na()) {
        if (texto) ctx.avisar(texto.replaceAll(`{${ctx.eu.id}}`, "você").replace(/\{([0-9a-z-]+)\}/gi, (_, id) => ctx.nomeDe(id) ?? "alguém"), 6000);
        if (evento === "inicio" && q.posicoes?.[ctx.eu.id]) ctx.teleportar(q.posicoes[ctx.eu.id], meuTime() === undefined ? 0 : meuTime() ? Math.PI / 2 : -Math.PI / 2);
        if (evento === "queimado" && !antes.fora.includes(ctx.eu.id) && q.fora.includes(ctx.eu.id)) {
          ctx.teleportar([meuTime() ? 6 : -6, C.z1 + 1.4], 0);
          mao = null;
        }
        if (["inicio", "gol", "fim"].includes(evento)) ctx.som.efeito(evento === "gol" ? "buzina" : "comecou");
        if (evento === "pego" && q.pegador === ctx.eu.id) ctx.som.efeito("saiu");
      }
      pintar();
    },
    /** Outra pessoa mexeu na bola de futebol. */
    mover({ b }) {
      Object.assign(bola, { x: b[0], z: b[1], y: b[2], vx: b[3], vz: b[4], vy: b[5] });
      ultimoToque = performance.now();
    },
    arremesso({ id, i, b }) {
      const alvo = bolas[i];
      if (!alvo) return;
      Object.assign(alvo, { x: b[0], z: b[1], y: b[2], vx: b[3], vz: b[4], vy: b[5], dono: null, quente: true, por: id });
      if (q.donos) q.donos[i] = null;
    },
    duracao: DURACAO_PEGA,
  };
}
