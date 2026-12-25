"use client";
import "./tipos-de-tarefas.css";
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { useSearchParams } from "next/navigation";
import { AoVivo } from "./AoVivo";
import { useCaminho } from "./Caminho";
import { useBusca, useLiveCalmo } from "./data";
import { Estado } from "./Estado";
import { useFactory } from "./FactoryNoTopo";
import { contagem, duration, int, usd } from "./format";
import { useIdioma } from "./Idioma";
import { IDIOMAS, t, type Chave } from "@/lib/idioma";
import { PERIODOS } from "@/lib/indicadores";
import type { Medida } from "@/lib/medidas";
import { buscaTipos, ordenaTipos, type Lingua, type Ordem } from "@/lib/tipos-tela";
import type { Linha, Resposta } from "@/server/tipos";

/** Os quatro jeitos de ordenar, com o rótulo de cada um. */
const ORDENS: [Ordem, Chave][] = [
  ["tabela", "Ordem da spec"],
  ["tempo", "Tempo (mediana)"],
  ["custo", "Custo (mediana)"],
  ["casos", "Casos"],
];
/** Lista longa entra em partes: cada "Mostrar mais" acrescenta este tanto. A tabela real tem 17 tipos: cabem todos na primeira parte. */
const MOSTRA_ATE = 20;
/** Altura de uma linha da lista com o vão: 48 px de linha e 6 px entre elas (tipos-de-tarefas.css). */
const PASSO_LINHA = 54;

/** Número do atributo de dado: duas casas no máximo, sem ruído de ponto flutuante. */
const numero = (n: number): string => String(Math.round(n * 100) / 100);
const numeroOuNada = (n: number | null | undefined): string | undefined => (typeof n === "number" ? numero(n) : undefined);
/** Um dia AAAA-MM-DD em dd/mm, como o período aparece na tela. */
const diaMes = (dia: string): string => `${dia.slice(8, 10)}/${dia.slice(5, 7)}`;

/**
 * Uma medida do tipo (tempo, tokens, custo ou testes). Mediana, maior e casos sempre que houver dado; p90 e p99 só quando não são nulos (dez casos ou mais).
 * Sem dado, diz por quê: nunca zero no lugar.
 */
function Medicao({ nome, rotulo, medida, casos, sem, formata, motivo }: { nome: string; rotulo: Chave; medida: Medida | null; casos: number; sem: number; formata: (n: number) => string; motivo: Chave }) {
  return (
    <section className="tipos-medida" data-medida={nome} data-casos={medida?.casos ?? 0} data-mediana={numeroOuNada(medida?.mediana)} data-p90={numeroOuNada(medida?.p90)} data-p99={numeroOuNada(medida?.p99)} data-maior={numeroOuNada(medida?.maior)}>
      <h3>{t(rotulo)}</h3>
      {medida === null ? (
        <p>{t(casos === 0 ? "Nenhum caso neste período." : motivo, { n: int(sem) })}</p>
      ) : (
        <dl>
          <dt>{t("Casos")}</dt>
          <dd>{int(medida.casos)}</dd>
          <dt>{t("Mediana")}</dt>
          <dd>{formata(medida.mediana)}</dd>
          {medida.p90 !== null && (
            <>
              <dt>p90</dt>
              <dd>{formata(medida.p90)}</dd>
            </>
          )}
          {medida.p99 !== null && (
            <>
              <dt>p99</dt>
              <dd>{formata(medida.p99)}</dd>
            </>
          )}
          <dt>{t("Maior")}</dt>
          <dd>{formata(medida.maior)}</dd>
        </dl>
      )}
      {medida !== null && sem > 0 && <p>{t("parcial ({n} sem dado)", { n: int(sem) })}</p>}
    </section>
  );
}

/** O detalhe do tipo aberto: o nome, o que é, como reconhecer e as quatro medidas. Sem tipo aberto, diz o que fazer. */
function DetalheDoTipo({ linha, lingua }: { linha: Linha | undefined; lingua: Lingua }) {
  if (linha === undefined)
    return (
      <section className="tipos-detalhe card">
        <p>{t("Escolha um tipo na lista para ver o detalhe.")}</p>
      </section>
    );
  const { tipo } = linha;
  return (
    <section className="tipos-detalhe card" data-testid="tipo-detalhe" data-detalhe={tipo.id} tabIndex={0}>
      <h2>{tipo.nome[lingua]}</h2>
      <p>{tipo.descricao[lingua]}</p>
      <h3>{t("Como reconhecer")}</h3>
      <p>{tipo.reconhecer.texto[lingua]}</p>
      <div className="tipos-medidas">
        <Medicao nome="tempo" rotulo="Tempo" medida={linha.tempo} casos={linha.casos} sem={0} formata={(s) => duration(s * 1000)} motivo="Nenhum caso neste período." />
        <Medicao nome="tokens" rotulo="Tokens" medida={linha.tokens} casos={linha.casos} sem={linha.tokensSemDado} formata={int} motivo="Tokens não contados em {n} casos: faltam os dados de chamada." />
        <Medicao nome="custo" rotulo="Custo" medida={linha.custo} casos={linha.casos} sem={linha.custoSemDado} formata={(v) => usd(v)} motivo="Custo não calculado em {n} casos: falta o preço de algum modelo ou os dados de chamada." />
        <Medicao nome="testes" rotulo="Testes" medida={linha.testes} casos={linha.casos} sem={linha.testesSemDado} formata={int} motivo="Testes não contados em {n} casos: falta o contrato de alguma etapa." />
      </div>
    </section>
  );
}

/**
 * A página /tipos-de-tarefas: o período (com o Personalizado, que pede as duas datas), a tabela de tipos com ordem, busca, detalhe e os avisos do que falta. Só lê `/api/tipos`.
 */
export function TiposDeTarefas() {
  const { idioma } = useIdioma();
  const params = useSearchParams();
  const { mostraTitulo } = useCaminho();
  useEffect(() => {
    mostraTitulo("Tipos de Tarefas");
    return () => mostraTitulo(null);
  }, [mostraTitulo]);
  // sem período na URL, a semana; "intervalo" é o Personalizado: só pede os dados com as duas datas
  const lido = params.get("periodo");
  const personalizado = lido === "intervalo";
  const periodo = PERIODOS.find(([chave]) => chave === lido)?.[0] ?? "semana";
  const [faixa, setFaixa] = useState({ de: "", ate: "" });
  const pronto = !personalizado || (faixa.de !== "" && faixa.ate !== "");
  // a factory é a do endereço ou da faixa do topo
  const factory = useFactory();
  const aoVivo = useLiveCalmo(30_000);
  const pedido = new URLSearchParams({ periodo: personalizado ? "intervalo" : periodo });
  if (factory !== null) pedido.set("factory", factory);
  if (personalizado) {
    pedido.set("from", faixa.de);
    pedido.set("to", faixa.ate);
  }
  // sem `trocando`: a tela não mostra o dado de outro período ou factory enquanto o novo não chega; o pedido anterior é cancelado
  const { data, falhou, tentar, certo } = useBusca<Resposta>(pronto ? `/api/tipos?${pedido}` : null, aoVivo);
  const dado = pronto ? data : null;
  const [ordem, setOrdem] = useState<Ordem>("casos");
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState<string | null>(null);
  const [quantas, setQuantas] = useState(MOSTRA_ATE);
  const [semCasosAbertos, setSemCasosAbertos] = useState(false);
  const lingua: Lingua = idioma;
  const buscando = busca.trim() !== "";
  // na busca, todo achado aparece (também os de 0 casos); sem busca, os de 0 casos ficam recolhidos no botão
  const achados = dado ? buscaTipos(ordenaTipos(dado.tipos, ordem), busca, lingua) : [];
  const linhas = buscando ? achados : [...achados.filter((l) => l.casos > 0), ...(semCasosAbertos ? achados.filter((l) => l.casos === 0) : [])];
  const zerados = dado ? dado.tipos.filter((l) => l.casos === 0).length : 0;
  // o tipo aberto; sem escolha, o primeiro da lista com casos
  const idAberto = aberto ?? linhas.find((l) => l.casos > 0)?.tipo.id ?? linhas[0]?.tipo.id ?? null;
  // a barra de cada tipo é proporcional ao caso maior da tabela inteira, não da lista filtrada
  const maiorCasos = dado ? Math.max(0, ...dado.tipos.map((l) => l.casos)) : 0;
  const semTabela = dado?.avisos.some((a) => a.tipo === "sem-tabela") ?? false;
  const avisoSemContrato = dado?.avisos.some((a) => a.tipo === "sem-contrato") ?? false;

  // a lista cabe a coluna em linhas inteiras (TT-16): a coluna tem a altura que o layout lhe dá, e a lista recebe o múltiplo de 54 px que cabe
  const raizRef = useRef<HTMLDivElement>(null);
  const ajustaLista = () => {
    const coluna = raizRef.current?.querySelector<HTMLElement>(".tipos-coluna");
    const lista = coluna?.querySelector<HTMLElement>(".tipos-lista");
    if (!coluna || !lista) return;
    const outros = Array.from(coluna.children).filter((c) => c !== lista);
    const vao = parseFloat(getComputedStyle(coluna).rowGap) || 0;
    const gasto = outros.reduce((soma, c) => soma + c.getBoundingClientRect().height, 0) + vao * outros.length;
    const linhas = Math.max(1, Math.floor((coluna.clientHeight - gasto) / PASSO_LINHA));
    coluna.style.setProperty("--tipos-lista-alto", `${linhas * PASSO_LINHA}px`);
  };
  // a cada tela nova (a lista muda de tamanho) e quando a janela muda: a raiz da tela acompanha a altura da janela
  useLayoutEffect(() => {
    ajustaLista();
  });
  useEffect(() => {
    const raiz = raizRef.current;
    if (!raiz || typeof ResizeObserver === "undefined") return;
    const observador = new ResizeObserver(() => ajustaLista());
    observador.observe(raiz);
    return () => observador.disconnect();
  }, []);

  // trocar o período mantém a factory e tudo o mais do endereço
  const escolhePeriodo = (chave: string) => {
    const novo = new URLSearchParams(params.toString());
    novo.set("periodo", chave);
    window.history.replaceState(null, "", `${window.location.pathname}?${novo}`);
  };
  // as setas para cima e para baixo andam pela lista, como numa lista de botões
  const andaLista = (e: KeyboardEvent<HTMLUListElement>) => {
    const passo = e.key === "ArrowDown" ? 1 : e.key === "ArrowUp" ? -1 : 0;
    const botoes = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button[data-tipo]"));
    const i = botoes.indexOf(document.activeElement as HTMLButtonElement);
    if (passo === 0 || i === -1) return;
    e.preventDefault();
    botoes[Math.min(botoes.length - 1, Math.max(0, i + passo))]?.focus();
  };

  // a sem tipo: dentro do aviso de contrato quando ele existe (o aviso explica), senão sozinha
  const linhaSemTipo = dado && (
    <p className="tipos-sem" data-testid="sem-tipo" data-etapa={dado.semTipo.etapa} data-tarefa={dado.semTipo.tarefa}>
      {t("Sem tipo: etapas {etapa}, tarefas {tarefa}.", { etapa: int(dado.semTipo.etapa), tarefa: int(dado.semTipo.tarefa) })}
    </p>
  );

  const conteudo = dado && (
    <>
      {dado.avisos.map((a) =>
        a.tipo === "sem-tabela" ? (
          <p key="sem-tabela" className="tipos-aviso" data-aviso="sem-tabela">
            {t("Não há tabela de tipos. Todos os casos ficam sem tipo até ela existir.")}
          </p>
        ) : (
          <div key="sem-contrato" className="tipos-aviso" data-aviso="sem-contrato" data-casos={a.casos}>
            <svg className="tipos-aviso-icone" viewBox="0 0 14 14" aria-hidden="true">
              <path d="M7 1.8 13 12H1zM7 5.5v3M7 10.4v.1" />
            </svg>
            <div className="tipos-aviso-corpo">
              <p>{contagem(a.casos, "{n} caso sem contrato: os testes dele não entram na conta.", "{n} casos sem contrato: os testes deles não entram na conta.")}</p>
              {linhaSemTipo}
            </div>
          </div>
        ),
      )}
      {!avisoSemContrato && linhaSemTipo}

      <div className="tipos-corpo">
        <div className="tipos-coluna">
          {dado.tipos.length === 0 ? (
            !semTabela && <Estado tipo="vazio" texto={t("A tabela não tem nenhum tipo.")} />
          ) : buscando && linhas.length === 0 ? (
            <Estado tipo="vazio" texto={t("Nenhum tipo com «{termo}». Apague a busca para ver todos.", { termo: busca.trim() })} acao={{ rotulo: t("Apagar a busca"), onClick: () => setBusca("") }} />
          ) : (
            <>
              {linhas.length === 0 ? (
                <Estado tipo="vazio" texto={t("Nenhum caso neste período.")} />
              ) : (
                <ul data-testid="tipos-lista" className="tipos-lista" aria-label={t("Lista de tipos")} onKeyDown={andaLista}>
                  {linhas.slice(0, quantas).map(({ tipo, casos }) => (
                    <li key={tipo.id}>
                      <button type="button" data-tipo={tipo.id} aria-current={idAberto === tipo.id ? "true" : undefined} onClick={() => setAberto(tipo.id)}>
                        <span className="tipos-nome">{tipo.nome[lingua]}</span>
                        <span className="tipos-casos" aria-hidden="true">{contagem(casos, "{n} caso", "{n} casos")}</span>
                        <span className="tipos-trilha">
                          <span className="tipos-barra" data-barra="" role="img" aria-label={contagem(casos, "{n} caso", "{n} casos")} style={{ width: `${maiorCasos > 0 ? (casos / maiorCasos) * 100 : 0}%` }} />
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {linhas.length > quantas && (
                <button type="button" className="tipos-mais" onClick={() => setQuantas((n) => n + MOSTRA_ATE)}>
                  {t("Mostrar mais {n}", { n: int(linhas.length - quantas) })}
                </button>
              )}
              {zerados > 0 && !buscando && (
                <button type="button" className="tipos-sem-casos" data-testid="sem-casos" aria-expanded={semCasosAbertos} onClick={() => setSemCasosAbertos((v) => !v)}>
                  {t("Sem casos neste período ({n})", { n: int(zerados) })}
                </button>
              )}
            </>
          )}
        </div>
        <DetalheDoTipo linha={dado.tipos.find((l) => l.tipo.id === idAberto)} lingua={lingua} />
      </div>
    </>
  );

  return (
    <div className="tipos" ref={raizRef}>
      <p className="tipos-frase" data-testid="tipos-frase">
        {t("Cada tarefa e cada etapa tem um tipo. Um caso é uma tarefa ou etapa feita no período.")}
      </p>
      <div className="tipos-cab">
        <div className="tipos-periodo">
          <div role="group" aria-label={t("Período")} className="periodos">
            {PERIODOS.map(([chave, rotulo]) => (
              <button key={chave} type="button" data-testid={`periodo-${chave}`} aria-pressed={!personalizado && periodo === chave} onClick={() => escolhePeriodo(chave)}>
                {t(rotulo)}
              </button>
            ))}
            <button type="button" data-testid="periodo-intervalo" aria-pressed={personalizado} onClick={() => escolhePeriodo("intervalo")}>
              {t("Personalizado")}
            </button>
          </div>
          {dado?.intervalo && (
            <p className="tipos-intervalo" data-testid="intervalo">
              {t("{de} a {ate}", { de: diaMes(dado.intervalo.de), ate: diaMes(dado.intervalo.ate) })}
            </p>
          )}
        </div>
        <AoVivo dados={certo} />
      </div>

      {personalizado && (
        <section className="card tipos-datas" aria-label={t("Personalizado")}>
          <label>
            {t("De")} <input type="date" lang={IDIOMAS[idioma].lang} value={faixa.de} onChange={(e) => setFaixa({ ...faixa, de: e.target.value })} />
          </label>
          <label>
            {t("Até")} <input type="date" lang={IDIOMAS[idioma].lang} value={faixa.ate} onChange={(e) => setFaixa({ ...faixa, ate: e.target.value })} />
          </label>
          {!pronto && <p>{t("Escolha as duas datas para ver os tipos.")}</p>}
        </section>
      )}

      <section className="card tipos-filtros" aria-label={t("Filtros")}>
        <label>
          <span>{t("Buscar")}</span>
          <input type="search" value={busca} placeholder={t("nome ou descrição…")} onChange={(e) => setBusca(e.target.value)} />
        </label>
        <label>
          <span>{t("Ordenar por")}</span>
          <select data-testid="tipos-ordem" value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)}>
            {ORDENS.map(([chave, rotulo]) => (
              <option key={chave} value={chave}>
                {t(rotulo)}
              </option>
            ))}
          </select>
        </label>
      </section>

      {!pronto ? null : !dado && falhou ? (
        <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} />
      ) : !dado ? (
        <Estado tipo="carregando" linhas={5} />
      ) : (
        conteudo
      )}
    </div>
  );
}
