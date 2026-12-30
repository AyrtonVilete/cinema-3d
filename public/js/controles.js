// Entrada do jogador: teclado, mouse (com ou sem captura do ponteiro) e toque.

import { traduzir } from "./teclas.js";

const LIMITE_PITCH = 1.35;

export class Controles {
  constructor(tela, { aoTecla, aoSoltarTecla }) {
    this.tela = tela;
    this.yaw = 0;
    this.pitch = 0;
    this.sensibilidade = 1;
    this.ativo = false;
    this.teclas = new Set();
    this.eixo = { x: 0, y: 0 };
    this.toque = matchMedia("(pointer: coarse)").matches;

    addEventListener("keydown", (e) => {
      if (!this.ativo || digitando(e.target)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (["Space", "ArrowUp", "ArrowDown", "Tab"].includes(e.code)) e.preventDefault();
      const codigo = traduzir(e.code);
      if (!codigo) return;
      this.teclas.add(codigo);
      if (!e.repeat) aoTecla(codigo, e);
    });
    addEventListener("keyup", (e) => {
      const codigo = traduzir(e.code);
      if (!codigo) return;
      this.teclas.delete(codigo);
      aoSoltarTecla(codigo);
    });
    addEventListener("blur", () => {
      for (const c of this.teclas) aoSoltarTecla(c);
      this.teclas.clear();
    });

    this.ligarPonteiro();
    this.ligarJoystick(document.getElementById("joystick"));
  }

  girar(dx, dy, fator) {
    this.yaw -= dx * fator * this.sensibilidade;
    this.pitch = Math.max(-LIMITE_PITCH, Math.min(LIMITE_PITCH, this.pitch - dy * fator * this.sensibilidade));
  }

  get preso() {
    return document.pointerLockElement === this.tela;
  }

  soltar() {
    if (this.preso) document.exitPointerLock();
    this.teclas.clear();
  }

  ligarPonteiro() {
    let arrasto = null;
    this.tela.addEventListener("pointerdown", (e) => {
      if (!this.ativo || this.travado) return;
      document.activeElement?.blur?.();
      if (e.pointerType === "mouse" && !this.preso) {
        // Pode ser recusado logo após um Esc; nesse caso arrastar também gira a câmera.
        try {
          this.tela.requestPointerLock()?.catch?.(() => {});
        } catch { /* sem suporte */ }
      }
      if (arrasto) return;
      arrasto = { id: e.pointerId, x: e.clientX, y: e.clientY };
      try {
        this.tela.setPointerCapture(e.pointerId);
      } catch { /* ponteiro já capturado */ }
    });
    this.tela.addEventListener("pointermove", (e) => {
      if (!this.ativo || this.travado) return;
      if (this.preso) {
        // Alguns navegadores emitem um salto espúrio ao capturar o ponteiro.
        if (Math.abs(e.movementX) < 300) this.girar(e.movementX, e.movementY, 0.0022);
      } else if (arrasto?.id === e.pointerId) {
        this.girar(e.clientX - arrasto.x, e.clientY - arrasto.y, e.pointerType === "mouse" ? 0.004 : 0.006);
        arrasto.x = e.clientX;
        arrasto.y = e.clientY;
      }
    });
    const fim = (e) => arrasto?.id === e.pointerId && (arrasto = null);
    this.tela.addEventListener("pointerup", fim);
    this.tela.addEventListener("pointercancel", fim);
  }

  ligarJoystick(base) {
    const pino = base.firstElementChild;
    let id = null;
    const mover = (e) => {
      const r = base.getBoundingClientRect();
      const raio = r.width / 2;
      let x = (e.clientX - r.left - raio) / raio;
      let y = (e.clientY - r.top - raio) / raio;
      const n = Math.hypot(x, y);
      if (n > 1) { x /= n; y /= n; }
      this.eixo = { x, y };
      pino.style.transform = `translate(${x * raio * 0.6}px, ${y * raio * 0.6}px)`;
    };
    base.addEventListener("pointerdown", (e) => {
      id = e.pointerId;
      base.setPointerCapture(id);
      mover(e);
    });
    base.addEventListener("pointermove", (e) => e.pointerId === id && mover(e));
    const fim = (e) => {
      if (e.pointerId !== id) return;
      id = null;
      this.eixo = { x: 0, y: 0 };
      pino.style.transform = "";
    };
    base.addEventListener("pointerup", fim);
    base.addEventListener("pointercancel", fim);
  }

  /** Direção desejada no plano do chão, já girada pela câmera (módulo até 1). */
  direcao() {
    const t = (...c) => (c.some((k) => this.teclas.has(k)) ? 1 : 0);
    let x = t("KeyD", "ArrowRight") - t("KeyA", "ArrowLeft") + this.eixo.x;
    let y = t("KeyS", "ArrowDown") - t("KeyW", "ArrowUp") + this.eixo.y;
    const n = Math.hypot(x, y);
    if (n < 0.08) return { x: 0, z: 0 };
    if (n > 1) { x /= n; y /= n; }
    const [s, c] = [Math.sin(this.yaw), Math.cos(this.yaw)];
    return { x: x * c + y * s, z: y * c - x * s };
  }

  get correndo() {
    return this.teclas.has("ShiftLeft") || this.teclas.has("ShiftRight");
  }
}

export function digitando(alvo) {
  return alvo instanceof HTMLTextAreaElement || alvo instanceof HTMLSelectElement
    || (alvo instanceof HTMLInputElement && !["range", "checkbox"].includes(alvo.type));
}
