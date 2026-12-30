// Carrega só o código do ambiente escolhido.
import { LUGARES } from "../lugares.js";

const MODULOS = {
  saguao: () => import("./saguao.js"),
  kart: () => import("./garagem.js"),
  atelie: () => import("./atelie.js"),
  quadra: () => import("./quadra.js"),
  diversao: () => import("./diversao.js"),
  lan: () => import("./lan.js"),
  "emu-nes": () => import("./emuladores.js"),
  "emu-snes": () => import("./emuladores.js"),
  "emu-mega": () => import("./emuladores.js"),
  "emu-n64": () => import("./emuladores.js"),
  bar: () => import("./bar.js"),
  arena: () => import("./arena.js"),
  cinema: () => import("./cinema.js"),
  imax: () => import("./imax.js"),
  oled: () => import("./oled.js"),
  piscina: () => import("./piscina.js"),
  drivein: () => import("./drivein.js"),
  estacao: () => import("./estacao.js"),
};

export async function criarCenario(cena, id, opcoes) {
  const { default: Cenario } = await MODULOS[id]();
  return new Cenario(cena, LUGARES[id], opcoes);
}
