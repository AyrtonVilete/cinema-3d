// O que aproveitar da pasta do CS 1.6 que a pessoa escolheu. Só regras: vale no navegador e nos testes.

const UTEIS = /\.(wad|mdl|spr|wav|bsp|tga|bmp|txt|cfg|gam|lst|res|sc|scr|pak|pk3|lmp|fnt|ent|seq)$/;
// Bichos e falas da campanha do Half-Life: muitos megabytes que o CS não usa.
const CAMPANHA = "agrunt|apache|aslave|barney|boid|bullchicken|bullsquid|controller|fvox|garg|gman|gonarch|gonome|hassault|headcrab|hgrunt|holo|hornet|houndeye|ichy|islave|leech|nihilanth|roach|scientist|tentacle|tride|turret|vox|zombie";
const FORA = [
  /^valve\/(maps|media|save|resource|downloads?|overviews)\//,
  new RegExp(`^valve/sound/(${CAMPANHA}|x)/`),
  new RegExp(`^valve/models/(${CAMPANHA})[^/]*\\.mdl$`),
  /^cstrike\/(save|media|logs|dlls|cl_dlls|classes)\//,
  /custom\.hpk$/,
];
export const MAPA_VALIDO = /^[a-z0-9_-]{1,40}$/i;

/**
 * Recebe os caminhos relativos da pasta e devolve { arquivos: [[caminho, original]], mapas } ou { erro }.
 * Aceita a pasta do jogo ou qualquer uma acima dela.
 */
export function separar(caminhos) {
  const iguais = caminhos.map((c) => c.replaceAll("\\", "/"));
  const guia = iguais.find((c) => /(^|\/)cstrike\/liblist\.gam$/i.test(c));
  if (!guia) {
    return { erro: iguais.some((c) => /(^|\/)csgo\//i.test(c)) ? "Esta pasta é de outro Counter-Strike. A lan house usa o CS 1.6."
      : "Não achei o CS 1.6 nesta pasta. Escolha a pasta “Half-Life”, a que tem “cstrike” e “valve” dentro." };
  }
  const raiz = guia.slice(0, guia.toLowerCase().lastIndexOf("cstrike/liblist.gam"));
  const arquivos = [], mapas = [];
  iguais.forEach((c, i) => {
    if (!c.startsWith(raiz)) return;
    const caminho = c.slice(raiz.length).replace(/^(valve|cstrike)\//i, (p) => p.toLowerCase());
    const menor = caminho.toLowerCase();
    if (!/^(valve|cstrike)\//.test(menor) || !UTEIS.test(menor) || FORA.some((r) => r.test(menor))) return;
    arquivos.push([caminho, i]);
    const mapa = /^cstrike\/maps\/([^/]+)\.bsp$/i.exec(caminho)?.[1];
    if (mapa && MAPA_VALIDO.test(mapa)) mapas.push(mapa);
  });
  const tem = (r) => arquivos.some(([c]) => r.test(c));
  if (!tem(/^valve\/(gfx\.wad|pak0\.pak)$/i)) return { erro: "Falta a pasta “valve”. Escolha a pasta “Half-Life” inteira, não só a “cstrike”." };
  if (!mapas.length) return { erro: "Não há nenhum mapa na pasta cstrike/maps." };
  return { arquivos, mapas: mapas.sort((a, b) => a.localeCompare(b)) };
}

/** Uma partida só precisa de um mapa: os outros ficam guardados, fora da memória do jogo. */
export const doMapa = (caminho, mapa) => {
  const m = /^cstrike\/maps\/([^/]+?)(_detail)?\.[a-z0-9]+$/i.exec(caminho);
  return !m || m[1].toLowerCase() === mapa.toLowerCase();
};

/** Os pacotes de texturas que um mapa pede, tirados do próprio .bsp. */
export function wadsDoMapa(bsp) {
  const v = new DataView(bsp.buffer, bsp.byteOffset, bsp.byteLength);
  if (bsp.length < 12) return [];
  const de = v.getInt32(4, true), quanto = v.getInt32(8, true);
  if (de < 0 || quanto <= 0 || de + quanto > bsp.length) return [];
  const mundo = new TextDecoder("latin1").decode(bsp.subarray(de, de + Math.min(quanto, 65536))).split("}")[0];
  return (/"wad"\s+"([^"]*)"/i.exec(mundo)?.[1] ?? "").split(";").map((w) => w.split(/[\\/]/).pop().trim().toLowerCase()).filter(Boolean);
}
const WADS_FIXOS = ["gfx.wad", "cached.wad", "fonts.wad", "decals.wad", "tempdecal.wad", "pldecal.wad", "custom.wad"];
/** Os pacotes de textura são a maior parte do jogo: só vão para a memória os que o mapa usa. */
export function precisa(caminho, mapa, wads) {
  if (!doMapa(caminho, mapa)) return false;
  const nome = caminho.toLowerCase().split("/").pop();
  return !nome.endsWith(".wad") || WADS_FIXOS.includes(nome) || wads.includes(nome);
}
