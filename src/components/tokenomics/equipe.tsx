// Bloco 5: e se fosse uma equipe? A equipe montada com + e −: custo por mês e por ano, prazo com os descontos linha por linha.
import { useState } from "react";
import { concentracao10, type Conta, type Fonte } from "@/lib/tokenomics";
import { ajusta, itensPessoa, type Conta as ContaEquipe, type Equipe as Quantos, type EquipeCfg } from "@/lib/equipe";
import { numero, tk, type ChaveTk } from "../format";
import { DatasEquipe, diasUteis, meses, MesesPagos } from "./prazo";
import { Medido, Ref, type Janela } from "./saiu";

/** Estimativa conferida por outro caminho; só vem se a resposta trouxer. */
export type Terceira = { prs: number; prsLidos: number; entregas: number; min: number; max: number; porTamanho?: number[] };

/** Diz se o valor é um número finito. */
const finito = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
// Sem valor, diz "sem dado" e não ganha unidade.
/** Valor em reais com unidade opcional; sem valor, "sem dado", sem unidade. */
const reais = (v: number | null | undefined, casas = 0, unidade?: ChaveTk) => (finito(v) ? `R$ ${numero(v, casas)}${unidade ? ` ${tk(unidade)}` : ""}` : tk("sem dado"));
// A fonte de um item pode juntar duas ("Marsh, 2025; IBGE, Censo 2022"): cada parte passa pela tabela.
/** Traduz cada parte de uma fonte composta. */
const fonteTk = (de: string) => de.split("; ").map((parte) => tk(parte as ChaveTk)).join("; ");

/** Nome de cada item da lista de um papel (os nove de `itensPessoa`). */
const ROTULO: Record<string, ChaveTk> = {
  salario: "Salário",
  decimo: "13º salário",
  terco: "1/3 de férias",
  fgts: "FGTS",
  inss: "INSS",
  vale: "Vale-alimentação",
  saude: "Plano de saúde",
  odonto: "Odontológico",
  ppr: "PPR",
};
const ENCARGOS = ["decimo", "terco", "fgts", "inss"];
const BENEFICIOS = ["vale", "saude", "odonto", "ppr"];

/** "Onde esta estimativa é fraca": a conferência por outro caminho (quando há) e os outros pontos fracos. */
function Fraco({ c, terceira, tudo, horasUteis }: { c: Conta; terceira: Terceira | undefined; tudo: boolean; horasUteis: number }) {
  const pct = concentracao10(c);
  const t = terceira;
  const confere = tudo && t && [t.prs, t.prsLidos, t.entregas, t.min, t.max].every(finito) ? t : null;
  const porTamanho = confere?.porTamanho?.[0];
  return (
    <div className="col">
      <div className="card">
        <h3>{tk("Onde esta estimativa é fraca")}</h3>
        <p>{tk("As estimativas são de dois agentes, sem calibração com pessoas reais.")}</p>
        {confere && (
          <p>{tk("Conferimos por outro caminho: outro agente leu o código de {lidos} entregas e estimou cada uma. Usamos as {prs} dos quatro projetos e levamos às {entregas} do período: dá de {min} a {max} horas.", { lidos: numero(confere.prsLidos), prs: numero(confere.prs), entregas: numero(confere.entregas), min: numero(confere.min), max: numero(confere.max) })}</p>
        )}
        <details data-d="fraco">
          <summary>{tk("Ver os outros pontos fracos")}</summary>
          <ul>
            {finito(porTamanho) && <li>{tk("Quem conferiu já tinha visto os tempos da factory, então não é uma estimativa às cegas. Pela conta que ele recomenda (mediana por tamanho), são {n} horas.", { n: numero(porTamanho) })}</li>}
            {pct !== null && <li>{tk(pct >= 45 && pct <= 55 ? "As 10 maiores tarefas são cerca de metade das horas ({p}%)." : "As 10 maiores tarefas são {p}% das horas.", { p: numero(pct) })}</li>}
            <li>{tk("Cada tarefa é somada sozinha, sem descontar trabalho repetido entre elas.")}</li>
            <li>{tk("As horas úteis de {h} por dia são hipótese nossa.", { h: numero(horasUteis, 1) })}</li>
          </ul>
        </details>
      </div>
    </div>
  );
}

const OUTROS: readonly [number, ChaveTk][] = [
  [17, "Anthropic: os próprios engenheiros dizem render 50% mais. É relato, não medição."],
  [18, "METR: num ensaio controlado, programadores experientes ficaram 19% mais lentos."],
  [19, "Google: cerca de 21% mais rápidos, com margem de erro grande."],
  [20, "Microsoft: 26% mais tarefas, com um assistente que completa código, não com agentes."],
];

/** Os estudos de outros autores que têm fonte; sem nenhum, não aparece. */
function Outros({ fontes, abre }: { fontes: readonly Fonte[]; abre: (j: Janela) => void }) {
  const lista = OUTROS.filter(([n]) => fontes.some((f) => f.n === n));
  if (!lista.length) return null;
  return (
    <div className="col">
      <h3>{tk("O que os outros mediram")}</h3>
      {lista.length === OUTROS.length && (
        <p>
          {tk("Quatro estudos: de 19% mais lentos a 50% a mais")}
          {lista.map(([n]) => <Ref key={n} n={n} abre={abre} />)}. {tk("Nenhum mede uma factory como esta.")}
        </p>
      )}
      <details data-d="outros">
        <summary>{tk("Ver os estudos")}</summary>
        <ul>
          {lista.map(([n, texto]) => (
            <li key={n}>{tk(texto)}<Ref n={n} abre={abre} /></li>
          ))}
        </ul>
      </details>
    </div>
  );
}

type Props = {
  c: Conta;
  eq: ContaEquipe;
  cfg: EquipeCfg;
  quantos: Quantos;
  padrao: Quantos;
  tamanho: number;
  de: string;
  escolheTamanho: (n: number) => void;
  mudaQuantos: (q: Quantos) => void;
  horasUteis: number;
  terceira: Terceira | undefined;
  tudo: boolean;
  fontes: readonly Fonte[];
  abre: (j: Janela) => void;
};

/** "E se fosse uma equipe?": custo, papéis que dá para mudar e prazo, em estimativa. Recorte sem estimativa diz "sem dado". */
export function Equipe({ c, eq, cfg, quantos, padrao, tamanho, de, escolheTamanho, mudaQuantos, horasUteis, terceira, tudo, fontes, abre }: Props) {
  // quais papéis estão com a lista de itens aberta (o estado fica ao atualizar a resposta)
  const [abertos, setAbertos] = useState<string[]>([]);
  const titulo = <h2>{tk("E se fosse uma equipe?")}</h2>;
  if (c.sem)
    return (
      <div className="col">
        {titulo}
        <p className="abre">{tk(c.soManut && !c.um ? "Este recorte está fora da conta." : (c.sem as ChaveTk))}</p>
        <p><b>{tk("sem dado")}</b> {tk("falta a estimativa de pessoa deste recorte")}</p>
        {c.um && <Medido x={c.um} />}
      </div>
    );
  /** Quantas pessoas do papel. */
  const q = (id: string) => quantos[id] ?? 0;
  const mudou = cfg.papeis.some((p) => q(p.id) !== (padrao[p.id] ?? 0));
  const dU = eq.prazo?.diasUteis;
  const ms = eq.prazo?.meses;
  return (
    <>
      <div className="col">
        {titulo}
        <p className="abre">
          {c.base.length === 1 ? tk("A mesma tarefa, feita por pessoas. É uma estimativa, por isso vem em faixa e tracejada.") : tk("As mesmas {n} tarefas, feitas por pessoas. É uma estimativa, por isso vem em faixa e tracejada.", { n: numero(c.base.length) })}
        </p>
      </div>
      <div className="card est eq" data-bloco="equipe">
        <h3>
          {tk("Custo por mês")} <span className="etq">{tk("estimativa")}</span>
        </h3>
        <p className="eq-total">
          <span className="eq-mes" data-total="mes">{reais(eq.custoMes[1])} <small>{tk("por mês")}</small></span>{" "}
          <span className="eq-ano" data-total="ano">{reais(eq.custoAno)} {tk("por ano")}</span>
        </p>
        <p className="leg">{tk("Todos os salários são por mês, em reais.")}</p>
        <div className="eq-tamanho">
          <p>{tk("Equipe de {n}", { n: numero(eq.pessoas) })}</p>
          <div className="seg tamanhos" role="group" aria-label={tk("Tamanho da equipe")}>
            {cfg.equipes.map((t) => (
              <button key={t.pessoas} type="button" aria-pressed={t.pessoas === tamanho} onClick={() => escolheTamanho(t.pessoas)}>
                {tk("{n} pessoas", { n: numero(t.pessoas) })}
              </button>
            ))}
          </div>
          {mudou && <button type="button" onClick={() => escolheTamanho(tamanho)}>{tk("Voltar à equipe de {n}", { n: numero(tamanho) })}</button>}
        </div>
        <ul className="eq-papeis">
          {cfg.papeis.map((p) => {
            const n = q(p.id);
            const itens = itensPessoa(cfg, p.id, 1);
            /** Soma dos itens escolhidos, vezes as pessoas do papel. */
            const soma = (ids: string[]) => n * itens.filter((i) => ids.includes(i.id)).reduce((s, i) => s + i.valor, 0);
            const aberto = abertos.includes(p.id);
            return (
              <li key={p.id} className="eq-papel" data-papel={p.id}>
                <div className="eq-linha">
                  <span className="eq-nome">{p.nome}</span>
                  <span className="eq-qtd">
                    <button type="button" data-acao="menos" aria-label={tk("Tirar um {papel}", { papel: p.nome })} onClick={() => mudaQuantos(ajusta(cfg, quantos, p.id, -1))}>−</button>
                    <span data-quantos>{numero(n)}</span>
                    <button type="button" data-acao="mais" aria-label={tk("Pôr um {papel}", { papel: p.nome })} onClick={() => mudaQuantos(ajusta(cfg, quantos, p.id, 1))}>+</button>
                  </span>
                </div>
                <p className="eq-valores">
                  {tk("Salário")} {reais(soma(["salario"]), 0, "por mês")} · {tk("Encargos")} {reais(soma(ENCARGOS), 0, "por mês")} · {tk("Benefícios")} {reais(soma(BENEFICIOS), 0, "por mês")}
                </p>
                <button
                  type="button"
                  data-abre="itens"
                  aria-expanded={aberto}
                  onClick={() => setAbertos(aberto ? abertos.filter((x) => x !== p.id) : [...abertos, p.id])}
                >
                  {tk("Total")} {reais(soma(itens.map((i) => i.id)))} {tk("por mês")}
                </button>
                {aberto && (
                  <ul className="eq-itens" data-itens>
                    {itens.map((i) => (
                      <li key={i.id}>
                        <span>{tk(ROTULO[i.id] ?? "sem dado")}</span> <b>{reais(i.valor, 2, "por mês")}</b> <span className="leg">{tk("por pessoa")}. {tk("Fonte")}: {fonteTk(i.de)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
        <h3>
          {tk("Prazo")} <span className="etq">{tk("estimativa")}</span>
        </h3>
        {eq.prazo && dU && ms ? (
          <>
            <p className="eq-total">
              <b>{diasUteis(Math.ceil(dU[1]))}</b> <span>{meses(ms[1], 1)}</span>
            </p>
            <DatasEquipe de={de} dias={dU[1]} />
            <p className="leg">{tk("Calendário de segunda a sexta, sem excluir feriados. O primeiro dia útil conta como dia 1.")}</p>
            <p className="leg">{tk("Faixa: {a} a {b}.", { a: diasUteis(Math.ceil(dU[0])), b: diasUteis(Math.ceil(dU[2])) })}</p>
            <p>
              <b>{reais(eq.prazo.custo[1])}</b> {tk("no período")}
            </p>
            <MesesPagos total={eq.prazo.mesesPagos[1]} custo={reais(eq.custoMes[1], 2)} />
            <p className="leg">{!cfg.descontos.contratar.paga && tk("O mês de contratação não é pago.")}</p>
            <p className="leg">{tk("Trabalho: {m}. Os descontos abaixo somam a este prazo.", { m: meses(eq.prazo.linhas[0]?.meses[1], 2) })}</p>
            <ul className="eq-descontos" data-descontos>
              {eq.prazo.linhas.slice(1).map((l) => {
                const paga = l.id === "contratar" ? cfg.descontos.contratar.paga : l.id === "rampa" ? cfg.descontos.rampa.paga : true;
                const de = l.id === "ferias" ? cfg.descontos.ferias.de : l.id === "contratar" ? cfg.descontos.contratar.de : cfg.descontos.rampa.de;
                const rotulo: ChaveTk = l.id === "ferias" ? "Férias" : l.id === "contratar" ? "Contratar" : "Rampa";
                return (
                  <li key={l.id}>
                    <b>{tk(rotulo)}</b> {meses(l.meses[1], 2)}{!paga && <>, {tk("não pago")}</>}. <span className="leg">{tk("Fonte")}: {fonteTk(de)}</span>
                  </li>
                );
              })}
              <li>
                <b>{tk("Espera entre tarefas")}</b>: {tk(cfg.descontos.espera.texto as ChaveTk)}
              </li>
            </ul>
          </>
        ) : (
          <p>
            <b>{tk("sem dado")}</b> {eq.motivo === "falta quem construa" ? tk("falta quem construa") : tk("faltam as horas de pessoa deste recorte")}
          </p>
        )}
      </div>
      <div className="dois">
        <Fraco c={c} terceira={terceira} tudo={tudo} horasUteis={horasUteis} />
        <Outros fontes={fontes} abre={abre} />
      </div>
    </>
  );
}
