// Bloco 8: como contamos. A conta, as premissas, a divergência, os limites e as fontes.
import { soma, type Conta, type ContasJson, type Fonte } from "@/lib/tokenomics";
import { t } from "@/lib/idioma";
import { medidas } from "@/lib/medidas";
import { horasDePessoa, numero, tk } from "../format";
import { obra, TextoDaFonte, type Janela } from "./saiu";

const finito = (v: number | null | undefined): v is number => typeof v === "number" && Number.isFinite(v);

/** A frase de quanto as duas estimativas divergem, com mediana, cauda e casos; `null` sem tarefa com as duas. */
function divergencia(c: Conta): string | null {
  const l = c.base.filter((x) => {
    const a = x.pessoa?.a?.[1];
    const b = x.pessoa?.b?.[1];
    return finito(a) && finito(b) && a + b > 0;
  });
  if (!l.length) return null;
  const difs = l.map((x) => (200 * Math.abs(x.pessoa!.a![1]! - x.pessoa!.b![1]!)) / (x.pessoa!.a![1]! + x.pessoa!.b![1]!));
  const total = { n: numero(l.length), a: horasDePessoa(soma(l, (x) => x.pessoa?.a?.[1]).v), b: horasDePessoa(soma(l, (x) => x.pessoa?.b?.[1]).v) };
  // uma tarefa só não tem mediana nem cauda: diz a diferença dela
  if (l.length === 1)
    return tk("Duas estimativas foram feitas em separado. No total provável de {n} tarefa, a primeira deu {a} e a segunda {b}. Na tarefa típica, elas diferem em {d}%.", { ...total, d: numero(difs[0]!) });
  const m = medidas(difs)!;
  /** Número em porcentagem, como a tela escreve. */
  const pct = (v: number) => `${numero(v)}%`;
  const resumo =
    m.p90 !== null && m.p99 !== null
      ? t("mediana {m} · p90 {p} · p99 {q} · {n} casos", { m: pct(m.mediana), p: pct(m.p90), q: pct(m.p99), n: numero(m.casos) })
      : t("mediana {m} · maior {x} · poucos dados (n={n})", { m: pct(m.mediana), x: pct(m.maior), n: numero(m.casos) });
  return t("Duas estimativas foram feitas em separado. No total provável de {n} tarefas, a primeira deu {a} e a segunda {b}. A diferença entre elas, por tarefa: {resumo}.", { ...total, resumo });
}

export function Como({ c, dados, fontes, horasUteis, abre }: { c: Conta; dados: ContasJson; fontes: readonly Fonte[]; horasUteis: number; abre: (j: Janela) => void }) {
  return (
    <div className="col">
      <h2>{tk("Como contamos")}</h2>
      <details id="como">
        <summary>{tk("Abrir a conta, as premissas e as fontes")}</summary>
        <h3>{tk("A conta")}</h3>
        <ul>
          <li>{tk("Unidade: tarefa pedida e concluída em factory de produto.")}</li>
          <li>{tk("Horas de relógio de várias factories não se somam: vale o tempo em que ao menos uma trabalhava.")}</li>
          <li>{tk("Prazo da equipe = horas de pessoa ÷ (o que a equipe rende × horas úteis por dia), com férias, contratação e rampa.")}</li>
          <li>{tk("Custo mensal inclui salário, encargos e benefícios. O custo do período é meses pagos × custo mensal.")} {tk("O mês de contratação não é pago.")}</li>
          <li>{tk("Na equipe, a ponta baixa junta o que encurta e barateia: menos trabalho, mais horas úteis por dia e salário menor. A alta junta o contrário.")}</li>
          <li>{tk("N vezes: provável ÷ provável; ponta baixa = baixo ÷ alto; ponta alta = alto ÷ baixo.")}</li>
        </ul>
        <h3>{tk("Premissas")}</h3>
        <p>
          {tk("Cada dia de trabalho tem {h} horas úteis; o mês tem 21 dias úteis.", { h: numero(horasUteis, 1) })} {tk("Os 21 dias por mês são hipótese nossa.")}
        </p>
        <h3>{tk("O quanto as estimativas divergem")}</h3>
        <p>{divergencia(c) ?? <b>{tk("sem dado")}</b>}</p>
        <h3>{tk("Os limites")}</h3>
        <ul>
          <li><b>{tk("As suas horas são um piso.")}</b> {tk("Só aparece o que deixou registro; pensar, ler e testar fora da conversa não entra. Se você gastou mais, o N vezes é menor.")}</li>
          <li>{tk("Elas saem de {m} mensagens e {r} respostas no período inteiro.", { m: numero(dados.dono.mensagens), r: numero(dados.dono.respostas) })}</li>
          <li>{tk("As horas de execução incluem esperas curtas pelo serviço quando registradas.")}</li>
          <li>{tk("A conta ajuda o time: não desconta férias, contratação nem tarefa esperando outra.")}</li>
          <li>{tk("Não foi medido: qualidade do que foi entregue, horas reais de uma equipe e cobrança real.")}</li>
        </ul>
        <h3>{tk("Fontes")}</h3>
        <ul className="lista">
          {fontes.map((f) => (
            <li key={f.n} id={`fonte-${f.n}`}>[{f.n}] <TextoDaFonte f={f} /></li>
          ))}
        </ul>
        <p className="leg">{obra(tk("EJEKE, Patrick. Tokenomics: What Is A Token? Digital Assets, Tokenization, The Token Economy, Distributed Ledgers, Blockchains, Utility, Security, Crypto & Asset Tokenization (Web3, NFTs, DeFi, Smart Contracts). 2022. 95 p. As páginas citadas são as do arquivo PDF. O livro trata de criptomoedas, não de agentes: entra só como vocabulário."))}</p>
      </details>
    </div>
  );
}
