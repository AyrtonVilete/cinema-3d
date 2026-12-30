// O acabamento da corrida levado para as salas e os jogos: sombras, reflexo no chão,
// mapa de ambiente, relevo, brilho das lâmpadas, fachos de luz e torcida.
// A tela do filme não passa por nada disto.
import * as THREE from "three";
import { LISTA } from "./consoles.js";
import { ambiente, materialFacho, normaisDoAsfalto, pessoaQuePula, vidro } from "./kartvisual.js";

// Chão que espelha (só salas de piso plano) e quanto.
const ESPELHOS = { saguao: 0.1, bar: 0.16, kart: 0.3, quadra: 0.1, diversao: 0.16, lan: 0.12, locadora: 0.12, ...Object.fromEntries(LISTA.map((c) => [c.area, 0.12])) };
const AO_AR_LIVRE = ["piscina", "drivein", "quadra", "arena"];
const COM_TORCIDA = ["quadra", "arena"];

export function nivelDasSalas(grafico, toque) {
  if (grafico === "baixo") return { sombra: 0, espelho: 0, brilho: false };
  if (grafico === "medio" || toque) return { sombra: 1024, espelho: 0, brilho: !toque };
  return { sombra: 2048, espelho: 1024, brilho: true };
}

// ---------- brilho em volta do que emite luz ----------

function criarBrilho(render) {
  const alvo = (profundidade) => new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, depthBuffer: profundidade });
  const cena = alvo(true), a = alvo(false), b = alvo(false);
  const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  const vertexShader = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }";
  const passo = (fragmentShader, uniforms, extra) => new THREE.ShaderMaterial({ vertexShader, fragmentShader, uniforms, depthTest: false, depthWrite: false, ...extra });
  const claro = passo(`uniform sampler2D t; varying vec2 vUv;
    void main(){ vec3 c = texture2D(t, vUv).rgb; float m = max(c.r, max(c.g, c.b));
      gl_FragColor = vec4(c * smoothstep(0.62, 1.1, m), 1.0); }`, { t: { value: cena.texture } });
  const borrar = passo(`uniform sampler2D t; uniform vec2 d; varying vec2 vUv;
    void main(){ vec3 c = texture2D(t, vUv).rgb * 0.227;
      c += (texture2D(t, vUv + d * 1.385).rgb + texture2D(t, vUv - d * 1.385).rgb) * 0.316;
      c += (texture2D(t, vUv + d * 3.231).rgb + texture2D(t, vUv - d * 3.231).rgb) * 0.070;
      gl_FragColor = vec4(c, 1.0); }`, { t: { value: null }, d: { value: new THREE.Vector2() } });
  const somar = passo(`uniform sampler2D t; uniform float forca; varying vec2 vUv;
    void main(){ gl_FragColor = vec4(texture2D(t, vUv).rgb * forca, 1.0);
      #include <colorspace_fragment>
    }`, { t: { value: a.texture }, forca: { value: 0.5 } }, { blending: THREE.AdditiveBlending, transparent: true });
  const quadro = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), claro);
  const tamanho = new THREE.Vector2();
  const usar = (material, destino) => {
    quadro.material = material;
    render.setRenderTarget(destino);
    render.render(quadro, camera);
  };
  return {
    /** Soma o brilho por cima da imagem já desenhada, sem alterar o que está nela. */
    aplicar(sala, olho, forca, esconder, luzes, tela) {
      render.getDrawingBufferSize(tamanho);
      const l = Math.max(1, Math.round(tamanho.x / 4)), h = Math.max(1, Math.round(tamanho.y / 4));
      if (a.width !== l || a.height !== h) for (const x of [cena, a, b]) x.setSize(l, h);
      const antes = esconder.map((o) => o.visible);
      esconder.forEach((o) => (o.visible = false));
      const sombras = render.shadowMap.autoUpdate;
      render.shadowMap.autoUpdate = false;
      // Com as luzes apagadas, só sobra na imagem o que emite luz sozinho.
      const forcas = luzes.map((l) => l.intensity);
      luzes.forEach((l) => (l.intensity = 0));
      const reflexo = sala.environmentIntensity, fundo = sala.background;
      sala.environmentIntensity = 0;
      sala.background = null;
      render.setClearColor(0x000000, 1);
      // A tela entra apagada: não brilha, mas continua tapando o que está atrás.
      const corDaTela = tela?.material.color.clone();
      tela?.material.color.setScalar(0);
      render.setRenderTarget(cena);
      render.render(sala, olho);
      luzes.forEach((l, i) => (l.intensity = forcas[i]));
      sala.environmentIntensity = reflexo;
      sala.background = fundo;
      if (corDaTela) tela.material.color.copy(corDaTela);
      render.shadowMap.autoUpdate = sombras;
      esconder.forEach((o, i) => (o.visible = antes[i]));
      usar(claro, a);
      for (const raio of [1, 2.2]) {
        borrar.uniforms.t.value = a.texture;
        borrar.uniforms.d.value.set(raio / l, 0);
        usar(borrar, b);
        borrar.uniforms.t.value = b.texture;
        borrar.uniforms.d.value.set(0, raio / h);
        usar(borrar, a);
      }
      somar.uniforms.forca.value = forca;
      render.autoClear = false;
      usar(somar, null);
      render.autoClear = true;
    },
  };
}

// ---------- torcida em volta ----------

function torcida({ x0, x1, z0, z1 }, relogio) {
  const grupo = new THREE.Group();
  const filas = 6, lugar = 0.62, folga = 2.5;
  const lados = [[x1 - x0, (x0 + x1) / 2, z0 - folga, 0], [x1 - x0, (x0 + x1) / 2, z1 + folga, Math.PI],
    [z1 - z0, x0 - folga, (z0 + z1) / 2, Math.PI / 2], [z1 - z0, x1 + folga, (z0 + z1) / 2, -Math.PI / 2]];
  const corpo = new THREE.BoxGeometry(0.4, 0.55, 0.26).translate(0, 0.28, 0);
  const cabeca = new THREE.IcosahedronGeometry(0.16, 0).translate(0, 0.72, 0);
  const roupa = pessoaQuePula(relogio), pele = pessoaQuePula(relogio);
  const degrau = new THREE.MeshStandardMaterial({ color: "#6d737e", roughness: 0.85 });
  const camisas = ["#e2373f", "#f2d02c", "#2f81f7", "#f4f1e6", "#3fb950", "#f062b0"].map((c) => new THREE.Color(c));
  const peles = ["#f2c7a5", "#d99c72", "#b9774f", "#8d5a3b"].map((c) => new THREE.Color(c));
  const o = new THREE.Object3D();
  for (const [comprimento, x, z, giro] of lados) {
    const lance = new THREE.Group();
    lance.position.set(x, 0, z);
    lance.rotation.y = giro; // a torcida olha para +z do lance, o centro do campo
    const porFila = Math.floor(comprimento / lugar), total = porFila * filas;
    const corpos = new THREE.InstancedMesh(corpo, roupa, total), cabecas = new THREE.InstancedMesh(cabeca, pele, total);
    const degraus = new THREE.InstancedMesh(new THREE.BoxGeometry(comprimento, 1, 0.7), degrau, filas);
    for (let f = 0; f < filas; f++) {
      const topo = 1.2 + f * 0.5;
      o.position.set(0, topo / 2, -f * 0.7);
      o.scale.set(1, topo, 1);
      o.updateMatrix();
      degraus.setMatrixAt(f, o.matrix);
    }
    o.scale.set(1, 1, 1);
    for (let i = 0; i < total; i++) {
      const f = Math.floor(i / porFila);
      o.position.set(-comprimento / 2 + 0.3 + (i % porFila) * lugar, 1.2 + f * 0.5, -f * 0.7);
      o.updateMatrix();
      corpos.setMatrixAt(i, o.matrix);
      cabecas.setMatrixAt(i, o.matrix);
      corpos.setColorAt(i, camisas[(i * 7 + f * 3) % camisas.length]);
      cabecas.setColorAt(i, peles[(i * 5 + f) % peles.length]);
    }
    lance.add(degraus, corpos, cabecas);
    grupo.add(lance);
  }
  return grupo;
}

// ---------- salas ----------

export function criarRealce({ render, cena, camera }) {
  const brilho = criarBrilho(render);
  const relogio = { value: 0 };
  const grao = normaisDoAsfalto();
  let sala = null, extras = null, tocados = new WeakSet(), nivelAtual = "", espera = 0;

  function limpar() {
    if (!extras) return;
    extras.vidro?.dispose();
    extras.vidro?.geometry.dispose();
    extras.vidro?.removeFromParent();
    extras.sol.shadow.dispose();
    extras.mapa.dispose();
    extras.grupo.traverse((o) => {
      if (o.isInstancedMesh) o.dispose();
      o.geometry?.dispose();
      o.material?.dispose();
    });
    extras.grupo.removeFromParent();
    cena.environment = null;
    extras = sala = null;
  }

  function montar(cenario, id, nivel) {
    limpar();
    sala = cenario;
    const grupo = new THREE.Group();
    const fora = AO_AR_LIVRE.includes(id);
    const { ambiente: luz } = cenario;
    const mapa = ambiente(render, `#${luz.color.getHexString()}`, `#${luz.groundColor.getHexString()}`);
    cena.environment = mapa.texture;

    const sol = new THREE.DirectionalLight(fora ? "#dfe6ff" : "#ffe9cc", 1);
    if (nivel.sombra) {
      sol.castShadow = true;
      sol.shadow.mapSize.set(nivel.sombra, nivel.sombra);
      Object.assign(sol.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 60 });
      sol.shadow.bias = -0.0004;
      sol.shadow.normalBias = 0.035;
    }
    grupo.add(sol, sol.target);

    // Facho no ar embaixo das lâmpadas altas.
    const luzes = [];
    cenario.cena.updateMatrixWorld(true);
    cenario.cena.traverse((o) => o.isPointLight && o.getWorldPosition(new THREE.Vector3()).y > 2.4 && luzes.push(o));
    let facho = null;
    if (luzes.length && nivel.brilho) {
      facho = materialFacho();
      const cones = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.12, 1.5, 1, 20, 1, true), facho, Math.min(10, luzes.length));
      const o = new THREE.Object3D(), p = new THREE.Vector3();
      for (let i = 0; i < cones.count; i++) {
        luzes[i].getWorldPosition(p);
        o.position.set(p.x, p.y / 2, p.z);
        o.scale.set(1, p.y, 1);
        o.updateMatrix();
        cones.setMatrixAt(i, o.matrix);
      }
      grupo.add(cones);
    }

    if (COM_TORCIDA.includes(id)) grupo.add(torcida(cenario.tema.limites, relogio));

    let espelhado = null;
    if (nivel.espelho && ESPELHOS[id]) {
      const { x0, x1, z0, z1 } = cenario.tema.limites;
      espelhado = vidro(new THREE.PlaneGeometry(x1 - x0, z1 - z0).translate((x0 + x1) / 2, -(z0 + z1) / 2, 0), nivel.espelho, false, ESPELHOS[id]);
      espelhado.position.y = 0.012;
      cenario.cena.add(espelhado);
    }
    cenario.cena.add(grupo);
    extras = { grupo, sol, mapa, facho, vidro: espelhado, fora };
    // O cenário é descartado por outro código: os extras saem antes dele.
    const remover = cenario.remover.bind(cenario);
    cenario.remover = () => {
      if (sala === cenario) limpar();
      remover();
    };
  }

  const caixa = new THREE.Box3();
  let lampadas = [], semBrilho = [];
  /** Sombra e relevo em tudo o que está na cena: salas, mesas, bolas e bonecos. */
  function vestir(o) {
    if (o.isLight) return void lampadas.push(o);
    // Céu, água e fachos têm shader próprio: não entram no brilho.
    if (o.isMesh && [o.material].flat().some((m) => m.isShaderMaterial)) semBrilho.push(o);
    // Linhas pintadas no chão são brancas, mas não são lâmpadas.
    else if (o.isMesh && !o.isInstancedMesh && o.material.isMeshBasicMaterial) {
      o.geometry.boundingBox ?? o.geometry.computeBoundingBox();
      caixa.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
      if (caixa.max.y < 0.2) semBrilho.push(o);
    }
    if (!o.isMesh || tocados.has(o) || o.isReflector) return;
    tocados.add(o);
    const materiais = [o.material].flat();
    if (materiais.some((m) => m.isShaderMaterial || m.isMeshBasicMaterial)) return;
    o.geometry.boundingBox ?? o.geometry.computeBoundingBox();
    caixa.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld);
    const altura = caixa.max.y - caixa.min.y;
    const solido = !materiais.some((m) => m.transparent);
    // Teto e paredes não fazem sombra: tapariam a sala inteira.
    o.castShadow = solido && (o.isSkinnedMesh || o.isInstancedMesh || (altura > 0.08 && altura < 3 && caixa.max.y < 3.4));
    o.receiveShadow = materiais.every((m) => m.isMeshStandardMaterial);
    const largo = Math.max(caixa.max.x - caixa.min.x, caixa.max.z - caixa.min.z);
    for (const m of materiais) {
      m.needsUpdate = true;
      if (!m.isMeshStandardMaterial || m.normalMap || m.bumpMap || largo < 4 || !o.geometry.attributes.uv || o.isInstancedMesh) continue;
      if (m.map && altura < 0.05) {
        // O próprio desenho do piso vira relevo (tapete, tábua, ladrilho).
        m.bumpMap = m.map;
        m.bumpScale = 1.2;
      } else if (!m.map && m.roughness > 0.55 && m.metalness < 0.3) {
        const t = grao.clone();
        t.repeat.setScalar(Math.max(1, largo / 2.5));
        m.normalMap = t;
        m.normalScale.set(0.35, 0.35);
      }
    }
  }

  return {
    /** `luz`: 1 acesa, 0 durante o filme. `filme`: há transmissão no telão. */
    desenhar(dt, { cenario, id, grafico, toque, luz, filme, foco }) {
      const nivel = nivelDasSalas(grafico, toque);
      const chave = JSON.stringify(nivel);
      if (cenario && (cenario !== sala || chave !== nivelAtual)) {
        nivelAtual = chave;
        tocados = new WeakSet();
        render.shadowMap.enabled = !!nivel.sombra;
        render.shadowMap.type = THREE.PCFShadowMap;
        montar(cenario, id, nivel);
        espera = 0;
      }
      if (!extras) return render.render(cena, camera);
      relogio.value += dt;
      // Bonecos e objetos de jogo aparecem a qualquer momento.
      if ((espera -= dt) <= 0) {
        espera = 0.7;
        lampadas = [];
        semBrilho = [];
        cena.traverseVisible(vestir);
      }
      const acesas = 0.15 + 0.85 * luz;
      cena.environment = extras.mapa.texture;
      cena.environmentIntensity = (extras.fora ? 0.3 : 0.2) * acesas;
      extras.sol.intensity = (extras.fora ? 0.55 : 0.6) * acesas;
      extras.sol.position.set(foco.x + 5, foco.y + 16, foco.z + 7);
      extras.sol.target.position.copy(foco);
      if (extras.facho) extras.facho.uniforms.forca.value = 0.2 * luz * luz;
      if (extras.vidro) extras.vidro.visible = !filme;
      render.render(cena, camera);
      if (nivel.brilho && !filme) {
        brilho.aplicar(cena, camera, 0.6, [extras.vidro, ...semBrilho].filter(Boolean), lampadas, sala.tela);
        render.setRenderTarget(null);
      }
    },
    /** A corrida tem os próprios efeitos. */
    pausar() {
      nivelAtual = "";
    },
  };
}
