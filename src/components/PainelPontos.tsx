"use client";
// O painel de Pontos da aba Conversa: a escala, as cartas para dar o seu valor e os quadros Você, Nós e Medido (o desenho da amostra aprovada).
// Grava pela mesma rota do campo de Pontos, com a mesma falha; a árvore relida vale para os dois. Vai dentro de `.agile`.
import { useId, useRef, useState, type KeyboardEvent } from "react";
import { dataCurta, dolar, int } from "./format";
import { Desenho, Falha, Medicao, NOME, PRAZO, SETA, tempoDe, useEscolha, type Comum, type Dono } from "./MudaHistoria";
import { ESCALAS, pedeEpico, VALORES, type Escala } from "@/lib/escala-pontos";
import { t } from "@/lib/idioma";
import type { ContaExecucao } from "@/server/agile/arvore";

const CADEADO = "M4.5 7.5h7v5.5h-7z M6 7.5V5.5a2 2 0 0 1 4 0v2";

/** O número, ou traço sem valor. */
const numeroOuTraco = (v: number | null) => (v === null ? "–" : int(v));
/** A conta somada em uma linha: quantas execuções entraram (cada uma uma só vez) e o custo; sem custo, diz que não foi calculado. */
const somaDe = (c: ContaExecucao) => {
  const soma = c.execucoes === 1 ? t("Soma de 1 execução") : t("Soma de {n} execuções", { n: int(c.execucoes) });
  if (c.custoUsd === null) return `${soma} · ${t("custo não calculado")}`;
  const custo = c.custo === "parcial" ? t("custo parcial: {valor}", { valor: dolar(c.custoUsd) }) : t("custo {valor}", { valor: dolar(c.custoUsd) });
  return `${soma} · ${custo}`;
};

/** Painel de pontos da tarefa: cartas para dar o valor e, depois, a comparação com o tempo medido; sem execução comprovada, não mostra zero. */
export function PainelPontos({ numero, dados, item, reler }: Comum) {
  const escolha = useEscolha<Dono>(numero, dados.ordem.versao, reler);
  const titulo = useId();
  const pergunta = useId();
  const [escalaEscolhida, setEscalaEscolhida] = useState<Escala | null>(null);
  const [aberta, setAberta] = useState(false);
  const [carta, setCarta] = useState<number | null>(null);
  const botaoEscala = useRef<HTMLButtonElement>(null);
  const p = item?.pontos ?? null;
  // o valor do dono: o que acabou de dar (enquanto a árvore não alcança) ou o da árvore
  const atual = escolha.vale ? escolha.vale.valor.valor : (p?.valor ?? null);
  const daValor = escolha.vale ? escolha.vale.valor.escala : (p?.escala ?? null);
  const esc: Escala = escalaEscolhida ?? daValor ?? "fib";
  // com o valor do dono, a página recebe o nosso só como `mudado.factory` (D8); sem ele, as cartas aparecem
  const comDono = escolha.vale ? escolha.vale.valor.valor !== null : p?.mudado !== undefined;
  const nosso = !escolha.vale && comDono ? (p?.mudado?.factory ?? null) : null;
  const concluida = item?.coluna === "concluida";
  const medido = item?.medidoMin ?? null;
  // B-2: a conta de execução assinada; `null` sem execução comprovada (nunca zero)
  const conta = item?.contaExecucao ?? null;
  const aviso = atual !== null && daValor !== null && pedeEpico(atual, daValor);
  // B-3: ponto dado depois do fecho; sem o valor do dono, o rótulo do quadro Você diz isso
  const posterior = !escolha.vale && p?.depoisDoFecho === true;

  /** Troca a escala, limpa a carta e fecha a lista. */
  const escolheEscala = (e: Escala) => {
    setEscalaEscolhida(e);
    setCarta(null);
    setAberta(false);
    botaoEscala.current?.focus();
  };
  // Esc fecha a lista de escalas e devolve o foco ao botão que a abriu
  /** Esc fecha a lista de escalas e devolve o foco. */
  const fechaEscalas = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Escape") return;
    e.preventDefault();
    setAberta(false);
    botaoEscala.current?.focus();
  };
  // as setas andam pelas cartas (Home e End vão às pontas)
  /** Setas, Home e End andam pelas cartas. */
  const setas = (e: KeyboardEvent<HTMLDivElement>) => {
    const cartas = [...e.currentTarget.querySelectorAll<HTMLButtonElement>("button.carta")];
    const i = cartas.indexOf(document.activeElement as HTMLButtonElement);
    let proximo: number;
    if (e.key === "ArrowRight" || e.key === "ArrowDown") proximo = i + 1;
    else if (e.key === "ArrowLeft" || e.key === "ArrowUp") proximo = i - 1;
    else if (e.key === "Home") proximo = 0;
    else if (e.key === "End") proximo = cartas.length - 1;
    else return;
    e.preventDefault();
    cartas[Math.min(cartas.length - 1, Math.max(0, proximo))]?.focus();
  };
  /** Grava a carta escolhida. */
  const dar = () => {
    if (carta === null) return;
    escolha.grava({ valor: carta, escala: esc }, { pontos: carta, escala: esc, antes: null, depois: carta });
  };

  return (
    <section className="painel-pontos" aria-labelledby={titulo}>
      <div className="painel-cab">
        <h2 id={titulo}>{t("Pontos")}</h2>
        <button ref={botaoEscala} type="button" className="escala" aria-expanded={aberta} onClick={() => setAberta(!aberta)}>
          <span>{t("Escala: {nome}", { nome: VALORES[esc].join(" ") })}</span>
          <Desenho d={SETA} />
        </button>
      </div>
      {aberta && (
        <div className="escalas" role="group" aria-label={t("Escalas de pontos")} onKeyDown={fechaEscalas}>
          {ESCALAS.map((e) => (
            <button key={e} type="button" aria-pressed={e === esc} onClick={() => escolheEscala(e)}>
              {t(NOME[e])}
            </button>
          ))}
        </div>
      )}
      {!comDono && concluida && <p className="painel-nota">{t("Ficou sem palpite seu.")}</p>}
      {!comDono && !concluida && (
        <>
          <h3 id={pergunta}>{t("Quanto você acha que esta tarefa vale?")}</h3>
          <div className="cartas" role="group" aria-labelledby={pergunta} onKeyDown={setas}>
            {VALORES[esc].map((v) => (
              <button key={v} type="button" className="carta" aria-pressed={carta === v} onClick={() => setCarta(v)}>
                <span>{int(v)}</span>
                {esc === "cinco" && <small>{t(PRAZO[v - 1]!)}</small>}
              </button>
            ))}
          </div>
          <div className="painel-dar">
            <button type="button" className="dar" disabled={carta === null} onClick={dar}>
              {carta === null ? t("Escolha uma carta") : t("Dar meus {n}", { n: int(carta) })}
            </button>
          </div>
          <p className="painel-nota">{t("Os nossos aparecem depois dos seus, para um não puxar o outro.")}</p>
        </>
      )}
      <div className="duelo">
        <div className={atual === null ? "lado fechado" : "lado"}>
          <span>{t("Você")}</span>
          <strong>{numeroOuTraco(atual)}</strong>
          <small>{atual === null ? t("ainda não") : posterior ? t("depois do fecho") : t("estimado antes")}</small>
        </div>
        <div className={nosso === null ? "lado fechado" : "lado"}>
          <span>{t("Nós")}</span>
          <strong>
            {comDono ? numeroOuTraco(nosso) : <svg role="img" aria-label={t("escondido")} width="32" height="32" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"><path d={CADEADO} /></svg>}
          </strong>
          <small>{!comDono ? t("escondido") : nosso === null ? t("sem dado") : t("estimado antes")}</small>
        </div>
        <div className={medido !== null && concluida ? "lado" : "lado fechado"}>
          <span>{t("Medido")}</span>
          <strong>{medido !== null && concluida ? tempoDe(medido) : "–"}</strong>
          <small>{medido !== null && concluida ? t("tempo da tarefa") : concluida ? t("sem execução registrada") : t("quando ficar pronta")}</small>
        </div>
      </div>
      {/* B-3: ponto dado depois do fecho mostra valor e hora, sem comparação; no instante do fecho não entra aqui */}
      {!escolha.vale && p?.depoisDoFecho === true && p.mudado !== undefined && (
        <p className="painel-nota">{t("Dado posterior ao fecho, dado em {data}. Fica fora da comparação.", { data: dataCurta(p.mudado.em) })}</p>
      )}
      {/* B-2: tempo e custo somados de mais de uma execução ficam identificados como soma */}
      {medido !== null && concluida && conta?.origem === "soma" && <p className="painel-nota">{somaDe(conta)}</p>}
      {!escolha.vale && comDono && concluida && medido !== null && p?.mudado !== undefined && p.escala !== undefined && p.depoisDoFecho !== true && (
        <Medicao medido={medido} comparacao={item?.comparacao ?? null} dono={{ valor: p.valor, escala: p.escala }} nosso={p.mudado.factory} faixas={dados.faixas} />
      )}
      {aviso && <p className="aviso-epico">{t("Esta história é maior que 5: vire um épico com histórias próprias.")}</p>}
      {escolha.falhou && <Falha texto={t("Não consegui guardar os pontos.")} repete={escolha.repete} />}
      <span className="sr-only" role="status">{escolha.guardado && t("Pontos guardados: {n}", { n: numeroOuTraco(atual) })}</span>
    </section>
  );
}
