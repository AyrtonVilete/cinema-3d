// Turbo Pipoca no navegador: monta a pista, dirige o próprio kart e mostra os dos outros.
import * as THREE from "three";
import { VOLTAS, alturaDoPulo, bater, dirigir, largada, largar, novoKart, progresso, tracado, vacuo } from "./kart.js";
import { criarKart, soltarKart } from "./kartmodelo.js";
import { criarItens } from "./kartitens.js";
import { ajustes, arquibancadas, asfaltar, criarVisual } from "./kartvisual.js";
import { letreiro } from "./cenarios/lugar.js";
import { etiqueta } from "./texturas.js";

const $ = (id) => document.getElementById(id);
const tempoTexto = (s) => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, "0").replace(".", ",")}`;
const mat = (color, extra) => new THREE.MeshStandardMaterial({ color, roughness: 0.8, ...extra });

/** Faixa que acompanha a pista, entre os afastamentos `de` e `ate` do centro. */
function faixa(lista, de, ate, y, cores) {
  const pos = [], cor = [];
  const ponto = (i, d) => [lista[i].x - lista[i].tz * d, y, lista[i].z + lista[i].tx * d];
  for (let i = 0; i < lista.length; i++) {
    const j = (i + 1) % lista.length;
    const c = new THREE.Color(cores[i % cores.length]);
    for (const v of [ponto(i, de), ponto(i, ate), ponto(j, de), ponto(j, de), ponto(i, ate), ponto(j, ate)]) {
      pos.push(...v);
      cor.push(c.r, c.g, c.b);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(cor, 3));
  g.computeVertexNormals();
  return new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }));
}

function montarPista(n, { chuva, nivel, relogio }) {
  const { lista, largura, cores, cenario, turbos, borda } = tracado(n);
  const quantos = lista.length;
  const g = new THREE.Group();
  const chao = new THREE.Mesh(new THREE.PlaneGeometry(borda.x1 - borda.x0 + 1400, borda.z1 - borda.z0 + 1400), mat(cores.chao, { roughness: 1 }));
  chao.rotation.x = -Math.PI / 2;
  chao.receiveShadow = true;
  chao.position.set((borda.x0 + borda.x1) / 2, -0.06, (borda.z0 + borda.z1) / 2);
  g.add(chao);
  const meia = largura / 2;
  const asfalto = faixa(lista, -meia, meia, 0, [cores.asfalto]);
  asfaltar(asfalto, cores.asfalto, chuva);
  g.add(asfalto);
  g.add(faixa(lista, meia, meia + 0.8, 0.012, ["#e2373f", "#f4f1e6"]));
  g.add(faixa(lista, -meia - 0.8, -meia, 0.012, ["#e2373f", "#f4f1e6"]));

  const geoSeta = new THREE.ConeGeometry(1.3, 2, 3);
  const amarelo = new THREE.MeshBasicMaterial({ color: "#ffd02c" });
  for (const f of turbos) {
    const a = lista[Math.floor(f * quantos)];
    for (const d of [-1.8, 0, 1.8]) {
      const s = new THREE.Mesh(geoSeta, amarelo);
      s.position.set(a.x + a.tx * d, 0.03, a.z + a.tz * d);
      s.rotation.set(Math.PI / 2, 0, -Math.atan2(a.tx, a.tz));
      s.scale.set(1.5, 0.7, 0.02);
      g.add(s);
    }
  }

  // Muretas e cenário em volta, sempre fora do alcance dos karts.
  const instancias = (geo, material, lugares) => {
    const m = new THREE.InstancedMesh(geo, material, lugares.length);
    const obj = new THREE.Object3D();
    lugares.forEach(([x, y, z, e = 1, giro = 0], i) => {
      obj.position.set(x, y, z);
      obj.scale.setScalar(e);
      obj.rotation.set(0, giro, 0);
      obj.updateMatrix();
      m.setMatrixAt(i, obj.matrix);
    });
    g.add(m);
    return m;
  };
  const muro = meia + 5.2;
  // A pista passa perto dela mesma em alguns pontos: nada de mureta no meio do asfalto.
  const celulas = new Map();
  for (const a of lista) {
    const chave = `${Math.round(a.x / 30)},${Math.round(a.z / 30)}`;
    (celulas.get(chave) ?? celulas.set(chave, []).get(chave)).push(a);
  }
  const longe = (x, z, raio) => {
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        for (const a of celulas.get(`${Math.round(x / 30) + i},${Math.round(z / 30) + j}`) ?? []) if ((a.x - x) ** 2 + (a.z - z) ** 2 < raio * raio) return false;
      }
    }
    return true;
  };
  const beira = [];
  for (let i = 0; i < quantos; i += 2) {
    for (const l of [-1, 1]) {
      const a = lista[i];
      const [x, z] = [a.x - a.tz * muro * l, a.z + a.tx * muro * l];
      if (longe(x, z, meia + 2)) beira.push([x, 0.45, z, 1, Math.atan2(a.tx, a.tz)]);
    }
  }
  // Mureta pintada em trechos, como nos autódromos.
  const mureta = instancias(new THREE.BoxGeometry(0.5, 0.9, 6), mat("#ffffff"), beira);
  const tintas = [cores.enfeite, "#f4f1e6", "#2f81f7", "#e2373f"].map((c) => new THREE.Color(c));
  beira.forEach((_, i) => mureta.setColorAt(i, tintas[Math.floor(i / 14) % tintas.length]));

  const torcida = arquibancadas(lista, muro, longe, nivel.torcida, cores.enfeite, relogio);
  g.add(torcida.grupo);
  g.userData.torcedores = torcida.quantos;

  // Placas de distância antes da linha, para dar noção de velocidade.
  let semente = n * 97 + 13;
  const sorte = () => (semente = (semente * 16807) % 2147483647) / 2147483647;
  const lugares = [];
  for (let i = 0; i < quantos; i += 3) {
    for (const l of [-1, 1]) {
      const a = lista[i];
      const d = (muro + 5 + sorte() * sorte() * 55) * l;
      const [x, z] = [a.x - a.tz * d, a.z + a.tx * d];
      if (sorte() < 0.55 && longe(x, z, muro + 3) && !torcida.ocupa(x, z)) lugares.push([x, z, 0.8 + sorte() * 1.1, sorte() * 6]);
    }
  }
  const em = (y) => lugares.map(([x, z, e, giro]) => [x, y * e, z, e, giro]);
  if (cenario === "pinheiros") {
    instancias(new THREE.CylinderGeometry(0.4, 0.5, 2, 8), mat("#5a3b22"), em(1));
    instancias(new THREE.ConeGeometry(2.2, 5, 9), mat(cores.enfeite), em(4.2));
  } else if (cenario === "predios") {
    instancias(new THREE.BoxGeometry(4, 12, 4), mat("#23264a", { emissive: "#12143a" }), em(6));
    instancias(new THREE.BoxGeometry(4.2, 0.4, 4.2), new THREE.MeshBasicMaterial({ color: cores.enfeite }), em(12));
    instancias(new THREE.BoxGeometry(4.1, 0.25, 4.1), new THREE.MeshBasicMaterial({ color: "#4dc3ff" }), em(7));
  } else if (cenario === "rochas") {
    instancias(new THREE.DodecahedronGeometry(3), mat(cores.enfeite, { flatShading: true }), em(1.6));
    instancias(new THREE.CylinderGeometry(0.5, 0.5, 4, 10), mat("#3f7a3a"), lugares.filter((_, i) => i % 4 === 0).map(([x, z, e]) => [x + 4, 2 * e, z, e]).filter(([x, , z]) => longe(x, z, muro + 1)));
  } else if (cenario === "arvores") {
    instancias(new THREE.CylinderGeometry(0.35, 0.5, 3, 7), mat("#5a3b22"), em(1.5));
    instancias(new THREE.IcosahedronGeometry(2.6, 0), mat("#2f7a34", { flatShading: true }), em(4.6));
  } else {
    instancias(new THREE.CylinderGeometry(0.15, 0.2, 2.6, 6), mat("#4f8a2f"), lugares.flatMap(([x, z]) => [[x, 1.3, z], [x + 1, 1.3, z + 0.6], [x - 0.6, 1.3, z + 1.1]]));
    instancias(new THREE.SphereGeometry(0.34, 8, 6), mat(cores.enfeite), lugares.flatMap(([x, z]) => [[x, 2.6, z], [x + 1, 2.6, z + 0.6], [x - 0.6, 2.6, z + 1.1]]));
  }

  // Pórtico da largada.
  const a = lista[0];
  const portico = new THREE.Group();
  portico.position.set(a.x, 0, a.z);
  portico.rotation.y = Math.atan2(a.tx, a.tz);
  for (const x of [-meia - 1.4, meia + 1.4]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6, 0.6), mat("#c79a4b", { metalness: 0.5, roughness: 0.3 }));
    p.position.set(x, 3, 0);
    portico.add(p);
  }
  const placa = new THREE.Mesh(new THREE.PlaneGeometry(largura + 3, 2), new THREE.MeshBasicMaterial({
    map: letreiro(tracado(n).nome, { cor: "#ffd02c", largura: 1024, altura: 160 }), side: THREE.FrontSide, toneMapped: false,
  }));
  placa.position.set(0, 5.6, 0);
  placa.rotation.y = Math.PI;
  portico.add(placa);
  for (let i = 0; i < Math.floor(largura); i++) {
    for (let j = 0; j < 2; j++) {
      const q = new THREE.Mesh(new THREE.PlaneGeometry(1, 0.8), new THREE.MeshBasicMaterial({ color: (i + j) % 2 ? "#111111" : "#f4f1e6" }));
      q.rotation.x = -Math.PI / 2;
      q.position.set(-meia + i + 0.5, 0.02, j * 0.8 - 0.4);
      portico.add(q);
    }
  }
  g.add(portico);

  return g;
}

/** `ctx`: eu, cena, camera, controles, som, avisar, enviar, nomeDe, corDe, carroDe e aoMudar. */
export function criarCorrida(ctx) {
  let atual = null; // corrida em andamento, ou nulo
  const mini = $("kart-mapa").getContext("2d");

  function criarCorredor(id, pista, vaga) {
    const modelo = criarKart(ctx.carroDe(id), ctx.corDe(id));
    const l = largada(pista, vaga);
    modelo.position.set(l.x, 0, l.z);
    modelo.rotation.y = l.ang;
    if (id !== ctx.eu.id) {
      const nome = new THREE.Sprite(new THREE.SpriteMaterial({ map: etiqueta(ctx.nomeDe(id) ?? "?", { cor: ctx.corDe(id) }), depthWrite: false, toneMapped: false }));
      const { width, height } = nome.material.map.image;
      nome.scale.set((0.55 * width) / height, 0.55, 1);
      nome.position.y = 2.3;
      modelo.add(nome);
    }
    atual.grupo.add(modelo);
    return { id, modelo, alvo: { x: l.x, z: l.z, ang: l.ang }, prog: -20, chegou: null };
  }

  function encerrar() {
    if (!atual) return;
    atual.visual.fim();
    for (const c of atual.corredores.values()) soltarKart(c.modelo);
    atual.grupo.traverse((o) => {
      o.geometry?.dispose();
      for (const m of [o.material].flat().filter(Boolean)) {
        m.map?.dispose();
        m.dispose();
      }
    });
    ctx.cena.remove(atual.grupo);
    ctx.cena.background = atual.fundo;
    ctx.camera.far = 160;
    ctx.camera.fov = ctx.camera.aspect < 1 ? 82 : 68;
    ctx.camera.updateProjectionMatrix();
    atual = null;
    $("kart-hud").hidden = true;
    document.body.classList.remove("correndo");
    ctx.aoMudar();
  }

  function iniciar({ pista, corredores, espera, clima = 0 }) {
    encerrar();
    const vaga = corredores.findIndex((c) => c === ctx.eu.id);
    if (vaga < 0) return;
    const nivel = ajustes(ctx.grafico(), ctx.controles.toque), relogio = { value: 0 };
    const grupo = montarPista(pista, { chuva: !!clima, nivel, relogio });
    atual = { pista, grupo, kart: novoKart(pista, vaga), corredores: new Map(), largaEm: performance.now() + espera, tempo: 0, enviado: 0, volta: 0, fundo: ctx.cena.background, fim: null, olhar: null, aperto: null, largou: false, batendo: new Set() };
    ctx.cena.add(grupo);
    ctx.cena.background = new THREE.Color(tracado(pista).cores.ceu);
    ctx.camera.far = 900;
    ctx.camera.updateProjectionMatrix();
    atual.clima = clima;
    atual.kart.molhado = !!clima;
    atual.visual = criarVisual({ render: ctx.render, cena: ctx.cena, camera: ctx.camera, grupo, pista: tracado(pista), numero: pista, chuva: !!clima, nivel, relogio });
    corredores.forEach((id, i) => atual.corredores.set(id, criarCorredor(id, pista, i)));
    atual.itens = criarItens({ corrida: atual, eu: ctx.eu.id, enviar: ctx.enviar, som: ctx.som, avisar: ctx.avisar, nomeDe: ctx.nomeDe });
    $("kart-hud").hidden = false;
    $("kart-final").hidden = true;
    document.body.classList.add("correndo");
    ctx.controles.soltar();
    ctx.aoMudar();
  }

  function entrada() {
    const t = (...c) => (c.some((k) => ctx.controles.teclas.has(k)) ? 1 : 0);
    let acel = t("KeyW", "ArrowUp") - t("KeyS", "ArrowDown");
    let giro = t("KeyD", "ArrowRight") - t("KeyA", "ArrowLeft") + ctx.controles.eixo.x;
    // No toque o kart acelera sozinho; puxar o controle para baixo freia.
    if (ctx.controles.toque) acel = ctx.controles.eixo.y > 0.5 ? -1 : 1;
    return { acel, giro: THREE.MathUtils.clamp(giro, -1, 1), derrapa: t("Space", "ShiftLeft", "ShiftRight") || atual.tocando };
  }
  $("kart-item").addEventListener("pointerdown", (e) => {
    e.preventDefault();
    atual?.itens.usar();
  });
  const derrapar = $("b-derrapar");
  derrapar.addEventListener("pointerdown", () => atual && (atual.tocando = true));
  for (const tipo of ["pointerup", "pointercancel", "pointerleave"]) derrapar.addEventListener(tipo, () => atual && (atual.tocando = false));

  function desenharMapa() {
    const { lista, borda } = tracado(atual.pista);
    const escala = Math.min(164 / (borda.x1 - borda.x0), 124 / (borda.z1 - borda.z0));
    const px = (x) => 90 + (x - (borda.x0 + borda.x1) / 2) * escala;
    const pz = (z) => 70 + (z - (borda.z0 + borda.z1) / 2) * escala;
    mini.clearRect(0, 0, 180, 140);
    mini.strokeStyle = "rgba(255,255,255,.75)";
    mini.lineWidth = 4;
    mini.beginPath();
    for (const p of lista) mini.lineTo(px(p.x), pz(p.z));
    mini.closePath();
    mini.stroke();
    for (const c of atual.corredores.values()) {
      mini.fillStyle = ctx.corDe(c.id);
      mini.beginPath();
      mini.arc(px(c.modelo.position.x), pz(c.modelo.position.z), c.id === ctx.eu.id ? 6 : 4.5, 0, 7);
      mini.fill();
    }
  }

  function quadro(dt) {
    const k = atual.kart;
    const falta = (atual.largaEm - performance.now()) / 1000;
    const terminei = atual.corredores.get(ctx.eu.id)?.chegou != null;
    const e = entrada();
    // Desde quando o acelerador está apertado antes da largada. No toque, vale o botão Derrapar.
    if (falta > 0) atual.aperto = (ctx.controles.toque ? e.derrapa : e.acel > 0) ? atual.aperto ?? falta : null;
    else if (!atual.largou) {
      atual.largou = true;
      const saida = largar(k, atual.aperto);
      if (saida === "turbo") ctx.som.efeito("entrou");
      if (saida) ctx.avisar(saida === "turbo" ? "Largada turbinada!" : "Acelerou cedo demais: o kart patinou.", 1800);
    }
    if (falta <= 0) {
      atual.tempo = -falta;
      // Passos curtos: a direção é a mesma em qualquer monitor.
      const partes = Math.max(1, Math.ceil(dt / (1 / 90)));
      for (let i = 0; i < partes; i++) dirigir(k, terminei ? { acel: 0, giro: 0 } : e, atual.pista, dt / partes);
      atual.itens.quadro(dt, atual.tempo);
    }
    // O pião aparece também para os outros.
    const angulo = k.ang + k.rodando * 12.6;
    $("kart-contagem").textContent = falta > 0 ? Math.ceil(Math.min(3, falta)) : falta > -1 ? "JÁ!" : "";
    if (k.volta > atual.volta) {
      atual.volta = k.volta;
      ctx.enviar({ t: "volta", n: k.volta });
      if (k.volta > 1 && k.volta <= VOLTAS) ctx.som.efeito("entrou");
    }
    const agora = performance.now();
    if (agora - atual.enviado > 80 && !terminei) {
      atual.enviado = agora;
      ctx.enviar({ t: "kart", p: [+k.x.toFixed(2), +k.z.toFixed(2)], a: +angulo.toFixed(2), g: progresso(k), y: +alturaDoPulo(k).toFixed(2) });
    }

    for (const c of atual.corredores.values()) {
      const m = c.modelo;
      const antes = [m.position.x, m.position.z];
      if (c.id === ctx.eu.id) {
        m.position.set(k.x, alturaDoPulo(k), k.z);
        m.rotation.y = angulo;
        c.prog = progresso(k);
      } else {
        const s = 1 - Math.exp(-12 * dt);
        m.position.x += (c.alvo.x - m.position.x) * s;
        m.position.z += (c.alvo.z - m.position.z) * s;
        m.position.y += ((c.alvo.y ?? 0) - m.position.y) * Math.min(1, dt * 25);
        m.rotation.y += Math.atan2(Math.sin(c.alvo.ang - m.rotation.y), Math.cos(c.alvo.ang - m.rotation.y)) * s;
      }
      const andou = Math.hypot(m.position.x - antes[0], m.position.z - antes[1]);
      for (const r of m.userData.rodas) r.rotation.x += andou / 0.3;
      if (c.id === ctx.eu.id) for (const f of m.userData.frente) f.rotation.y = -e.giro * 0.4;
    }

    atual.visual.quadro(dt, {
      tempo: atual.tempo,
      foco: atual.corredores.get(ctx.eu.id).modelo.position,
      carros: [...atual.corredores.values()].map((c) => ({ modelo: c.modelo, freando: c.id === ctx.eu.id ? e.acel < 0 && k.vel > 2 : undefined })),
    });

    // Batidas e vácuo: cada um calcula só o próprio kart.
    const outros = [...atual.corredores.values()].filter((c) => c.id !== ctx.eu.id);
    for (const c of outros) {
      const tocando = bater(k, c.modelo.position, !atual.batendo.has(c.id));
      if (tocando && !atual.batendo.has(c.id)) ctx.som.efeito("pipoca");
      atual.batendo[tocando ? "add" : "delete"](c.id);
    }
    if (falta <= 0 && !terminei && vacuo(k, outros.map((c) => c.modelo.position), dt)) ctx.som.efeito("entrou");

    const ordem = [...atual.corredores.values()].sort((a, b) => (a.chegou ?? 99) - (b.chegou ?? 99) || b.prog - a.prog);
    const meu = ordem.findIndex((c) => c.id === ctx.eu.id) + 1;
    $("kart-posicao").textContent = `${meu}º de ${ordem.length}`;
    $("kart-volta").textContent = `Volta ${THREE.MathUtils.clamp(k.volta, 1, VOLTAS)}/${VOLTAS}`;
    if (!terminei) $("kart-tempo").textContent = tempoTexto(atual.tempo);
    $("kart-vel").textContent = `${Math.round(Math.abs(k.vel) * 3.6)} km/h${k.turbo > 0 ? " · TURBO" : k.carga > 1.6 ? " · derrapagem máxima" : k.carga > 0.7 ? " · derrapagem" : k.vacuo > 0.2 ? " · vácuo" : ""}`;
    desenharMapa();

    // Câmera atrás do kart; o campo de visão abre no turbo.
    const cam = ctx.camera;
    const [fx, fz] = [Math.sin(k.rumo), Math.cos(k.rumo)];
    const lugar = new THREE.Vector3(k.x - fx * 5.1, 2.5, k.z - fz * 5.1);
    const alvo = new THREE.Vector3(k.x + fx * 4, 0.9, k.z + fz * 4);
    if (!atual.olhar) {
      cam.position.copy(lugar);
      atual.olhar = alvo.clone();
    }
    const s = 1 - Math.exp(-10 * dt);
    cam.position.lerp(lugar, s);
    atual.olhar.lerp(alvo, s);
    cam.lookAt(atual.olhar);
    const fov = (cam.aspect < 1 ? 84 : 68) + (k.turbo > 0 ? 12 : 0);
    if (Math.abs(cam.fov - fov) > 0.1) {
      cam.fov += (fov - cam.fov) * s;
      cam.updateProjectionMatrix();
    }
  }

  return {
    iniciar,
    encerrar,
    quadro,
    desenhar: () => atual.visual.desenhar(),
    get ativa() { return !!atual; },
    get atual() { return atual; },
    usarItem: () => performance.now() >= (atual?.largaEm ?? Infinity) && atual.itens.usar(),
    item: (m) => atual?.itens.chegou(m),
    acertou: (m) => atual?.itens.acertou(m),
    mover({ id, p, a, g, y = 0 }) {
      const c = atual?.corredores.get(id);
      if (c) Object.assign(c, { alvo: { x: p[0], z: p[1], ang: a, y }, prog: g });
    },
    chegou({ id, pos, tempo }) {
      const c = atual?.corredores.get(id);
      if (!c) return;
      c.chegou = pos;
      if (id === ctx.eu.id) {
        $("kart-tempo").textContent = tempoTexto(tempo);
        $("kart-final").hidden = false;
        $("kart-final").textContent = `Você chegou em ${pos}º! ${tempoTexto(tempo)}`;
        ctx.som.efeito("comecou");
      } else ctx.avisar(`${ctx.nomeDe(id) ?? "Alguém"} chegou em ${pos}º.`);
    },
    /** Alguém largou a corrida ou saiu da sala. */
    remover(id) {
      const c = atual?.corredores.get(id);
      if (!c) return;
      soltarKart(c.modelo);
      atual.corredores.delete(id);
    },
    tempoTexto,
  };
}
