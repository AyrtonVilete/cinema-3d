// Regras da lista de jogos da locadora, usadas pelo servidor e pelo navegador.

import { LISTA } from "./consoles.js";

/** Uma estante por console da sala de emuladores e a do PC, que é a da lan house. */
export const PLATAFORMAS = [...LISTA.map((c) => c.imita), "PC"];
/** Nomes que já existiram (Windows, Várias…) e os desconhecidos ficam na estante do PC. */
export const estanteDe = (p) => (PLATAFORMAS.includes(p) ? p : "PC");
export const LIMITES = { nome: 80, tamanho: 20, descricao: 300, link: 1000, jogos: 300, capa: 120_000 };
export const ID_VALIDO = /^[a-f0-9]{12}$/;

// Tira caracteres de controle e os que invertem a direção do texto, que serviriam para disfarçar um nome.
const limpo = (v, max) => (typeof v === "string" ? v.replace(/[\p{Cc}\u200e\u200f\u202a-\u202e\u2066-\u2069]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, max) : "");

/** Endereço pronto para usar, ou null. Só https e sem usuário e senha embutidos. */
export function limparLink(v) {
  if (typeof v !== "string" || v.length > LIMITES.link) return null;
  try {
    const u = new URL(v.trim());
    return u.protocol === "https:" && !u.username && !u.password && u.href.length <= LIMITES.link ? u.href : null;
  } catch {
    return null;
  }
}
export const siteDo = (link) => new URL(link).hostname.replace(/^www\./, "");

/** Confere o que veio do formulário ou de um arquivo: devolve { jogo } ou { erro }. */
export function limparJogo(m) {
  const nome = limpo(m?.nome, LIMITES.nome), link = limparLink(m?.link);
  if (!nome) return { erro: "Escreva o nome do jogo." };
  if (!link) return { erro: "O link precisa ser um endereço completo, começando com https://." };
  return {
    jogo: {
      nome, link, tamanho: limpo(m.tamanho, LIMITES.tamanho), descricao: limpo(m.descricao, LIMITES.descricao),
      plataforma: estanteDe(m.plataforma),
      visivel: m.visivel !== false,
      capaLink: (m.capaLink && limparLink(m.capaLink)) || "", // de onde veio a capa; só o painel vê
    },
  };
}

const semAcento = (t) => t.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
export function filtrar(jogos, texto = "", plataforma = "") {
  const busca = semAcento(texto).split(/\s+/).filter(Boolean);
  return jogos.filter((j) => (!plataforma || j.plataforma === plataforma)
    && busca.every((p) => semAcento(`${j.nome} ${j.descricao} ${j.plataforma}`).includes(p)));
}
