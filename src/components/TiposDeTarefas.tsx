"use client";
import "./tipos-de-tarefas.css";
import { useEffect, useState, type KeyboardEvent } from "react";
import { useSearchParams } from "next/navigation";
import { AoVivo } from "./AoVivo";
import { useCaminho } from "./Caminho";
import { useBusca, useLiveCalmo } from "./data";
import { Estado } from "./Estado";
import { useFactory } from "./FactoryNoTopo";
import { contagem, duration, int, usd } from "./format";
import { useIdioma } from "./Idioma";
import { t, type Chave } from "@/lib/idioma";
import { PERIODOS } from "@/lib/indicadores";
import type { Medida } from "@/lib/medidas";
import { buscaTipos, ordenaTipos, type Lingua, type Ordem } from "@/lib/tipos-tela";
import type { Linha, Resposta } from "@/server/tipos";

/** Os quatro jeitos de ordenar, com o rótulo de cada um. */
const ORDENS: [Ordem, Chave][] = [
  ["tabela", "Ordem da tabela"],
  ["tempo", "Tempo (mediana)"],
  ["custo", "Custo (mediana)"],
  ["casos", "Casos"],
];
/** Lista longa entra em partes: cada "Mostrar mais" acrescenta este tanto. A tabela real tem 17 tipos: cabem todos na primeira parte. */
const MOSTRA_ATE = 20;

/** Número do atributo de dado: duas casas no máximo, sem ruído de ponto flutuante. */
const numero = (n: number): string => String(Math.round(n * 100) / 100);
const numeroOuNada = (n: number | null | undefined): string | undefined => (typeof n === "number" ? numero(n) : undefined);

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

/** A página /tipos-de-tarefas: a tabela de tipos com ordem, busca, detalhe e os avisos do que falta. Só lê `/api/tipos`. */
export function TiposDeTarefas() {
  const { idioma } = useIdioma();
  const params = useSearchParams();
  const { mostraTitulo } = useCaminho();
  useEffect(() => {
    mostraTitulo("Tipos de Tarefas");
    return () => mostraTitulo(null);
  }, [mostraTitulo]);
  // sem período na URL, a semana; a factory é a do endereço ou da faixa do topo
  const periodo = PERIODOS.find(([chave]) => chave === params.get("periodo"))?.[0] ?? "semana";
  const factory = useFactory();
  const aoVivo = useLiveCalmo(30_000);
  const pedido = new URLSearchParams({ periodo });
  if (factory !== null) pedido.set("factory", factory);
  // sem `trocando`: a tela não mostra o dado de outro período ou factory enquanto o novo não chega; o pedido anterior é cancelado
  const { data, falhou, tentar, certo } = useBusca<Resposta>(`/api/tipos?${pedido}`, aoVivo);
  const [ordem, setOrdem] = useState<Ordem>("tabela");
  const [busca, setBusca] = useState("");
  const [aberto, setAberto] = useState<string | null>(null);
  const [quantas, setQuantas] = useState(MOSTRA_ATE);
  const lingua: Lingua = idioma;
  const linhas = data ? buscaTipos(ordenaTipos(data.tipos, ordem), busca, lingua) : [];
  const semTabela = data?.avisos.some((a) => a.tipo === "sem-tabela") ?? false;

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

  return (
    <div className="tipos">
      <div className="tipos-cab">
        <div role="group" aria-label={t("Período")} className="periodos">
          {PERIODOS.map(([chave, rotulo]) => (
            <button key={chave} type="button" data-testid={`periodo-${chave}`} aria-pressed={periodo === chave} onClick={() => escolhePeriodo(chave)}>
              {t(rotulo)}
            </button>
          ))}
        </div>
        <AoVivo dados={certo} />
      </div>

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

      {!data && falhou ? (
        <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} />
      ) : !data ? (
        <Estado tipo="carregando" linhas={5} />
      ) : (
        <>
          {data.avisos.map((a) =>
            a.tipo === "sem-tabela" ? (
              <p key="sem-tabela" className="tipos-aviso" data-aviso="sem-tabela">
                {t("Não há tabela de tipos. Todos os casos ficam sem tipo até ela existir.")}
              </p>
            ) : (
              <p key="sem-contrato" className="tipos-aviso" data-aviso="sem-contrato" data-casos={a.casos}>
                {contagem(a.casos, "{n} caso sem contrato: os testes dele não entram na conta.", "{n} casos sem contrato: os testes deles não entram na conta.")}
              </p>
            ),
          )}
          <p className="tipos-sem" data-testid="sem-tipo" data-etapa={data.semTipo.etapa} data-tarefa={data.semTipo.tarefa}>
            {t("Sem tipo: etapas {etapa}, tarefas {tarefa}.", { etapa: int(data.semTipo.etapa), tarefa: int(data.semTipo.tarefa) })}
          </p>

          <div className="tipos-corpo">
            <div className="tipos-coluna">
              {data.tipos.length === 0 ? (
                !semTabela && <Estado tipo="vazio" texto={t("A tabela não tem nenhum tipo.")} />
              ) : linhas.length === 0 ? (
                <Estado tipo="vazio" texto={t("Nenhum tipo com «{termo}». Apague a busca para ver todos.", { termo: busca.trim() })} acao={{ rotulo: t("Apagar a busca"), onClick: () => setBusca("") }} />
              ) : (
                <>
                  <ul data-testid="tipos-lista" className="tipos-lista" aria-label={t("Lista de tipos")} onKeyDown={andaLista}>
                    {linhas.slice(0, quantas).map(({ tipo, casos }) => (
                      <li key={tipo.id}>
                        <button type="button" data-tipo={tipo.id} aria-current={aberto === tipo.id ? "true" : undefined} onClick={() => setAberto(tipo.id)}>
                          <span className="tipos-nome">{tipo.nome[lingua]}</span>
                          <span className="tipos-casos">{contagem(casos, "{n} caso", "{n} casos")}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                  {linhas.length > quantas && (
                    <button type="button" className="tipos-mais" onClick={() => setQuantas((n) => n + MOSTRA_ATE)}>
                      {t("Mostrar mais {n}", { n: int(linhas.length - quantas) })}
                    </button>
                  )}
                </>
              )}
            </div>
            <DetalheDoTipo linha={data.tipos.find((l) => l.tipo.id === aberto)} lingua={lingua} />
          </div>
        </>
      )}
    </div>
  );
}
