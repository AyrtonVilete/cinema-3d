// Itens da corrida: caixas espalhadas pela pista, sorteio e efeitos.
// Cada navegador decide só se o PRÓPRIO kart foi atingido e avisa os outros.
import * as THREE from "three";
import { rotulo } from "./teclas.js";
import { pesosDosItens, tracado } from "./kart.js";

export const ITENS = {
  turbo: { nome: "Turbo", icone: "⚡" },
  foguete: { nome: "Foguete de pipoca", icone: "🚀" },
  manteiga: { nome: "Poça de manteiga", icone: "🧈" },
  bolha: { nome: "Bolha protetora", icone: "🫧" },
};
const PASSO = 3, VEL_FOGUETE = 80;

function texturaCaixa() {
  const c = Object.assign(document.createElement("canvas"), { width: 128, height: 128 });
  const g = c.getContext("2d");
  g.fillStyle = "#ffb627";
  g.fillRect(0, 0, 128, 128);
  g.strokeStyle = "#7a3b00";
  g.lineWidth = 12;
  g.strokeRect(6, 6, 116, 116);
  g.fillStyle = "#fff";
  g.font = "bold 84px Georgia, serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText("?", 64, 70);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** `eu`: id próprio; `corrida`: { pista, kart, grupo, corredores }. */
export function criarItens({ corrida, eu, enviar, som, avisar, nomeDe }) {
  const { lista, comprimento } = tracado(corrida.pista);
  const quantos = lista.length;
  const caixas = [], soltos = new Map();
  let item = null, sorteio = 0, contador = 0;

  // Fileiras de três caixas a cada 300 m, mais ou menos.
  const fileiras = Math.max(3, Math.round(comprimento / 300));
  const geo = new THREE.BoxGeometry(1.3, 1.3, 1.3);
  const material = new THREE.MeshBasicMaterial({ map: texturaCaixa(), toneMapped: false });
  for (let f = 0; f < fileiras; f++) {
    const a = lista[Math.floor(((f + 0.55) / fileiras) * quantos)];
    for (const lado of [-4, 0, 4]) {
      const m = new THREE.Mesh(geo, material);
      m.position.set(a.x - a.tz * lado, 1.1, a.z + a.tx * lado);
      corrida.grupo.add(m);
      caixas.push({ m, volta: 0 });
    }
  }

  const botao = document.getElementById("kart-item");
  function pintar() {
    botao.disabled = !item;
    botao.textContent = sorteio > 0 ? "🎲 sorteando…" : item ? `${ITENS[item].icone} ${ITENS[item].nome} (${rotulo("KeyE")})` : "Sem item";
  }
  pintar();

  function sortear() {
    const meu = corrida.corredores.get(eu);
    // Quem está atrás ganha mais turbo e foguete; o líder, mais defesa (e nenhum foguete).
    const outros = [...corrida.corredores.values()].filter((c) => c !== meu);
    const atraso = outros.length ? outros.filter((c) => c.prog > meu.prog).length / outros.length : 0.5;
    const pesos = Object.entries(pesosDosItens(atraso));
    let sorte = Math.random() * pesos.reduce((s, [, p]) => s + p, 0);
    return (pesos.find(([, p]) => (sorte -= p) < 0) ?? pesos[0])[0];
  }

  function usar() {
    if (!item || sorteio > 0) return;
    const k = corrida.kart;
    const uid = `${eu}-${++contador}`;
    if (item === "turbo") {
      k.turbo = Math.max(k.turbo, 1.8);
      som.efeito("entrou");
    } else if (item === "bolha") enviar({ t: "item", tipo: "bolha", uid });
    else if (item === "manteiga") {
      enviar({ t: "item", tipo: "manteiga", uid, x: k.x - Math.sin(k.rumo) * 3.5, z: k.z - Math.cos(k.rumo) * 3.5 });
    } else {
      // O alvo é quem está logo à frente.
      const meu = corrida.corredores.get(eu);
      const frente = [...corrida.corredores.values()].filter((c) => c !== meu && c.prog > meu.prog && c.chegou === null).sort((a, b) => a.prog - b.prog)[0];
      enviar({ t: "item", tipo: "foguete", uid, x: k.x, z: k.z, i: k.idx + 2, alvo: frente?.id ?? "" });
    }
    item = null;
    pintar();
  }

  function criarFoguete() {
    const g = new THREE.Group();
    const mat = (cor) => new THREE.MeshBasicMaterial({ color: cor });
    const corpo = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.1, 12), mat("#e2373f"));
    const bico = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.6, 12), mat("#fff0c4"));
    corpo.rotation.x = bico.rotation.x = Math.PI / 2;
    bico.position.z = 0.85;
    g.add(corpo, bico);
    for (let i = 0; i < 7; i++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.22 - i * 0.015, 8, 6), mat(i % 2 ? "#fff0c4" : "#ffd02c"));
      p.position.set(Math.sin(i * 2.4) * 0.22, Math.cos(i * 2.4) * 0.22, -0.7 - i * 0.28);
      g.add(p);
    }
    return g;
  }

  function criarPoca() {
    const m = new THREE.Mesh(new THREE.CircleGeometry(1.6, 24), new THREE.MeshBasicMaterial({ color: "#ffe066" }));
    m.rotation.x = -Math.PI / 2;
    return m;
  }

  function proteger(corredor) {
    if (!corredor) return;
    if (!corredor.bolhaMalha) {
      corredor.bolhaMalha = new THREE.Mesh(new THREE.SphereGeometry(1.7, 20, 14),
        new THREE.MeshBasicMaterial({ color: "#7fd4ff", transparent: true, opacity: 0.28, depthWrite: false }));
      corredor.bolhaMalha.position.y = 0.8;
      corredor.modelo.add(corredor.bolhaMalha);
    }
    corredor.bolha = 9;
  }

  function remover(uid) {
    const s = soltos.get(uid);
    if (!s) return;
    corrida.grupo.remove(s.malha);
    soltos.delete(uid);
  }

  /** Alguém (inclusive eu) usou um item. */
  function chegou({ id, tipo, uid, x, z, i, alvo }) {
    if (tipo === "bolha") return proteger(corrida.corredores.get(id));
    const malha = tipo === "foguete" ? criarFoguete() : criarPoca();
    const s = { tipo, dono: id, malha, idade: 0, alvo, i: 0, lado: 0 };
    if (tipo === "foguete") {
      s.i = ((i % quantos) + quantos) % quantos;
      const a = lista[Math.floor(s.i)];
      s.lado = (x - a.x) * -a.tz + (z - a.z) * a.tx;
      malha.position.set(x, 0.9, z);
      if (alvo === eu) avisar("Foguete atrás de você!", 2500);
    } else malha.position.set(x, 0.03, z);
    corrida.grupo.add(malha);
    soltos.set(uid, s);
  }

  function atingido(uid, s) {
    const meu = corrida.corredores.get(eu);
    const protegido = meu.bolha > 0;
    if (protegido) meu.bolha = 0;
    else {
      corrida.kart.rodando = 1.5;
      corrida.kart.vel *= 0.6;
      som.efeito("saiu");
      avisar(`${s.tipo === "foguete" ? "Foguete" : "Manteiga"} de ${s.dono === eu ? "você mesmo" : nomeDe(s.dono) ?? "alguém"}!`, 2000);
    }
    remover(uid);
    enviar({ t: "acertou", uid, bolha: protegido });
  }

  function moverFoguete(s, dt) {
    s.i = (s.i + (VEL_FOGUETE / PASSO) * dt) % quantos;
    const k = Math.floor(s.i), f = s.i - k;
    const a = lista[k], b = lista[(k + 1) % quantos];
    const [cx, cz] = [a.x + (b.x - a.x) * f, a.z + (b.z - a.z) * f];
    // Perto do alvo, o foguete se ajeita na direção dele.
    const alvo = corrida.corredores.get(s.alvo)?.modelo.position;
    if (alvo && Math.hypot(alvo.x - cx, alvo.z - cz) < 45) {
      const quer = (alvo.x - cx) * -a.tz + (alvo.z - cz) * a.tx;
      s.lado += THREE.MathUtils.clamp(quer - s.lado, -16 * dt, 16 * dt);
    }
    s.malha.position.set(cx - a.tz * s.lado, 0.9, cz + a.tx * s.lado);
    s.malha.rotation.y = Math.atan2(a.tx, a.tz);
  }

  function quadro(dt, tempo) {
    const k = corrida.kart;
    for (const c of caixas) {
      c.volta = Math.max(0, c.volta - dt);
      c.m.visible = c.volta === 0;
      c.m.rotation.set(tempo * 0.9, tempo * 1.3, 0);
      if (c.m.visible && Math.hypot(k.x - c.m.position.x, k.z - c.m.position.z) < 1.9) {
        c.volta = 4;
        som.efeito("pipoca");
        if (!item && sorteio <= 0) {
          sorteio = 0.9;
          pintar();
        }
      }
    }
    if (sorteio > 0 && (sorteio -= dt) <= 0) {
      item = sortear();
      pintar();
    }
    for (const [uid, s] of soltos) {
      // Em passos curtos, para o foguete não "pular" por cima do kart.
      for (let resto = dt; resto > 1e-4 && soltos.has(uid); resto -= 1 / 90) {
        const passo = Math.min(resto, 1 / 90);
        s.idade += passo;
        if (s.tipo === "foguete") moverFoguete(s, passo);
        const meu = s.dono === eu;
        const perto = Math.hypot(k.x - s.malha.position.x, k.z - s.malha.position.z) < (s.tipo === "foguete" ? 2.2 : 2);
        if (perto && !(meu && (s.tipo === "foguete" || s.idade < 1.5))) atingido(uid, s);
      }
      if (s.idade > (s.tipo === "foguete" ? 7 : 40)) remover(uid);
    }
    for (const c of corrida.corredores.values()) {
      if (!c.bolhaMalha) continue;
      c.bolha = Math.max(0, c.bolha - dt);
      c.bolhaMalha.visible = c.bolha > 0;
    }
  }

  return {
    quadro,
    usar,
    chegou,
    /** Outro kart foi atingido. */
    acertou({ id, uid, bolha }) {
      remover(uid);
      const c = corrida.corredores.get(id);
      if (bolha && c) c.bolha = 0;
    },
    get item() { return item; },
    get soltos() { return soltos; },
    dar(tipo) {
      item = tipo;
      sorteio = 0;
      pintar();
    },
  };
}
