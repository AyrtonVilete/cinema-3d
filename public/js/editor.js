// O editor do personagem na entrada: abas com as partes, a cor da roupa e os acessórios.
import { ACESSORIOS } from "./comum.js";
import { ABAS, CARECA, FEITIO, PARTES, ROBO, sortearVisual } from "./visual.js";

const $ = (id) => document.getElementById(id);
const NOMES_CORES = ["Âmbar", "Vermelho", "Rosa", "Roxo", "Azul", "Turquesa", "Verde", "Creme"];

/** Muda `prefs` (visual, cor, acess, modelo) a cada escolha. `modelos`: promessa com os arquivos .vrm. */
export function criarEditor({ prefs, provador, cores: CORES, modelos }) {
  let aba = ABAS[0], prontos = [], cabeloAntes = null;
  const feitio = { ...FEITIO }; // cabelo e barba que a pessoa deixou em cada um

  const doVisual = (p) => ({
    ...p, valor: () => prefs.visual[p.id], mudar: (n) => (prefs.visual[p.id] = n), some: p.so && !p.so.includes(prefs.visual.tipo),
  });
  function partes() {
    const lista = PARTES.map(doVisual);
    // Os personagens .vrm entram junto com os tipos.
    Object.assign(lista.find((p) => p.id === "tipo"), {
      caixa: "personagens",
      opcoes: [...lista.find((p) => p.id === "tipo").opcoes, ...prontos.map((m) => m.nome)],
      valor: () => {
        const i = prontos.findIndex((m) => m.id === prefs.modelo);
        return i < 0 ? prefs.visual.tipo : i + 4;
      },
      mudar: trocarTipo,
    });
    lista.splice(lista.findIndex((p) => p.id === "baixo"), 0, {
      id: "cor", caixa: "cores", aba: "Roupa", nome: "Cor de cima", cores: CORES, opcoes: NOMES_CORES,
      valor: () => CORES.indexOf(prefs.cor), mudar: (n) => (prefs.cor = CORES[n]),
    });
    lista.push({ id: "acess", caixa: "acessorios", aba: "Extras", nome: "Na cabeça", opcoes: ACESSORIOS, valor: () => prefs.acess, mudar: (n) => (prefs.acess = n) });
    return lista;
  }

  function trocarTipo(n) {
    prefs.modelo = prontos[n - 4]?.id ?? "";
    if (n > 3) return;
    const v = prefs.visual;
    // Robô começa sem cabelo; ao voltar para gente, o penteado volta.
    if (n === ROBO && v.tipo !== ROBO) [cabeloAntes, v.penteado] = [v.penteado, CARECA];
    else if (v.tipo === ROBO && n !== ROBO && v.penteado === CARECA) v.penteado = cabeloAntes ?? 0;
    // Entre mulher e homem, cabelo e barba trocam junto; ao voltar, volta o que estava.
    else if (feitio[n] && feitio[v.tipo] && n !== v.tipo) {
      feitio[v.tipo] = { penteado: v.penteado, barba: v.barba };
      Object.assign(v, feitio[n]);
    }
    v.tipo = n;
  }

  function pintar(foco) {
    $("abas").replaceChildren(...ABAS.map((nome) => {
      const b = Object.assign(document.createElement("button"), { type: "button", textContent: nome });
      b.setAttribute("role", "tab");
      b.setAttribute("aria-selected", String(nome === aba));
      b.dataset.aba = nome;
      b.onclick = () => abrir(nome);
      return b;
    }));
    $("partes").replaceChildren(...partes().filter((p) => p.aba === aba && !p.some).map((p) => {
      const g = document.createElement("div"), caixa = document.createElement("div");
      g.setAttribute("role", "group");
      g.setAttribute("aria-label", p.nome);
      caixa.id = p.caixa ?? `parte-${p.id}`;
      caixa.className = p.cores ? "opcoes cores" : "opcoes";
      p.opcoes.forEach((nome, n) => {
        const b = document.createElement("button");
        b.type = "button";
        if (p.cores) {
          b.style.background = p.cores[n];
          b.title = nome;
          b.setAttribute("aria-label", nome);
        } else b.textContent = nome;
        b.setAttribute("aria-pressed", String(p.valor() === n));
        b.onclick = () => {
          p.mudar(n);
          provador.vestir(prefs);
          provador.focar({ perto: aba === "Cabelo" || aba === "Rosto", costas: p.id === "costas" && n > 0 });
          pintar(`#${caixa.id} button:nth-child(${n + 1})`);
        };
        caixa.append(b);
      });
      g.append(Object.assign(document.createElement("h3"), { textContent: p.nome }), caixa);
      return g;
    }));
    $("modelo-nota").hidden = !prefs.modelo;
    if (foco) document.querySelector(foco)?.focus();
  }

  function abrir(nome) {
    aba = nome;
    provador.focar({ perto: nome === "Cabelo" || nome === "Rosto" });
    pintar(`#abas [data-aba="${nome}"]`);
  }
  $("sortear").onclick = () => {
    Object.assign(prefs, {
      visual: sortearVisual(), modelo: "", cor: CORES[Math.floor(Math.random() * CORES.length)],
      acess: Math.random() < 0.4 ? 0 : Math.floor(Math.random() * ACESSORIOS.length),
    });
    provador.vestir(prefs);
    pintar("#sortear");
  };

  pintar();
  modelos.then((lista) => {
    prontos = lista;
    if (!prontos.some((m) => m.id === prefs.modelo)) prefs.modelo = "";
    provador.vestir(prefs);
    pintar();
  });
}
