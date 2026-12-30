// O beabá dos tokens: entrada, saída e cache do período, e no que viraram (horas de execução e entregas).
// Os tokens vêm de `/api/tokenomics/camadas` pelos filtros da página, não pelo nível aberto no bloco de camadas.
import { soma, type Conta } from "@/lib/tokenomics";
import type { Camadas } from "@/server/camadas";
import { useBatida, useBusca } from "../data";
import { horas, int, numero, tk } from "../format";
import "./beaba.css";

interface Props {
  periodo: string;
  /** só valem com `periodo` = intervalo */
  de: string;
  ate: string;
  /** a factory da página; `null` sem factory */
  factory: string | null;
  /** há uma tarefa escolhida (ela é `c.um`) */
  tarefa: boolean;
  c: Conta;
}

/** "Como os tokens viraram trabalho": tokens de entrada, saída e cache, horas de execução e entregas. Sem chamada no período os tokens dizem "sem dado", nunca zero; falha na leitura mostra o botão de tentar de novo. */
export function Beaba({ periodo, de, ate, factory, tarefa, c }: Props) {
  const camada = tarefa && c.um ? `t${c.um.n}` : factory ? `f${factory}` : "tudo";
  const params = new URLSearchParams({ periodo, camada });
  if (periodo === "intervalo") {
    params.set("from", de);
    params.set("to", ate);
  }
  if (factory) params.set("factory", factory);
  const busca = useBusca<Camadas>(`/api/tokenomics/camadas?${params.toString()}`, useBatida(10_000));
  const total = busca.falhou ? null : (busca.data?.total ?? null);
  const carregando = !busca.data && !busca.falhou;
  // sem chamada no período não há número: nunca zero
  /** A contagem de tokens, ou "Carregando"; sem chamada, "sem dado". */
  const tokens = (v: number | null | undefined) => (carregando ? tk("Carregando") : int(total && total.chamadas > 0 ? (v ?? null) : null));
  // com tarefa escolhida, as horas são as dela: `c.dias` é o período inteiro
  const agente = tarefa ? (c.um?.horasAgente ?? null) : soma(c.dias, (x) => x.horasAgente).v;

  return (
    <section id="beaba" role="group" aria-labelledby="beaba-h" aria-describedby="beaba-leitura">
      <h2 id="beaba-h">{tk("Como os tokens viraram trabalho")}</h2>
      <p className="leg" id="beaba-leitura">
        {tk("Entrada, saída e cache têm uma leitura separada, com instante próprio.")}
        {periodo !== "intervalo" && <> {tk("A janela desses tokens não é limitada pelo histórico da página.")}</>}
        {periodo === "24h" && <> {tk("Esses tokens usam uma janela móvel de 24 horas.")}</>}
      </p>
      {busca.falhou && (
        <p role="alert">
          {tk("Não foi possível carregar os dados.")} <button type="button" onClick={busca.tentar}>{tk("Tentar de novo")}</button>
        </p>
      )}
      <div className="beaba-grade beaba-tokens">
        <div className="card">
          <h3>{tk("Entrada")}</h3>
          <p className="beaba-num" data-num="entrada"><b>{tokens(total?.nova)}</b> {tk("tokens")}</p>
          <p>{tk("O que o agente lê pela primeira vez.")}</p>
        </div>
        <div className="card">
          <h3>{tk("Saída")}</h3>
          <p className="beaba-num" data-num="saida"><b>{tokens(total?.sai)}</b> {tk("tokens")}</p>
          <p>{tk("O que o agente escreve.")}</p>
        </div>
        <div className="card">
          <h3>{tk("Cache")}</h3>
          <p className="beaba-num" data-num="gravada"><b>{tokens(total?.gravada)}</b> {tk("gravados no cache")}</p>
          <p className="beaba-num" data-num="relida"><b>{tokens(total?.relida)}</b> {tk("relidos do cache")}</p>
          <p>{tk("O que o agente reaproveita e custa menos.")}</p>
        </div>
      </div>
      <p className="beaba-viraram">{tk("viraram")}</p>
      <div className="beaba-grade beaba-saidas">
        <div className="card">
          <h3>{tk("Horas de execução")}</h3>
          <p className="beaba-num" data-num="horas"><b>{horas(agente)}</b></p>
          <p>{tk("Horas de execução somam o tempo de trabalho de cada agente, inclusive quando trabalham em paralelo.")}</p>
        </div>
        <div className="card">
          <h3>{tk("Entregas")}</h3>
          {/* a mesma conta de "O que saiu" (#b3) */}
          <p className="beaba-num" data-num="entregas"><b>{c.base.length ? numero(c.base.length) : tk("nenhuma")}</b></p>
          <p>{tk("Tarefas que ficaram concluídas.")}</p>
        </div>
      </div>
    </section>
  );
}
