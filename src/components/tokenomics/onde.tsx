// Bloco 7: onde você entra. As sugestões saem das paradas e das tarefas refeitas registradas (`sugestoes`).
import { sugestoes, type Conta, type ContasJson, type Sugestao } from "@/lib/tokenomics";
import { t } from "@/lib/idioma";
import { medidas } from "@/lib/medidas";
import { minutosDeHoras, numero, tk, traduzTk, type ChaveTk } from "../format";
import { chaveDaTarefa } from "./filtro";
import type { Janela } from "./saiu";

/** Cartão de uma sugestão, com até 10 tarefas de origem (e quantas mais há); clicar numa abre a tarefa. */
function Cartao({ x, abre }: { x: Sugestao; abre: (j: Janela) => void }) {
  // a mesma base da frase "o que está em jogo": horas de agente nas refeitas, espera nas demais
  const agente = x.t === "Diga no pedido como saber que está pronto";
  const m = medidas(
    x.l
      .map((tarefa) => (agente ? tarefa.horasAgente : tarefa.esperaMin !== null ? tarefa.esperaMin / 60 : null))
      .filter((v): v is number => typeof v === "number" && Number.isFinite(v)),
  );
  return (
    <div className="card sug">
      <h3>{tk(x.t as ChaveTk)}</h3>
      <p>{tk(x.pq as ChaveTk)}</p>
      <p>
        {tk("Pede de você:")} <b>{traduzTk(x.pede)}</b>
        <br />
        {tk("O que está em jogo:")} <b>{traduzTk(x.jogo)}</b>
      </p>
      {m !== null && m.casos > 1 && (
        <p>
          {m.p90 !== null && m.p99 !== null
            ? t("mediana {m} · p90 {p} · p99 {q} · {n} casos", { m: minutosDeHoras(m.mediana), p: minutosDeHoras(m.p90), q: minutosDeHoras(m.p99), n: numero(m.casos) })
            : t("mediana {m} · maior {x} · poucos dados (n={n})", { m: minutosDeHoras(m.mediana), x: minutosDeHoras(m.maior), n: numero(m.casos) })}
        </p>
      )}
      <details>
        <summary>{tk(x.l.length === 1 ? "Ver {n} tarefa de origem" : "Ver {n} tarefas de origem", { n: numero(x.l.length) })}</summary>
        <ul className="lista">
          {x.l.slice(0, 10).map((t) => {
            const k = chaveDaTarefa(t);
            return (
              <li key={k}>
                <button type="button" data-tarefa={k} onClick={() => abre({ tipo: "tarefa", k })}>{t.titulo}</button>
              </li>
            );
          })}
          {x.l.length > 10 && <li>{tk("mais {n}", { n: numero(x.l.length - 10) })}</li>}
        </ul>
      </details>
    </div>
  );
}

/** Bloco "Onde você entra": três sugestões à vista e as demais em "Ver mais"; sem paradas nem refações, só a frase que diz isso. */
export function Onde({ c, dados, abre }: { c: Conta; dados: ContasJson; abre: (j: Janela) => void }) {
  const s = sugestoes(c, dados);
  const frase = s.length
    ? c.um ? "Sugestões tiradas das paradas desta tarefa." : "Sugestões tiradas das paradas e das tarefas refeitas deste recorte."
    : c.um ? "Esta tarefa não tem parada nem refação registrada." : "Neste recorte não há parada nem tarefa refeita registrada.";
  return (
    <>
      <div className="col">
        <h2>{tk("Onde você entra")}</h2>
        <p className="abre">{tk(frase)}</p>
      </div>
      <div className="sugs">
        {s.slice(0, 3).map((x) => <Cartao key={x.t} x={x} abre={abre} />)}
      </div>
      <div className="col">
        {s.length > 3 && (
          <details data-d="mais">
            <summary>{tk("Ver mais {n}", { n: numero(s.length - 3) })}</summary>
            {s.slice(3).map((x) => <Cartao key={x.t} x={x} abre={abre} />)}
          </details>
        )}
        {s.length > 0 && <p className="leg">{tk("O tempo que pede usa a média de uma mensagem sua: suas horas ÷ número de mensagens suas. “Típica” é a do meio (mediana). As sugestões podem repetir tarefas. Aqui entram também as tarefas que ficam fora da conta.")}</p>}
      </div>
    </>
  );
}
