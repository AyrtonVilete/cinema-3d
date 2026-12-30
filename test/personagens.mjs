// Os personagens prontos: escolher no ateliê, o outro ver, e fotos em cada pose.
import { join } from "node:path";
import { CAPTURAS, ate, conferir, dormir, encerrar, entrar, teletransportar } from "./apoio.mjs";

const ana = await entrar("Ana", { area: "atelie", mic: false });
const bia = await entrar("Bia", { area: "atelie", mic: false });
const foto = (p, nome) => p.screenshot({ path: join(CAPTURAS, `prontos-${nome}.png`), clip: { x: 340, y: 60, width: 600, height: 660 } });
const daAna = () => bia.evaluate(() => { const a = [...cine.pessoas.values()][0].avatar; return { quem: a.vrm?.modelo?.cena?.userData?.proprio, v: a.dados.visual.personagem }; });
const abrir = async () => {
  await teletransportar(ana, -1.1, -0.6, 0);
  await ate(ana, () => /visual/.test(document.getElementById("acao").textContent));
  await ana.keyboard.press("e");
  if (!(await ate(ana, () => !document.getElementById("atelie-hud").hidden, null, 5000))) {
    await ana.screenshot({ path: join(CAPTURAS, "prontos-erro.png") });
    console.log("não abriu", await ana.evaluate(() => JSON.stringify({ pos: cine.eu.pos, travado: cine.controles.travado, emote: cine.eu.emote, acao: document.getElementById("acao").textContent, escondida: document.getElementById("acao").hidden })));
    await ana.keyboard.press("e");
  }
};

for (const [i, nome] of ["Ruiva", "Maga", "Guerreiro", "Urbano"].entries()) {
  await abrir();
  await ana.click(`#atelie-abas button:text-is("Personagem")`);
  await ana.click(`#atelie-itens button:text-is("${nome}")`);
  conferir(`${nome}: aparece no palco`, await ate(ana, () => !!cine.cenario.boneco && !cine.cenario.boneco.materiais.length));
  await dormir(900);
  await ana.screenshot({ path: join(CAPTURAS, `prontos-${i}-atelie.png`) });
  await ana.click(`#atelie-abas button:text-is("Cabelo")`);
  await dormir(700);
  await ana.screenshot({ path: join(CAPTURAS, `prontos-${i}-rosto.png`), clip: { x: 260, y: 110, width: 380, height: 420 } });
  conferir(`${nome}: o outro vê a troca`, await ate(bia, (n) => { const a = [...cine.pessoas.values()][0].avatar; return a.dados.visual.personagem === n && !!a.vrm?.anime; }, i + 1), JSON.stringify(await daAna()));
  await ana.click("#atelie-pronto");

  await teletransportar(ana, 1, 0.4, Math.PI);
  await teletransportar(bia, 1, 2.6, 0, -0.2);
  await dormir(1200);
  await foto(bia, `${i}-pe`);
  await ana.keyboard.down("s");
  await dormir(350);
  await foto(bia, `${i}-andando`);
  await ana.keyboard.up("s");
  await teletransportar(ana, 1, 0.4, Math.PI);
  await dormir(500);
  await ana.keyboard.press("g");
  await ana.keyboard.press("2");
  await dormir(1100);
  await foto(bia, `${i}-emote`);
  await ana.keyboard.down("s");
  await dormir(100);
  await ana.keyboard.up("s");
}

await abrir();
await ana.click(`#atelie-abas button:text-is("Cabelo")`);
await ana.click(`#atelie-itens button:text-is("Longo")`);
conferir("mexer numa peça volta ao montável", await ate(bia, () => { const a = [...cine.pessoas.values()][0].avatar; return a.dados.visual.personagem === 0 && a.vrm?.anime?.materiais.length > 0; }));
await encerrar();
