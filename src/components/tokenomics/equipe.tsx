// Bloco 5: e se fosse uma equipe? Prazo e custo em faixa e tracejados, ao lado do que a factory mediu.
import { concentracao10, custoFactory, dia, entrega, faixa, soma, type Cambio, type Conta, type Fonte, type Time } from "@/lib/tokenomics";
import { diaCurto, dolar, horasDePessoa, minutos, numero, tk, type ChaveTk } from "../format";
import { Citacao, fontesDe, Medido, Ref, type Janela } from "./saiu";

/** Estimativa conferida por outro caminho; só vem se a resposta trouxer. */
export type Terceira = { prs: number; prsLidos: number; entregas: number; min: number; max: number; porTamanho?: number[] };

const finito = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);
const reais = (v: number | null | undefined) => (finito(v) ? `R$ ${numero(v)}` : tk("sem dado"));
const usd = (v: number | null) => (finito(v) ? dolar(v) : tk("sem dado"));
const diasUteis = (v: number | null | undefined) =>
  !finito(v) ? tk("sem dado") : v > 0 && v < 0.1 ? tk("menos de 0,1 dia útil") : tk("{n} dias úteis", { n: numero(v, v < 10 ? 1 : 0) });
const textoDaFaixa = (valores: Conta["H"], f: (v: number) => string) => {
  const x = faixa(valores);
  return x ? tk("de {a} a {b}", { a: f(x.min), b: f(x.max) }) : tk("sem dado");
};
const parcial = (s: { n: number; de: number }) => (s.n && s.n < s.de ? ` ${tk("(parcial: {n} de {m})", { n: numero(s.n), m: numero(s.de) })}` : "");

type Item = { rotulo: string; texto: string; valores: (number | null)[]; estimado?: boolean };

/** Barras a partir do zero. A estimada mostra a faixa (até o maior) e o provável; a medida, um valor só. */
function Barras({ itens }: { itens: Item[] }) {
  const max = Math.max(0, ...itens.flatMap((i) => i.valores).filter(finito)) || 1;
  const largura = (v: number) => ({ width: `${(100 * v) / max}%` });
  return (
    <div className="barras">
      {itens.map((i) => {
        const v = i.valores.filter(finito);
        const provavel = i.valores[1];
        return (
          <div className="linha" key={i.rotulo}>
            <span>{i.rotulo}: <b>{i.texto}</b></span>
            <div className="tr">
              {v.length > 0 && i.estimado && <i className="est faixaA" style={largura(Math.max(...v))} />}
              {i.estimado && finito(provavel) && <i className="est" style={largura(provavel)} />}
              {v.length > 0 && !i.estimado && <i className="med" style={largura(v[0]!)} />}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/** Quantas pessoas construindo dariam conta das mesmas horas nos dias úteis do recorte. */
function Gente({ c }: { c: Conta }) {
  const e = entrega(c);
  if (!e || !c.tm || c.corridos === null || !c.ini) return null;
  const n = c.corridos;
  return (
    <p>
      <b>
        {tk(n === 1 ? "{n} dia corrido ({d}) tem {uteis}; {h} ÷ ({du} × {hu}) = cerca de {p}." : "{n} dias corridos têm {uteis}; {h} ÷ ({du} × {hu}) = cerca de {p}.", {
          n: numero(n),
          ...(n === 1 ? { d: diaCurto(c.ini) } : {}),
          uteis: tk(e.du === 1 ? "{n} dia útil" : "{n} dias úteis", { n: numero(e.du) }),
          h: numero(c.H[1]),
          du: numero(e.du),
          hu: numero(c.tm.horasUteisDia[1]),
          p: tk(e.pessoas === 1 ? "{n} pessoa construindo" : "{n} pessoas construindo", { n: numero(e.pessoas) }),
        })}
      </b>
    </p>
  );
}

function Fraco({ c, terceira, tudo }: { c: Conta; terceira: Terceira | undefined; tudo: boolean }) {
  const pct = concentracao10(c);
  const t = terceira;
  const confere = tudo && t && [t.prs, t.prsLidos, t.entregas, t.min, t.max].every(finito) ? t : null;
  const porTamanho = confere?.porTamanho?.[0];
  const horas = c.tm?.horasUteisDia;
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
            <li>{tk("As horas úteis de {h} por dia são hipótese nossa.", { h: horas ? tk("{a} a {b}", { a: numero(horas[0]), b: numero(horas[2]) }) : tk("sem dado") })}</li>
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

function Custo({ c, nome, cambio, abre }: { c: Conta; nome: string; cambio: Cambio | undefined; abre: (j: Janela) => void }) {
  const k = custoFactory(c, cambio);
  const um = c.um;
  const ligado = soma(c.base, (x) => x.usd);
  const total = soma(c.dias, (x) => x.usd).v;
  // as tarefas do recorte somam mais que os dias dele: vale a soma delas (mesma regra de `custoFactory`)
  const soLigado = !um && ligado.v !== null && (total === null || ligado.v > total);
  const taxa = cambio?.brlPorUsd;
  const emReais = ligado.v !== null && finito(taxa) && taxa > 0 ? ligado.v * taxa : null;
  const data = dia(cambio?.data);
  const medida = soLigado ? "Factory, tarefas deste recorte, medido" : um ? "Factory, medido" : "Factory, total do recorte, medido";
  return (
    <div>
      <h3>{tk("Custo")}</h3>
      <p className="leg">
        {tk(soLigado ? "Factory, tarefas deste recorte (medido)" : um ? "Factory, custo desta tarefa (medido)" : "Factory, total do recorte (medido; inclui conversas com os bots)")}
      </p>
      {soLigado || um ? (
        <p className="custo">{usd(k.tot.v)}</p>
      ) : (
        <div className="custoL">
          <p className="custo">{usd(k.tot.v)}</p>
          <p className="leg">{tk("A barra usa o total, que inclui as conversas com os bots: é a conta mais cara para a factory.")}</p>
        </div>
      )}
      <Barras
        itens={[
          { rotulo: nome, texto: `${textoDaFaixa(c.custo, reais)}; ${tk("provável {p}", { p: reais(c.custo[1]) })}`, valores: c.custo, estimado: true },
          { rotulo: tk(medida), texto: k.fb === null ? tk("sem dado") : `${reais(k.fb)}${parcial(k.tot)}`, valores: [k.fb] },
        ]}
      />
      {soLigado ? (
        <p className="leg">{tk("Cada tarefa conta inteira no dia em que termina, mesmo o que foi feito antes ou na pasta de outra factory.")}{parcial(ligado)}</p>
      ) : (
        !um && (
          <p className="leg">
            {tk("Desse total, só o ligado {alvo}: {valor}", {
              alvo: c.base.length === 1 ? tk("a esta tarefa") : tk("a estas {n} tarefas", { n: numero(c.base.length) }),
              valor: usd(ligado.v),
            })}
            {emReais !== null && ` = ${reais(emReais)}`}
            {parcial(ligado)}.
          </p>
        )
      )}
      <p className="leg">
        {tk("Você paga assinatura: o valor da factory é o equivalente pela tabela de preços, não é a cobrança. Dólar a R$ {v} em {d}", { v: numero(taxa, 2), d: data ? diaCurto(data) : tk("sem dado") })}
        <Ref n={cambio?.fonte} abre={abre} />. {tk("Esta conta")} <b>{tk("ajuda o time")}</b>
        {tk(": não desconta férias, contratação nem tarefa esperando outra.")}
      </p>
    </div>
  );
}

const papel = (nome: string) => {
  const s = nome.replace("proxy:", tk("salário usado:"));
  return s.charAt(0).toUpperCase() + s.slice(1);
};

type Props = {
  c: Conta;
  times: readonly Time[];
  time: number;
  escolheTime: (i: number) => void;
  cambio: Cambio | undefined;
  terceira: Terceira | undefined;
  tudo: boolean;
  fontes: readonly Fonte[];
  abre: (j: Janela) => void;
};

export function Equipe({ c, times, time, escolheTime, cambio, terceira, tudo, fontes, abre }: Props) {
  const tm = c.tm;
  const titulo = <h2>{tk("E se fosse uma equipe?")}</h2>;
  if (!tm)
    return (
      <div className="col">
        {titulo}
        <p><b>{tk("sem dado")}</b></p>
      </div>
    );
  if (c.sem)
    return (
      <div className="col">
        {titulo}
        <p className="abre">{tk(c.sem as ChaveTk)}</p>
        {c.um && <Medido x={c.um} />}
      </div>
    );
  const um = c.um;
  const nome = `${tk("Equipe de {n}", { n: numero(tm.pessoas) })}, ${tk("estimativa")}`;
  const periodo = c.ini && c.fim ? (c.ini === c.fim ? diaCurto(c.ini) : tk("{de} a {ate}", { de: diaCurto(c.ini), ate: diaCurto(c.fim) })) : "";
  const prazo: Item[] = um
    ? [
        {
          rotulo: tk("Uma pessoa, estimativa"),
          texto: finito(c.H[1]) ? tk("cerca de {h} de trabalho ({a} a {b})", { h: horasDePessoa(c.H[1]), a: horasDePessoa(c.H[0]), b: horasDePessoa(c.H[2]) }) : tk("sem dado"),
          valores: c.H,
          estimado: true,
        },
        { rotulo: tk("Factory, medido"), texto: tk("{t} de relógio", { t: minutos(um.relogioMin) }), valores: [finito(um.relogioMin) ? um.relogioMin / 60 : null] },
      ]
    : [
        { rotulo: nome, texto: `${textoDaFaixa(c.prazo, diasUteis)}; ${tk("provável {p}", { p: diasUteis(c.prazo[1]) })}`, valores: c.prazo, estimado: true },
        {
          rotulo: tk("Factory, medido"),
          texto: c.corridos === null ? tk("sem dado") : `${tk(c.corridos === 1 ? "{n} dia corrido" : "{n} dias corridos", { n: numero(c.corridos) })} (${periodo})`,
          valores: [c.corridos],
        },
      ];
  return (
    <>
      <div className="col">
        {titulo}
        <p className="abre">
          {c.base.length === 1 ? tk("A mesma tarefa, feita por pessoas. É uma estimativa, por isso vem em faixa e tracejada.") : tk("As mesmas {n} tarefas, feitas por pessoas. É uma estimativa, por isso vem em faixa e tracejada.", { n: numero(c.base.length) })}
        </p>
        <Gente c={c} />
        <div className="seg" role="group" aria-label={tk("Tamanho da equipe")}>
          {times.map((t, i) => (
            <button key={t.id} type="button" data-time={i} aria-pressed={i === time} onClick={() => escolheTime(i)}>
              {tk("Equipe de {n}", { n: numero(t.pessoas) })}
            </button>
          ))}
        </div>
      </div>
      <div className="dois">
        <div>
          <h3>{tk("Prazo")}</h3>
          <Barras itens={prazo} />
          {!um && <p className="leg">{tk("O prazo da equipe é em dias úteis; o da factory, em dias corridos.")}</p>}
        </div>
        <Custo c={c} nome={nome} cambio={cambio} abre={abre} />
      </div>
      <div className="dois">
        <Fraco c={c} terceira={terceira} tudo={tudo} />
        <Outros fontes={fontes} abre={abre} />
      </div>
      <div className="col">
        <details data-d="conta">
          <summary>{tk("Ver a conta: quem está na equipe e os salários")}</summary>
          <table className="sal">
            <caption>
              {tk("Salário por mês. Encargos sobre o salário: {v}", { v: tm.encargos.map((v) => numero(v, 2)).join(" · ") })} ({fontesDe(tm.fonteEncargos, "hipótese nossa", abre)}).
            </caption>
            <thead>
              <tr>
                <th>{tk("Papel")}</th>
                <th>{tk("Quantos")}</th>
                <th>{tk("Baixo")}</th>
                <th>{tk("Provável")}</th>
                <th>{tk("Alto")}</th>
              </tr>
            </thead>
            <tbody>
              {tm.papeis.map((p) => (
                <tr key={p.papel}>
                  <td>{papel(p.papel)}<Ref n={p.fonte} abre={abre} /></td>
                  <td>{numero(p.quantos)}</td>
                  {p.salario.map((v, i) => <td key={i}>{reais(v)}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </details>
        <Citacao traducao="Quem começa costuma errar ao escolher tokens cujo preço não corresponde ao da capacidade que entregam." original="Newbies often make the mistake of selecting tokens whose price does not match the price of the given capability." p={82} />
      </div>
    </>
  );
}
