// O bartender do bar: atende quem pediu, na ordem, e cuida dos copos e da sujeira no chão.
import * as THREE from "three";
import { Avatar, criarCopo } from "../avatar.js";

const Z = -6.45; // entre o balcão e as prateleiras
const DEGRAU = 0.55; // estrado, para ele aparecer atrás do balcão
export const CORES_DOS_DRINKS = ["#ff5d8f", "#ffb627", "#4dd4ac", "#8f7bff", "#ff6b35"];

export class Bartender {
  constructor(cena) {
    this.cena = cena;
    const mundo = { tema: { assentos: [], piso: () => DEGRAU }, cenario: null };
    this.boneco = new Avatar(cena, {
      id: "ba", nome: "Zeca (bartender)", cor: "#2a2630", acess: 4, estilo: 0, p: [0, Z], r: [Math.PI, 0],
      assento: -1, mudo: false, pipoca: false,
    }, mundo);
    const preto = new THREE.MeshStandardMaterial({ color: "#14121a", roughness: 0.6 });
    for (const [x, giro] of [[-0.07, -Math.PI / 2], [0.07, Math.PI / 2]]) {
      const asa = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.12, 10), preto);
      asa.position.set(x * 0.8, 1.03, -0.165);
      asa.rotation.z = giro;
      this.boneco.corpo.add(asa);
    }
    this.fila = [];
    this.pedido = null;
    this.copos = [];
    this.gotas = [];
    this.pocas = [];
  }

  /** `x` é onde a pessoa está; `pronto` roda quando o copo chega ao balcão. */
  servir(x, pronto) {
    this.fila.push({ x: THREE.MathUtils.clamp(x, -5.2, 5.2), pronto, t: 0 });
  }

  /** Jato de um ponto, na direção para onde a pessoa olha. */
  vomitar(origem, frente) {
    const geo = new THREE.SphereGeometry(0.045, 6, 5);
    const verdes = ["#9bbf2a", "#c7b23a", "#7f9c1f"].map((color) => new THREE.MeshStandardMaterial({ color, roughness: 0.5 }));
    for (let i = 0; i < 90; i++) {
      const m = new THREE.Mesh(geo, verdes[i % 3]);
      m.visible = false;
      this.cena.add(m);
      const forca = 0.9 + Math.random() * 0.9;
      this.gotas.push({
        m, espera: i * 0.022, origem: origem.clone(),
        v: new THREE.Vector3(frente.x * forca + (Math.random() - 0.5) * 0.35, Math.random() * 0.5, frente.z * forca + (Math.random() - 0.5) * 0.35),
      });
    }
    const poca = new THREE.Mesh(new THREE.CircleGeometry(0.42, 20),
      new THREE.MeshStandardMaterial({ color: "#8ea625", roughness: 0.3, transparent: true, opacity: 0 }));
    poca.rotation.x = -Math.PI / 2;
    poca.position.set(origem.x + frente.x * 0.65, 0.012, origem.z + frente.z * 0.65);
    this.cena.add(poca);
    this.pocas.push({ m: poca, idade: 0 });
  }

  atualizar(dt, tempo) {
    const dados = this.boneco.dados;
    if (!this.pedido && this.fila.length) this.pedido = this.fila.shift();
    const pedido = this.pedido;
    dados.p = [pedido ? pedido.x : Math.sin(tempo * 0.23) * 1.6, Z];
    this.boneco.atualizar(dt, tempo);
    const { maos } = this.boneco;
    const chegou = pedido && Math.abs(this.boneco.grupo.position.x - pedido.x) < 0.12;
    if (chegou) {
      // Chacoalha a coqueteleira e põe o copo no balcão.
      pedido.t += dt;
      const s = Math.sin(pedido.t * 28) * 0.08;
      maos[0].position.set(-0.1, 0.92 + s, -0.34);
      maos[1].position.set(0.1, 0.92 + s, -0.34);
      if (pedido.t > 1.1) {
        const copo = criarCopo(CORES_DOS_DRINKS[Math.floor(Math.random() * CORES_DOS_DRINKS.length)]);
        copo.position.set(pedido.x, 1.24, -5.6);
        this.cena.add(copo);
        this.copos.push({ m: copo, idade: 0 });
        pedido.pronto?.(copo);
        this.pedido = null;
      }
    } else if (!pedido) maos[0].position.set(-0.12 + Math.cos(tempo * 5) * 0.04, 0.7 + Math.sin(tempo * 5) * 0.04, -0.33); // enxugando um copo

    this.copos = this.copos.filter((c) => {
      if ((c.idade += dt) < 2) return true;
      this.cena.remove(c.m);
      return false;
    });
    this.gotas = this.gotas.filter((g) => {
      if ((g.espera -= dt) > 0) return true;
      if (!g.m.visible) {
        g.m.visible = true;
        g.m.position.copy(g.origem);
      }
      g.v.y -= 7 * dt;
      g.m.position.addScaledVector(g.v, dt);
      if (g.m.position.y > 0.03) return true;
      this.cena.remove(g.m);
      return false;
    });
    this.pocas = this.pocas.filter((p) => {
      p.idade += dt;
      p.m.material.opacity = 0.85 * Math.min(1, p.idade / 1.5, (25 - p.idade) / 5);
      p.m.scale.setScalar(Math.min(1, 0.3 + p.idade / 2.5));
      if (p.idade < 25) return true;
      this.cena.remove(p.m);
      return false;
    });
  }
}
