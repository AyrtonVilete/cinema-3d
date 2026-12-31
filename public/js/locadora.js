// Janelas da locadora: a estante, onde qualquer um escolhe um jogo, e o painel do balcão,
// onde quem tem a senha cuida da lista. Os arquivos ficam em outros sites: aqui só há links.
import { LIMITES, PLATAFORMAS, filtrar, limparJogo, limparLink, siteDo } from "./acervo.js";
import { PROPORCAO, carregarCapa, encaixar, enderecoDaCapa, pintarCapa } from "./capas.js";

const $ = (id) => document.getElementById(id);
const criar = (tag, props = {}, ...filhos) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...filhos.filter((f) => f != null));
  return e;
};
const opcoes = (select, lista) => select.append(...lista.map((p) => criar("option", { value: p, textContent: p })));

function capaDe(jogo, largura = 220) {
  const altura = Math.round(largura / PROPORCAO);
  const desenhada = () => {
    const c = criar("canvas", { className: "capa", width: largura, height: altura });
    c.setAttribute("aria-hidden", "true");
    pintarCapa(c.getContext("2d"), 0, 0, largura, altura, jogo);
    return c;
  };
  if (!jogo.capa) return desenhada();
  const img = criar("img", { className: "capa", alt: "", loading: "lazy", src: enderecoDaCapa(jogo) });
  img.onerror = () => img.replaceWith(desenhada());
  return img;
}

/** Reduz a imagem do link até caber no limite do servidor. */
async function reduzirCapa(dados) {
  const img = await createImageBitmap(dados);
  const c = criar("canvas", { width: 360, height: Math.round(360 / PROPORCAO) });
  const g = c.getContext("2d");
  g.fillStyle = "#fff"; // JPEG não tem transparência
  g.fillRect(0, 0, c.width, c.height);
  encaixar(g, img, 0, 0, c.width, c.height);
  img.close();
  for (const q of [0.85, 0.7, 0.5, 0.3]) {
    const url = c.toDataURL("image/jpeg", q);
    if (url.length * 0.75 < LIMITES.capa) return url;
  }
  throw new Error("grande");
}

async function pedir(rota, corpo, chave) {
  let r;
  try {
    r = await fetch(`/api/locadora${rota}`, corpo ? {
      method: "POST", body: JSON.stringify(corpo),
      headers: { "Content-Type": "application/json", ...(chave && { Authorization: `Bearer ${chave}` }) },
    } : undefined);
  } catch {
    throw new Error("Sem conexão com o site. Tente de novo.");
  }
  if (r.ok && r.headers.get("Content-Type") === "application/octet-stream") return r.blob();
  const dados = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(dados.erro ?? "Algo deu errado. Tente de novo."), { status: r.status });
  return dados;
}

export function criarLocadora({ mundo }) {
  let jogos = []; // o que está na estante
  let chave = null; // só na memória: ao recarregar a página, a senha é pedida de novo
  let todos = []; // no painel, também os escondidos
  let editando = null; // null, {} (novo) ou o jogo
  let capaNova; // undefined = manter, null = tirar, texto = trocar
  let capaVista = ""; // o link que já virou a capa mostrada no formulário
  let busca = null; // a capa que está sendo buscada: { link, fim }

  // ---------- estante ----------

  async function carregar() {
    const l = await pedir("");
    jogos = l.jogos;
    mundo.cenario?.mostrarJogos?.(jogos); // a lan house e as salas de emuladores também têm estantes
  }

  function pintarEstante() {
    const estante = $("loc-plataforma").value;
    const achados = filtrar(jogos, $("loc-busca").value, estante);
    $("loc-titulo").textContent = estante ? `Estante de ${estante}` : "Todos os jogos";
    $("loc-estado").textContent = !filtrar(jogos, "", estante).length ? "Ainda não há jogos nesta estante."
      : !achados.length ? "Nenhum jogo encontrado." : `${achados.length} ${achados.length === 1 ? "jogo" : "jogos"}`;
    $("loc-jogos").replaceChildren(...achados.map((j) => {
      const site = siteDo(j.link);
      const baixar = criar("a", { className: "principal", href: j.link, target: "_blank", rel: "noopener noreferrer", textContent: "Baixar" });
      baixar.setAttribute("aria-label", `Baixar ${j.nome}: abre ${site} em outra aba`);
      return criar("li", {}, capaDe(j), criar("div", {},
        criar("h3", { textContent: j.nome }),
        criar("p", { className: "meta", textContent: [j.plataforma, j.tamanho].filter(Boolean).join(" · ") }),
        j.descricao ? criar("p", { textContent: j.descricao }) : null,
        baixar, criar("small", { textContent: `abre ${site}` })));
    }));
  }

  /** `estante`: uma das PLATAFORMAS, ou vazio para ver todos os jogos. */
  async function abrir(estante = "") {
    $("loc-busca").value = "";
    $("loc-plataforma").value = estante;
    $("loc-titulo").textContent = estante ? `Estante de ${estante}` : "Todos os jogos";
    $("loc-jogos").replaceChildren();
    if (!$("d-locadora").open) $("d-locadora").showModal();
    $("loc-erro").textContent = "";
    $("loc-tentar").hidden = true;
    if (jogos.length) pintarEstante();
    else $("loc-estado").textContent = "Abrindo a estante…";
    try {
      await carregar();
      pintarEstante();
    } catch (e) {
      if (!jogos.length) $("loc-estado").textContent = "";
      $("loc-erro").textContent = e.message;
      $("loc-tentar").hidden = false;
    }
  }
  opcoes($("loc-plataforma"), PLATAFORMAS);
  $("loc-busca").oninput = $("loc-plataforma").onchange = pintarEstante;
  $("loc-tentar").onclick = () => abrir($("loc-plataforma").value);

  // ---------- painel ----------

  const falar = (texto = "", erro = false) => {
    $("acervo-erro").textContent = erro ? texto : "";
    $("acervo-aviso").textContent = erro ? "" : texto;
  };

  function sair(texto) {
    chave = null;
    todos = [];
    editando = null;
    pintarPainel();
    falar(texto, !!texto);
  }

  async function administrar(corpo) {
    try {
      const r = await pedir("/admin", corpo, chave);
      if (r.jogos) todos = r.jogos;
      return true;
    } catch (e) {
      if (e.status === 401) sair(e.message);
      else falar(e.message, true);
      return false;
    }
  }
  /** Depois de uma mudança, a estante e a parede acompanham. */
  const atualizarSala = () => carregar().catch(() => {});

  function botao(texto, rotulo, fazer, props) {
    const b = criar("button", { type: "button", className: "secundario", textContent: texto, onclick: fazer, ...props });
    b.setAttribute("aria-label", rotulo);
    return b;
  }

  async function mudar(corpo, aviso, foco) {
    $("acervo-lista").inert = true;
    const ok = await administrar(corpo);
    $("acervo-lista").inert = false;
    if (!ok) return;
    pintarPainel();
    falar(aviso);
    if (foco) $("acervo-lista").querySelector(`[data-foco="${foco}"]`)?.focus();
    atualizarSala();
  }

  function pintarPainel() {
    $("acervo-entrar").hidden = !!chave;
    $("acervo-painel").hidden = !chave || !!editando;
    $("acervo-form").hidden = !chave || !editando;
    const naEstante = (p) => todos.filter((j) => j.plataforma === p).length;
    for (const o of $("acervo-estante").options) o.textContent = `${o.value || "Todas as estantes"} (${o.value ? naEstante(o.value) : todos.length})`;
    const lista = filtrar(todos, "", $("acervo-estante").value);
    $("acervo-total").textContent = `${lista.length || "Nenhum"} ${lista.length > 1 ? "jogos" : "jogo"}. Os 10 primeiros de cada estante ficam de frente.`;
    // As setas trocam com o vizinho que está à vista, mesmo com outros jogos entre eles.
    const lugar = (j) => todos.indexOf(j);
    $("acervo-lista").replaceChildren(...lista.map((j, i) => {
      const { visivel, id, capa, ...resto } = j;
      const apagar = botao("Apagar", `Apagar ${j.nome}`, () => {
        if (apagar.dataset.certeza) return mudar({ acao: "apagar", id }, `“${j.nome}” foi apagado.`);
        apagar.dataset.certeza = "1";
        apagar.textContent = "Apagar mesmo?";
        // Só volta o texto: redesenhar a lista aqui engoliria o clique em outro botão.
        apagar.onblur = () => {
          delete apagar.dataset.certeza;
          apagar.textContent = "Apagar";
        };
      });
      const cima = botao("↑", `Subir ${j.nome}`, () => mudar({ acao: "mover", id, para: lugar(lista[i - 1]) }, "", `cima-${id}`), { disabled: i === 0 });
      const baixo = botao("↓", `Descer ${j.nome}`, () => mudar({ acao: "mover", id, para: lugar(lista[i + 1]) }, "", `baixo-${id}`), { disabled: i === lista.length - 1 });
      cima.dataset.foco = `cima-${id}`;
      baixo.dataset.foco = `baixo-${id}`;
      return criar("li", { className: visivel ? "" : "escondido" },
        criar("div", {}, criar("b", { textContent: j.nome }), criar("small", { textContent: `${visivel ? "" : "escondido · "}${j.plataforma} · ${siteDo(j.link)}` })),
        criar("div", { className: "botoes" }, cima, baixo,
          botao("Editar", `Editar ${j.nome}`, () => editar(j)),
          botao(visivel ? "Esconder" : "Mostrar", `${visivel ? "Esconder" : "Mostrar"} ${j.nome}`,
            () => mudar({ acao: "salvar", id, jogo: { ...resto, visivel: !visivel } }, visivel ? `“${j.nome}” saiu da estante.` : `“${j.nome}” voltou para a estante.`)),
          apagar));
    }));
  }

  opcoes($("acervo-estante"), PLATAFORMAS);
  $("acervo-estante").onchange = () => {
    falar();
    pintarPainel();
  };

  function abrirPainel() {
    if (!$("d-acervo").open) $("d-acervo").showModal();
    falar();
    pintarPainel();
    // Só depois da tecla E que abriu a janela: senão ela seria digitada na senha.
    if (!chave) setTimeout(() => $("acervo-senha").focus());
  }

  $("acervo-entrar").onsubmit = async (e) => {
    e.preventDefault();
    const b = $("acervo-entrar").querySelector("button");
    b.disabled = true;
    falar();
    try {
      ({ chave, jogos: todos } = await pedir("/entrar", { senha: $("acervo-senha").value }));
      pintarPainel();
      $("acervo-novo").focus();
    } catch (erro) {
      falar(erro.message, true);
    }
    $("acervo-senha").value = "";
    b.disabled = false;
  };
  $("acervo-sair").onclick = async () => {
    await administrar({ acao: "sair" });
    sair();
  };

  // ---------- formulário ----------

  opcoes($("jogo-plataforma"), PLATAFORMAS);
  for (const campo of ["nome", "link", "tamanho", "descricao"]) $(`jogo-${campo}`).maxLength = LIMITES[campo];
  $("jogo-capa").maxLength = LIMITES.link;

  function mostrarCapa() {
    const jogo = { nome: $("jogo-nome").value || "Sem nome", plataforma: $("jogo-plataforma").value, id: editando.id, capa: capaNova === undefined ? editando.capa : 0 };
    const nova = capaNova ? criar("img", { className: "capa", alt: "", src: capaNova }) : capaDe(jogo);
    $("jogo-capa-atual").replaceChildren(nova);
    $("jogo-sem-capa").hidden = !(capaNova ?? jogo.capa);
  }
  function conferirLink() {
    const link = limparLink($("jogo-link").value), a = $("jogo-testar");
    a.hidden = !link;
    if (link) {
      a.href = link;
      a.textContent = `Testar link (${siteDo(link)})`;
    }
  }
  function editar(j) {
    editando = j;
    capaNova = undefined;
    busca = null;
    $("jogo-capa").value = capaVista = j.capaLink ?? "";
    falar();
    $("acervo-form-titulo").textContent = j.id ? "Editar jogo" : "Novo jogo";
    for (const campo of ["nome", "link", "tamanho", "descricao"]) $(`jogo-${campo}`).value = j[campo] ?? "";
    $("jogo-plataforma").value = j.plataforma ?? ($("acervo-estante").value || "PC");
    $("jogo-visivel").checked = j.visivel !== false;
    pintarPainel();
    mostrarCapa();
    conferirLink();
    $("jogo-nome").focus();
  }
  $("acervo-novo").onclick = () => editar({});
  $("jogo-link").oninput = conferirLink;
  $("jogo-nome").onchange = $("jogo-plataforma").onchange = mostrarCapa;
  /** Deixa a capa igual ao link do campo. Devolve se deu certo; quem salva espera por ela. */
  function acompanharCapa() {
    const link = $("jogo-capa").value.trim();
    if (link === capaVista) {
      busca = null;
      return true;
    }
    if (busca?.link === link) return busca.fim;
    if (!link) {
      busca = null;
      capaVista = "";
      capaNova = null;
      mostrarCapa();
      return true;
    }
    const esta = (busca = { link });
    const valeAinda = () => busca === esta && editando;
    falar("Buscando a capa…");
    return (esta.fim = (async () => {
      try {
        if (!limparLink(link)) throw new Error("O link da capa precisa ser um endereço completo, começando com https://.");
        const dados = await pedir("/admin", { acao: "buscarcapa", link }, chave);
        const nova = await reduzirCapa(dados).catch(() => { throw new Error("Não consegui abrir essa imagem. Tente outra."); });
        if (!valeAinda()) return false;
        capaNova = nova;
        capaVista = link;
        falar();
        mostrarCapa();
        return true;
      } catch (e) {
        if (!valeAinda()) return false;
        if (e.status === 401) sair(e.message);
        else falar(e.message, true);
        return false;
      } finally {
        if (busca === esta) busca = null;
      }
    })());
  }
  $("jogo-capa").onchange = acompanharCapa;
  $("jogo-sem-capa").onclick = () => {
    busca = null;
    $("jogo-capa").value = capaVista = "";
    capaNova = null;
    falar();
    mostrarCapa();
  };
  $("jogo-cancelar").onclick = () => {
    editando = null;
    falar();
    pintarPainel();
    $("acervo-novo").focus();
  };
  $("acervo-form").onsubmit = async (e) => {
    e.preventDefault();
    const { jogo, erro } = limparJogo({
      nome: $("jogo-nome").value, link: $("jogo-link").value, tamanho: $("jogo-tamanho").value, descricao: $("jogo-descricao").value,
      plataforma: $("jogo-plataforma").value, visivel: $("jogo-visivel").checked,
    });
    if (erro) return falar(erro, true);
    const b = $("jogo-salvar"), deQuem = editando;
    b.disabled = true;
    const comCapa = await acompanharCapa();
    if (!comCapa || editando !== deQuem) return void (b.disabled = false);
    const ok = await administrar({ acao: "salvar", id: editando.id, jogo: { ...jogo, capaLink: capaVista }, capa: capaNova });
    b.disabled = false;
    if (!ok) return;
    editando = null;
    pintarPainel();
    falar(`“${jogo.nome}” foi salvo.`);
    $("acervo-novo").focus();
    atualizarSala();
  };

  // ---------- cópia de segurança ----------

  async function capaEmTexto(j) {
    const img = await carregarCapa(j);
    if (!img) return undefined;
    const c = criar("canvas", { width: img.naturalWidth, height: img.naturalHeight });
    c.getContext("2d").drawImage(img, 0, 0);
    return c.toDataURL("image/jpeg", 0.85);
  }
  $("acervo-exportar").onclick = async () => {
    falar("Preparando a cópia…");
    const lista = [];
    for (const j of todos) lista.push({ ...j, capa: await capaEmTexto(j) });
    const url = URL.createObjectURL(new Blob([JSON.stringify({ locadora: 1, jogos: lista }, null, 1)], { type: "application/json" }));
    criar("a", { href: url, download: `locadora-${new Date().toISOString().slice(0, 10)}.json` }).click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
    falar("Cópia salva nos seus downloads.");
  };
  $("acervo-importar").onclick = () => $("acervo-arquivo").click();
  $("acervo-arquivo").onchange = async ({ target }) => {
    const [arquivo] = target.files;
    target.value = "";
    if (!arquivo) return;
    let lista;
    try {
      lista = JSON.parse(await arquivo.text()).jogos;
      if (!Array.isArray(lista) || lista.length > LIMITES.jogos) throw new Error();
    } catch {
      return falar("Esse arquivo não é uma cópia da locadora.", true);
    }
    $("acervo-painel").inert = true;
    let feitos = 0, recusado = "";
    for (const j of lista) {
      falar(`Importando ${feitos + 1} de ${lista.length}…`);
      const { jogo, erro } = limparJogo(j);
      if (erro) recusado ||= `${j?.nome ?? "Um jogo"}: ${erro}`;
      // Mesmo jogo (mesmo id) é atualizado; os outros entram no fim da lista.
      else if (await administrar({ acao: "salvar", id: j.id, jogo, capa: j.capa ?? null })) feitos++;
      else if (!chave) break;
      else recusado ||= `${jogo.nome}: ${$("acervo-erro").textContent}`;
    }
    $("acervo-painel").inert = false;
    atualizarSala();
    if (!chave) return;
    pintarPainel();
    falar(`${feitos} de ${lista.length} jogos importados.${recusado ? ` Primeiro problema: ${recusado}` : ""}`, !!recusado);
  };

  return {
    abrir, abrirPainel,
    aoMontar() {
      if (mundo.cenario?.mostrarJogos) carregar().catch(() => {}); // sem a lista, ficam caixas sem título
    },
    get jogos() { return jogos; },
  };
}
