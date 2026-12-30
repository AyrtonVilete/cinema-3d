// Um PC da lan house: o motor do CS 1.6 dentro de um iframe. Quem o abre fala com ele por
// window.pcDaLan; os arquivos do jogo chegam prontos e ficam só na memória desta página.
import { esconder } from "./relogio.js";
import { Rede } from "./rede.js";
import Xash from "./motor/xash.js";

const BIBLIOTECAS = {
  "filesystem_stdio.wasm": "motor/filesystem_stdio.wasm",
  "cl_dlls/menu_emscripten_wasm32.wasm": "cs/menu_emscripten_wasm32.wasm",
  "dlls/cs_emscripten_wasm32.wasm": "cs/cs_emscripten_wasm32.wasm",
  "cl_dlls/client_emscripten_wasm32.wasm": "cs/client_emscripten_wasm32.wasm",
  "libref_webgl2.wasm": "motor/libref_webgl2.wasm",
};
const FONTES = ["FiraSans-Regular.ttf", "tahoma.ttf"];
const PORTA = 27015;
/** As teclas de fábrica do CS, para quem nunca abriu o jogo e ainda não tem um config.cfg. */
const TECLAS = Object.entries({
  w: "+forward", s: "+back", a: "+moveleft", d: "+moveright", SPACE: "+jump", CTRL: "+duck", SHIFT: "+speed", e: "+use", r: "+reload",
  g: "drop", b: "buy", m: "chooseteam", n: "nightvision", f: "impulse 100", t: "impulse 201", q: "lastinv", y: "messagemode", u: "messagemode2",
  z: "radio1", x: "radio2", c: "radio3", TAB: "+showscores", MOUSE1: "+attack", MOUSE2: "+attack2", MWHEELDOWN: "invnext", MWHEELUP: "invprev",
  ",": "buyammo1", ".": "buyammo2", ...Object.fromEntries("1234567890".split("").map((n) => [n, `slot${n === "0" ? 10 : n}`])),
}).map(([t, c]) => `bind "${t}" "${c}"\n`).join("");
const canvas = document.getElementById("canvas");

let em = null, rede = null, conectado = false;
const registro = []; // as últimas linhas do console do motor, para entender uma falha
const comando = (c) => em?.Module.ccall("Cmd_ExecuteString", null, ["string"], [c]);
/** O console do motor separa comandos com ; e aspas: um nome não pode trazer nenhum dos dois. */
const limpo = (nome) => nome.replace(/["';%\\\n\r]/g, "").trim() || "Jogador";

/**
 * Liga o jogo. `mapa` só vem em quem cria a partida; os outros entram no PC `servidor`.
 * Resolve quando a pessoa está dentro da partida.
 */
async function ligar({ n, nome, arquivos, mapa, servidor, vagas, volume, enviar, aoLer, aoCair }) {
  let pronto, falhou;
  const dentro = new Promise((ok, nao) => ([pronto, falhou] = [ok, nao]));
  dentro.catch(() => {});
  const ler = (linha) => {
    registro.push(linha);
    if (registro.length > 400) registro.shift();
    if (/client connected at/.test(linha)) {
      conectado = true;
      pronto();
    }
    const erro = /Host_Error: (.*)|Sys_Error: (.*)|couldn't load gfx\.wad/i.exec(linha);
    if (erro) {
      const e = new Error(erro[1] ?? erro[2] ?? erro[0]);
      if (conectado) aoCair?.(e);
      falhou(e);
    }
  };
  let subiu;
  const rodando = new Promise((ok) => (subiu = ok));
  rede = new Rede(n, enviar);
  em = await Xash({
    canvas, net: rede, print: ler, printErr: ler,
    postRun: [subiu], onAbort: (m) => ler(`Sys_Error: ${m}`),
    dynamicLibraries: Object.keys(BIBLIOTECAS),
    locateFile: (p) => BIBLIOTECAS[p] ?? (p === "xash.wasm" ? "motor/xash.wasm" : p),
    arguments: ["-windowed", "-console", "-dev", "2", "-ref", "webgl2", "-game", "cstrike", "-noip6", "-noenginejoy",
      "+_vgui_menus", "0", "+con_notifytime", "0", "+voice_enable", "0", "+touch_enable", "0", "+fps_max", "200"],
  });
  rede.init(em);
  const { FS } = em;
  const gravar = (caminho, dados) => {
    FS.mkdirTree(caminho.slice(0, caminho.lastIndexOf("/")));
    FS.writeFile(caminho, dados, { canOwn: true });
  };
  FS.mkdirTree("/rwdir");
  for (const f of FONTES) {
    const r = await fetch(`motor/fontes/${f}`);
    gravar(`/rodir/valve/gfx/fonts/${f}`, new Uint8Array(await r.arrayBuffer()));
  }
  // Poucos por vez: ler tudo junto dobraria a memória usada.
  for (let i = 0; i < arquivos.length; i += 16) {
    await Promise.all(arquivos.slice(i, i + 16).map(async ([caminho, dados]) => gravar(`/rodir/${caminho}`, new Uint8Array(await dados().then((b) => b.arrayBuffer())))));
    aoLer?.(Math.min(1, (i + 16) / arquivos.length));
  }
  if (!arquivos.some(([c]) => c.toLowerCase() === "cstrike/config.cfg")) gravar("/rodir/cstrike/config.cfg", new TextEncoder().encode(TECLAS));
  FS.chdir("/rodir");
  em.start();
  await Promise.race([rodando, dentro]); // as bibliotecas ainda estão carregando
  // O config.cfg do CS original pede os menus gráficos, que este motor não tem: valem os de texto.
  for (const c of ['setinfo "_vgui_menus" "0"', `name "${limpo(nome)}"`, `volume ${volume}`, "voice_enable 0", "touch_enable 0", "fps_max 200", "gl_check_errors 0"]) comando(c);
  if (mapa) for (const c of [`maxplayers ${vagas}`, "sv_lan 1", "mp_consistency 0", "mp_timelimit 0", `map ${mapa}`]) comando(c);
  else comando(`connect 10.0.0.${servidor + 1}:${PORTA}`);
  canvas.focus();
  return dentro;
}

// Esc solta o mouse (é do navegador) e não chega ao motor: o menu dele não faz parte da lan house.
let aoSoltar = null;
for (const ev of ["keydown", "keyup"]) {
  addEventListener(ev, (e) => {
    if (e.code !== "Escape") return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (ev === "keydown" && !document.pointerLockElement) aoSoltar?.(true);
  }, true);
}
document.addEventListener("pointerlockchange", () => aoSoltar?.(false, !!document.pointerLockElement));
canvas.addEventListener("contextmenu", (e) => e.preventDefault());
// Ctrl agacha e W anda: sem isto, Ctrl+S, Ctrl+D e afins abririam janelas do navegador.
addEventListener("keydown", (e) => (e.ctrlKey || e.altKey || /^(F\d|Tab)/.test(e.key)) && e.key !== "F11" && e.key !== "F12" && e.preventDefault(), true);

window.pcDaLan = {
  ligar,
  receber: (n, dados) => rede?.receber(n, dados),
  comando,
  volume: (v) => comando(`volume ${v}`),
  /** aoSoltar(esc, preso): Esc com o mouse solto, ou o mouse mudou de preso para solto. */
  escutar: (f) => (aoSoltar = f),
  focar: () => canvas.focus(),
  esconder,
  get conectado() { return conectado; },
  get registro() { return registro; },
  get rede() { return rede; },
};
