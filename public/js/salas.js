// Menu de salas: a porta EMULADORES e a porta ESPORTES do saguão abrem uma lista para escolher aonde ir.
const $ = (id) => document.getElementById(id);
export const gente = (n) => `${n} ${n === 1 ? "pessoa" : "pessoas"}`;

/** `grupos`: { id: { titulo, salas: () => [{ area, nome, cor, resumo, linhas }] } }. */
export function criarSalas({ eu, pessoas, controles, irPara, grupos }) {
  let grupo = null;
  const dentroDe = (area) => [...pessoas.values()].filter((p) => p.avatar.dados.area === area).length + (eu.area === area);

  function pintar() {
    if (!$("d-salas").open || !grupo) return;
    const foco = document.activeElement?.dataset?.sala;
    const salas = grupo.salas();
    $("salas").replaceChildren(...salas.map(({ area, nome, cor, resumo, linhas = [] }) => {
      const dentro = dentroDe(area), estouAqui = eu.area === area;
      const b = document.createElement("button");
      b.type = "button";
      b.dataset.sala = area;
      b.style.setProperty("--sala", cor);
      b.disabled = estouAqui;
      const linha = (tag, textContent) => Object.assign(document.createElement(tag), { textContent });
      b.append(linha("b", nome), linha("small", resumo),
        linha("strong", estouAqui ? `Você está aqui · ${gente(dentro)}` : dentro ? `${gente(dentro)} na sala` : "Vazia"),
        ...linhas.map((t) => linha("span", t)));
      b.onclick = () => irPara(area);
      return b;
    }));
    if (foco) $("salas").querySelector(`[data-sala="${foco}"]`)?.focus();
    $("salas-saguao").hidden = eu.area === "saguao";
  }
  $("salas-saguao").onclick = () => irPara("saguao");

  return {
    pintar,
    tem: (id) => Object.hasOwn(grupos, id),
    abrir(id) {
      grupo = grupos[id];
      controles.soltar();
      $("salas-titulo").textContent = grupo.titulo;
      if (!$("d-salas").open) $("d-salas").showModal();
      pintar();
      $("salas").querySelector("button:not(:disabled)")?.focus();
    },
  };
}
