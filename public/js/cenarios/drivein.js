// Drive-in: conversíveis retrô diante de um telão ao ar livre, sob a lua cheia.
import * as THREE from "three";
import * as T from "../texturas.js";
import { CARROS } from "../temas.js";
import { CenarioBase, aditivo, basico, caixa, juntar, padrao } from "./base.js";

const PINTURAS = ["#d8434a", "#3fb6a8", "#f0b63f", "#5c86d8", "#ef8f6a", "#8f6bd0", "#e8e0cc", "#57a35c"];

export default class DriveIn extends CenarioBase {
  construir() {
    this.corEspera.set("#ffd9a0");
    this.ceu("#050a24", "#12205a", "#39457e", 70);
    this.estrelas = this.estrelasNoCeu(this.leve ? 300 : 800, 66, 0.1);
    const lua = this.malha(new THREE.SphereGeometry(3.4, 32, 20), basico({ color: "#fff3d4", fog: false }), 34, 38, -42);
    this.pontos([lua.position.toArray()], { cor: "#ffe9b8", tamanho: 26, opacidade: 0.45 });
    const morros = this.malha(new THREE.CylinderGeometry(62, 62, 22, 64, 1, true),
      basico({ map: T.horizonte("morros", "#0b1130"), transparent: true, side: THREE.BackSide, fog: false }), 0, 5, 0);
    morros.material.map.wrapS = THREE.RepeatWrapping;
    morros.material.map.repeat.x = 2;

    this.terreno();
    this.telao();
    this.carros();
    this.enfeites();
    this.criarComputador({ facho: "#ffcf6b" });
    this.criarPipoqueira();
    this.cabines();
    this.criarFeixe([0, 7.2, 19.6], 0.9);
    this.colisores.push([-14, 14, -19, -17]);

    this.ambiente.color.set("#9fb4ff");
    this.ambiente.groundColor.set("#2c2a3a");
    this.luar = new THREE.DirectionalLight("#b9c8ff", 1);
    this.luar.position.set(20, 26, 10);
    this.postes = [[-9, 5.2, 13], [9, 5.2, 13]].map((p) => {
      const l = new THREE.PointLight("#ffb765", 1, 0, 1.5);
      l.position.set(...p);
      this.cena.add(l);
      return l;
    });
    this.cena.add(this.luar);
  }

  terreno() {
    const rampa = (x0, x1, z0, z1, mat, escala, dy = 0) => {
      const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0, 1, 24).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
      const { position: p, uv } = g.attributes;
      for (let i = 0; i < p.count; i++) {
        p.setY(i, this.tema.piso(p.getX(i), p.getZ(i)) + dy);
        uv.setXY(i, p.getX(i) * escala, p.getZ(i) * escala);
      }
      g.computeVertexNormals();
      return this.malha(g, mat);
    };
    const grama = padrao({ color: "#39613f", roughness: 1 });
    rampa(-65, 65, -65, 65, grama, 1, -0.05);
    rampa(-17, 17, -14, 19, padrao({ map: T.asfalto(), roughness: 1 }), 0.25);
    // Vagas pintadas no chão
    const tinta = padrao({ color: "#e9e2cf", roughness: 1 });
    for (const z of [-5.5, 1.5, 8.5]) for (const x of [-14.6, -7.35, 7.35, 14.6]) {
      this.bloco(caixa(0.14, 0.02, 5), tinta, x, this.tema.piso(x, z) + 0.02, z, { rx: -0.062 });
    }
  }

  telao() {
    this.criarTela({
      luz: 300, espera: 80, angulo: 1.3,
      cartaz: {
        titulo: "Drive-in Luar", fundo: ["#1f5f6e", "#0b1c33"], detalhe: "#ffcf6b", claro: "#fff4dc",
        enfeite: (g, l) => { g.fillStyle = "#fff1c9"; g.beginPath(); g.arc(l * 0.82, 150, 62, 0, 7); g.fill(); g.fillStyle = "#18505f"; g.beginPath(); g.arc(l * 0.835, 135, 56, 0, 7); g.fill(); },
      },
    });
    const { largura, altura, y, z } = this.tema.tela;
    const branco = padrao({ color: "#e9e4d6" }), viga = padrao({ color: "#7a4a3a" });
    this.bloco(caixa(largura + 1.2, altura + 1.2, 0.5), branco, 0, y, z - 0.35);
    for (let i = -4; i <= 4; i++) {
      this.bloco(caixa(0.3, y + altura / 2, 0.3), viga, i * 3.1, (y + altura / 2) / 2, z - 0.9);
      this.bloco(caixa(0.2, 9, 0.2), viga, i * 3.1, 4, z - 3, { rx: 0.5 });
    }
    this.lampadas = this.pontos(Array.from({ length: 64 }, (_, i) => {
      const t = i / 63;
      return [(t - 0.5) * (largura + 1), y + altura / 2 + 0.75, z];
    }), { cor: "#ffd98a", tamanho: 0.7 });
  }

  carros() {
    const p = (l, a, f, r, x, y, z, rx = 0) => caixa(l, a, f, r).rotateX(rx).translate(x, y, z);
    const roda = (x, z, r, l) => new THREE.CylinderGeometry(r, r, l, 20).rotateZ(Math.PI / 2).translate(x, 0.34, z);
    const lataria = juntar([
      p(1.86, 0.44, 4.4, 0.16, 0, 0.52, 0), // base
      p(1.8, 0.34, 1.55, 0.14, 0, 0.82, -1.35), // capô
      p(1.8, 0.36, 1.05, 0.14, 0, 0.84, 1.6), // porta-malas
      p(0.13, 0.36, 1.9, 0.05, -0.86, 0.84, 0.2), p(0.13, 0.36, 1.9, 0.05, 0.86, 0.84, 0.2), // portas
      p(0.12, 0.3, 0.9, 0.05, -0.84, 1.06, 1.75, -0.18), p(0.12, 0.3, 0.9, 0.05, 0.84, 1.06, 1.75, -0.18), // rabo de peixe
    ]);
    const cromo = juntar([
      p(1.96, 0.16, 0.16, 0.06, 0, 0.42, -2.22), p(1.96, 0.16, 0.16, 0.06, 0, 0.42, 2.22),
      p(1.1, 0.2, 0.06, 0.02, 0, 0.68, -2.2),
      p(1.66, 0.05, 0.05, 0.02, 0, 1.4, -0.5), p(0.05, 0.5, 0.05, 0.02, -0.82, 1.18, -0.56, -0.22), p(0.05, 0.5, 0.05, 0.02, 0.82, 1.18, -0.56, -0.22),
      ...[-0.94, 0.94].flatMap((x) => [-1.4, 1.4].map((z) => roda(x, z, 0.17, 0.05))),
    ]);
    const borracha = juntar([
      ...[-0.8, 0.8].flatMap((x) => [-1.4, 1.4].map((z) => roda(x, z, 0.34, 0.26))),
      new THREE.TorusGeometry(0.17, 0.02, 8, 24).rotateX(-0.5).translate(-0.42, 0.98, -0.32),
    ]);
    const banco = juntar([p(1.56, 0.2, 0.62, 0.08, 0, 0.5, 0.36), p(1.56, 0.66, 0.18, 0.08, 0, 0.82, 0.72, 0.16)]);
    const farol = juntar([-0.68, 0.68].map((x) => new THREE.CylinderGeometry(0.15, 0.15, 0.08, 20).rotateX(Math.PI / 2).translate(x, 0.74, -2.16)));
    const lanterna = juntar([-0.84, 0.84].map((x) => new THREE.SphereGeometry(0.075, 12, 10).translate(x, 1.02, 2.2)));
    const vidro = p(1.6, 0.46, 0.02, 0, 0, 1.17, -0.54, -0.22);
    this.matFarol = basico({ color: "#fff2c8" });
    this.matLanterna = basico({ color: "#ff3b30" });
    const matrizes = CARROS.map(({ x, z }) => new THREE.Matrix4().makeRotationX(-0.062).setPosition(x, this.tema.piso(x, z), z));
    const [pintura] = this.instancias([
      [lataria, padrao({ color: "#ffffff", roughness: 0.3, metalness: 0.15 })],
      [cromo, padrao({ color: "#eef2f6", metalness: 0.75, roughness: 0.2 })],
      [borracha, padrao({ color: "#17171b" })],
      [banco, padrao({ color: "#f3e6d0", roughness: 0.6 })],
      [farol, this.matFarol], [lanterna, this.matLanterna],
      [vidro, padrao({ color: "#cfe6ff", transparent: true, opacity: 0.16, roughness: 0.05, depthWrite: false })],
    ], matrizes);
    CARROS.forEach(({ x, z }, i) => {
      pintura.setColorAt(i, new THREE.Color(PINTURAS[(i * 5) % PINTURAS.length]));
      this.colisores.push([x - 0.95, x + 0.95, z - 2.2, z + 2.2]);
    });
    // Um par de fachos, levado até o carro que buzinar.
    const geo = new THREE.CylinderGeometry(0.12, 1.1, 6, 20, 1, true).translate(0, -3, 0).rotateX(Math.PI / 2 + 0.03);
    const mapa = T.coluna();
    mapa.flipY = false;
    this.fachos = new THREE.Group();
    this.matFacho = aditivo({ map: mapa, color: "#ffe9b0", side: THREE.DoubleSide, opacity: 0 });
    for (const x of [-0.68, 0.68]) this.malha(geo, this.matFacho, x, 0.74, -2.2, this.fachos);
    this.cena.add(this.fachos);
    this.buzina = -99;
  }

  enfeites() {
    const poste = padrao({ color: "#3a3f52" });
    for (const x of [-9, 9]) {
      this.bloco(new THREE.CylinderGeometry(0.07, 0.09, 5.4), poste, x, 2.7 + 1.3, 13);
      this.bloco(caixa(1.4, 0.12, 0.4, 0.04), poste, x, 6.6, 13);
    }
    this.pontos([-9, 9].map((x) => [x, 6.4, 13]), { cor: "#ffb765", tamanho: 3.2, opacidade: 0.8 });
    // Caixinhas de som entre as vagas
    for (const z of [-5.5, 1.5, 8.5]) for (const x of [-7.35, 7.35]) {
      const y = this.tema.piso(x, z);
      this.bloco(new THREE.CylinderGeometry(0.04, 0.05, 1.2), poste, x, y + 0.6, z);
      this.bloco(caixa(0.3, 0.36, 0.2, 0.05), padrao({ color: "#d8d2c4" }), x, y + 1.3, z);
    }
    // Pinheiros em volta do terreno
    const copa = new THREE.ConeGeometry(1.6, 3, 8), tronco = new THREE.CylinderGeometry(0.2, 0.25, 1.6, 7);
    const arvore = juntar([copa.clone().translate(0, 2.6, 0), copa.clone().scale(0.78, 0.85, 0.78).translate(0, 4.1, 0), copa.clone().scale(0.5, 0.7, 0.5).translate(0, 5.4, 0)]);
    const lugares = [];
    for (let i = 0; i < 46; i++) {
      const lado = i % 2 ? 1 : -1;
      const [x, z] = i < 34 ? [lado * (21 + Math.random() * 10), -24 + (i / 34) * 48] : [-22 + (i - 34) * 4, 24 + Math.random() * 6];
      const s = 0.9 + Math.random() * 0.8;
      lugares.push(new THREE.Matrix4().makeScale(s, s, s).setPosition(x, this.tema.piso(x, z), z));
    }
    this.instancias([[arvore, padrao({ color: "#1f4a38", roughness: 1, flatShading: true })], [tronco.translate(0, 0.8, 0), padrao({ color: "#4a3326" })]], lugares);
    this.malha(new THREE.PlaneGeometry(9, 3.2), basico({ map: T.neon(["Drive-in Luar", "FILMES SOB AS ESTRELAS"], ["#ff5d8f", "#5fe0ff"]), transparent: true, fog: false }), 0, 10.4, 23).rotation.y = Math.PI;
    for (const x of [-4, 4]) this.bloco(new THREE.CylinderGeometry(0.1, 0.12, 11), poste, x, 6.4, 23.2);
    this.vagalumes = this.pontos(Array.from({ length: this.leve ? 20 : 50 }, () =>
      [(Math.random() < 0.5 ? -1 : 1) * (15 + Math.random() * 6), 1.4 + Math.random() * 2.2, -14 + Math.random() * 32]), { cor: "#d8ff7a", tamanho: 0.22 });
  }

  cabines() {
    // Trailers atrás do computador e da pipoqueira.
    for (const [alvo, cor, nome, tinta] of [[this.tema.computador, "#3a7d8c", "PROJEÇÃO", "#ffcf6b"], [this.tema.petisco, "#c8493f", "LANCHES", "#ffe066"]]) {
      const g = this.lugar(alvo);
      this.malha(caixa(4.2, 2.7, 1.8, 0.3), padrao({ color: cor, roughness: 0.4 }), 0, 1.75, -1.6, g);
      this.malha(caixa(4.24, 0.3, 1.84, 0.1), padrao({ color: "#f3ead6" }), 0, 1.5, -1.6, g);
      this.malha(new THREE.PlaneGeometry(3, 0.95), basico({ map: T.neon([nome], [tinta], 1024, 330), transparent: true }), 0, 3.72, -0.9, g);
      this.malha(caixa(3.1, 0.95, 0.08, 0.04), padrao({ color: "#14182a" }), 0, 3.72, -0.97, g);
      const [x, z] = alvo.movel;
      this.colisorGirado(x - Math.sin(alvo.giro) * 1.4, z - Math.cos(alvo.giro) * 1.4, 1.6, 0.6, 0);
    }
    // Torre do projetor
    this.bloco(caixa(1.6, 1.3, 1.4, 0.08), padrao({ color: "#7a4a3a" }), 0, 7.2, 20.4);
    for (const x of [-0.6, 0.6]) this.bloco(caixa(0.16, 6, 0.16), padrao({ color: "#3a3f52" }), x, 4, 20.4);
  }

  brincar(assento) {
    const carro = CARROS[Math.floor(assento / 2)];
    if (carro) {
      this.fachos.position.set(carro.x, this.tema.piso(carro.x, carro.z), carro.z);
      this.buzina = this.agora;
    }
    return "buzina";
  }

  animar(dt, tempo, sessao) {
    const l = 1 - sessao;
    this.agora = tempo;
    this.ambiente.intensity = 0.75 + l * 0.75;
    this.luar.intensity = 0.7 + l * 0.6;
    this.postes.forEach((p) => (p.intensity = 8 + l * 48));
    this.matFarol.color.setRGB(1, 0.9, 0.7).multiplyScalar(0.25 + l * 0.8);
    this.matLanterna.color.setRGB(1, 0.12, 0.1).multiplyScalar(0.5 + l * 0.5);
    this.lampadas.material.opacity = 0.25 + l * (0.5 + 0.2 * Math.sin(tempo * 4));
    this.vagalumes.material.opacity = 0.45 + 0.4 * Math.sin(tempo * 1.7);
    this.vagalumes.position.set(Math.sin(tempo * 0.4) * 0.6, Math.sin(tempo * 0.7) * 0.3, Math.cos(tempo * 0.3) * 0.6);
    const t = tempo - this.buzina;
    this.matFacho.opacity = t < 1 ? 0.5 * Math.abs(Math.cos(t * Math.PI * 2)) : 0;
    this.fachos.visible = t < 1;
  }
}
