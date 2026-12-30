// Um "CS 1.6" de mentira para os testes: tudo é gerado aqui (cores, caixas e um mapa quadrado),
// sem nenhum arquivo do jogo original. Serve para o motor ligar e a partida acontecer.
import { readFileSync } from "node:fs";

const bin = (n) => readFileSync(new URL(`../public/lan/cs/${n}_emscripten_wasm32.wasm`, import.meta.url)).toString("latin1");
const i32 = (...v) => { const b = Buffer.alloc(v.length * 4); v.forEach((x, i) => b.writeInt32LE(x, i * 4)); return b; };
const f32 = (...v) => { const b = Buffer.alloc(v.length * 4); v.forEach((x, i) => b.writeFloatLE(x, i * 4)); return b; };
const i16 = (...v) => { const b = Buffer.alloc(v.length * 2); v.forEach((x, i) => b.writeInt16LE(x, i * 2)); return b; };
const nome = (t, n) => { const b = Buffer.alloc(n); b.write(t, "latin1"); return b; };
const junto = (...p) => Buffer.concat(p);
const repetir = (n, f) => Array.from({ length: n }, (_, i) => f(i));

/** 0 a 31 em degraus de cinza, o resto em cores. */
const PALETA = Buffer.from(repetir(256, (i) => (i < 32 ? [i * 8, i * 8, i * 8] : [(i >> 5) * 36, ((i >> 2) & 7) * 36, (i & 3) * 85])).flat());

function wad(blocos) {
  const dados = [], indice = [];
  let em = 12;
  for (const [n, tipo, b] of blocos) {
    indice.push(junto(i32(em, b.length, b.length), Buffer.from([tipo, 0, 0, 0]), nome(n, 16)));
    dados.push(b);
    em += b.length;
  }
  return junto(Buffer.from("WAD3"), i32(blocos.length, em), ...dados, ...indice);
}

function textura(n, a, b, lado = 64) {
  const nivel = (l) => Buffer.from(repetir(l * l, (i) => ((((i % l) * 2) / l) ^ ((Math.floor(i / l) * 2) / l)) & 1 ? a : b));
  const m = [64, 32, 16, 8].map(nivel);
  return junto(nome(n, 16), i32(lado, lado, 40, 40 + 4096, 40 + 5120, 40 + 5376), ...m, i16(256), PALETA, Buffer.alloc(2));
}

function figura(l = 24, h = l) {
  const px = Buffer.from(repetir(l * h, (i) => (i % l === 0 || i % l === l - 1 || i < l || i >= l * (h - 1) ? 28 : 0)));
  return junto(Buffer.from("IDSP"), i32(2, 2, 1), f32(l), i32(l, h, 1), f32(0), i32(0), i16(256), PALETA, i32(0, -l / 2, h / 2, l, h), px);
}

/** Um modelo do Half-Life com a forma de uma caixa. */
function caixa(meia, z0, z1, cor, sequencias = 1, misturas = 1) {
  const partes = [Buffer.alloc(244)];
  let t = 244;
  const por = (b) => {
    const folga = (4 - (t % 4)) % 4, em = t + folga;
    partes.push(Buffer.alloc(folga), b);
    t = em + b.length;
    return em;
  };
  const limites = f32(-meia, -meia, z0, meia, meia, z1);
  const osso = por(junto(nome("raiz", 32), i32(-1, 0, -1, -1, -1, -1, -1, -1), Buffer.alloc(24), f32(1, 1, 1, 1, 1, 1)));
  const alvo = por(junto(i32(0, 0), limites));
  const anim = por(Buffer.alloc(12 * 9)); // o cliente do CS sempre lê as nove misturas de mira
  const grupo = por(junto(nome("default", 32), Buffer.alloc(72)));
  const seq = por(junto(...repetir(sequencias, (i) => junto(nome(`s${i}`, 32), f32(10), i32(1, 0, 0, 0, 0, 10, 0, 0, 0, 0), f32(100, 0, 0), Buffer.alloc(8), limites, i32(misturas, anim, 8, 32), f32(-90, -45, 90, 45), Buffer.alloc(24)))));
  const cantos = [z0, z1].flatMap((z) => [-1, 1].flatMap((y) => [-1, 1].map((x) => [x * meia, y * meia, z])));
  const ossoV = por(Buffer.alloc(8)), vert = por(f32(...cantos.flat()));
  const ossoN = por(Buffer.alloc(8)), norm = por(f32(-1, 0, 0, 1, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, -1, 0, 0, 1));
  const lados = [[0, 4, 6, 2], [1, 3, 7, 5], [0, 1, 5, 4], [2, 6, 7, 3], [0, 2, 3, 1], [4, 5, 7, 6]];
  const uv = [[0, 0], [63, 0], [63, 63], [0, 63]];
  const tiras = por(junto(...lados.map((l, n) => junto(i16(-4), ...l.map((v, i) => i16(v, n, ...uv[i])))), i16(0)));
  const malha = por(i32(12, tiras, 0, 6, 0));
  const modelo = por(junto(nome("corpo", 64), i32(0), f32(0), i32(1, malha, 8, ossoV, vert, 6, ossoN, norm, 0, 0)));
  const corpo = por(junto(nome("corpo", 64), i32(1, 1, modelo)));
  const pele = por(i16(0)), tex = por(Buffer.alloc(80));
  const paleta = Buffer.alloc(768);
  paleta.set([...cor, ...cor.map((c) => c >> 1)]);
  const imagem = por(junto(Buffer.from(repetir(4096, (i) => ((i >> 4) ^ (i >> 10)) & 1)), paleta));
  const b = Buffer.concat(partes);
  junto(nome("cor.bmp", 64), i32(0, 64, 64, imagem)).copy(b, tex);
  junto(Buffer.from("IDST"), i32(10), nome("caixa.mdl", 64), i32(b.length), f32(0, 0, 17)).copy(b, 0);
  limites.copy(b, 88);
  limites.copy(b, 112);
  i32(0, 1, osso, 0, 0, 1, alvo, sequencias, seq, 1, grupo, 1, tex, imagem, 1, 1, pele, 1, corpo).copy(b, 136);
  return b;
}

/** Uma sala quadrada vazia: os dois times nascem frente a frente. */
export function mapa(vagas = 8, meia = 512, alto = 256) {
  const eixos = [[0, -meia], [0, meia], [1, -meia], [1, meia], [2, 0], [2, alto]];
  const plano = ([e, d]) => junto(f32(+(e === 0), +(e === 1), +(e === 2), d), i32(e));
  // Cascos de colisão: a mesma sala encolhida pelo tamanho de cada corpo.
  const corpos = [[16, 36, 36], [32, 32, 32], [16, 18, 18]];
  const planos = [...eixos, ...corpos.flatMap(([l, b, c]) => eixos.map(([e, d], i) => [e, i % 2 ? d - (e === 2 ? c : l) : d + (e === 2 ? b : l)]))];
  const filhos = (i, base, dentro) => { const segue = i === 5 ? dentro : base + i + 1; return i % 2 ? [null, segue] : [segue, null]; };
  const lim = i16(-meia, -meia, 0, meia, meia, alto);
  const nos = eixos.map((_, i) => junto(i32(i), i16(...filhos(i, 0, -2).map((f) => f ?? -1)), lim, i16(i, 1)));
  const recortes = corpos.flatMap((_, c) => eixos.map((_, i) => junto(i32(6 + c * 6 + i), i16(...filhos(i, c * 6, -1).map((f) => f ?? -2)))));
  const m = meia, v = [[-m, -m, 0], [m, -m, 0], [m, m, 0], [-m, m, 0], [-m, -m, alto], [m, -m, alto], [m, m, alto], [-m, m, alto]];
  // Vistas de dentro, em sentido horário.
  const faces = [[0, 4, 7, 3], [2, 6, 5, 1], [1, 5, 4, 0], [3, 7, 6, 2], [0, 3, 2, 1], [4, 5, 6, 7]];
  const arestas = [i16(0, 0)], voltas = [];
  const listaFaces = faces.map((f, i) => {
    const primeira = voltas.length;
    f.forEach((a, k) => voltas.push(arestas.push(i16(a, f[(k + 1) % 4])) - 1));
    return junto(i16(i, i % 2), i32(primeira), i16(4, i), Buffer.from([0, 255, 255, 255]), i32(-1));
  });
  const tex = eixos.map(([e], i) => {
    const [s, t] = [[[0, 1, 0], [0, 0, -1]], [[1, 0, 0], [0, 0, -1]], [[1, 0, 0], [0, -1, 0]]][e];
    return junto(f32(...s.map((x) => x / 4), 0, ...t.map((x) => x / 4), 0), i32(i === 4 ? 1 : i === 5 ? 2 : 0, 0));
  });
  const texturas = [textura("parede", 60, 90), textura("chao", 12, 16), textura("teto", 6, 8)];
  const inicio = 4 + 4 * texturas.length;
  const nasce = (classe, y, angulo) => repetir(vagas, (i) => `{\n"classname" "${classe}"\n"origin" "${vagas > 1 ? (i % 4) * 90 - 135 : 0} ${y + Math.floor(i / 4) * Math.sign(y) * 90} 40"\n"angles" "0 ${angulo} 0"\n}\n`).join("");
  const entidades = `{\n"classname" "worldspawn"\n"message" "Sala de teste"\n"wad" "\\\\jogos\\\\parede.wad;C:/half-life/cstrike/cs_dust.wad"\n}\n${nasce("info_player_start", -200, 90)}${nasce("info_player_deathmatch", 200, 270)}`;
  const partes = [
    Buffer.from(`${entidades}\0`), junto(...planos.map(plano)),
    junto(i32(texturas.length, ...texturas.map((x, i) => inicio + texturas.slice(0, i).reduce((s, y) => s + y.length, 0))), ...texturas),
    f32(...v.flat()), Buffer.from([255]), junto(...nos), junto(...tex), junto(...listaFaces), Buffer.alloc(0), junto(...recortes),
    junto(i32(-2, -1), Buffer.alloc(20), i32(-1, 0), lim, i16(0, 6), Buffer.alloc(4)),
    i16(0, 1, 2, 3, 4, 5), junto(...arestas), i32(...voltas),
    junto(f32(-meia, -meia, 0, meia, meia, alto, 0, 0, 0), i32(0, 0, 6, 12, 1, 0, 6)),
  ];
  let em = 4 + 15 * 8;
  const indice = [], corpo = [];
  for (const p of partes) {
    const cheio = junto(p, Buffer.alloc((4 - (p.length % 4)) % 4));
    indice.push(i32(em, p.length));
    corpo.push(cheio);
    em += cheio.length;
  }
  return junto(i32(30), ...indice, ...corpo);
}

const ICONES = [...repetir(10, (i) => `number_${i}`), ..."divider cross dmg_bio dmg_poison dmg_chem dmg_cold dmg_drown dmg_heat dmg_gas dmg_rad dmg_shock suit_empty suit_full suithelmet_empty suithelmet_full flash_empty flash_full flash_beam selection bucket0 bucket1 bucket2 bucket3 bucket4 bucket5 stopwatch dollar minus plus c4 defuser buyzone rescue escape vipsafety radar radaropaque d_skull d_headshot d_knife d_glock18 d_usp d_grenade".split(" ")];
/** Campos que o motor manda pela rede, por tipo; "origin*3" são os três números do vetor. */
const CAMPOS = {
  "clientdata_t none": { MASCARA: "flags weapons", INTEGER: "flTimeStepSound ammo_nails ammo_shells ammo_cells ammo_rockets m_iId weaponanim flDuckTime viewmodel pushmsec deadflag bInDuck flSwimTime waterjumptime waterlevel iuser1 iuser2 iuser3 iuser4", FLOAT: "origin*3 velocity*3 m_flNextAttack punchangle*3 health maxspeed view_ofs*3 fov vuser2*3 vuser3*3 vuser4*2 fuser1 fuser2 fuser3", STRING: "physinfo" },
  "entity_state_t gamedll Entity_Encode": { TIMEWINDOW_8: "animtime", FLOAT: "frame origin*3 mins*3 maxs*3 endpos*3 startpos*3 framerate scale basevelocity*3", ANGLE: "angles*3", INTEGER: "sequence modelindex movetype weaponmodel owner effects eflags colormap body rendermode renderamt renderfx aiment iuser4", SHORT: "solid skin", TIMEWINDOW_BIG: "impacttime starttime", BYTE: "controller*4 blending*2 rendercolor.r rendercolor.g rendercolor.b" },
  "entity_state_player_t gamedll Player_Encode": { TIMEWINDOW_8: "animtime", FLOAT: "frame origin*3 mins*3 maxs*3 framerate scale friction gravity basevelocity*3", ANGLE: "angles*3", INTEGER: "gaitsequence sequence modelindex movetype weaponmodel owner effects colormap body rendermode renderamt renderfx usehull aiment spectator iuser4", SHORT: "solid skin", BYTE: "controller*4 blending*2 rendercolor.r rendercolor.g rendercolor.b" },
  "custom_entity_state_t gamedll Custom_Encode": { INTEGER: "rendermode sequence skin modelindex body renderfx renderamt", FLOAT: "origin*3 angles*3 scale frame animtime", BYTE: "rendercolor.r rendercolor.g rendercolor.b" },
  "usercmd_t none": { SHORT: "lerp_msec buttons", BYTE: "msec lightlevel impulse", ANGLE: "viewangles*3", FLOAT: "forwardmove sidemove upmove impact_position*3", INTEGER: "impact_index" },
  "weapon_data_t none": { FLOAT: "m_flTimeWeaponIdle m_flNextPrimaryAttack m_flNextReload m_fNextAimBonus m_flNextSecondaryAttack m_flPumpTime m_fReloadTime m_fAimedDamage fuser1 fuser2 fuser3", INTEGER: "m_iClip m_fInSpecialReload m_fInReload m_fInZoom m_iWeaponState m_iId iuser1" },
  "event_t none": { INTEGER: "entindex bparam1 bparam2 iparam1 iparam2 ducking", FLOAT: "origin*3 fparam1 fparam2 angles*3" },
};
const LARGURA = { INTEGER: [16, 1], MASCARA: [32, 1], SHORT: [16, 1], BYTE: [8, 1], ANGLE: [16, 1], TIMEWINDOW_8: [8, 1], TIMEWINDOW_BIG: [24, 1000], STRING: [1, 1], FLOAT: [24, 64, true] };
/** As tabelas de rede, com larguras folgadas: aqui importa funcionar, não economizar. */
const DELTA = Object.entries(CAMPOS).map(([nome, tipos]) => `${nome}\n{\n${Object.entries(tipos).flatMap(([tipo, campos]) => {
  const [bits, escala, sinal] = LARGURA[tipo];
  return campos.split(" ").flatMap((c) => { const [n, k] = c.split("*"); return k ? repetir(+k, (i) => `${n}[${i}]`) : [n]; })
    .map((c) => `DEFINE_DELTA( ${c}, ${sinal ? "DT_SIGNED | " : ""}DT_${tipo === "MASCARA" ? "INTEGER" : tipo}, ${bits}, ${escala.toFixed(1)} )`);
}).join(",\n")}\n}\n`).join("\n");

/** { "Half-Life/cstrike/...": Buffer } */
export function arquivosDoCs(mapas = ["de_teste", "cs_teste"], vagas = 8) {
  const a = new Map();
  const por = (c, b) => a.set(`Half-Life/${c}`, Buffer.isBuffer(b) ? b : Buffer.from(b));
  por("valve/liblist.gam", 'game "Half-Life"\ntype "singleplayer_only"\ngamedll "dlls\\hl.dll"\n');
  por("cstrike/liblist.gam", 'game "Counter-Strike"\ntype "multiplayer_only"\ngamedll "dlls\\mp.dll"\ngamedll_linux "dlls/cs.so"\nfallback_dir "valve"\nsecure "0"\n');
  por("valve/delta.lst", DELTA);
  por("cstrike/delta.lst", DELTA);
  por("valve/gfx.wad", wad([["PALETTE", 0x40, PALETA], ["conchars", 0x42, junto(i32(128, 128), Buffer.alloc(128 * 128), i16(256), PALETA)]]));
  por("valve/gfx/conchars", "x");
  por("valve/gfx/palette.lmp", PALETA);
  por("valve/decals.wad", wad([["{teste", 0x43, textura("{teste", 60, 255)]]));
  const servidor = bin("cs"), cliente = bin("client");
  const achar = (t) => t.match(/(models|sprites)\/[A-Za-z0-9_/-]+\.(mdl|spr)/g) ?? [];
  const extras = ["models/hostage.mdl", ..."640_pain animglow01 dot glow01 richo1 shellchrome".split(" ").map((n) => `sprites/${n}.spr`)];
  const pequena = caixa(3, -3, 3, [210, 200, 90], 40), bolinha = figura(8), corpo = (cor) => caixa(14, -36, 36, cor, 120, 9);
  for (const c of new Set([...achar(servidor), ...achar(cliente), ...extras])) if (!c.includes("//")) por(`cstrike/${c}`, c.endsWith("spr") ? bolinha : pequena);
  por("cstrike/models/player.mdl", corpo([200, 200, 200]));
  for (const n of ["gign", "gsg9", "sas", "urban", "vip"]) por(`cstrike/models/player/${n}/${n}.mdl`, corpo([60, 120, 255]));
  for (const n of ["terror", "leet", "arctic", "guerilla"]) por(`cstrike/models/player/${n}/${n}.mdl`, corpo([255, 70, 40]));
  por("cstrike/sprites/icone.spr", figura());
  por("cstrike/sprites/hud.txt", `${ICONES.length * 2}\n${[320, 640].flatMap((r) => ICONES.map((n) => `${n} ${r} icone 0 0 24 24\n`)).join("")}`);
  const mira = junto(Buffer.from([0, 0, 2, 0, 0, 0, 0, 0, 0, 0, 0, 0, 32, 0, 32, 0, 32, 8]), Buffer.alloc(4096, Buffer.from([0, 0, 0, 255])));
  for (const l of ["", "_ne", "_nw", "_sw"]) por(`cstrike/sprites/scope_arc${l}.tga`, mira);
  for (const m of mapas) por(`cstrike/maps/${m}.bsp`, mapa(vagas));
  // Isto a lan house tem de deixar de fora.
  por("valve/maps/c0a0.bsp", "campanha");
  por("valve/sound/scientist/fala.wav", "campanha");
  por("cstrike/dlls/mp.dll", "MZ");
  por("hl.exe", "MZ");
  return a;
}
