// Bloco "lado" da aba Tokenomics: equipes de 3, 8 e 20 pessoas e a factory, para as mesmas tarefas do período.
// A conta mora em src/lib/corrida.ts e src/lib/equipe.ts. Aqui só se mostra, e a régua do dia muda o que se vê.
import { useState, type KeyboardEvent } from "react";
import { custoFactory, dataEmDiasUteis, uteis, type Conta } from "@/lib/tokenomics";
import { equipeDoConfig, type Cenario, type Equipe, type EquipeCfg } from "@/lib/equipe";
import { comExagero, custoFabrica, eixo, faixaVezes, linhaEquipe, poucoParaComparar, ponto, type LinhaEquipe } from "@/lib/corrida";
import { localAtual } from "@/lib/idioma";
import { numero, tk, traduzTk } from "../format";
import { DatasEquipe, diasUteis, meses, MesesPagos } from "./prazo";

/** A equipe de referência do exagero. */
const REFERENCIA = 8;
/** Quanto a estimativa da equipe de 8 poderia estar errada, para a frase do exagero. */
const EXAGERO = 10;

/** Diz se o valor é um número finito. */
const finito = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
/** Os três cenários, ou `null` se falta algum. */
const trio = (v: readonly (number | null)[]): Cenario | null => (v.every(finito) ? [v[0]!, v[1]!, v[2]!] : null);
/** Reais arredondados, sem o símbolo. */
const reais = (v: number) => numero(Math.round(v));
/** O valor como porcentagem do máximo. */
const pct = (v: number, max: number) => `${(100 * v) / max}%`;

/** Data longa em pt-BR (ou no idioma da tela) do último dia do período, mais `mais` dias. */
function dataDoDia(iso: string, mais: number): string {
  const [a, m, d] = iso.split("-").map(Number) as [number, number, number];
  return new Intl.DateTimeFormat(localAtual(), { day: "numeric", month: "long", year: "numeric" }).format(new Date(a, m - 1, d + mais));
}

/** "a, b e c": a última junção usa "e" (texto da tela, pelo `tk`). */
function lista(itens: string[]): string {
  return itens.slice(1).reduce((acc, it, i, arr) => tk(i === arr.length - 1 ? "{a} e {b}" : "{a}, {b}", { a: acc, b: it }), itens[0]!);
}

/** Uma barra: a faixa é o traço fino (de baixo a alto), o provável é a barra cheia. Começa em zero. */
function Trilho({ nome, provavel, baixo, alto, max }: { nome: "prazo" | "custo"; provavel: number; baixo: number; alto: number; max: number }) {
  return (
    <div className="trilho" data-barra={nome} data-max={max}>
      <span className="faixa-est" style={{ left: pct(baixo, max), width: pct(alto - baixo, max) }} />
      <span className="barra-prov" style={{ width: pct(provavel, max) }} />
    </div>
  );
}

type Dia = { tarefas: number; reais: number } | null;

/** Uma equipe: prazo, custo, custo por tarefa e, com um dia escolhido, onde estaria nele. Sem prazo, "sem dado" e o motivo. */
function EquipeLinha({ id, titulo, l, N, de, dia, maxPrazo, maxCusto }: {
  id: string;
  titulo: string;
  l: LinhaEquipe;
  N: number;
  de: string;
  dia: Dia;
  maxPrazo: number;
  maxCusto: number;
}) {
  const p = l.prazo;
  return (
    <div className="linha-lado" data-linha={id}>
      <h3>{titulo}</h3>
      {p ? (
        <>
          <p className="num">
            <span>{meses(p.meses[1], 1)}</span> <span>{diasUteis(Math.ceil(p.diasUteis[1]))}</span>
          </p>
          <Trilho nome="prazo" provavel={p.meses[1]} baixo={p.meses[0]} alto={p.meses[2]} max={maxPrazo} />
          <p className="num">
            <span>{tk("R$ {v} no período", { v: reais(p.custo[1]) })}</span>
          </p>
          <Trilho nome="custo" provavel={p.custo[1]} baixo={p.custo[0]} alto={p.custo[2]} max={maxCusto} />
          <p className="num">{l.porTarefa === null ? tk("sem dado") : tk("R$ {v} por tarefa", { v: reais(l.porTarefa) })}</p>
          <p className="num">{l.vezes ? tk("{n} vezes a factory", { n: numero(Math.round(l.vezes[1])) }) : tk("sem dado")}</p>
          <DatasEquipe de={de} dias={p.diasUteis[1]} />
          <MesesPagos total={p.mesesPagos[1]} custo={`R$ ${numero(l.custoMes[1], 2)}`} />
        </>
      ) : (
        <p><b>{tk("sem dado")}</b>: {traduzTk(l.motivo ?? "sem dado")}</p>
      )}
      <p className="num">{tk("R$ {v} por mês", { v: reais(l.custoMes[1]) })}</p>
      {dia && (
        <div className="no-dia">
          <p className="num">{tk("{n} de {N} tarefas até o dia", { n: numero(dia.tarefas), N: numero(N) })}</p>
          <p className="num">{tk("R$ {v} até o dia", { v: reais(dia.reais) })}</p>
        </div>
      )}
    </div>
  );
}

/** A equipe montada só existe depois que a pessoa muda a equipe da config: sem mudança, `null`. */
export function montadaSeMudou(quantos: Equipe, padrao: Equipe): Equipe | null {
  const papeis = new Set([...Object.keys(quantos), ...Object.keys(padrao)]);
  return [...papeis].some((p) => (quantos[p] ?? 0) !== (padrao[p] ?? 0)) ? quantos : null;
}

/** Corrida: as equipes, a factory, a régua do dia e a equipe montada (só se a pessoa mudou a equipe). */
export function Corrida({ c, cfg, cambio, de, ate, montada }: { c: Conta; cfg: EquipeCfg; cambio: number; de: string; ate: string; montada: Equipe | null }) {
  // a régua é estado da corrida: começa no último dia do período (dia 0 é o último dia)
  const [dia, setDia] = useState(0);
  const H = trio(c.H);
  const dono = c.vale ? trio(c.dono) : null;
  const usd = custoFactory(c, undefined).tot.v;
  const N = c.est.length;
  const uteisDoPeriodo = uteis(de, ate);
  const fabrica = H !== null && dono !== null && usd !== null && cambio > 0 ? custoFabrica(cfg, usd, cambio, dono) : null;

  if (!H || !dono || !fabrica)
    return (
      <div className="lado" data-bloco="lado">
        <h2>{tk("Equipes ao lado da factory")}</h2>
        <p><b>{tk("sem dado")}</b> {tk("Falta o custo em dólar ou as suas horas neste período.")}</p>
      </div>
    );

  const msPorDia = 86_400_000;
  const dataBase = Date.parse(ate);
  /** A data a tantos dias do último dia do período. */
  const dataCivil = (dia: number) => new Date(dataBase + dia * msPorDia).toISOString().slice(0, 10);
  /** Dias úteis do começo do período até esse dia da corrida. */
  const uteisNoDia = (dia: number) => uteis(de, dataCivil(dia));
  const args = { H, dono, N, uteisDoPeriodo, fabrica, uteisNoDia };
  const linhas = cfg.equipes.map((e) => linhaEquipe(cfg, equipeDoConfig(cfg, e.pessoas), args));
  const montadaLinha = montada ? linhaEquipe(cfg, montada, args) : null;
  const todas = montadaLinha ? [...linhas, montadaLinha] : linhas;
  // um eixo só para todas as barras: a partir de zero e em número redondo acima da maior faixa
  const maxPrazo = eixo(Math.max(...todas.map((l) => l.prazo?.meses[2] ?? 0)), 12);
  const maxCusto = eixo(Math.max(...todas.map((l) => l.prazo?.custo[2] ?? 0)), 1_000_000);
  const provaveis = linhas.map((l) => l.vezes?.[1]).filter(finito);
  const faixa = provaveis.length ? faixaVezes(provaveis) : null;
  const ref = linhas.find((l) => l.pessoas === REFERENCIA);
  const maxDia = todas.reduce((max, l) => {
    const fim = l.prazo ? dataEmDiasUteis(de, l.prazo.diasUteis[1]) : ate;
    return Math.max(max, (Date.parse(fim) - dataBase) / msPorDia, l.termina ?? 0);
  }, 0);
  const diaAtual = Math.min(Math.max(dia, 0), maxDia);
  const uteisNaData = uteisNoDia(diaAtual);
  /** Diz se a equipe já terminou no dia escolhido. */
  const terminou = (l: LinhaEquipe) => l.termina !== null && diaAtual >= l.termina;

  /** Tarefas e custo da equipe até o dia escolhido; sem prazo, `null`. */
  const noDia = (l: LinhaEquipe): Dia => {
    if (!l.prazo) return null;
    return ponto({ N, u: uteisNaData, bruto: l.prazo.linhas[0]!.meses[1], custoMes: l.custoMes[1], custoTotal: l.prazo.custo[1], diasMes: cfg.diasMes });
  };

  // o texto da régua: a data, as factories e, por equipe, quantas tarefas ou já terminou
  const terminadas = linhas.filter(terminou);
  const emAndamento = linhas.filter((l) => !terminadas.includes(l));
  const partes: string[] = [];
  if (terminadas.length)
    partes.push(
      tk(terminadas.length === 1 ? "já terminou {lista}" : "já terminaram {lista}", {
        lista: lista(terminadas.map((l) => tk("a de {p}", { p: numero(l.pessoas) }))),
      }),
    );
  for (const l of emAndamento) {
    const d = noDia(l);
    partes.push(
      d === null
        ? tk("a de {p}: sem dado", { p: numero(l.pessoas) })
        : tk(d.tarefas === 1 ? "a de {p} tem {n} tarefa" : "a de {p} tem {n} tarefas", { p: numero(l.pessoas), n: numero(d.tarefas) }),
    );
  }
  const texto = tk("{data}: as factories entregaram as {N}; {partes}", { data: dataDoDia(ate, diaAtual), N: numero(N), partes: partes.join("; ") });

  // o teclado: setas (nativas) andam 1; PgUp e PgDn andam 7; Home e End vão às pontas
  /** PgUp e PgDn andam 7 dias; Home e End vão às pontas. As setas ficam com o controle nativo. */
  const teclas = (ev: KeyboardEvent<HTMLInputElement>) => {
    const passo = ev.key === "PageUp" ? -7 : ev.key === "PageDown" ? 7 : 0;
    if (passo) {
      ev.preventDefault();
      setDia((d) => Math.min(Math.max(d + passo, 0), maxDia));
    } else if (ev.key === "Home") {
      ev.preventDefault();
      setDia(0);
    } else if (ev.key === "End") {
      ev.preventDefault();
      setDia(maxDia);
    }
  };

  return (
    <div className="lado" data-bloco="lado">
      <h2>{tk("Equipes ao lado da factory")}</h2>
      <p className="frase-topo">
        {tk("Para as mesmas {N} tarefas, a equipe custa {faixa} do que a factory.", {
          N: numero(N),
          faixa: faixa ? tk("de {a} a {b} vezes mais (estimativa)", { a: numero(faixa.de), b: numero(faixa.ate) }) : tk("sem dado"),
        })}
      </p>
      {ref?.vezes && (
        <p className="leg">{tk("Mesmo com um exagero de {f} vezes na equipe de {p}, ainda é mais de {n} vezes.", { f: EXAGERO, p: REFERENCIA, n: numero(comExagero(ref.vezes[1], EXAGERO)) })}</p>
      )}
      {poucoParaComparar(N) && <p className="aviso">{tk("Pouco para comparar: são só {n} tarefas no período.", { n: numero(N) })}</p>}
      <p className="leg">{tk("Barra cheia: provável. Traço tracejado: faixa de estimativa.")}</p>
      <div className="regua">
        <label>
          {tk("Escolha o dia")}
          <input type="range" min={0} max={maxDia} step={1} value={diaAtual} onChange={(ev) => setDia(Number(ev.target.value))} onKeyDown={teclas} aria-valuetext={texto} />
        </label>
        <p className="leg">{texto}</p>
      </div>
      <p className="leg">{tk("As tarefas até o dia seguem a estimativa de produtividade durante a rampa.")}</p>
      <p className="leg">{tk("Calendário de segunda a sexta, sem excluir feriados. O primeiro dia útil conta como dia 1.")} {!cfg.descontos.contratar.paga && tk("O mês de contratação não é pago.")}</p>
      <div className="lado-linhas">
        {linhas.map((l) => (
          <EquipeLinha key={l.pessoas} id={String(l.pessoas)} titulo={tk("Equipe de {p} pessoas", { p: numero(l.pessoas) })} l={l} N={N} de={de} dia={noDia(l)} maxPrazo={maxPrazo} maxCusto={maxCusto} />
        ))}
        <div className="linha-lado" data-linha="factory">
          <h3>{tk("Factory")}</h3>
          <p className="num">
            <span>{meses(uteisDoPeriodo / cfg.diasMes, 1)}</span> <span>{diasUteis(uteisDoPeriodo)}</span>
          </p>
          <Trilho nome="prazo" provavel={uteisDoPeriodo / cfg.diasMes} baixo={uteisDoPeriodo / cfg.diasMes} alto={uteisDoPeriodo / cfg.diasMes} max={maxPrazo} />
          <p className="num">{tk("R$ {v} no período", { v: reais(fabrica[1]) })}</p>
          <Trilho nome="custo" provavel={fabrica[1]} baixo={fabrica[0]} alto={fabrica[2]} max={maxCusto} />
          <p className="num">{N > 0 ? tk("R$ {v} por tarefa", { v: reais(fabrica[1] / N) }) : tk("sem dado")}</p>
          <p>{tk("Início {inicio} · Fim {fim}", { inicio: dataDoDia(de, 0), fim: dataDoDia(ate, 0) })}</p>
          <p className="num">{tk("{n} de {N} tarefas até o dia", { n: numero(N), N: numero(N) })}</p>
          {ref && (
            <p>
              {tk("Uma equipe de {p} pessoas custa {valor}; a factory parada não gasta token.", {
                p: numero(ref.pessoas),
                valor: tk("R$ {v} mil por mês sem tarefa", { v: numero(Math.round(ref.custoMes[1] / 1000)) }),
              })}
            </p>
          )}
        </div>
        {montadaLinha && (
          <EquipeLinha id="montada" titulo={tk("Equipe montada: {p} pessoas", { p: numero(montadaLinha.pessoas) })} l={montadaLinha} N={N} de={de} dia={noDia(montadaLinha)} maxPrazo={maxPrazo} maxCusto={maxCusto} />
        )}
      </div>
    </div>
  );
}
