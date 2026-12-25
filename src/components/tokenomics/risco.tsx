"use client";
// Bloco "risco": três cartões do que dá errado ao contratar. De cada lado, a pessoa (traço tracejado) e a factory (traço cheio).
// Os números fixos vêm de config/tokenomics.json (chave lado) e da conta de custoPessoaMes. O lado da factory diz "sem dado"
// até o registro do risco medido chegar: o número nunca vira zero.
import { custoPessoaMes, type EquipeCfg } from "@/lib/equipe";
import type { RespostaComo } from "@/lib/como";
import { medidas } from "@/lib/medidas";
import { numero, tk } from "../format";
import { useJson } from "../data";

type Fonte = { titulo: string; url: string; consulta: string };
/** A chave `lado` de config/tokenomics.json. */
export type LadoCfg = {
  contratar: { dias: number; fonte: Fonte };
  render: { meses: string; grande: string; fonte: Fonte };
  sair: { salarios: string; rotatividade: string; fontes: Fonte[] };
};
type Cartao = "contratar" | "render" | "sair";

/** Hipótese nossa: para converter os dias do contrato (90) em meses, um mês tem 30 dias corridos. */
const DIAS_POR_MES = 30;

function Fontes({ fontes }: { fontes: Fonte[] }) {
  return (
    <>
      {fontes.map((f) => (
        <p key={f.url} className="fonte">
          {tk("Fonte")}: <a href={f.url}>{f.titulo}</a>
        </p>
      ))}
    </>
  );
}

/** O lado da factory: o número do registro, ou "sem dado" com o motivo. `notas` aparecem só quando há número. */
function LadoFactory({ valor, notas }: { valor: string | null; notas?: string[] }) {
  return (
    <div data-lado="factory">
      <span className="rotulo">{tk("Factory")}</span>
      <b>{valor ?? tk("sem dado")}</b>
      {valor === null && <p>{tk("falta o registro do risco medido")}</p>}
      {notas?.map((nota) => <p key={nota}>{nota}</p>)}
    </div>
  );
}

/** Segundos até 120; depois, minutos. */
const tempo = (s: number) => (s < 120 ? tk("{n} s", { n: numero(Math.round(s)) }) : tk("{n} min", { n: numero(Math.round(s / 60)) }));

export function Risco({ cfg, lado, risco, primeiro }: { cfg: EquipeCfg; lado: LadoCfg; risco?: Partial<Record<Cartao, string>> | null; primeiro?: number[] }) {
  // um Pleno durante o contrato de experiência: três meses de custo do mês provável
  const meses = lado.contratar.dias / DIAS_POR_MES;
  const mil = numero((meses * custoPessoaMes(cfg, "pleno", 1)) / 1000, 1);
  const r = (c: Cartao) => risco?.[c] ?? null;
  // o tempo até o primeiro especialista: a mediana no cartão; p90 e p99 com dez casos, senão o maior
  const m = medidas(primeiro ?? []);
  const cauda = m === null ? [] : m.p90 !== null && m.p99 !== null ? [tk("p90 {a}, p99 {b}, {n} casos", { a: tempo(m.p90), b: tempo(m.p99), n: numero(m.casos) })] : [tk("o maior foi {a}, {n} casos", { a: tempo(m.maior), n: numero(m.casos) })];
  // as lições escritas vêm da mesma medida de "Como trabalhamos"; sem medida, o lado diz "sem dado"
  const como = useJson<RespostaComo>("/api/agile/como");
  const n = como?.estado === "ok" ? como.medida.numeros.licoes : null;
  return (
    <div className="risco" data-bloco="risco">
      <h2>{tk("Contratar tem risco; aqui o risco é medido")}</h2>
      <div className="risco-cartoes">
        <article data-cartao="contratar">
          <h3>{tk("Quando não dá certo")}</h3>
          <div className="risco-par">
            <div data-lado="pessoa">
              <span className="rotulo">{tk("Pessoa")}</span>
              <b>{tk("R$ {v} mil", { v: mil })}</b>
              <p>{tk("até {dias} dias: o custo de um Pleno nesse tempo (estimativa)", { dias: numero(lado.contratar.dias) })}</p>
              <Fontes fontes={[lado.contratar.fonte]} />
            </div>
            <LadoFactory valor={r("contratar")} />
          </div>
        </article>
        <article data-cartao="render">
          <h3>{tk("Até começar a render")}</h3>
          <div className="risco-par">
            <div data-lado="pessoa">
              <span className="rotulo">{tk("Pessoa")}</span>
              <b>{tk("{m} meses", { m: lado.render.meses })}</b>
              <p>{tk("para render; em projeto grande, são {g} meses", { g: lado.render.grande })}</p>
              <Fontes fontes={[lado.render.fonte]} />
            </div>
            <LadoFactory valor={m === null ? r("render") : tempo(m.mediana)} notas={m === null ? undefined : [tk("até o primeiro especialista começar (mediana)"), ...cauda]} />
          </div>
        </article>
        <article data-cartao="sair">
          <h3>{tk("Quando alguém sai")}</h3>
          <div className="risco-par">
            <div data-lado="pessoa">
              <span className="rotulo">{tk("Pessoa")}</span>
              <b>{tk("{s} salários anuais", { s: lado.sair.salarios })}</b>
              <p>{tk("de quem sai; rotatividade de {r}", { r: lado.sair.rotatividade })}</p>
              <Fontes fontes={lado.sair.fontes} />
            </div>
            <LadoFactory
              valor={n === null ? r("sair") : tk("{n} lições escritas", { n: numero(n) })}
              notas={n === null ? undefined : [tk("o que uma tentativa ensina fica escrito para a próxima")]}
            />
          </div>
        </article>
      </div>
      <p className="leg">{tk("O que a conta não prova: qualidade, decisão e cuidado com gente.")}</p>
    </div>
  );
}
