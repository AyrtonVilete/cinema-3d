// Jogos de arremesso e quadra, no servidor. Métodos acrescentados à classe Sala.
import { JOGOS_DE_ARREMESSO, arremessar, fichaNova } from "../public/js/arremessos.js";
import { CENTRO, DURACAO_PEGA, GOLS_PARA_VENCER, MODALIDADES } from "../public/js/bolas.js";

export const quadraNova = (modo = 0) => ({ modo, ativa: false, times: {}, fora: [], placar: [0, 0], pegador: null, fim: 0, bola: null, donos: [null, null, null] });
const numeros = (v, n) => Array.isArray(v) && v.length === n && v.every((x) => Number.isFinite(x) && Math.abs(x) < 100);

export const Minijogos = {
  // ---------- arremessos ----------

  jogarArremesso(ws, dados, m) {
    const info = JOGOS_DE_ARREMESSO[m.jogo];
    if (!info || dados.area !== info.area) return;
    if (![m.x, m.y, m.forca].every(Number.isFinite)) return this.punir(ws);
    const agora = Date.now();
    // Cada pista tem uma bola: enquanto ela está no ar, ninguém joga.
    this.ocupado ??= {};
    if (agora < (this.ocupado[m.jogo] ?? 0)) return this.enviar(ws, { t: "aviso", texto: "Espere a jogada anterior terminar." });
    this.ocupado[m.jogo] = agora + info.espera - 250;
    const ficha = ((this.placares[m.jogo] ??= {})[dados.id] ??= fichaNova());
    const { n, res } = arremessar(m.jogo, m, ficha);
    this.ctx.storage.put("placares", this.placares);
    this.transmitir({ t: "jogada", jogo: m.jogo, id: dados.id, n, res, ficha });
  },

  // ---------- quadra ----------

  naQuadra() {
    return this.presentes().filter(([, d]) => d.area === "quadra");
  },

  quadraPara() {
    return { ...this.quadra, resta: Math.max(0, this.quadra.fim - Date.now()) };
  },

  publicarQuadra(evento, texto) {
    this.ctx.storage.put("quadra", this.quadra);
    this.transmitir({ t: "quadra", q: this.quadraPara(), evento, texto });
  },

  trocarModalidade(ws, dados, m) {
    if (dados.area !== "quadra" || this.quadra.ativa || !Number.isInteger(m.n) || !MODALIDADES[m.n]) return;
    this.quadra = quadraNova(m.n);
    this.publicarQuadra("modo", `{${dados.id}} escolheu ${MODALIDADES[m.n]}.`);
  },

  comecarQuadra(ws, dados) {
    if (dados.area !== "quadra" || this.quadra.ativa) return;
    const gente = this.naQuadra();
    const { modo } = this.quadra;
    if (modo !== 0 && gente.length < 2) return this.enviar(ws, { t: "aviso", texto: "Chame mais alguém para a quadra: precisa de duas pessoas." });
    gente.sort(() => Math.random() - 0.5);
    const q = (this.quadra = { ...quadraNova(modo), ativa: true, posicoes: {} });
    gente.forEach(([outro, d], i) => {
      const time = i % 2, vaga = Math.floor(i / 2);
      if (modo !== 2) q.times[d.id] = time;
      d.p = modo === 2 ? [-6 + (i % 7) * 2, i % 2 ? 4 : -6] : [(time ? 1 : -1) * (6 + (vaga % 2) * 3), CENTRO.z + [0, -4, 4, -2, 2][vaga % 5]];
      q.posicoes[d.id] = d.p;
      outro.serializeAttachment(d);
    });
    if (modo === 2) {
      q.pegador = gente[0][1].id;
      q.fim = Date.now() + DURACAO_PEGA * 1000;
      q.imune = { id: q.pegador, ate: Date.now() + 3000 };
    }
    this.publicarQuadra("inicio", modo === 2 ? `Pega-pega! {${q.pegador}} começa pegando.` : `${MODALIDADES[modo]} começando!`);
  },

  moverBola(ws, dados, m) {
    if (dados.area !== "quadra" || this.quadra.modo !== 0 || !numeros(m.b, 6)) return;
    if (Math.hypot(m.b[0] - dados.p[0], m.b[1] - dados.p[1]) > 5) return;
    this.quadra.bola = m.b; // fica para quem entrar depois; não precisa gravar a cada toque
    for (const [outro] of this.naQuadra()) if (outro !== ws) this.enviar(outro, { t: "bola", b: m.b });
  },

  gol(ws, dados, m) {
    const q = this.quadra;
    if (dados.area !== "quadra" || q.modo !== 0 || ![0, 1].includes(m.time) || Date.now() - (this.golEm ?? 0) < 3500) return;
    this.golEm = Date.now();
    q.placar[m.time]++;
    q.bola = null;
    const cor = m.time ? "Vermelho" : "Azul";
    if (q.ativa && q.placar[m.time] >= GOLS_PARA_VENCER) {
      const texto = `Gol! O time ${cor} venceu por ${q.placar[m.time]} a ${q.placar[1 - m.time]}.`;
      q.ativa = false;
      q.times = {};
      return this.publicarQuadra("gol", texto);
    }
    this.publicarQuadra("gol", `GOL do time ${cor}!`);
  },

  pegarBola(ws, dados, m) {
    const q = this.quadra;
    if (dados.area !== "quadra" || q.modo !== 1 || ![0, 1, 2].includes(m.i) || q.fora.includes(dados.id)) return;
    if (q.donos[m.i] || q.donos.includes(dados.id)) return;
    q.donos[m.i] = dados.id;
    this.publicarQuadra("bola");
  },

  arremessarBola(ws, dados, m) {
    const q = this.quadra;
    if (dados.area !== "quadra" || q.modo !== 1 || q.donos[m.i] !== dados.id || !numeros(m.b, 6)) return;
    q.donos[m.i] = null;
    this.ctx.storage.put("quadra", q);
    for (const [outro] of this.naQuadra()) this.enviar(outro, { t: "arremesso", id: dados.id, i: m.i, b: m.b });
  },

  /** Quem foi atingido é que avisa. */
  queimado(ws, dados, m) {
    const q = this.quadra;
    if (!q.ativa || q.modo !== 1 || q.times[dados.id] === undefined || q.fora.includes(dados.id)) return;
    if (typeof m.por !== "string" || q.times[m.por] === undefined || q.times[m.por] === q.times[dados.id]) return;
    q.fora.push(dados.id);
    q.donos = q.donos.map((d) => (d === dados.id ? null : d));
    this.publicarQuadra("queimado", `{${m.por}} queimou {${dados.id}}!`);
    this.conferirQuadra();
  },

  pegar(ws, dados, m) {
    const q = this.quadra;
    if (!q.ativa || q.modo !== 2 || q.pegador !== dados.id) return;
    const alvo = this.naQuadra().find(([, d]) => d.id === m.alvo)?.[1];
    if (!alvo || alvo.id === dados.id || Math.hypot(alvo.p[0] - dados.p[0], alvo.p[1] - dados.p[1]) > 2) return;
    // Quem acabou de passar a vez não pode ser pego de volta na hora.
    if (q.imune?.id === alvo.id && Date.now() < q.imune.ate) return;
    q.imune = { id: dados.id, ate: Date.now() + 2500 };
    q.pegador = alvo.id;
    this.publicarQuadra("pego", `{${dados.id}} pegou {${alvo.id}}!`);
  },

  fimPega() {
    const q = this.quadra;
    if (!q.ativa || q.modo !== 2 || Date.now() < q.fim - 800) return;
    const perdeu = q.pegador;
    q.ativa = false;
    q.pegador = null;
    this.publicarQuadra("fim", `Acabou o tempo! {${perdeu}} ficou pegando e perdeu.`);
  },

  /** Encerra o jogo quando falta gente. Chamado depois de alguém sair ou ser queimado. */
  conferirQuadra() {
    const q = this.quadra;
    const aqui = new Set(this.naQuadra().map(([, d]) => d.id));
    q.donos = q.donos.map((d) => (aqui.has(d) ? d : null));
    if (!q.ativa) return;
    let texto = null;
    if (q.modo === 1) {
      const vivos = [0, 1].map((t) => [...aqui].filter((id) => q.times[id] === t && !q.fora.includes(id)).length);
      if (!vivos[0] || !vivos[1]) texto = vivos[0] ? "O time Azul venceu a queimada!" : vivos[1] ? "O time Vermelho venceu a queimada!" : "Queimada encerrada.";
    } else if (q.modo === 2) {
      if (aqui.size < 2) texto = "Pega-pega encerrado.";
      else if (!aqui.has(q.pegador)) {
        q.pegador = [...aqui][0];
        return this.publicarQuadra("pego", `{${q.pegador}} agora está pegando.`);
      }
    } else if (!aqui.size) texto = "";
    if (texto === null) return;
    Object.assign(q, { ativa: false, times: {}, fora: [], pegador: null, donos: [null, null, null] });
    this.publicarQuadra("fim", texto);
  },
};
