// O personagem da pessoa na entrada do site: balança devagar e muda a cada escolha. Some ao entrar.
import * as THREE from "three";
import { Avatar } from "./avatar.js";

const PALCO = { tema: { assentos: [], piso: () => 0 }, cenario: null };

export function criarProvador(canvas) {
  let render;
  try {
    render = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  } catch {
    canvas.hidden = true; // sem WebGL sobrando, a escolha continua pelos nomes
    return { vestir() {}, focar() {}, fechar() {} };
  }
  render.toneMapping = THREE.ACESFilmicToneMapping;
  const cena = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 20);
  camera.position.set(0, 1.25, 4.4);
  camera.lookAt(0, 0.92, 0);
  cena.add(new THREE.HemisphereLight("#fff4e0", "#6a4a40", 2.2));
  const luz = new THREE.DirectionalLight("#ffffff", 2.4);
  luz.position.set(1.5, 3, 3);
  cena.add(luz);

  const parado = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let avatar = null, giro = 0, antes = 0, pedido = 0, arrasto = null, rosto = 0, alvoRosto = 0, volta = 0;
  canvas.onpointerdown = (e) => {
    arrasto = e.clientX;
    canvas.setPointerCapture(e.pointerId);
  };
  canvas.onpointermove = (e) => {
    if (arrasto === null) return;
    giro += (e.clientX - arrasto) * 0.012;
    arrasto = e.clientX;
  };
  canvas.onpointerup = canvas.onpointercancel = () => (arrasto = null);

  function quadro(agora) {
    pedido = requestAnimationFrame(quadro);
    if (!avatar || agora - antes < 30) return;
    const dt = Math.min(0.1, (agora - antes) / 1000);
    antes = agora;
    const { clientWidth: l, clientHeight: a } = canvas;
    if (!l || !a) return;
    const nitidez = Math.min(2, devicePixelRatio);
    if (canvas.width !== Math.round(l * nitidez) || canvas.height !== Math.round(a * nitidez)) {
      render.setPixelRatio(nitidez);
      render.setSize(l, a, false);
      camera.aspect = l / a;
      camera.updateProjectionMatrix();
    }
    avatar.atualizar(dt, agora / 1000);
    avatar.nome.visible = false;
    // Perto do rosto nas abas de cabelo e rosto; de corpo inteiro nas outras.
    rosto += (alvoRosto - rosto) * (parado ? 1 : 1 - Math.exp(-7 * dt));
    camera.position.set(0, 1.25 + rosto * 0.12, 4.4 - rosto * 2.3);
    camera.lookAt(0, 0.92 + rosto * 0.42, 0);
    cena.rotation.y = giro + (parado ? 0.3 : Math.sin(agora / 1600) * 0.55);
    render.render(cena, camera);
  }
  pedido = requestAnimationFrame(quadro);

  return {
    vestir({ cor, acess, visual, modelo }) {
      avatar?.remover();
      // De frente para quem escolhe.
      avatar = new Avatar(cena, { id: "1", nome: "", cor, acess, visual, modelo, mudo: false, pipoca: false, p: [0, 0], r: [Math.PI, 0], assento: -1, area: "saguao" }, PALCO);
    },
    /** Mostra o rosto de perto ou as costas, conforme o que a pessoa está escolhendo. */
    focar({ perto = false, costas = false }) {
      alvoRosto = +perto;
      if (costas !== !!volta) giro += costas ? Math.PI * 0.8 : -Math.PI * 0.8;
      volta = +costas;
    },
    fechar() {
      cancelAnimationFrame(pedido);
      avatar?.remover();
      avatar = null;
      render.dispose();
      render.forceContextLoss();
    },
  };
}
