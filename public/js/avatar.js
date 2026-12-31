import { DORMIR, DURACAO_PULO, EMOTES, alturaPulo } from "./comum.js";
import { criarComida, criarGaiola, mostrarResto } from "./extras.js";
// Bonequinhos dos participantes. A frente do avatar aponta para -z (yaw 0 = olhando a tela).
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { balanco } from "./temas.js";
import * as T from "./texturas.js";
import { TIMES } from "./lugares.js";
import { ligarMembros, montarPersonagem } from "./personagem.js";
import { ModeloVrm, carregarModelo } from "./vrm.js";

const sombraGeo = new THREE.CircleGeometry(0.36, 24);
const preto = new THREE.MeshStandardMaterial({ color: "#15131a", roughness: 0.25 });
const sombra = new THREE.MeshBasicMaterial({ color: "#000", transparent: true, opacity: 0.3, depthWrite: false });
const dourado = new THREE.MeshStandardMaterial({ color: "#f1c04f", metalness: 0.5, roughness: 0.3 });
let texBalde;

function peca(pai, g, m, x, y, z) {
  const p = new THREE.Mesh(g, m);
  p.position.set(x, y, z);
  pai.add(p);
  return p;
}

/** Um grão de pipoca: quatro bolinhas irregulares. */
export function geometriaGrao(r) {
  const partes = [[0, 0, 0, 1], [0.7, 0.3, 0, 0.75], [-0.5, 0.45, 0.4, 0.7], [0.1, 0.5, -0.6, 0.65]].map(([x, y, z, e]) => {
    const g = new THREE.IcosahedronGeometry(r * 0.62 * e, 1);
    g.translate(x * r, y * r, z * r);
    return g;
  });
  return mergeGeometries(partes);
}

export function criarBalde() {
  texBalde ??= T.listras();
  const b = new THREE.Group();
  peca(b, new THREE.CylinderGeometry(0.13, 0.095, 0.24, 20, 1, true),
    new THREE.MeshStandardMaterial({ map: texBalde, side: THREE.DoubleSide, roughness: 0.8 }), 0, 0, 0);
  const milho = new THREE.MeshStandardMaterial({ color: "#fff0c4", roughness: 0.9 });
  const grao = geometriaGrao(0.036), graos = [];
  for (let i = 0; i < 26; i++) {
    const a = i * 2.4, r = 0.0225 * Math.sqrt(i);
    const g = peca(b, grao, milho, Math.cos(a) * r, 0.11 + (0.12 - r) * 0.35, Math.sin(a) * r);
    g.rotation.set(a, a * 2, 0);
    graos.push(g);
  }
  // Some primeiro o que está no alto; no fundo do balde fica escuro.
  peca(b, new THREE.CircleGeometry(0.115, 20), new THREE.MeshStandardMaterial({ color: "#c98a3a", roughness: 1 }), 0, 0.03, 0).rotation.x = -Math.PI / 2;
  b.userData.partes = graos;
  return b;
}

/** Copo de drink com canudo. */
export function criarCopo(cor) {
  const g = new THREE.Group();
  const liquido = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.035, 0.11, 14), new THREE.MeshStandardMaterial({ color: cor, roughness: 0.2, emissive: cor, emissiveIntensity: 0.35 }));
  const vidro = new THREE.Mesh(new THREE.CylinderGeometry(0.066, 0.042, 0.17, 14, 1, true),
    new THREE.MeshStandardMaterial({ color: "#dff4ff", transparent: true, opacity: 0.3, roughness: 0.05, side: THREE.DoubleSide, depthWrite: false }));
  liquido.position.y = -0.02;
  const canudo = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.18, 6), new THREE.MeshStandardMaterial({ color: "#ffffff" }));
  canudo.position.set(0.025, 0.07, 0);
  canudo.rotation.z = -0.3;
  g.add(liquido, vidro, canudo);
  return g;
}

/** Marcador de paintball; a frente é o -z. */
export function criarMarcador(cor, arma = 0) {
  const g = new THREE.Group();
  const preto = new THREE.MeshStandardMaterial({ color: "#1b1d22", roughness: 0.4 });
  const tinta = new THREE.MeshStandardMaterial({ color: cor, roughness: 0.3 });
  const caixa = (l, a, c, mat, x, y, z) => peca(g, new THREE.BoxGeometry(l, a, c), mat, x, y, z);
  const tubo = (r, c, mat, x, y, z) => {
    const m = peca(g, new THREE.CylinderGeometry(r, r, c, 12), mat, x, y, z);
    m.rotation.x = Math.PI / 2;
    return m;
  };
  const bola = (r, x, y, z) => peca(g, new THREE.SphereGeometry(r, 14, 10), tinta, x, y, z);
  caixa(0.06, 0.16, 0.07, preto, 0, -0.12, 0.1).rotation.x = 0.3; // punho
  if (arma === 1) { // metralhadora: carregador em tambor
    caixa(0.11, 0.14, 0.44, preto, 0, 0, -0.02);
    tubo(0.022, 0.34, preto, 0, 0.03, -0.4);
    tubo(0.04, 0.16, tinta, 0, 0.03, -0.34);
    tubo(0.11, 0.09, tinta, 0, -0.12, -0.09).rotation.set(0, 0, Math.PI / 2);
    bola(0.075, 0, 0.14, 0.02);
  } else if (arma === 2) { // escopeta: dois canos grossos
    caixa(0.12, 0.11, 0.3, preto, 0, 0, 0.02);
    for (const x of [-0.035, 0.035]) tubo(0.034, 0.42, preto, x, 0.02, -0.32);
    caixa(0.13, 0.06, 0.16, tinta, 0, -0.05, -0.3);
    caixa(0.07, 0.11, 0.2, preto, 0, -0.04, 0.25);
  } else if (arma === 3) { // precisão: cano longo e luneta
    caixa(0.08, 0.11, 0.46, preto, 0, 0, 0.02);
    tubo(0.02, 0.66, preto, 0, 0.02, -0.53);
    tubo(0.036, 0.3, preto, 0, 0.12, -0.04);
    tubo(0.042, 0.04, tinta, 0, 0.12, -0.2);
    caixa(0.07, 0.12, 0.22, tinta, 0, -0.03, 0.3);
  } else if (arma === 4) { // lançador: tubo largo
    tubo(0.085, 0.52, preto, 0, 0.03, -0.18);
    tubo(0.1, 0.07, tinta, 0, 0.03, -0.43);
    tubo(0.1, 0.07, tinta, 0, 0.03, 0.02);
    caixa(0.07, 0.12, 0.08, preto, 0, -0.1, -0.2);
  } else {
    caixa(0.09, 0.12, 0.34, preto, 0, 0, 0);
    tubo(0.025, 0.36, preto, 0, 0.02, -0.33);
    bola(0.085, 0, 0.14, -0.02);
    caixa(0.1, 0.05, 0.14, tinta, 0, 0, -0.14);
  }
  return g;
}

const enfeites = [
  () => {},
  (c, mat) => { // boné
    const copa = peca(c, new THREE.SphereGeometry(0.35, 24, 12, 0, 7, 0, 1.25), mat, 0, 0.05, 0);
    copa.scale.y = 1.05;
    peca(c, new THREE.CylinderGeometry(0.22, 0.22, 0.03, 24), mat, 0, 0.17, -0.3).scale.z = 1.1;
  },
  (c, mat) => { // orelhas
    for (const x of [-0.15, 0.15]) {
      const o = peca(c, new THREE.CapsuleGeometry(0.075, 0.26, 6, 14), mat, x, 0.48, 0);
      o.rotation.z = -x * 1.4;
    }
  },
  (c) => { // antenas
    for (const x of [-0.13, 0.13]) {
      const h = peca(c, new THREE.CylinderGeometry(0.012, 0.012, 0.28), preto, x * 1.3, 0.42, 0);
      h.rotation.z = -x * 2.4;
      peca(c, new THREE.SphereGeometry(0.055, 14, 10), dourado, x * 1.7, 0.57, 0);
    }
  },
  (c) => { // cartola
    peca(c, new THREE.CylinderGeometry(0.36, 0.36, 0.03, 28), preto, 0, 0.24, 0);
    peca(c, new THREE.CylinderGeometry(0.22, 0.2, 0.34, 28), preto, 0, 0.42, 0);
    peca(c, new THREE.CylinderGeometry(0.206, 0.203, 0.06, 28), new THREE.MeshStandardMaterial({ color: "#b3202e" }), 0, 0.29, 0);
  },
  (c) => { // coroa
    peca(c, new THREE.CylinderGeometry(0.22, 0.2, 0.1, 24, 1, true), dourado, 0, 0.33, 0).material.side = THREE.DoubleSide;
    for (let i = 0; i < 6; i++) {
      const a = (i * Math.PI) / 3;
      peca(c, new THREE.ConeGeometry(0.055, 0.13, 8), dourado, Math.sin(a) * 0.2, 0.42, Math.cos(a) * 0.2);
    }
  },
  (c, mat) => { // fone de ouvido
    peca(c, new THREE.TorusGeometry(0.335, 0.022, 8, 28, Math.PI), preto, 0, 0, 0);
    for (const x of [-0.335, 0.335]) {
      peca(c, new THREE.CylinderGeometry(0.095, 0.095, 0.075, 20), preto, x, -0.03, 0).rotation.z = Math.PI / 2;
      peca(c, new THREE.CylinderGeometry(0.06, 0.06, 0.09, 20), mat, x, -0.03, 0).rotation.z = Math.PI / 2;
    }
  },
  (c) => { // chapéu de cowboy
    const couro = new THREE.MeshStandardMaterial({ color: "#8a5a34", roughness: 0.8, side: THREE.DoubleSide });
    const aba = new THREE.CylinderGeometry(0.5, 0.5, 0.025, 36, 1);
    const p = aba.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (p.getX(i) / 0.5) ** 2 * 0.13);
    aba.computeVertexNormals();
    peca(c, aba, couro, 0, 0.2, 0).scale.z = 0.86;
    peca(c, new THREE.CylinderGeometry(0.2, 0.29, 0.27, 28), couro, 0, 0.33, 0).scale.z = 0.85;
    peca(c, new THREE.CylinderGeometry(0.287, 0.295, 0.045, 28), preto, 0, 0.23, 0).scale.z = 0.86;
  },
  (c, mat) => { // laço
    for (const l of [-1, 1]) peca(c, new THREE.ConeGeometry(0.1, 0.18, 14), mat, 0.12 + l * 0.09, 0.33, -0.08).rotation.z = l * Math.PI / 2;
    peca(c, new THREE.SphereGeometry(0.045, 14, 10), mat, 0.12, 0.33, -0.08);
  },
  (c) => { // auréola
    const luz = new THREE.MeshBasicMaterial({ color: "#ffe89a", toneMapped: false });
    peca(c, new THREE.TorusGeometry(0.21, 0.024, 10, 36), luz, 0, 0.56, 0).rotation.x = Math.PI / 2 - 0.15;
  },
  (c) => { // gorro de Natal
    const [la, algodao] = ["#c8323e", "#f6f3ee"].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 1 }));
    peca(c, new THREE.TorusGeometry(0.28, 0.06, 10, 28), algodao, 0, 0.17, 0).rotation.x = Math.PI / 2;
    peca(c, new THREE.ConeGeometry(0.28, 0.42, 24), la, 0.03, 0.36, 0).rotation.z = -0.18;
    peca(c, new THREE.SphereGeometry(0.075, 14, 10), algodao, 0.09, 0.58, 0);
  },
  (c) => { // chifres
    const osso = new THREE.MeshStandardMaterial({ color: "#b3202e", roughness: 0.4 });
    for (const l of [-1, 1]) {
      const curva = new THREE.CatmullRomCurve3([[0.16, 0.24, -0.06], [0.24, 0.36, -0.07], [0.23, 0.5, -0.1]].map(([x, y, z]) => new THREE.Vector3(l * x, y, z)));
      const g = new THREE.TubeGeometry(curva, 10, 0.045, 10);
      const p = g.attributes.position, m = new THREE.Vector3();
      for (let i = 0; i <= 10; i++) {
        curva.getPointAt(i / 10, m);
        const f = 1 - (i / 10) * 0.92;
        for (let k = 0; k <= 10; k++) {
          const n = i * 11 + k;
          p.setXYZ(n, m.x + (p.getX(n) - m.x) * f, m.y + (p.getY(n) - m.y) * f, m.z + (p.getZ(n) - m.z) * f);
        }
      }
      peca(c, g, osso, 0, 0, 0);
    }
  },
];

export class Avatar {
  /** `mundo` tem o tema e o cenário atuais; ele muda quando a sala troca de ambiente. */
  constructor(cena, pessoa, mundo) {
    this.cena = cena;
    this.mundo = mundo;
    this.semente = parseInt(pessoa.id, 16) % 97 || 0;
    this.dados = pessoa;
    this.grupo = new THREE.Group();
    this.fase = 0;
    this.velocidade = 0;
    this.temporarios = [];
    this.fala = 0;
    this.piscar = 2 + Math.random() * 3;

    this.materiais = [];
    this.sombra = peca(this.grupo, sombraGeo, sombra, 0, 0.012, 0);
    this.sombra.rotation.x = -Math.PI / 2;
    this.corpo = new THREE.Group();
    this.grupo.add(this.corpo);
    const { roupaEscura } = montarPersonagem(this, pessoa);
    enfeites[pessoa.acess]?.(this.enfeite, roupaEscura);
    // O que some se a pessoa usar um personagem .vrm.
    this.partes = [...this.corpo.children, ...this.grupo.children.filter((c) => c !== this.corpo && c !== this.sombra)];
    if (pessoa.modelo) {
      carregarModelo(pessoa.modelo).then((m) => {
        if (m && !this.removido) this.vrm = new ModeloVrm(this, m);
      });
    }

    this.servir(pessoa.comida ?? (pessoa.pipoca ? 0 : -1), pessoa.resta);

    this.nome = this.placa(null);
    this.etiquetar(false);
    this.definirAssento(pessoa.assento);
    this.definirEmote(pessoa.emote);
    this.posicionar(...pessoa.p);
    if (pessoa.castigo > 0) this.castigar(pessoa.castigo);
    this.yaw = pessoa.r[0];
    this.pitch = pessoa.r[1];
    cena.add(this.grupo);
  }

  placa(textura) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: textura, transparent: true, depthWrite: false, toneMapped: false }));
    s.renderOrder = 5;
    this.grupo.add(s);
    return s;
  }

  vestir(sprite, textura, altura) {
    sprite.material.map?.dispose();
    sprite.material.map = textura;
    sprite.material.needsUpdate = true;
    sprite.scale.set((altura * textura.image.width) / textura.image.height, altura, 1);
  }

  etiquetar(falando) {
    this.falando = falando;
    this.vestir(this.nome, T.etiqueta(this.dados.nome, { cor: this.dados.cor, falando, mudo: this.dados.mudo }), 0.21);
  }

  posicionar(x, z) {
    this.grupo.position.set(x, this.alturaAlvo(x, z), z);
  }

  get assento() {
    return this.mundo.tema.assentos[this.dados.assento];
  }

  alturaAlvo(x, z) {
    return this.assento ? this.assento.y : this.mundo.tema.piso(x, z);
  }

  pular() {
    if (!this.sentado) this.tempoPulo = 0;
  }

  definirAssento(n) {
    this.dados.assento = n;
    this.sentado = n >= 0 && !!this.assento; // poltrona de outra área não vale aqui
    this.definirEmote(-1); // sentar ou levantar encerra a dança
    if (this.sentado) this.dados.p = [this.assento.x, this.assento.z];
  }

  definirEmote(e = -1) {
    this.emote = e >= 0 && e < EMOTES.length ? e : -1;
    this.tempoEmote = 0;
    this.proximoZ = 0.3;
  }

  /** Dança ou sono por cima da pose normal. `t` são os segundos desde o começo. */
  animarEmote(dt) {
    const t = (this.tempoEmote += dt);
    const b = t * Math.PI * 4; // duas batidas por segundo
    const { corpo, cabeca, maos, pes } = this;
    const sentado = this.sentado;
    const base = this.sobe + (sentado ? 0.3 : 0);
    const mao = (i, x, y, z) => maos[i].position.set((i ? 1 : -1) * x, y, z);
    const erguerPe = (i, a) => { if (!sentado) pes[i].position.y += a; };
    if (this.balde) this.balde.visible = false; // dançando ou dormindo, a comida fica de lado
    switch (EMOTES[this.emote]) {
      case "Passinho": {
        const s = Math.sin(b / 2);
        corpo.position.x = sentado ? 0 : s * 0.16;
        corpo.position.y = base + Math.abs(Math.cos(b / 2)) * 0.08;
        corpo.rotation.z = s * (sentado ? 0.1 : 0.2);
        for (const i of [0, 1]) {
          const fase = i ? -s : s;
          mao(i, 0.44, 0.78 + fase * 0.3, -0.24);
          erguerPe(i, Math.max(0, fase) * 0.2);
        }
        cabeca.rotation.z = -s * 0.2;
        break;
      }
      case "Pião": {
        if (!sentado) corpo.rotation.y = t * 8;
        corpo.position.y = base + Math.abs(Math.sin(b / 2)) * 0.1;
        for (const i of [0, 1]) {
          if (sentado) mao(i, 0.4 + Math.cos(b + i * Math.PI) * 0.14, 0.95 + Math.sin(b + i * Math.PI) * 0.2, -0.3);
          else mao(i, 0.62, 0.95 + Math.sin(b + i * Math.PI) * 0.18, 0);
        }
        break;
      }
      case "Robô": {
        const q = Math.floor(t * 3) % 4;
        const poses = [[[0.46, 0.9, -0.3], [0.4, 0.5, -0.05]], [[0.4, 1.3, -0.12], [0.46, 0.75, -0.36]],
          [[0.4, 0.5, -0.05], [0.46, 0.9, -0.3]], [[0.46, 0.75, -0.36], [0.4, 1.3, -0.12]]][q];
        poses.forEach((p, i) => mao(i, ...p));
        if (!sentado) corpo.rotation.y = [0.45, 0, -0.45, 0][q];
        cabeca.rotation.y += [-0.5, 0, 0.5, 0][q];
        erguerPe(q % 2, q % 2 === 0 ? 0.1 : 0.06);
        break;
      }
      case "Passinho do Jamal": {
        // Coreografia nossa: joelhos soltos, peso de um lado ao outro e um pé cruzando à frente.
        const s = Math.sin(b / 2), aberto = Math.floor(t / 1.9) % 2 === 1;
        corpo.position.y = base + (sentado ? 0 : -0.08) + Math.abs(Math.cos(b)) * 0.05;
        if (!sentado) {
          corpo.position.x = s * 0.13;
          corpo.rotation.y = s * 0.32;
          corpo.rotation.x = -0.13;
        }
        corpo.rotation.z = -s * 0.1;
        for (const i of [0, 1]) {
          const lado = i ? 1 : -1;
          const passo = Math.max(0, -lado * s);
          if (!sentado) {
            pes[i].position.x += -lado * passo * 0.2;
            pes[i].position.z -= passo * 0.22;
            pes[i].position.y += passo * 0.09;
          }
          maos[i].position.set(lado * 0.25 + s * 0.2, 0.74 + Math.abs(Math.cos(b)) * 0.07, -0.3 - passo * 0.06);
        }
        // De tempos em tempos um braço sobe aberto para o lado.
        if (aberto) maos[1].position.set(0.58, 1.18 + Math.sin(b) * 0.1, -0.16);
        cabeca.rotation.z = s * 0.16;
        cabeca.rotation.x += Math.abs(Math.sin(b)) * 0.08;
        break;
      }
      case "Batendo Coxa": {
        // Agachado, mãos juntas lá no alto, e as coxas batendo uma na outra.
        const batida = Math.abs(Math.sin(t * Math.PI * 2.5)); // 0 = coxas juntas
        this.joelho = -0.3 + batida * 1.7;
        if (!sentado) {
          corpo.position.y = base - 0.27 - batida * 0.05;
          corpo.rotation.x = -0.08;
          pes.forEach((pe, i) => (pe.position.x = (i ? 1 : -1) * 0.17));
        }
        const balanco = Math.sin(t * Math.PI * 2.5) * 0.04;
        for (const i of [0, 1]) mao(i, 0.015 + (i ? balanco : -balanco), 1.66, -0.1);
        cabeca.rotation.z = balanco * 2;
        break;
      }
      case "Festa": {
        const pulo = Math.abs(Math.sin(b / 2));
        corpo.position.y = base + pulo * (sentado ? 0.08 : 0.3);
        for (const i of [0, 1]) {
          mao(i, 0.42 + Math.sin(b + i) * 0.1, 1.42 + pulo * 0.12, -0.08);
          erguerPe(i, pulo * 0.26);
        }
        cabeca.rotation.x -= 0.2;
        break;
      }
      case "Dormir": {
        const folego = Math.sin(t * 1.9);
        if (sentado) {
          corpo.rotation.z = 0.12;
          cabeca.rotation.set(-0.25 + folego * 0.04, 0, 0.42);
          mao(0, 0.16, 0.45 + folego * 0.012, -0.34);
          mao(1, 0.16, 0.45 + folego * 0.012, -0.34);
        } else {
          // De pé, o boneco deita de costas no chão.
          corpo.rotation.x = 1.5;
          corpo.position.y = this.sobe + 0.32 + folego * 0.012;
          corpo.position.z = -0.45;
          cabeca.rotation.set(-0.15, 0, 0.25);
          mao(0, 0.16, 0.6, -0.32);
          mao(1, 0.16, 0.6, -0.32);
          pes.forEach((pe, i) => pe.position.set((i ? 1 : -1) * 0.14, this.sobe + 0.14, -0.55));
        }
        this.proximoZ -= dt;
        if (this.proximoZ <= 0) {
          this.proximoZ = 1.1;
          const s = this.placa(T.emoji("💤"));
          s.userData = { vida: 2.4, total: 2.4, x: 0.28, z: sentado ? 0 : 0.7, y: sentado ? base + 1.45 : 0.7, escala: 0.26, tipo: "emoji" };
          this.temporarios.push(s);
        }
        break;
      }
    }
  }

  beber(cor) {
    if (this.copo) this.corpo.remove(this.copo);
    this.copo = criarCopo(cor);
    this.corpo.add(this.copo);
    this.tempoGole = 0;
  }

  vomitar() {
    this.definirEmote(-1);
    this.tempoVomito = 0;
  }

  /** Gole e enjoo por cima da pose normal. */
  animarBar(dt) {
    if (this.copo) {
      const t = (this.tempoGole += dt);
      const sobe = Math.min(1, t * 2.5, (1.8 - t) * 3);
      this.copo.position.set(0.3 - sobe * 0.22, 0.62 + sobe * 0.42, -0.4);
      this.copo.rotation.x = Math.max(0, sobe) * 0.8;
      this.maos[1].position.set(0.34 - sobe * 0.22, 0.6 + sobe * 0.4, -0.38);
      if (t > 1.8) {
        this.corpo.remove(this.copo);
        this.copo = null;
      }
    }
    if ((this.tempoVomito ?? 9) < 2.8) {
      const t = (this.tempoVomito += dt);
      // Dobra para a frente, com as mãos na barriga e um tremor.
      this.corpo.rotation.x = -0.55 * Math.min(1, t * 3, (2.8 - t) * 3);
      this.corpo.rotation.z = Math.sin(t * 26) * 0.05;
      this.cabeca.rotation.x = -0.45;
      this.maos.forEach((m, i) => m.position.set(i ? 0.14 : -0.14, 0.5, -0.33));
      this.boca.scale.y = 1.4;
    }
  }

  /** Entrega (ou recolhe) o marcador e o colete do time. */
  armar(time, semMarcador = false) {
    if (this.marcador) this.corpo.remove(this.marcador);
    if (this.colete) this.corpo.remove(this.colete);
    this.colete = null;
    this.marcador = null;
    if (time == null) return;
    const { cor } = TIMES[time];
    this.marcadorArma = this.dados.arma ?? 0;
    this.marcador = criarMarcador(cor, this.marcadorArma);
    this.marcador.position.set(0.24, 0.66, -0.38);
    this.colete = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.19, 0.28, 20, 1, true),
      new THREE.MeshStandardMaterial({ color: cor, roughness: 0.6, side: THREE.DoubleSide }));
    this.colete.position.y = 0.84;
    this.colete.scale.z = 0.85;
    this.corpo.add(this.marcador, this.colete);
    if (semMarcador) {
      this.corpo.remove(this.marcador);
      this.marcador = null;
    }
  }

  /** Troca o que a pessoa tem nas mãos (-1 = nada); `resta` são as porções que faltam. */
  servir(n, resta) {
    if (n === this.servido) return mostrarResto(this.balde, n, resta);
    this.servido = n;
    if (this.balde) this.corpo.remove(this.balde);
    this.balde = criarComida(Math.max(0, n), criarBalde);
    this.balde.position.set(0, 0.62, -0.38);
    this.balde.visible = n >= 0;
    mostrarResto(this.balde, n, resta);
    this.corpo.add(this.balde);
  }

  comer() {
    this.mordida = 0;
  }

  /** Gaiola e chapéu do castigo por `ms` milissegundos. */
  castigar(ms) {
    if (!this.gaiola) this.grupo.add((this.gaiola = criarGaiola()));
    this.fimDoCastigo = performance.now() + ms;
    this.definirEmote(-1);
  }

  definirEstado({ mudo, pipoca, comida = pipoca ? 0 : -1, resta }) {
    const mudou = mudo !== this.dados.mudo;
    Object.assign(this.dados, { mudo, pipoca, comida, resta });
    this.servir(comida, resta);
    if (mudou) this.etiquetar(this.falando);
  }

  reagir(simbolo) {
    const s = this.placa(T.emoji(simbolo));
    s.userData = { vida: 2.6, total: 2.6, x: (Math.random() - 0.5) * 0.5, tipo: "emoji" };
    this.temporarios.push(s);
  }

  dizer(texto) {
    for (const s of this.temporarios) if (s.userData.tipo === "balao") s.userData.vida = 0;
    const s = this.placa(null);
    this.vestir(s, T.balao(texto), 1);
    const { width, height } = s.material.map.image;
    s.scale.set(width * 0.0036, height * 0.0036, 1);
    s.userData = { vida: 6, total: 6, tipo: "balao" };
    this.temporarios.push(s);
  }

  atualizar(dt, tempo) {
    const { p, r } = this.dados;
    const g = this.grupo.position;
    const [ax, az] = [g.x, g.z];
    const k = 1 - Math.exp(-11 * dt);
    const falta = Math.hypot(p[0] - ax, p[1] - az);
    if (this.dados.fora) {
      // Atingido: sai de campo andando, sem deslizar.
      const anda = Math.min(1, (3.2 * dt) / (falta || 1));
      g.x += (p[0] - g.x) * anda;
      g.z += (p[1] - g.z) * anda;
      if (this.dados.time == null && falta < 0.1) {
        this.dados.fora = false;
        this.armar(null);
      }
    } else {
      if (falta > 4) this.posicionar(...p); // salto grande: não desliza
      g.x += (p[0] - g.x) * k;
      g.z += (p[1] - g.z) * k;
    }
    g.y += (this.alturaAlvo(g.x, g.z) - g.y) * (1 - Math.exp(-14 * dt));
    let dy = (r[0] - this.yaw) % (Math.PI * 2);
    if (dy > Math.PI) dy -= Math.PI * 2;
    if (dy < -Math.PI) dy += Math.PI * 2;
    this.yaw += dy * k;
    this.pitch += (r[1] - this.pitch) * k;

    // Água e falta de gravidade levantam o corpo todo, sem mexer na posição de verdade.
    const { cenario, tema } = this.mundo;
    const solto = this.assento?.boia ? balanco(tempo, this.dados.assento) : cenario?.flutuar(tempo, g.x, g.z, this.semente) ?? 0;
    this.sobe = this.sentado && !this.assento?.boia ? solto * 0.4 : solto;
    this.tempoPulo = (this.tempoPulo ?? DURACAO_PULO) + dt;
    if (!this.sentado) this.sobe += alturaPulo(this.tempoPulo);
    const nadando = !this.sentado && !!tema.nadavel?.(g.x, g.z);
    if (nadando && this.nadando === false) cenario?.respingo(g.x, g.z);
    this.nadando = nadando;

    const v = dt > 0 ? Math.hypot(g.x - ax, g.z - az) / dt : 0;
    this.velocidade += (Math.min(v, 5) - this.velocidade) * Math.min(1, dt * 10);
    const passo = this.sentado ? 0 : Math.min(1, this.velocidade / 2);
    this.fase += dt * (6 + this.velocidade * 1.6);
    const s = Math.sin(this.fase);

    // Sentado, o corpo fica virado para a tela e só a cabeça acompanha o olhar.
    const corpoYaw = (this.sentado ? this.assento?.yaw : null) ?? this.yaw; // trocando de sala, o assento some antes de levantar
    const giro = this.yaw - corpoYaw;
    this.grupo.rotation.y = corpoYaw;
    this.cabeca.rotation.set(this.pitch * 0.7,
      this.sentado ? THREE.MathUtils.clamp(Math.atan2(Math.sin(giro), Math.cos(giro)), -1.4, 1.4) : 0, 0, "YXZ");

    this.corpo.position.y = this.sobe + (this.sentado ? 0.3 : 0) + Math.abs(s) * 0.07 * passo + Math.sin(tempo * 1.8) * 0.008;
    this.corpo.position.z = this.sentado ? 0.02 : 0;
    this.corpo.position.x = 0;
    this.corpo.rotation.set(0, 0, s * 0.07 * passo);
    this.joelho = 0; // quanto os joelhos abrem (+) ou fecham (-); só os emotes mexem
    this.pes.forEach((pe, i) => {
      const lado = i ? 1 : -1;
      if (this.sentado) pe.position.set(lado * 0.14, 0.6 + this.sobe, -0.36);
      else pe.position.set(lado * 0.11, this.sobe + 0.07 + Math.max(0, s * lado) * 0.14 * passo, -Math.cos(this.fase) * lado * 0.2 * passo);
    });
    const balde = this.servido >= 0;
    this.balde.visible = balde;
    this.maos.forEach((m, i) => {
      const lado = i ? 1 : -1;
      if (balde) m.position.set(lado * 0.17, 0.6, -0.36);
      else m.position.set(lado * 0.27, 0.56, -0.03 + s * lado * 0.2 * passo);
    });
    // Mordida: a comida e as mãos sobem até a boca e voltam.
    let sobe = 0;
    if (this.mordida != null) {
      this.mordida += dt;
      sobe = Math.max(0, Math.sin(Math.min(1, this.mordida / 1.2) * Math.PI));
      if (this.mordida >= 1.2) this.mordida = null;
    }
    if (balde) {
      this.balde.position.set(0, 0.62 + sobe * 0.45, -0.38 + sobe * 0.1);
      this.maos.forEach((m) => (m.position.y += sobe * 0.42));
    }
    if (this.gaiola && performance.now() > this.fimDoCastigo) {
      this.grupo.remove(this.gaiola);
      this.gaiola = null;
    }
    this.sombra.visible = !this.sentado && !nadando;
    // Agachado ou deslizando, o corpo desce e as pernas dobram sozinhas.
    const ag = this.sentado || this.dados.fora ? 0 : this.dados.ag ?? 0;
    this.abaixa = THREE.MathUtils.damp(this.abaixa ?? 0, [0, 0.34, 0.42][ag] ?? 0, 14, dt);
    this.corpo.position.y -= this.abaixa;
    if (ag === 1) this.corpo.rotation.x = -0.12;
    if (ag === 2) {
      this.corpo.rotation.x = 0.55;
      this.pes.forEach((pe, i) => pe.position.set((i ? 1 : -1) * 0.13, this.sobe + 0.08 + i * 0.07, i ? -0.2 : -0.45));
    }
    if (this.marcador && this.marcadorArma !== (this.dados.arma ?? 0)) this.armar(this.dados.time);
    if (this.marcador) {
      // Quem saiu levanta os braços e abaixa o marcador.
      this.marcador.visible = !this.dados.fora;
      if (this.dados.fora) this.maos.forEach((m, i) => m.position.set((i ? 1 : -1) * 0.4, 1.45, 0));
      else {
        this.maos[0].position.set(0.08, 0.64, -0.46);
        this.maos[1].position.set(0.28, 0.6, -0.34);
      }
    }
    if (this.emote >= 0) this.animarEmote(dt);

    // Rosto
    this.piscar -= dt;
    if (this.piscar < 0) this.piscar = 2 + Math.random() * 4;
    const fechados = this.emote === DORMIR || this.piscar < 0.12;
    this.olhos.forEach((o) => (o.scale.y = fechados ? 0.1 : 1));
    this.boca.scale.y = THREE.MathUtils.damp(this.boca.scale.y, this.fala > 0 ? 0.35 + this.fala * (0.6 + 0.5 * Math.sin(tempo * 21)) : 0.25, 22, dt);
    this.animarBar(dt);
    ligarMembros(this);
    this.vrm?.posar(this);
    const falando = this.fala > 0;
    if (falando !== this.falando) this.etiquetar(falando);

    // Etiqueta, balão e emojis
    const deitado = this.emote === DORMIR && !this.sentado;
    const topo = this.sobe + (this.sentado ? 0.3 : 0) + (deitado ? 1.05 : 1.98) - (this.abaixa ?? 0);
    this.nome.position.y = topo;
    this.temporarios = this.temporarios.filter((t) => {
      const u = t.userData;
      u.vida -= dt;
      if (u.vida <= 0) {
        this.grupo.remove(t);
        if (u.tipo === "balao") t.material.map.dispose();
        t.material.dispose();
        return false;
      }
      const f = 1 - u.vida / u.total;
      t.material.opacity = Math.min(1, u.vida * 2);
      if (u.tipo === "emoji") {
        t.position.set(u.x + Math.sin(f * 9) * 0.12, (u.y ?? topo + 0.25) + f * (u.y ? 0.8 : 1.3), u.z ?? 0);
        t.scale.setScalar((u.escala ?? 0.42) * Math.min(1, f * 9));
      } else t.position.y = topo + 0.16 + t.scale.y / 2;
      return true;
    });
  }

  /** Ponto de onde sai a pipoca arremessada. */
  mira() {
    return this.grupo.position.clone().add(new THREE.Vector3(0, 1.2 + (this.sentado ? 0.3 : 0), 0));
  }

  remover() {
    this.cena.remove(this.grupo);
    this.removido = true;
    // As cópias do .vrm dividem as formas; só saem da cena, sem descartar.
    if (this.vrm) this.corpo.remove(this.vrm.raiz);
    this.grupo.traverse((o) => o.isMesh && o.geometry.dispose());
    this.nome.material.map.dispose();
    this.materiais.forEach((m) => m.dispose());
  }
}
