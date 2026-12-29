// Paintball no navegador: munição, disparo e o voo das bolinhas (gravidade, arrasto e impacto).
// Quem atira calcula os próprios acertos e o servidor confere.
import * as THREE from "three";
import { ARMAS } from "./armas.js";
import { CAMPO, MAPAS, TIMES } from "./lugares.js";

const $ = (id) => document.getElementById(id);
const PASSO = 1 / 120; // passos curtos, para a bolinha rápida não atravessar nada

/** `ctx`: cena, camera, mundo, eu, controles, som, enviar, alvos(time) → avatares adversários. */
export function criarPaintball(ctx) {
  let arma = 0;
  let municao = ARMAS.map((a) => a.pente);
  let recarregando = 0, espera = 0, apertado = false, disparou = false, mirando = false;
  const bolas = [];
  const gotas = [];
  const geoBola = new THREE.SphereGeometry(1, 10, 8);
  const materiais = TIMES.map((t) => new THREE.MeshBasicMaterial({ color: t.cor }));
  const frente = new THREE.Vector3(0, 0, 1);

  // ---------- painel ----------

  ARMAS.forEach((a, i) => {
    const b = document.createElement("button");
    b.type = "button";
    b.append(Object.assign(document.createElement("kbd"), { textContent: i + 1 }), a.nome);
    b.onclick = () => escolher(i);
    $("armas-lista").append(b);
  });

  function pintar() {
    [...$("armas-lista").children].forEach((b, i) => b.setAttribute("aria-pressed", String(i === arma)));
    $("municao").textContent = recarregando > 0 ? "Recarregando…" : `${municao[arma]} / ${ARMAS[arma].pente}`;
  }

  function escolher(i) {
    if (!ARMAS[i] || i === arma) return;
    arma = i;
    recarregando = 0;
    espera = Math.max(espera, 0.5); // tempo de sacar
    mirando = false;
    pintar();
  }

  function recarregar() {
    if (recarregando > 0 || municao[arma] === ARMAS[arma].pente) return;
    recarregando = ARMAS[arma].recarga;
    mirando = false;
    pintar();
  }

  // ---------- disparo ----------

  function disparar() {
    const a = ARMAS[arma];
    if (espera > 0 || recarregando > 0) return;
    if (!municao[arma]) return recarregar();
    municao[arma]--;
    espera = a.cadencia;
    const { camera, eu, controles } = ctx;
    const origem = camera.position.clone();
    // Andando espalha mais; agachado, menos; mirando com a luneta, quase nada.
    const andando = controles.direcao();
    const desvio = a.desvio * (andando.x || andando.z ? 1.8 : 1) * (eu.ag === 1 ? 0.55 : 1) * (a.zoom && !mirando ? 25 : 1);
    const direcoes = Array.from({ length: a.balas }, () => {
      const r = desvio * Math.sqrt(Math.random()), g = Math.random() * Math.PI * 2;
      return new THREE.Vector3(Math.cos(g) * r, Math.sin(g) * r, -1).normalize().applyQuaternion(camera.quaternion);
    });
    // A bolinha parte do olho, para acertar onde se mira, mas é desenhada saindo do cano.
    const cano = new THREE.Vector3(mirando ? 0 : 0.22, -0.18, -0.7).applyQuaternion(camera.quaternion);
    for (const d of direcoes) lancar(origem, d, arma, eu.time, true, cano);
    ctx.enviar({ t: "tiro", arma, o: origem.toArray(), ds: direcoes.map((d) => d.toArray()) });
    controles.pitch = Math.min(1.35, controles.pitch + a.coice);
    ctx.som.efeito("pipoca");
    if (!municao[arma]) recarregar();
    pintar();
  }

  function lancar(origem, direcao, qual, time, minha, desvioVisual = null) {
    const a = ARMAS[qual];
    const m = new THREE.Mesh(geoBola, materiais[time]);
    m.position.copy(origem).add(desvioVisual ?? new THREE.Vector3());
    ctx.cena.add(m);
    bolas.push({ m, a, time, minha, p: origem.clone(), v: direcao.clone().multiplyScalar(a.vel), desvio: desvioVisual, idade: 0 });
  }

  // ---------- impacto ----------

  const limites = () => ctx.mundo.tema.limites;

  /** Primeiro choque no trecho p → q: fração do caminho e para onde a superfície aponta. */
  function choque(p, q) {
    let melhor = null;
    const marcar = (f, normal, quem = null) => {
      if (f >= 0 && f <= 1 && (!melhor || f < melhor.f)) melhor = { f, normal, quem };
    };
    if (q.y <= 0) marcar(p.y / (p.y - q.y || 1), new THREE.Vector3(0, 1, 0));
    const { x0, x1, z0, z1 } = limites();
    for (const [eixo, limite, sinal] of [["x", x0, 1], ["x", x1, -1], ["z", z0, 1], ["z", z1, -1]]) {
      if ((q[eixo] - limite) * sinal > 0) continue;
      const f = (p[eixo] - limite) / (p[eixo] - q[eixo] || 1);
      if (p.y + (q.y - p.y) * f < 3) marcar(f, new THREE.Vector3(eixo === "x" ? sinal : 0, 0, eixo === "z" ? sinal : 0));
    }
    for (const [x, z, l, prof, h] of ctx.mundo.cenario?.mapa?.barricadas ?? MAPAS[0].barricadas) {
      let de = 0, ate = 1, face = null;
      for (const [eixo, min, max] of [["x", x - l / 2, x + l / 2], ["y", 0, h], ["z", z - prof / 2, z + prof / 2]]) {
        const rumo = q[eixo] - p[eixo];
        if (Math.abs(rumo) < 1e-9) {
          if (p[eixo] < min || p[eixo] > max) de = 2;
          continue;
        }
        const t1 = (min - p[eixo]) / rumo, t2 = (max - p[eixo]) / rumo;
        if (Math.min(t1, t2) > de) {
          de = Math.min(t1, t2);
          face = new THREE.Vector3();
          face[eixo] = -Math.sign(rumo);
        }
        ate = Math.min(ate, Math.max(t1, t2));
      }
      if (face && de <= ate) marcar(de, face);
    }
    return melhor;
  }

  /** Alturas do corpo de quem está de pé, agachado ou deslizando: [centro, raio]. */
  const CORPO = [[[0.5, 0.36], [0.92, 0.3], [1.33, 0.27]], [[0.4, 0.38], [0.85, 0.3]], [[0.25, 0.4], [0.58, 0.3]]];
  const esfera = new THREE.Sphere(), raio = new THREE.Ray(), ponto = new THREE.Vector3();

  function corpoAtingido(p, q, time) {
    const trecho = q.clone().sub(p);
    const tamanho = trecho.length();
    raio.set(p, trecho.divideScalar(tamanho || 1));
    let melhor = null;
    for (const av of ctx.alvos(time)) {
      const base = av.grupo.position;
      for (const [y, r] of CORPO[av.dados.ag ?? 0] ?? CORPO[0]) {
        esfera.center.set(base.x, base.y + (av.sobe ?? 0) + y, base.z);
        esfera.radius = r;
        if (!raio.intersectSphere(esfera, ponto)) continue;
        const f = ponto.distanceTo(p) / (tamanho || 1);
        if (f <= 1 && (!melhor || f < melhor.f)) melhor = { f, av };
      }
    }
    return melhor;
  }

  function respingar(p, normal, time, n) {
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geoBola, materiais[time]);
      m.position.copy(p);
      m.scale.setScalar(0.015 + Math.random() * 0.025);
      const v = new THREE.Vector3(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5)
        .multiplyScalar(4).addScaledVector(normal, 1.5 + Math.random() * 2);
      ctx.cena.add(m);
      gotas.push({ m, v, vida: 0.35 + Math.random() * 0.25 });
    }
  }

  /** Estoura a bolinha em `p`; o lançador espirra em volta. */
  function estourar(b, p, normal, av) {
    const { a } = b;
    respingar(p, normal, b.time, a.raio ? 36 : 7);
    if (!av) ctx.mundo.cenario?.mancha?.(p, normal, b.time, a.raio ? 1.4 : a.tamanho * 4.5);
    if (a.raio) {
      // Manchas espalhadas pelo chão em volta.
      for (let i = 0; i < 7; i++) {
        const g = (i / 7) * Math.PI * 2, r = a.raio * (0.4 + Math.random() * 0.45);
        ctx.mundo.cenario?.mancha?.(new THREE.Vector3(p.x + Math.cos(g) * r, 0, p.z + Math.sin(g) * r), new THREE.Vector3(0, 1, 0), b.time, 0.45);
      }
    }
    if (!b.minha) return;
    const atingidos = new Set(av ? [av] : []);
    if (a.raio) {
      const de = p.clone().addScaledVector(normal, 0.15);
      for (const outro of ctx.alvos(b.time)) {
        const meio = outro.grupo.position.clone().setY(outro.grupo.position.y + 0.6);
        // Barricada entre o estouro e a pessoa protege.
        if (meio.distanceTo(p) <= a.raio && !choque(de, meio)) atingidos.add(outro);
      }
    }
    for (const alvo of atingidos) ctx.enviar({ t: "acerto", alvo: alvo.dados.id, p: p.toArray() });
  }

  const novo = new THREE.Vector3();

  function voar(dt) {
    for (let i = bolas.length - 1; i >= 0; i--) {
      const b = bolas[i];
      let fim = false;
      for (let resta = dt; resta > 0 && !fim; resta -= PASSO) {
        const h = Math.min(PASSO, resta);
        b.v.y -= b.a.gravidade * h;
        b.v.multiplyScalar(1 - b.a.arrasto * h);
        novo.copy(b.p).addScaledVector(b.v, h);
        const parede = choque(b.p, novo);
        const gente = corpoAtingido(b.p, novo, b.time);
        const corpo = gente && (!parede || gente.f < parede.f);
        if (corpo || parede) {
          const f = corpo ? gente.f : parede.f;
          const p = b.p.clone().lerp(novo, f);
          estourar(b, p, corpo ? b.v.clone().normalize().negate() : parede.normal, corpo ? gente.av : null);
          fim = true;
        } else b.p.copy(novo);
        b.idade += h;
        if (b.idade > 4) fim = true;
      }
      if (fim) {
        ctx.cena.remove(b.m);
        bolas.splice(i, 1);
        continue;
      }
      b.m.position.copy(b.p);
      if (b.desvio) b.m.position.addScaledVector(b.desvio, Math.max(0, 1 - b.idade * 7));
      // Esticada na direção do voo, como um risco de tinta.
      const r = b.a.tamanho;
      b.m.quaternion.setFromUnitVectors(frente, novo.copy(b.v).normalize());
      b.m.scale.set(r, r, r * (b.a.raio ? 1 : 1 + b.v.length() * 0.05));
    }
    for (let i = gotas.length - 1; i >= 0; i--) {
      const g = gotas[i];
      g.v.y -= 12 * dt;
      g.m.position.addScaledVector(g.v, dt);
      if ((g.vida -= dt) > 0 && g.m.position.y > 0) continue;
      ctx.cena.remove(g.m);
      gotas.splice(i, 1);
    }
  }

  return {
    get arma() { return arma; },
    get municao() { return municao[arma]; },
    get mirando() { return mirando; },
    escolher,
    recarregar,
    gatilho(v) {
      apertado = v;
      if (!v) disparou = false;
      else if (!disparou) {
        disparou = true;
        disparar();
      }
    },
    mirar(v) {
      mirando = v && !!ARMAS[arma].zoom && recarregando <= 0;
    },
    /** Começo de partida: pentes cheios. */
    reabastecer() {
      municao = ARMAS.map((a) => a.pente);
      recarregando = espera = 0;
      pintar();
    },
    soltar() {
      apertado = disparou = mirando = false;
    },
    /** Disparo de outra pessoa: só o desenho. */
    tiroDe({ o, ds, arma: qual, time }) {
      for (const d of ds) lancar(new THREE.Vector3(...o), new THREE.Vector3(...d), qual, time, false);
    },
    atualizar(dt, podeAtirar) {
      espera = Math.max(0, espera - dt);
      if (recarregando > 0 && (recarregando -= dt) <= 0) {
        municao[arma] = ARMAS[arma].pente;
        pintar();
      }
      if (apertado && ARMAS[arma].auto && podeAtirar) disparar();
      voar(Math.min(dt, 0.05));
    },
    pintar,
  };
}
