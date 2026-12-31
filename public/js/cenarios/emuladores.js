// Sala de um console: uma planta só, vestida com o tema dos jogos da época (decoracao.js).
import * as THREE from "three";
import { CORES_CONTROLES, consoleDaArea, novoConsole } from "../consoles.js";
import { criarConsole, criarControle, escreverRotulo, logo } from "../consolesmodelo.js";
import { AREAS, CONSOLE, TELAO, mesinhasDe } from "../lugares.js";
import { tela } from "../texturas.js";
import { TexturaDoFilme, basico, caixa, padrao } from "./base.js";
import { DECORACAO, paineis, poster, telaDeFliperama } from "./decoracao.js";
import { Estantes, placaDaLocadora } from "./estantes.js";
import { Lugar, letreiro } from "./lugar.js";

export default class SalaDeConsole extends Lugar {
  construir() {
    this.def = consoleDaArea(Object.keys(AREAS).find((a) => AREAS[a] === this.tema));
    const { id, nome, cor: corDaSala } = this.def;
    const d = DECORACAO[id];
    const { jogos } = d;
    const { x0, x1, z0, z1 } = this.tema.limites;
    const alt = this.tema.altura, meioZ = (z0 + z1) / 2;
    const parede = padrao({ color: d.parede, roughness: 0.9 });
    const escuro = padrao({ color: "#14151c", roughness: 0.6 });
    const madeira = padrao({ color: "#6b4226", roughness: 0.55 });
    const moldura = padrao({ color: d.moldura, roughness: 0.5 });
    this.chao(x0, x1, z0, z1, 0, padrao({ map: d.carpete(), roughness: 1 }), 0.3);
    this.bloco(new THREE.PlaneGeometry(x1 - x0, alt), parede, 0, alt / 2, z0);
    this.bloco(new THREE.PlaneGeometry(x1 - x0, alt), parede, 0, alt / 2, z1, { ry: Math.PI });
    for (const l of [-1, 1]) this.bloco(new THREE.PlaneGeometry(z1 - z0, alt), parede, l * x1, alt / 2, meioZ, { ry: -l * Math.PI / 2 });
    this.bloco(new THREE.PlaneGeometry(x1 - x0, z1 - z0), padrao({ color: "#0d0e1e" }), 0, alt, meioZ, { rx: Math.PI / 2 });
    // Fitas de luz e o painel de uma fase em cada parede lateral.
    const fases = paineis(id);
    for (const l of [-1, 1]) {
      d.fitas.forEach((cor, i) => this.bloco(caixa(0.03, 0.05, z1 - z0), basico({ color: cor }), l * (x1 - 0.03), 5.75 + i * 0.15, meioZ));
      this.bloco(caixa(0.08, 3.18, 8.18), moldura, l * (x1 - 0.03), 3.9, -0.25);
      const fase = this.placa(fases[(l + 1) / 2], 8, 3, l * (x1 - 0.08), 3.9, -0.25, -l * Math.PI / 2);
      fase.material.color.setScalar(0.8); // um pouco abaixo do telão, para não competir com ele
    }

    // Telão: uma televisão de tubo enorme, entre dois pôsteres e os enfeites da sala.
    const { x, y, largura, altura } = TELAO;
    this.bloco(caixa(largura + 0.5, altura + 0.5, 0.16, 0.06), padrao({ color: "#1d1e26", roughness: 0.4 }), x, y, z0 + 0.06);
    this.cartaz = tela(1024, 768, () => {});
    this.tela = this.malha(new THREE.PlaneGeometry(largura, altura), basico({ map: this.cartaz, toneMapped: false }), x, y, z0 + 0.15);
    for (const l of [-1, 1]) {
      this.solido(escuro, l * 3.35, z0 + 0.45, 0.6, 0.55, 1.9);
      for (const [cy, r] of [[0.5, 0.2], [1.02, 0.2], [1.5, 0.11]]) {
        this.bloco(new THREE.CylinderGeometry(r, r, 0.03, 28), padrao({ color: "#3a3c48", roughness: 0.5 }), l * 3.35, cy, z0 + 0.73, { rx: Math.PI / 2 });
        this.bloco(new THREE.SphereGeometry(r * 0.4, 16, 10), escuro, l * 3.35, cy, z0 + 0.73);
      }
    }
    jogos.forEach(([titulo, cor], i) => {
      const px = [-7.35, -5.25, 5.25, 7.35][i];
      this.bloco(caixa(1.78, 2.5, 0.08), moldura, px, 4.35, z0 + 0.03);
      this.placa(poster(id, titulo, cor, i), 1.66, 2.37, px, 4.35, z0 + 0.09).material.color.setScalar(0.8);
    });
    d.enfeite(this, z0 + 1);

    // Móvel e console.
    this.solido(madeira, CONSOLE.x, CONSOLE.z, 1.3, 0.75, CONSOLE.altura);
    this.console = criarConsole(this.def);
    this.console.grupo.position.set(CONSOLE.x, CONSOLE.altura, CONSOLE.z);
    this.cena.add(this.console.grupo);

    // Uma mesinha, um pufe, um controle e um fio por jogador.
    this.lugares = mesinhasDe(this.def.controles).map((m, n) => {
      const cor = CORES_CONTROLES[n];
      this.solido(madeira, m.x, m.z, 0.55, 0.42, m.altura);
      this.bloco(new THREE.CylinderGeometry(0.33, 0.4, 0.42, 28), padrao({ color: cor, roughness: 0.85 }), m.x, 0.21, m.z + 1.15);
      this.bloco(new THREE.SphereGeometry(0.34, 28, 12).scale(1, 0.3, 1), padrao({ color: cor, roughness: 0.85 }), m.x, 0.42, m.z + 1.15);
      const controle = criarControle(this.def, cor);
      this.cena.add(controle);
      const fio = this.malha(new THREE.BufferGeometry(), padrao({ color: "#24262e", roughness: 0.6 }));
      const placaNome = letreiro("", { cor, largura: 384, altura: 96 });
      this.placa(placaNome, 0.5, 0.125, m.x, m.altura + 0.08, m.z - 0.18);
      return { ...m, controle, fio, nome: placaNome };
    });

    // Fliperamas nas laterais, embaixo dos painéis, e estantes de cartuchos ao lado da porta.
    jogos.forEach(([titulo, cor], i) => {
      const l = i < 2 ? -1 : 1, pz = i % 2 ? 0.9 : -1.4;
      const fx = l * (x1 - 0.55), ry = -l * Math.PI / 2;
      const em = new THREE.Matrix4().makeRotationY(ry).setPosition(fx, 0, pz);
      const lateral = padrao({ color: cor, roughness: 0.5 });
      this.bloco(caixa(0.96, 1, 0.9, 0.03), escuro, 0, 0.5, 0, { em });
      this.bloco(caixa(0.96, 1.15, 0.5, 0.03), escuro, 0, 1.5, -0.18, { em });
      for (const d of [-0.5, 0.5]) {
        this.bloco(caixa(0.05, 1.02, 0.94), lateral, d, 0.51, 0, { em });
        this.bloco(caixa(0.05, 1.12, 0.56), lateral, d, 1.55, -0.18, { em });
      }
      this.bloco(new THREE.PlaneGeometry(0.8, 0.65), basico({ map: telaDeFliperama(titulo, cor, i), toneMapped: false }), 0, 1.42, 0.09, { em });
      this.bloco(new THREE.PlaneGeometry(0.88, 0.22), basico({ map: letreiro(titulo, { cor }) }), 0, 1.94, 0.09, { em });
      this.bloco(caixa(0.92, 0.06, 0.34, 0.02), padrao({ color: "#3a3c48" }), 0, 1.03, 0.24, { rx: 0.15, em });
      this.bloco(new THREE.SphereGeometry(0.04, 14, 10), padrao({ color: "#d63a2f", roughness: 0.3 }), -0.25, 1.17, 0.24, { em });
      this.bloco(new THREE.CylinderGeometry(0.012, 0.012, 0.12, 8), escuro, -0.25, 1.1, 0.24, { em });
      for (const d of [0.05, 0.17, 0.29]) this.bloco(new THREE.CylinderGeometry(0.035, 0.035, 0.03, 16), lateral, d, 1.08, 0.24, { em });
      this.colisores.push([fx - 0.5, fx + 0.5, pz - 0.52, pz + 0.52]);
    });
    for (const l of [-1, 1]) {
      const px = l * 5;
      this.solido(madeira, px, z1 - 0.22, 3, 0.4, 0.12);
      for (const py of [0.75, 1.4, 2.05]) this.bloco(caixa(3, 0.05, 0.4), madeira, px, py, z1 - 0.22);
      for (const d of [-1.5, 1.5]) this.bloco(caixa(0.06, 2.1, 0.4), madeira, px + d, 1.03, z1 - 0.22);
      const tons = ["#7d818b", "#d63a2f", "#3d8bff", "#4fbf5a", "#f2c230", "#8a5cff"].map((c) => padrao({ color: c, roughness: 0.6 }));
      for (let j = 0; j < 3; j++) for (let i = 0; i < 22; i++) {
        if ((i * 5 + j * 3) % 11 === 0) continue;
        this.bloco(caixa(0.1, 0.34, 0.24), tons[(i * 3 + j * 5 + (l > 0)) % 6], px - 1.32 + i * 0.126, [0.3, 0.95, 1.6][j], z1 - 0.24);
      }
    }

    // Os jogos deste console na locadora, só para ver: dez de cada lado do telão.
    this.estantes = new Estantes(this, [-1, 1].map((l) => ({ plataforma: this.def.imita, console: this.def, x: l * (x1 - 0.21), z: -6.1, l: 3.1, ry: -l * Math.PI / 2 })),
      { madeira, fundo: escuro, placa: placaDaLocadora });

    // Sofá de quem só assiste.
    const tecido = padrao({ color: d.sofa, roughness: 0.9 });
    this.bloco(caixa(5.8, 0.42, 0.85, 0.12), tecido, 0, 0.25, 3.65);
    this.bloco(caixa(5.8, 0.75, 0.26, 0.12), tecido, 0, 0.75, 4.1);
    for (const d of [-2.95, 2.95]) this.bloco(caixa(0.26, 0.65, 0.95, 0.1), tecido, d, 0.36, 3.7);
    this.colisores.push([-3.05, 3.05, 3.3, 4.25]);

    this.placa(letreiro(nome.toUpperCase(), { cor: corDaSala, largura: 1024, altura: 160 }), 3.2, 0.5, 0, y + altura / 2 + 0.66, z0 + 0.1);
    this.porta3d(0, z1 - 0.1, Math.PI, "#1d2b52");
    this.placa(letreiro("TROCAR DE SALA", { cor: "#ffd27a", largura: 768 }), 2.8, 0.47, 0, 3.6, z1 - 0.2, Math.PI);
    this.luzes(d.ceu, d.chao, 1.35, [[d.luzes[0], 16, -6.5, 3.8, -4], [d.luzes[1], 16, 6.5, 3.8, -4], ["#ffe2bd", 26, 0, 5, 1.5], ["#e6dcff", 14, 0, 4, 5.5]]);
    this.brilhoDaTela = new THREE.PointLight("#9fc4ff", 10, 9, 1.6);
    this.brilhoDaTela.position.set(0, 2.6, z0 + 1.6);
    this.cena.add(this.brilhoDaTela);
    this.mostrarConsole(novoConsole(this.def.controles), () => "");
  }

  mostrarJogos(jogos) {
    return this.estantes.mostrar(jogos);
  }

  /** Controles na mão de quem pegou, nomes nas mesinhas, cartucho e o recado do telão. */
  mostrarConsole(estado, nomeDe) {
    this.lugares.forEach((l, n) => {
      const id = estado.controles[n];
      const texto = id ? nomeDe(id) : `CONTROLE ${n + 1}`;
      if (l.texto !== texto) l.nome.userData.escrever((l.texto = texto));
      if (l.naMao === !!id) return;
      l.naMao = !!id;
      l.controle.position.set(l.x, id ? 0.98 : l.altura, l.z + (id ? 0.72 : 0));
      l.controle.rotation.x = id ? 0.45 : 0;
      this.esticarFio(l, n);
    });
    const { console: c } = this;
    c.cartucho.visible = !!estado.dono;
    c.led.material.color.set(estado.pronto ? "#ff4b3a" : "#3a0c0a");
    if (estado.jogo && c.jogo !== estado.jogo) escreverRotulo(c.rotulo, (c.jogo = estado.jogo));
    this.recado(!estado.dono ? [`Coloque um ${this.def.disco ? "disco" : "cartucho"} no console`, "Chegue perto do console e aperte E"]
      : !estado.pronto ? [estado.jogo, `${nomeDe(estado.dono)} está ligando o console…`]
        : [estado.jogo, "Recebendo a imagem…"]);
  }

  esticarFio(l, n) {
    const [px, py, pz] = this.console.portas[n];
    const de = new THREE.Vector3(CONSOLE.x + px, CONSOLE.altura + py, CONSOLE.z + pz);
    const { x, y, z } = l.controle.position;
    const curva = new THREE.CatmullRomCurve3([
      de, new THREE.Vector3(de.x, CONSOLE.altura + 0.03, de.z + 0.13), new THREE.Vector3(de.x * 1.2, 0.03, de.z + 0.4),
      new THREE.Vector3((de.x + x) / 2, 0.03, (de.z + l.z) / 2 - 0.2), new THREE.Vector3(x, 0.03, l.z - 0.55),
      new THREE.Vector3(x, l.altura + 0.03, l.z - 0.25), new THREE.Vector3(x, y + 0.03, z - 0.09),
    ], false, "catmullrom", 0.35);
    l.fio.geometry.dispose();
    l.fio.geometry = new THREE.TubeGeometry(curva, 48, 0.009, 6);
  }

  recado(linhas) {
    const chave = linhas.join("|");
    if (chave === this.recadoAtual) return;
    this.recadoAtual = chave;
    const c = this.cartaz.image, g = c.getContext("2d");
    const fundo = g.createRadialGradient(512, 340, 40, 512, 384, 700);
    fundo.addColorStop(0, "#2b2f7a");
    fundo.addColorStop(1, "#090a1c");
    g.fillStyle = fundo;
    g.fillRect(0, 0, c.width, c.height);
    this.logoDoTelao ??= logo(this.def.nome, "rgba(0,0,0,0)");
    g.drawImage(this.logoDoTelao.image, 162, 170, 700, 219);
    g.textAlign = "center";
    g.fillStyle = "#fff4dc";
    g.font = "bold 50px system-ui, sans-serif";
    g.fillText(linhas[0], 512, 500, 940);
    g.fillStyle = "#a9b6ff";
    g.font = "36px system-ui, sans-serif";
    g.fillText(linhas[1], 512, 566, 940);
    this.cartaz.needsUpdate = true;
  }

  /** Passa a mostrar o jogo no telão; nulo volta ao recado. */
  exibirJogo(video) {
    this.jogo = video;
    if (!video) this.trocarImagem(null);
  }

  trocarImagem(textura) {
    this.texVideo?.dispose();
    this.texVideo = textura;
    this.tela.material.map = textura ?? this.cartaz;
    this.tela.material.needsUpdate = true;
  }

  animar(dt, tempo) {
    const v = this.jogo;
    if (v?.videoWidth && v.readyState >= 2) {
      const tamanho = `${v.videoWidth}x${v.videoHeight}`;
      if (!this.texVideo || tamanho !== this.tamanhoVideo) {
        this.tamanhoVideo = tamanho;
        const t = new TexturaDoFilme(v);
        t.colorSpace = THREE.SRGBColorSpace;
        this.trocarImagem(t);
      }
    } else if (this.texVideo) this.trocarImagem(null);
    this.brilhoDaTela.intensity = 9 + Math.sin(tempo * 2.3) * 1.5;
  }

  remover() {
    this.removido = true;
    this.logoDoTelao?.dispose();
    super.remover();
  }
}
