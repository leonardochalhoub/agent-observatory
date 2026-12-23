"use client";
import { useState } from "react";
import type { TarefaComTotais } from "@/server/tarefas";
import type { Metric } from "@/server/metrics";
import { formatDateTime, periodRange } from "@/lib/period";
import { opcoes, ordena, PAGINA, semExecucao, type Ordem } from "@/lib/tarefas-lista";
import { Estado } from "./Estado";
import { RecorteDaLista, useCaminho } from "./Caminho";
import { useBusca } from "./data";
import { duration, usd } from "./format";
import "./tarefas.css";

const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

// o estado do filtro (rótulos da lista de opções) segue como está
type Rotulo = { simbolo: string; rotulo: string };
const ESTADOS: Record<string, Rotulo> = {
  done: { simbolo: "✓", rotulo: "Concluída" },
  in_progress: { simbolo: "…", rotulo: "Em andamento" },
  needs_you: { simbolo: "!", rotulo: "Precisa de você" },
  waiting: { simbolo: "⏸", rotulo: "Aguardando" },
  planned: { simbolo: "○", rotulo: "Planejada" },
  canceled: { simbolo: "✕", rotulo: "Cancelada" },
};

// a pílula do cartão: o símbolo é decorativo; o texto e a cor (`data-cor`) dizem o mesmo, sem depender só da cor
const PILULA: Record<string, { simbolo: string; rotulo: string; cor: string }> = {
  planned: { simbolo: "◌", rotulo: "Planejada", cor: "criado" },
  in_progress: { simbolo: "●", rotulo: "Em andamento", cor: "andamento" },
  needs_you: { simbolo: "◐", rotulo: "Esperando você", cor: "esperando" },
  waiting: { simbolo: "◐", rotulo: "Esperando", cor: "esperando" },
  done: { simbolo: "✓", rotulo: "Concluída", cor: "concluido" },
  canceled: { simbolo: "–", rotulo: "Cancelada", cor: "sem-resultado" },
};
const DESCONHECIDO = { simbolo: "?", rotulo: "Estado desconhecido", cor: "sem-sinal" };
const pilula = (estado: string | null) => (estado !== null && Object.hasOwn(PILULA, estado) ? PILULA[estado]! : DESCONHECIDO);

type Periodo = "dia" | "semana" | "mes" | "6meses";
const PERIODOS: [Periodo, string][] = [
  ["dia", "Dia"],
  ["semana", "Semana"],
  ["mes", "Mês"],
  ["6meses", "6 meses"],
];

const dia = (ms: number) => formatDateTime(new Date(ms)).slice(0, 10);

/** Intervalos em que a tarefa aparece: cada despacho (aberto segue até `agora`) e o trecho criada→atualizada. Sem instante, fora. */
function intervalos(t: TarefaComTotais, agora: number): [number, number][] {
  const ms = (iso: string | null) => (iso ? Date.parse(iso) : NaN);
  const pares: [number, number][] = t.despachos.map((d): [number, number] => [ms(d.inicio), d.fim ? ms(d.fim) : agora]);
  pares.push([ms(t.criadaEm), ms(t.atualizadaEm ?? t.criadaEm)]);
  return pares.filter(([a, b]) => Number.isFinite(a) && Number.isFinite(b));
}

/** Período do cartão: "21/12/2026", ou "20/12/2026 a 21/12/2026" quando cruza dias. */
function periodoDe(ivs: [number, number][]): string {
  if (!ivs.length) return "sem data registrada";
  const de = dia(Math.min(...ivs.map(([a]) => a)));
  const ate = dia(Math.max(...ivs.map(([, b]) => b)));
  return de === ate ? de : `${de} a ${ate}`;
}

/** A tarefa entra no período se algum intervalo cruza [de, ate). */
const cruza = (ivs: [number, number][], de: number, ate: number) => ivs.some(([a, b]) => a < ate && b >= de);

/** Custo só quando houve chamadas: sem preço, diz por quê. Sem chamada, nada (nunca "US$ 0,00"). */
function custoDe(total: Metric): string | null {
  if (total.calls === 0) return null;
  return total.nanoUsd === null ? "custo não calculado: falta o preço deste modelo" : usd(total.nanoUsd, total.missing);
}

function Cartao({ tarefa: t, agora }: { tarefa: TarefaComTotais; agora: number }) {
  const p = pilula(t.estado);
  const n = t.execucoes.length;
  // sem execução, o tempo dá lugar ao que dizer ("Na fila"); com execução e sem tempo medido, diz que não foi medido
  const tempo = n === 0 ? semExecucao(t.estado) : t.total.durationMs === null ? "tempo não medido" : t.total.durationMs > 0 ? duration(t.total.durationMs) : null;
  const meta = [t.bot, periodoDe(intervalos(t, agora)), tempo].filter(Boolean).join(" · ");
  const custo = custoDe(t.total);
  // execuções são os supervisores (o primeiro de cada despacho), sem repetir; traces são todos
  const execucoes = new Set(t.despachos.flatMap((d) => d.execucoes.slice(0, 1))).size;
  const traces = t.execucoes.length;
  return (
    <li data-testid="tarefa-cartao" className="tarefa-cartao">
      <a data-testid="tarefa-link" className="tarefa-link" href={`/tarefas/${t.numero}`}>
        <span data-testid="tarefa-titulo" className="tarefa-titulo">{t.titulo}</span>
        <span className="tarefa-linha">
          <span data-testid="tarefa-estado" className="tarefa-estado" data-cor={p.cor}>
            <span aria-hidden="true">{p.simbolo} </span>
            {p.rotulo}
          </span>
          <span data-testid="tarefa-meta" className="muted">{meta}</span>
        </span>
      </a>
      {(traces > 0 || custo) && (
        <div data-testid="tarefa-numeros" className="tarefa-numeros">
          {execucoes > 0 && <a href={`/execucoes?tarefa=${t.numero}`}>{plural(execucoes, "execução", "execuções")}</a>}
          {traces > 0 && <a href={`/traces?tarefa=${t.numero}`}>{plural(traces, "trace", "traces")}</a>}
          {custo && <span>{custo}</span>}
        </div>
      )}
    </li>
  );
}

/** Aba Tarefas: cartões curtos por situação (ou mais recentes), filtros de estado, bot e período, 10 à vista. */
export function Tarefas() {
  // na lista de uma factory (?factory=), o pedido e o contador são só das tarefas dela
  const { alvo } = useCaminho();
  const factory = alvo?.startsWith("factory=") ? alvo.slice("factory=".length) : null;
  const { data, falhou, tentar } = useBusca<{ tarefas: TarefaComTotais[] }>(factory ? `/api/tarefas?${new URLSearchParams({ factory })}` : "/api/tarefas");
  const [estado, setEstado] = useState("");
  const [bot, setBot] = useState("");
  const [periodo, setPeriodo] = useState<"" | Periodo>("");
  const [ordem, setOrdem] = useState<Ordem>("situacao");
  // Infinity = "Tudo"; o número é o que aparece agora
  const [limite, setLimite] = useState<number>(PAGINA);
  const tarefas = data?.tarefas ?? [];
  const bots = [...new Set(tarefas.map((t) => t.bot))].sort();
  const filtrando = estado !== "" || bot !== "" || periodo !== "";
  const agora = Date.now();
  const alcance = periodo ? periodRange(periodo, new Date(agora)) : null;
  // a ordem escolhida vale antes do filtro; o filtro só tira linhas
  const visiveis = ordena(tarefas, ordem).filter(
    (t) =>
      (!estado || t.estado === estado) &&
      (!bot || t.bot === bot) &&
      (!alcance || cruza(intervalos(t, agora), alcance.from.getTime(), alcance.to.getTime())),
  );
  const mostradas = visiveis.slice(0, limite);
  const quantas = opcoes(visiveis.length);
  const contador = data ? `${filtrando ? `${visiveis.length} de ` : ""}${plural(tarefas.length, "tarefa", "tarefas")}${factory ? " desta factory" : ""}` : "";
  const limpar = () => {
    setEstado("");
    setBot("");
    setPeriodo("");
    setLimite(PAGINA);
  };

  const conteudo = !data ? (
    falhou ? (
      <Estado tipo="erro" acao={{ rotulo: "Tentar de novo", onClick: tentar }} />
    ) : (
      <Estado tipo="carregando" linhas={6} />
    )
  ) : tarefas.length === 0 ? (
    <Estado tipo="vazio" texto={factory ? "Nenhuma tarefa desta factory ainda." : "Nenhuma tarefa registrada ainda."} />
  ) : visiveis.length === 0 ? (
    <Estado tipo="vazio" texto="Nenhuma tarefa neste filtro" acao={{ rotulo: "Limpar filtros", onClick: limpar }} />
  ) : (
    <>
      <ul className="tarefa-cartoes">
        {mostradas.map((t) => (
          <Cartao key={t.numero} tarefa={t} agora={agora} />
        ))}
      </ul>
      {quantas.length > 0 && (
        <div role="group" aria-label="Quantas tarefas mostrar" data-testid="tarefa-quantas" className="tarefa-quantas">
          {quantas.map((n) => {
            const tudo = n === visiveis.length;
            return (
              <button key={n} type="button" aria-pressed={tudo ? limite >= n : limite === n} onClick={() => setLimite(tudo ? Infinity : n)}>
                {tudo ? `Tudo (${n})` : String(n)}
              </button>
            );
          })}
        </div>
      )}
    </>
  );

  return (
    <>
      <div className="card tarefa-filtros" data-testid="tarefa-filtros">
        <RecorteDaLista />
        <span className="tarefa-campo">
          <label htmlFor="filtro-estado">Estado</label>
          <select
            id="filtro-estado"
            value={estado}
            onChange={(e) => {
              setEstado(e.target.value);
              setLimite(PAGINA);
            }}
          >
            <option value="">Todos os estados</option>
            {Object.entries(ESTADOS).map(([valor, r]) => (
              <option key={valor} value={valor}>
                {r.rotulo}
              </option>
            ))}
          </select>
        </span>
        <span className="tarefa-campo">
          <label htmlFor="filtro-bot">Bot</label>
          <select
            id="filtro-bot"
            value={bot}
            onChange={(e) => {
              setBot(e.target.value);
              setLimite(PAGINA);
            }}
          >
            <option value="">Todos os bots</option>
            {bots.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </span>
        <span className="tarefa-campo">
          <label htmlFor="filtro-periodo">Período</label>
          <select
            id="filtro-periodo"
            value={periodo}
            onChange={(e) => {
              setPeriodo(e.target.value as "" | Periodo);
              setLimite(PAGINA);
            }}
          >
            <option value="">Todos os períodos</option>
            {PERIODOS.map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {rotulo}
              </option>
            ))}
          </select>
        </span>
        <span className="tarefa-campo">
          <label htmlFor="filtro-ordem">Ordem</label>
          <select id="filtro-ordem" value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)}>
            <option value="situacao">Por situação</option>
            <option value="recentes">Mais recentes</option>
          </select>
        </span>
        <span className="muted tarefa-count" data-testid="tarefa-count">
          {contador}
        </span>
      </div>
      <div data-testid="tarefa-lista">{conteudo}</div>
    </>
  );
}
