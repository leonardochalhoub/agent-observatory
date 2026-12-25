"use client";
import "./agentes.css";
import { useEffect, useId, useLayoutEffect, useState } from "react";
import type { LinhaDoAgente } from "@/server/agentes";
import { abreviaTokens, CAMPOS, type Campo, ehTexto, exibe, filtra, ordena, rotuloPapel, separa, tokensTotal, valor } from "@/lib/agentes";
import { IDIOMAS, t } from "@/lib/idioma";
import { AoVivo } from "./AoVivo";
import { useCaminho } from "./Caminho";
import { useBusca, useLiveCalmo } from "./data";
import { Estado } from "./Estado";
import { useFactory } from "./FactoryNoTopo";
import { useIdioma } from "./Idioma";
import { contagem, dataCurta, dolar, int, minutos, modeloCurto, usd } from "./format";
import { AgenteDetalhe } from "./AgenteDetalhe";
import { Rankings, type AbrirAgente } from "./Rankings";

type Conta = { rows: LinhaDoAgente[]; catalogoLido: boolean };
type Largura = "cartao" | "seis" | "sete";
type Periodo = { period: string; from?: string; to?: string };
type Ordem = { campo: Campo; sentido: 1 | -1 };

/** Os botões de período do FinOps, na mesma ordem e com as mesmas chaves. */
const PERIODOS = [
  ["dia", "Dia"],
  ["semana", "Semana"],
  ["mes", "Mês"],
  ["6meses", "6 meses"],
] as const;
/** Quantas linhas de agentes aparecem antes de "Ver a lista inteira" (B-14). */
const MOSTRA_ATE = 4;

const CARTAO = "(max-width: 600px)";
const SEIS = "(max-width: 984px)";

/** A largura da janela escolhe a disposição: cartões até 600 px, seis colunas até 984 px e sete a partir daí (B-13). */
function useLargura(): Largura {
  const [largura, setLargura] = useState<Largura>("sete");
  useEffect(() => {
    const cartao = window.matchMedia(CARTAO);
    const seis = window.matchMedia(SEIS);
    const ler = () => setLargura(cartao.matches ? "cartao" : seis.matches ? "seis" : "sete");
    ler();
    cartao.addEventListener("change", ler);
    seis.addEventListener("change", ler);
    return () => {
      cartao.removeEventListener("change", ler);
      seis.removeEventListener("change", ler);
    };
  }, []);
  return largura;
}

/** O rótulo de cada campo no seletor "Ordenar por". Frase montada só com chaves que já existem. */
function rotulosDosCampos(): Record<Campo, string> {
  return {
    nome: t("Agente"),
    papel: t("Papel"),
    catalogo: t("Catálogo"),
    chamadas: t("Chamadas"),
    tarefas: t("Tarefas"),
    tokens: t("Tokens"),
    entrada: t("Entrada"),
    saida: t("Saída"),
    cache: `${t("Escrita de cache")} + ${t("Leitura de cache")}`,
    custo: t("Custo"),
    modelos: t("Modelos"),
    temperaturas: t("Temperaturas"),
    mediana: t("Tempo mediano"),
    p90: t("p90"),
    p99: t("p99"),
    casos: t("Tempo"),
    ultima: t("Última vez"),
  };
}

/** "Maior primeiro" ou "A a Z" (começo), e o contrário no segundo sentido. */
function sentidoTexto(campo: Campo, sentido: 1 | -1): string {
  if (ehTexto(campo)) return sentido === 1 ? t("A a Z") : t("Z a A");
  return sentido === -1 ? t("Maior primeiro") : t("Menor primeiro");
}

/** Soma das linhas mostradas. Tokens e custo ficam sem dado se algum falta; custo não entra quando não tem preço. */
function totais(linhas: LinhaDoAgente[]) {
  const chamadas = linhas.reduce((soma, l) => soma + l.chamadas, 0);
  const tokens = linhas.map((l) => tokensTotal(l.tokens));
  const comCusto = linhas.filter((l) => l.nanoUsd !== null);
  return {
    chamadas,
    tokens: tokens.some((x) => x === null) ? null : tokens.reduce<number>((soma, x) => soma + (x ?? 0), 0),
    custo: comCusto.length === 0 ? null : comCusto.reduce((soma, l) => soma + (l.nanoUsd ?? 0), 0),
    semCusto: linhas.length - comCusto.length,
  };
}

// ---------- células (as mesmas na tabela e no cartão) ----------

function celChamadas(l: LinhaDoAgente) {
  return (
    <>
      <span className="numero">{int(l.chamadas)}</span>
      <span className="pequeno">{contagem(l.tarefas.length, "{n} tarefa", "{n} tarefas")}</span>
    </>
  );
}

/** Formato da tela: idioma (para o separador decimal) e as unidades mil, mi, bi do idioma. */
type Formato = { local: string; un: [string, string, string] };

function celTokens(l: LinhaDoAgente, f: Formato) {
  const e = exibe(l, "tokens");
  if (e !== "valor") return <span>{e === "nunca" ? t("nunca chamado") : t("sem dado")}</span>;
  const tk = l.tokens!;
  const cache = valor(l, "cache");
  const ab = (x: number | null) => (x === null ? t("sem dado") : abreviaTokens(x, f.un, f.local));
  return (
    <>
      <span className="numero">{ab(tokensTotal(tk))}</span>
      <span className="pequeno">
        {ab(tk.input)} · {ab(tk.output)} · {ab(typeof cache === "number" ? cache : null)}
      </span>
    </>
  );
}

function celCusto(l: LinhaDoAgente) {
  const e = exibe(l, "custo");
  if (e !== "valor") return <span>{e === "nunca" ? t("nunca chamado") : t("sem dado")}</span>;
  return (
    <>
      <span className="numero">{usd(l.nanoUsd, l.semPreco)}</span>
    </>
  );
}

function celModelos(l: LinhaDoAgente) {
  const nunca = l.chamadas === 0;
  const semModelo = nunca || l.modelos.length === 0;
  const semTemperatura = nunca || l.temperaturas.length === 0;
  return (
    <>
      {semModelo ? (
        <span>{nunca ? t("nunca chamado") : t("sem dado")}</span>
      ) : (
        <span className="modelos">
          {l.modelos.slice(0, 2).map((m, i) => (
            <span key={i}>
              {i > 0 && ", "}
              <b>{modeloCurto(m.modelo) ?? m.modelo}</b>
            </span>
          ))}
          {l.modelos.length > 2 && <span> {t("+{n}", { n: int(l.modelos.length - 2) })}</span>}
        </span>
      )}
      <span className="pequeno">
        {semTemperatura ? (
          <span>{nunca ? t("nunca chamado") : t("sem dado")}</span>
        ) : (
          <span>
            {l.temperaturas.map((x, i) => (
              <span key={i}>
                {i > 0 && " · "}
                {x.temperatura ?? t("sem dado")}
              </span>
            ))}
          </span>
        )}
      </span>
    </>
  );
}

function celTempo(l: LinhaDoAgente) {
  if (l.chamadas === 0) return <span>{t("nunca chamado")}</span>;
  const m = l.tempo;
  if (m === null) return <span>{t("sem dado")}</span>;
  const { p90, p99 } = m;
  return (
    <>
      <span className="numero">{minutos(m.mediana / 60)}</span>
      <span className="pequeno">
        {p90 !== null && p99 !== null ? (
          <>
            {t("p90")} {minutos(p90 / 60)} · {t("p99")} {minutos(p99 / 60)} · {contagem(m.casos, "{n} caso", "{n} casos")}
          </>
        ) : (
          <>
            {t("maior")} {minutos(m.maior / 60)} · {contagem(m.casos, "{n} caso", "{n} casos")}
          </>
        )}
      </span>
    </>
  );
}

function celUltima(l: LinhaDoAgente) {
  return <span>{l.chamadas === 0 ? t("nunca chamado") : dataCurta(l.ultimaVez)}</span>;
}

/** O nome da linha: o botão que abre o detalhe e, embaixo, papel · catálogo. */
function Nome({ l, abrir }: { l: LinhaDoAgente; abrir: AbrirAgente }) {
  return (
    <>
      <button type="button" className="agente-nome" onClick={(e) => abrir(l, e.currentTarget)}>
        {l.semEspecialidade ? t("⚠ sem especialidade") : (l.especialidade ?? t("sem dado"))}
      </button>
      <span className="pequeno">{l.semEspecialidade ? t("falha de registro") : `${rotuloPapel(l.papel) ?? t("sem dado")} · ${l.origem ?? t("sem dado")}`}</span>
    </>
  );
}

function Linha({ l, largura, abrir, f }: { l: LinhaDoAgente; largura: "seis" | "sete"; abrir: AbrirAgente; f: Formato }) {
  return (
    <tr className={l.semEspecialidade ? "sem-especialidade" : undefined}>
      <th scope="row">
        <Nome l={l} abrir={abrir} />
      </th>
      <td className="numero-col">{celChamadas(l)}</td>
      <td className="numero-col">{celTokens(l, f)}</td>
      <td className="numero-col">
        {celCusto(l)}
        {largura === "seis" && (
          <span className="pequeno">
            {t("Última vez")} {celUltima(l)}
          </span>
        )}
      </td>
      <td>{celModelos(l)}</td>
      <td className="numero-col">{celTempo(l)}</td>
      {largura === "sete" && <td className="numero-col">{celUltima(l)}</td>}
    </tr>
  );
}

function Cartao({ l, abrir, f }: { l: LinhaDoAgente; abrir: AbrirAgente; f: Formato }) {
  return (
    <li className={l.semEspecialidade ? "cartao-agente sem-especialidade" : "cartao-agente"}>
      <div className="cartao-topo">
        <Nome l={l} abrir={abrir} />
      </div>
      <dl className="cartao-campos">
        <div>
          <dt>{t("Chamadas")}</dt>
          <dd>{celChamadas(l)}</dd>
        </div>
        <div>
          <dt>{t("Tokens")}</dt>
          <dd>{celTokens(l, f)}</dd>
        </div>
        <div>
          <dt>
            {t("Custo")}
            <span className="pequeno">{t("equivalente em API")}</span>
          </dt>
          <dd>{celCusto(l)}</dd>
        </div>
        <div>
          <dt>{t("Modelos")}</dt>
          <dd>{celModelos(l)}</dd>
        </div>
        <div>
          <dt>{t("Tempo mediano")}</dt>
          <dd>{celTempo(l)}</dd>
        </div>
        <div>
          <dt>{t("Última vez")}</dt>
          <dd>{celUltima(l)}</dd>
        </div>
      </dl>
    </li>
  );
}

/** A página /agentes: a lista de agentes com ordem, busca, período e ao vivo (T308 parte 2). */
export function Agentes() {
  const { idioma } = useIdioma();
  const { mostraTitulo } = useCaminho();
  useLayoutEffect(() => {
    mostraTitulo("Agentes");
    return () => mostraTitulo(null);
  }, [mostraTitulo]);
  const factory = useFactory();
  const largura = useLargura();
  const buscaId = useId();
  const ordemId = useId();
  const [periodo, setPeriodo] = useState<Periodo>({ period: "mes" });
  const [faixa, setFaixa] = useState({ from: "", to: "" });
  const [busca, setBusca] = useState("");
  const [expandida, setExpandida] = useState(false);
  const [soSem, setSoSem] = useState(false);
  const [ordem, setOrdem] = useState<Ordem>({ campo: "chamadas", sentido: -1 });
  // com ponteiro ou foco dentro da lista, a tela segura a foto que estava: a atualização aplica quando eles saem
  const [retido, setRetido] = useState<{ dado: Conta | null } | null>(null);
  const aoVivo = useLiveCalmo(30_000);
  // o detalhe guarda a linha e o botão do nome que o abriu (o foco volta a ele ao fechar)
  const [detalhe, setDetalhe] = useState<{ linha: LinhaDoAgente; origem: HTMLElement } | null>(null);
  const abre: AbrirAgente = (linha, origem) => setDetalhe({ linha, origem });

  const q = new URLSearchParams({ period: periodo.period });
  if (periodo.from && periodo.to) {
    q.set("from", periodo.from);
    q.set("to", periodo.to);
  }
  if (factory !== null) q.set("factory", factory);
  const { data, falhou, tentar, certo } = useBusca<Conta>(`/api/agentes?${q}`, aoVivo, { trocando: true });

  const segura = (on: boolean) => setRetido((r) => (on ? (r ?? { dado: data }) : null));
  const mostra = retido ? retido.dado : data;
  const linhas = mostra?.rows ?? [];
  const { agentes, semEspecialidade } = separa(linhas);
  const achados = filtra(agentes, busca);
  const achadosSem = filtra(semEspecialidade, busca);
  const ordenados = ordena(achados, ordem.campo, ordem.sentido);
  const procurando = busca.trim() !== "";
  const aberta = procurando || expandida;
  const visiveis = soSem ? [] : aberta ? ordenados : ordenados.slice(0, MOSTRA_ATE);
  const semVisiveis = soSem || aberta ? achadosSem : [];
  const mostradas = [...visiveis, ...semVisiveis];
  // a linha sem especialidade escondida também pede "Ver a lista inteira", senão some sem caminho até ela
  const haEscondidas = !aberta && !soSem && (agentes.length > MOSTRA_ATE || semEspecialidade.length > 0);

  const chamados = agentes.filter((l) => l.chamadas > 0).length;
  const nunca = agentes.length - chamados;
  const execSem = semEspecialidade.reduce((soma, l) => soma + l.chamadas, 0);
  const resumo = [
    contagem(agentes.length, "{n} agente", "{n} agentes"),
    contagem(chamados, "{n} chamado", "{n} chamados"),
    contagem(nunca, "{n} nunca chamado", "{n} nunca chamados"),
  ].join(" · ");
  const textoSem = contagem(execSem, "{n} execução sem especialidade", "{n} execuções sem especialidade");
  const total = totais(mostradas);

  const escolhe = (period: string) => {
    setFaixa({ from: "", to: "" });
    setPeriodo({ period });
  };
  const intervalo = (proximo: { from: string; to: string }) => {
    setFaixa(proximo);
    if (proximo.from && proximo.to) setPeriodo({ period: "intervalo", from: proximo.from, to: proximo.to });
    else if (periodo.period === "intervalo") setPeriodo({ period: "mes" });
  };
  // clicar no mesmo campo inverte; um campo novo começa em "maior primeiro" (números) ou "A a Z" (textos)
  const clicaCampo = (campo: Campo) =>
    setOrdem((o) => (o.campo === campo ? { campo, sentido: o.sentido === 1 ? -1 : 1 } : { campo, sentido: ehTexto(campo) ? 1 : -1 }));
  const inverte = () => setOrdem((o) => ({ ...o, sentido: o.sentido === 1 ? -1 : 1 }));

  const cabecalho = (campo: Campo, rotulo: string, sub?: string) => {
    const ativo = ordem.campo === campo;
    return (
      <th scope="col" aria-sort={ativo ? (ordem.sentido === -1 ? "descending" : "ascending") : "none"}>
        <button type="button" className="ordena" onClick={() => clicaCampo(campo)}>
          {rotulo}
          {ativo && <span aria-hidden="true">{ordem.sentido === -1 ? " ▼" : " ▲"}</span>}
        </button>
        {sub && <span className="pequeno">{sub}</span>}
      </th>
    );
  };

  const rotulos = rotulosDosCampos();
  const haCartoes = largura === "cartao";
  const formato: Formato = { local: IDIOMAS[idioma].lang, un: [t("mil"), t("mi"), t("bi")] };

  return (
    <main className="page agentes">
      <div className="agentes-cab">
        <p className="agentes-resumo">
          {mostra && resumo}
          {mostra && " · "}
          {mostra && (
            <button type="button" className="sem-botao" aria-pressed={soSem} onClick={() => setSoSem((v) => !v)}>
              {textoSem}
            </button>
          )}
        </p>
        <AoVivo dados={certo} />
      </div>

      <section className="card filtros agentes-filtros" aria-label={t("Filtros")}>
        <div role="group" aria-label={t("Período")} className="periodos">
          {PERIODOS.map(([key, label]) => (
            <button key={key} type="button" aria-pressed={periodo.period === key} onClick={() => escolhe(key)}>
              {t(label)}
            </button>
          ))}
        </div>
        <div className="campos">
          <label>
            {t("De")} <input type="date" lang={IDIOMAS[idioma].lang} value={faixa.from} onChange={(e) => intervalo({ ...faixa, from: e.target.value })} />
          </label>
          <label>
            {t("Até")} <input type="date" lang={IDIOMAS[idioma].lang} value={faixa.to} onChange={(e) => intervalo({ ...faixa, to: e.target.value })} />
          </label>
        </div>
      </section>

      {mostra && <Rankings linhas={mostra.rows} abrir={abre} />}

      <div className="agentes-busca">
        <label htmlFor={buscaId}>{t("Buscar")}</label>
        <input id={buscaId} type="search" value={busca} placeholder={haCartoes ? t("Buscar") : t("nome, modelo, tarefa…")} onChange={(e) => setBusca(e.target.value)} />
        <label htmlFor={ordemId}>{t("Ordenar por")}</label>
        <select id={ordemId} value={ordem.campo} onChange={(e) => setOrdem({ campo: e.target.value as Campo, sentido: ehTexto(e.target.value as Campo) ? 1 : -1 })}>
          {CAMPOS.map((c) => (
            <option key={c} value={c}>
              {rotulos[c]}
            </option>
          ))}
        </select>
        <button type="button" className="sentido" onClick={inverte}>
          {sentidoTexto(ordem.campo, ordem.sentido)}
        </button>
        {procurando && mostra && (
          <p className="contagem-busca" role="status">
            {t("{n} de {total} agentes", { n: int(achados.length), total: int(agentes.length) })}
          </p>
        )}
      </div>

      {mostra === null && (falhou ? <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} /> : <Estado tipo="carregando" linhas={2} />)}
      {procurando && mostra && achados.length === 0 && achadosSem.length === 0 && <p role="status">{t("Nenhum agente com esse texto.")}</p>}

      <div
        className="agentes-lista"
        role="region"
        aria-label={t("Lista de agentes")}
        aria-busy={mostra === null}
        tabIndex={0}
        onPointerEnter={() => segura(true)}
        onPointerLeave={(e) => {
          // o ponteiro sai, mas o foco de teclado pode ainda estar dentro: a lista segue retida até o foco sair
          if (!e.currentTarget.contains(document.activeElement)) segura(false);
        }}
        onFocus={() => segura(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) segura(false);
        }}
      >
        {haCartoes ? (
          <ul className="cartoes-agente">
            {mostradas.map((l, i) => (
              <Cartao key={i} l={l} abrir={abre} f={formato} />
            ))}
          </ul>
        ) : (
          <table>
            <thead>
              <tr>
                {cabecalho("nome", rotulos.nome)}
                {cabecalho("chamadas", rotulos.chamadas)}
                {cabecalho("tokens", rotulos.tokens, t("entrada · saída · cache"))}
                {cabecalho("custo", rotulos.custo, t("equivalente em API"))}
                {cabecalho("modelos", rotulos.modelos)}
                {cabecalho("mediana", rotulos.mediana)}
                {largura === "sete" && cabecalho("ultima", rotulos.ultima)}
              </tr>
            </thead>
            <tbody>
              {visiveis.map((l, i) => (
                <Linha key={`a${i}`} l={l} largura={largura === "seis" ? "seis" : "sete"} abrir={abre} f={formato} />
              ))}
              {semVisiveis.map((l, i) => (
                <Linha key={`s${i}`} l={l} largura={largura === "seis" ? "seis" : "sete"} abrir={abre} f={formato} />
              ))}
            </tbody>
          </table>
        )}
        {/* os controles de ver e recolher ficam dentro da região da lista: são dela */}
        {haEscondidas && (
          <button type="button" className="ver-lista" onClick={() => setExpandida(true)}>
            {t("Ver a lista inteira ({n})", { n: int(agentes.length) })}
          </button>
        )}
        {aberta && !procurando && (
          <button type="button" className="ver-lista" onClick={() => setExpandida(false)}>
            {t("Recolher")}
          </button>
        )}
      </div>

      {aberta && mostra && (
        <div className="agentes-total">
          <p>
            {t("Total das linhas mostradas: {chamadas} chamadas · {tokens} tokens · {custo}", {
              chamadas: int(total.chamadas),
              tokens: int(total.tokens),
              custo: total.custo === null ? t("sem dado") : dolar(total.custo / 1e9),
            })}
          </p>
          {total.semCusto > 0 && <p className="pequeno">{t("{n} sem dado de custo fora da soma", { n: int(total.semCusto) })}</p>}
        </div>
      )}
      {detalhe && <AgenteDetalhe linha={detalhe.linha} origem={detalhe.origem} onFechar={() => setDetalhe(null)} />}
    </main>
  );
}
