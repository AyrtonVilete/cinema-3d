// A barraca de pipoca na porta do cinema: carrinho com vitrine, tudo o que ela vende à mostra e a
// vendedora, que cumprimenta quem chega e entrega o pedido.
import * as THREE from "three";
import { Avatar, criarBalde, geometriaGrao } from "../avatar.js";
import { COMIDAS } from "../comum.js";
import { criarComida } from "../extras.js";
import * as T from "../texturas.js";
import { limparVisual } from "../visual.js";
import { LATAO, basico, caixa, padrao } from "./base.js";

const L = 3, P = 0.9, BALCAO = 0.95; // largura, fundura e altura do balcão
const ESTRADO = 0.22;
const DEMORA = 1.1; // segundos com o pedido na mão antes de entregar

export class Barraca {
  /** `x`, `z`: centro do carrinho; a frente é o +z. */
  constructor(lugar, x, z) {
    Object.assign(this, { lugar, x, z, atras: z - 0.92, fila: [], oi: 0 });
    const g = (this.g = new THREE.Group());
    g.position.set(x, 0, z);
    lugar.cena.add(g);
    this.carrinho(lugar, g);
    this.pipoqueira(lugar, g);
    this.vitrine(lugar, g);
    lugar.colisores.push([x - L / 2 - 0.1, x + L / 2 + 0.1, z - 1.5, z + P / 2 + 0.05]);

    this.moca = new Avatar(lugar.cena, {
      id: "bb", nome: "Dona Nena (pipoqueira)", cor: "#b3202e", acess: 0, p: [x + 0.72, this.atras], r: [Math.PI, 0],
      visual: limparVisual({ tipo: 0, pele: 4, metal: 0, penteado: 6, tinta: 0, olho: 0, oculos: 1, barba: 0, roupa: 5, baixo: 0, corBaixo: 0, tenis: 1, costas: 0 }),
      assento: -1, mudo: false, pipoca: false,
    }, { tema: { assentos: [], piso: () => ESTRADO }, cenario: null });
    this.uniforme();
  }

  carrinho(c, g) {
    const pintura = padrao({ color: "#a8202c", roughness: 0.4 }), latao = padrao({ ...LATAO, color: "#d2a552" });
    const creme = padrao({ color: "#f6ead0", roughness: 0.6 });
    c.malha(caixa(L, 0.62, P, 0.04), pintura, 0, 0.6, 0, g);
    c.malha(caixa(L + 0.12, 0.06, P + 0.12, 0.02), latao, 0, BALCAO - 0.03, 0, g);
    for (let i = 0; i < 6; i++) c.malha(caixa(0.36, 0.4, 0.02, 0.01), creme, -1.25 + i * 0.5, 0.6, P / 2 + 0.005, g);
    // Rodas de carroça e pés.
    for (const x of [-1, 1]) {
      c.malha(new THREE.TorusGeometry(0.3, 0.035, 8, 30), latao, x, 0.33, P / 2 + 0.07, g);
      c.malha(new THREE.CylinderGeometry(0.06, 0.06, 0.1, 14).rotateX(Math.PI / 2), latao, x, 0.33, P / 2 + 0.07, g);
      for (let i = 0; i < 4; i++) c.malha(caixa(0.56, 0.026, 0.026), latao, x, 0.33, P / 2 + 0.07, g).rotation.z = (i * Math.PI) / 4;
      for (const z of [-0.36, 0.36]) c.malha(new THREE.CylinderGeometry(0.03, 0.03, 0.32), latao, x * 1.42, 0.16, z, g);
    }
    // Toldo listrado, com a barra recortada e o letreiro.
    for (const x of [-1, 1]) for (const z of [-0.4, 0.4]) c.malha(new THREE.CylinderGeometry(0.024, 0.024, 1.6), latao, x * 1.45, BALCAO + 0.78, z, g);
    const pano = T.listras(14);
    const toldo = c.malha(new THREE.CylinderGeometry(0.75, 0.75, L + 0.3, 20, 1, true, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), padrao({ color: "#c8323e", side: THREE.DoubleSide, roughness: 0.9 }), 0, 2.5, 0, g);
    toldo.scale.y = 0.45;
    const barra = pano.clone();
    barra.needsUpdate = true;
    c.malha(new THREE.PlaneGeometry(L + 0.3, 0.2), padrao({ map: barra, side: THREE.DoubleSide, roughness: 0.9 }), 0, 2.42, 0.75, g);
    c.malha(caixa(2.1, 0.44, 0.06, 0.03), pintura, 0, 2.98, 0.5, g);
    c.malha(new THREE.PlaneGeometry(1.96, 0.36), basico({ map: T.letreiroPipoca("#a8202c") }), 0, 2.98, 0.535, g);
    pano.dispose();
    const luz = new THREE.PointLight("#ffcf86", 3.5, 6, 1.6);
    luz.position.set(0, 2.2, 0.9);
    g.add(luz);
  }

  pipoqueira(c, g) {
    const latao = padrao({ ...LATAO, color: "#d2a552" }), x0 = -0.92;
    for (const x of [-0.5, 0.5]) for (const z of [-0.33, 0.33]) c.malha(new THREE.CylinderGeometry(0.018, 0.018, 0.86), latao, x0 + x, BALCAO + 0.43, z, g);
    c.malha(caixa(1.06, 0.06, 0.74, 0.02), latao, x0, BALCAO + 0.88, 0, g);
    c.malha(new THREE.CylinderGeometry(0.16, 0.11, 0.17, 24), latao, x0, BALCAO + 0.68, 0, g);
    const n = c.leve ? 110 : 230, m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), um = new THREE.Vector3(1, 1, 1);
    const milho = new THREE.InstancedMesh(geometriaGrao(0.055), padrao({ color: "#fff0c0", roughness: 0.9, emissive: "#ffb040", emissiveIntensity: 0.22 }), n);
    for (let i = 0; i < n; i++) {
      const x = (Math.random() * 2 - 1) * 0.45, z = (Math.random() * 2 - 1) * 0.28;
      q.setFromEuler(e.set(Math.random() * 6, Math.random() * 6, 0));
      milho.setMatrixAt(i, m.compose(new THREE.Vector3(x0 + x, BALCAO + 0.04 + Math.random() * (0.36 - Math.abs(x) * 0.4), z), q, um));
    }
    g.add(milho);
    // Grãos que pulam da panela.
    this.saltos = Array.from({ length: 7 }, (_, i) => {
      const s = c.malha(geometriaGrao(0.045), padrao({ color: "#fff3cf" }), x0, BALCAO + 0.7, 0, g);
      s.userData = { fase: i / 7, a: i * 2.4 };
      return s;
    });
    c.malha(caixa(1, 0.84, 0.68), padrao({ color: "#fff3d6", transparent: true, opacity: 0.12, roughness: 0.05, depthWrite: false }), x0, BALCAO + 0.43, 0, g);
  }

  /** Um de cada produto, com o nome na frente. */
  vitrine(c, g) {
    const madeira = padrao({ color: "#6b3f22", roughness: 0.6 }), latao = padrao({ ...LATAO, color: "#d2a552" });
    // Degrau de trás, para a segunda fileira aparecer.
    c.malha(caixa(1.72, 0.14, 0.3, 0.02), madeira, 0.58, BALCAO + 0.07, -0.18, g);
    const lugares = { 0: [-0.18, 0, 0.2], 1: [0.24, 0, 0.2], 2: [0.72, 0, 0.2], 6: [1.18, 0, 0.26], 3: [0.02, 0.14, -0.18], 4: [0.6, 0.14, -0.18], 5: [1.16, 0.14, -0.18] };
    // Altura do centro de cada peça acima da bandeja.
    const alto = [0.13, 0.06, 0.09, 0.13, 0.11, 0.18, 0.03];
    this.produtos = COMIDAS.map(({ nome }, n) => {
      const [x, y, z] = lugares[n], p = criarComida(n, criarBalde);
      p.position.set(x, BALCAO + y + alto[n], z);
      if (n === 6) p.rotation.x = 0.35;
      if (n === 1) p.rotation.y = 0.25;
      g.add(p);
      c.malha(new THREE.CylinderGeometry(0.15, 0.13, 0.014, 24), latao, x, BALCAO + y + 0.008, z - (n === 6 ? 0.06 : 0), g);
      const placa = c.malha(new THREE.PlaneGeometry(0.4, 0.09), basico({ map: etiqueta(nome), color: "#b9b4a8", toneMapped: false }), x, BALCAO + y - (y ? 0.075 : -0.045), y ? -0.026 : 0.44, g);
      placa.name = `placa-${n}`;
      return p;
    });
    // Reforço: pirulitos de algodão-doce e copos de reserva.
    for (let i = 0; i < 3; i++) {
      const p = criarComida(5, criarBalde);
      p.position.set(1.36, BALCAO + 0.62 + i * 0.32, 0.36);
      p.rotation.z = -0.5;
      p.scale.setScalar(0.8);
      g.add(p);
    }
  }

  uniforme() {
    const branco = new THREE.MeshStandardMaterial({ color: "#f8f3e6", roughness: 0.8, side: THREE.DoubleSide });
    const vermelho = new THREE.MeshStandardMaterial({ color: "#b3202e", roughness: 0.7 });
    const { corpo, cabeca } = this.moca;
    const avental = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.215, 0.42, 18, 1, true, Math.PI * 0.62, Math.PI * 0.76), branco);
    avental.position.y = 0.76;
    avental.scale.z = 0.86;
    // Touca de papel.
    const touca = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.2, 0.12, 24), branco), fita = new THREE.Mesh(new THREE.CylinderGeometry(0.202, 0.206, 0.035, 24), vermelho);
    touca.position.set(0, 0.285, -0.05);
    fita.position.set(0, 0.24, -0.05);
    corpo.add(avental);
    cabeca.add(touca, fita);
  }

  /** Alguém pediu a comida `n`; `x`, `z` é onde a pessoa está. */
  atender(n, x, z) {
    if (this.fila.length < 4) this.fila.push({ n, x, z, t: 0 });
  }

  /** `cliente`: a posição da própria pessoa, para o cumprimento e o olhar. */
  atualizar(dt, tempo, cliente) {
    const { moca } = this, pedido = this.fila[0];
    const alvo = pedido ?? (cliente && Math.hypot(cliente.x - this.x, cliente.z - this.z) < 5 ? cliente : null);
    const [mx] = moca.dados.p;
    moca.dados.r = alvo ? [Math.atan2(mx - alvo.x, this.atras - alvo.z), 0] : [Math.PI + Math.sin(tempo * 0.4) * 0.5, 0];
    if (pedido) {
      if (!pedido.t) moca.servir(pedido.n);
      pedido.t += dt;
      if (pedido.t > DEMORA) {
        this.fila.shift();
        moca.servir(-1);
        moca.dizer(["Bom filme!", "Tá quentinho!", "Volte sempre!", "Bom apetite!"][Math.floor(Math.random() * 4)]);
        this.oi = tempo + 40;
      }
    } else if (cliente && Math.hypot(cliente.x - this.x, cliente.z - this.z) < 3 && tempo > this.oi) {
      this.oi = tempo + 40;
      moca.dizer("Olá! O que vai ser hoje?");
    }
    moca.atualizar(dt, tempo);
    for (const s of this.saltos) {
      const { fase, a } = s.userData, f = (tempo * 0.9 + fase) % 1;
      s.position.set(-0.92 + Math.cos(a) * f * 0.36, BALCAO + 0.72 + f * 0.32 - f * f * 0.72, Math.sin(a) * f * 0.24);
      s.rotation.set(f * 9, a, 0);
    }
  }
}

function etiqueta(texto) {
  const c = Object.assign(document.createElement("canvas"), { width: 320, height: 72 });
  const g = c.getContext("2d");
  g.fillStyle = "#fff6df";
  g.fillRect(0, 0, 320, 72);
  g.strokeStyle = "#a8202c";
  g.lineWidth = 6;
  g.strokeRect(4, 4, 312, 64);
  g.fillStyle = "#5a1620";
  g.font = "bold 38px system-ui, sans-serif";
  g.textAlign = "center";
  g.textBaseline = "middle";
  g.fillText(texto, 160, 38, 292);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
