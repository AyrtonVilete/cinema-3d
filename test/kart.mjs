// Mapas do paintball e a corrida de kart, com duas pessoas.
import { join } from "node:path";
import { CAPTURAS, conferir, dormir, encerrar, entrar, ate, teletransportar } from "./apoio.mjs";

const foto = (p, n) => p.screenshot({ path: join(CAPTURAS, `kart-${n}.png`) });
const carregado = (p, a) => ate(p, (a) => cine.eu.area === a && cine.cenario?.tema === cine.mundo.tema && !document.getElementById("cortina").classList.contains("fechada"), a);
const ambos = (f) => Promise.all([ana, bia].map(f));

const ana = await entrar("Ana", { area: "arena" });
const bia = await entrar("Bia", { area: "arena" });
await ambos((p) => carregado(p, "arena"));
for (let n = 1; n <= 6; n++) {
  await teletransportar(ana, 0, 9.6, 0, -0.35);
  await ana.keyboard.press("n");
  const ok = await ate(bia, (n) => cine.cenario.mapa.nome === ["Trincheiras", "Labirinto", "Vila do faroeste", "Bosque nevado", "Porto", "Fazenda"][n % 6], n);
  conferir(`mapa ${n % 6} chega para os dois`, ok);
  await dormir(700);
  await foto(ana, `mapa-${n % 6}`);
}

await ambos(async (p) => {
  await p.keyboard.press("l");
  await carregado(p, "saguao");
  await teletransportar(p, 0, 8.6, Math.PI, 0);
  await ate(p, () => document.getElementById("acao").textContent.includes("kart"));
  await p.keyboard.press("e");
  await carregado(p, "kart");
});
conferir("os dois na garagem", await ate(ana, () => [...cine.pessoas.values()][0].avatar.grupo.visible));
await teletransportar(ana, 0, 4.2, 0, -0.2);
await dormir(900);
await foto(ana, "garagem");
await ana.keyboard.press("j");
await ana.click("#kart-modelo button:nth-child(2)");
await ana.click("#kart-cor button:nth-child(5)");
await ana.click("#kart-enfeite button:nth-child(4)");
await foto(ana, "personalizar");
await ana.click("#d-kart .fechar");
conferir("o outro recebe o visual do kart", await ate(bia, () => [...cine.pessoas.values()][0].avatar.dados.carro?.modelo === 1));

// Piloto automático: aperta as mesmas teclas que uma pessoa.
const pilotar = (p) => p.evaluate(async () => {
  const { tracado } = await import("/js/kart.js");
  window.piloto = setInterval(() => {
    const c = cine.corrida.atual;
    const t = cine.controles.teclas;
    if (!c) return t.clear();
    const { lista } = tracado(c.pista);
    const k = c.kart, a = lista[(k.idx + 8) % lista.length];
    const alvo = Math.atan2(a.x - k.x, a.z - k.z);
    const dif = Math.atan2(Math.sin(alvo - k.ang), Math.cos(alvo - k.ang));
    for (const [tecla, ligada] of [["KeyW", Math.abs(dif) < 0.7 || k.vel < 24], ["KeyD", dif < -0.08], ["KeyA", dif > 0.08]]) t[ligada ? "add" : "delete"](tecla);
  }, 30);
});

const escolher = async (nome) => {
  for (let i = 0; i < 12; i++) {
    if (await ana.evaluate((n) => document.querySelector("#b-mapa span").textContent.includes(n), nome)) return ate(bia, (n) => document.querySelector("#b-mapa span").textContent.includes(n), nome);
    await ana.keyboard.press("n");
    await dormir(700);
  }
  return false;
};
// Interlagos (primeira da lista): largada, itens e saída.
conferir("Interlagos selecionada", await escolher("Interlagos"));
await ana.click("#b-partida");
await ambos((p) => ate(p, () => cine.corrida.ativa));
await dormir(2000);
await foto(ana, "interlagos-largada");
await dormir(2500);
// Os dois parados: a manteiga e o foguete têm de chegar ao outro.
await ana.evaluate(() => cine.corrida.atual.itens.dar("bolha"));
await ana.keyboard.press("e");
conferir("o outro vê a bolha", await ate(bia, () => [...cine.corrida.atual.corredores.values()].some((c) => c.bolha > 0)));
await bia.evaluate(() => cine.corrida.atual.itens.dar("foguete"));
await ana.evaluate(() => { const k = cine.corrida.atual.kart; k.x += Math.sin(k.ang) * 30; k.z += Math.cos(k.ang) * 30; k.idx += 10; });
await dormir(800);
await foto(ana, "item-bolha");
await bia.keyboard.press("e");
conferir("a bolha segura o foguete", await ate(ana, () => [...cine.corrida.atual.corredores.values()].every((c) => !c.bolha) && cine.corrida.atual.kart.rodando === 0 && !cine.corrida.atual.itens.soltos.size));
await dormir(600);
await bia.evaluate(() => cine.corrida.atual.itens.dar("foguete"));
await bia.keyboard.press("e");
conferir("o foguete atinge quem está na frente", await ate(ana, () => cine.corrida.atual.kart.rodando > 0));
await dormir(2000);
// No meio da pista, por onde o piloto automático passa.
await ana.evaluate(async () => {
  const { tracado } = await import("/js/kart.js");
  const k = cine.corrida.atual.kart, p = tracado(cine.corrida.atual.pista).lista[k.idx];
  Object.assign(k, { x: p.x, z: p.z, vel: 0, ang: Math.atan2(p.tx, p.tz), rumo: Math.atan2(p.tx, p.tz) });
});
await ana.evaluate(() => cine.corrida.atual.itens.dar("manteiga"));
await ana.keyboard.press("e");
conferir("a manteiga fica na pista dos dois", await ate(bia, () => cine.corrida.atual.itens.soltos.size === 1));
await ambos(pilotar);
conferir("a manteiga derruba quem passa", await ate(bia, () => cine.corrida.atual.kart.rodando > 0));
conferir("pega uma caixa e ganha item", await ate(ana, () => !!cine.corrida.atual.itens.item, null, 30_000));
await foto(ana, "interlagos-item");
await ambos((p) => p.keyboard.press("Escape"));
await ambos((p) => ate(p, () => !cine.corrida.ativa));

// Desliga o piloto automático: ele aceleraria já na contagem.
await ambos((p) => p.evaluate(() => { clearInterval(window.piloto); cine.controles.teclas.clear(); }));
conferir("pista curta selecionada", await escolher("Milharal"));
await ana.click("#b-partida");
conferir("a corrida começa para os dois", await ambos((p) => ate(p, () => cine.corrida.ativa)).then((r) => r.every(Boolean)));
const parado = await ana.evaluate(() => cine.corrida.atual.kart.x);
await ana.keyboard.down("w");
await dormir(300);
conferir("parado durante a contagem", await ana.evaluate(() => cine.corrida.atual.kart.x) === parado);
await ana.keyboard.up("w");
// Bia aperta o acelerador no último segundo da contagem: larga com turbo.
// A página espera e aperta sozinha, para o tempo não depender do resto do teste.
const saida = await bia.evaluate(() => new Promise((fim) => {
  const olhar = () => {
    const c = cine.corrida.atual;
    const falta = (c.largaEm - performance.now()) / 1000;
    if (falta < 0.9 && !c.largou) cine.controles.teclas.add("KeyW");
    if (c.largou) return fim({ aperto: c.aperto, turbo: c.kart.turbo });
    requestAnimationFrame(olhar);
  };
  olhar();
}));
conferir("largada turbinada", saida.turbo > 0.3, JSON.stringify(saida));
await foto(ana, "largada");
await bia.evaluate(() => cine.controles.teclas.delete("KeyW"));
// Pulinho ao apertar a derrapagem, visto pelos dois.
await ana.keyboard.down("w");
await ate(ana, () => cine.corrida.atual.kart.vel > 14);
await ana.keyboard.down("Space");
conferir("a derrapagem começa com um pulinho", await ate(ana, () => [...cine.corrida.atual.corredores.values()].some((c) => c.modelo.position.y > 0.1), null, 2000));
await ana.keyboard.up("Space");
await ana.keyboard.up("w");
await ambos(pilotar);
await dormir(9000);
await foto(ana, "correndo");
conferir("um vê o kart do outro andar", await ate(ana, () => [...cine.corrida.atual.corredores.values()].every((c) => c.prog > 40)));
conferir("chega a volta 2", await ate(ana, () => cine.corrida.atual.kart.volta >= 2, null, 90_000));
await foto(bia, "correndo2");
conferir("alguém termina as 3 voltas", await ate(ana, () => !cine.corrida.ativa || !document.getElementById("kart-final").hidden, null, 200_000));
await foto(ana, "chegada");
conferir("a corrida acaba para os dois", await ambos((p) => ate(p, () => !cine.corrida.ativa, null, 150_000)).then((r) => r.every(Boolean)));
conferir("volta para a garagem", await ana.evaluate(() => cine.eu.area === "kart" && cine.cenario.cena.visible));
await dormir(500);
await foto(ana, "podio");

for (const nome of ["Monza", "Spa", "Silverstone", "Suzuka", "Mônaco"]) {
  conferir(`pista ${nome} selecionada`, await escolher(nome));
  await bia.click("#b-partida");
  await ambos((p) => ate(p, () => cine.corrida.ativa));
  await ambos(pilotar);
  await dormir(9000);
  await foto(ana, `pista-${nome}`);
  await ambos((p) => p.keyboard.press("Escape"));
  conferir(`${nome}: corre e dá para sair`, await ambos((p) => ate(p, () => !cine.corrida.ativa)).then((r) => r.every(Boolean)));
}
await encerrar();
