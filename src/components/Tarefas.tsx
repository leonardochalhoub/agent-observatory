"use client";
import { useState } from "react";
import type { TarefaComTotais } from "@/server/tarefas";
import { formatDateTime, periodRange } from "@/lib/period";
import { Estado } from "./Estado";
import { useBusca } from "./data";
import { duration, int, NO_DATA, usd } from "./format";

const PAGINA = 30;
const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;

// o estado sai sempre em texto (nunca só cor); o símbolo é decorativo
type Rotulo = { simbolo: string; rotulo: string };
const ESTADOS: Record<string, Rotulo> = {
  done: { simbolo: "✓", rotulo: "Concluída" },
  in_progress: { simbolo: "…", rotulo: "Em andamento" },
  needs_you: { simbolo: "!", rotulo: "Precisa de você" },
  waiting: { simbolo: "⏸", rotulo: "Aguardando" },
  planned: { simbolo: "○", rotulo: "Planejada" },
  canceled: { simbolo: "✕", rotulo: "Cancelada" },
};

type Periodo = "dia" | "semana" | "mes" | "6meses";
const PERIODOS: [Periodo, string][] = [
  ["dia", "Dia"],
  ["semana", "Semana"],
  ["mes", "Mês"],
  ["6meses", "6 meses"],
];

/** Tokens abreviados pt-BR com 3 algarismos: "32,1 mi", "850 mil". */
const compacto = (n: number) => n.toLocaleString("pt-BR", { notation: "compact", maximumSignificantDigits: 3 });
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
  if (!ivs.length) return NO_DATA;
  const de = dia(Math.min(...ivs.map(([a]) => a)));
  const ate = dia(Math.max(...ivs.map(([, b]) => b)));
  return de === ate ? de : `${de} a ${ate}`;
}

/** A tarefa entra no período se algum intervalo cruza [de, ate). */
const cruza = (ivs: [number, number][], de: number, ate: number) => ivs.some(([a, b]) => a < ate && b >= de);

function Cartao({ tarefa: t, agora }: { tarefa: TarefaComTotais; agora: number }) {
  const rotulo: Rotulo | undefined = t.estado ? ESTADOS[t.estado] : undefined;
  const resumo = t.resumo?.trim() ? t.resumo : null;
  const tokens = t.total.tokens.total;
  return (
    <li data-testid="tarefa-cartao" className="tarefa-cartao">
      <a data-testid="tarefa-link" className="tarefa-link" href={`/tarefas/${t.numero}`}>
        <span data-testid="tarefa-titulo" className="tarefa-titulo" title={t.titulo}>{t.titulo}</span>
        <span data-testid="tarefa-estado" className="tarefa-estado">
          {rotulo ? (
            <>
              <span aria-hidden="true">{rotulo.simbolo} </span>
              {rotulo.rotulo}
            </>
          ) : (
            t.estado ?? NO_DATA
          )}
        </span>
        <span data-testid="tarefa-resumo" className={resumo ? "tarefa-resumo" : "tarefa-resumo muted"}>
          {resumo ?? "Sem resumo"}
        </span>
        <span data-testid="tarefa-meta" className="muted">
          {`${t.bot} · ${periodoDe(intervalos(t, agora))} · ${plural(t.execucoes.length, "execução", "execuções")}`}
        </span>
        <span data-testid="tarefa-numeros" className="tarefa-numeros">
          <span>{usd(t.total.nanoUsd, t.total.missing)}</span>
          <span title={int(tokens)}>{tokens === null ? NO_DATA : `${compacto(tokens)} tokens`}</span>
          <span>{duration(t.total.durationMs)}</span>
        </span>
      </a>
    </li>
  );
}

/** Aba Tarefas: um cartão por pedido do dono, filtros de estado, bot e período, 30 à vista. */
export function Tarefas() {
  const { data, falhou, tentar } = useBusca<{ tarefas: TarefaComTotais[] }>("/api/tarefas");
  const [estado, setEstado] = useState("");
  const [bot, setBot] = useState("");
  const [periodo, setPeriodo] = useState<"" | Periodo>("");
  const [limite, setLimite] = useState(PAGINA);
  const tarefas = data?.tarefas ?? [];
  const bots = [...new Set(tarefas.map((t) => t.bot))].sort();
  const filtrando = estado !== "" || bot !== "" || periodo !== "";
  const agora = Date.now();
  const alcance = periodo ? periodRange(periodo, new Date(agora)) : null;
  // a ordem é a da API (a mais nova primeiro); o filtro não reordena
  const visiveis = tarefas.filter(
    (t) =>
      (!estado || t.estado === estado) &&
      (!bot || t.bot === bot) &&
      (!alcance || cruza(intervalos(t, agora), alcance.from.getTime(), alcance.to.getTime())),
  );
  const mostradas = visiveis.slice(0, limite);
  const restam = visiveis.length - mostradas.length;
  const contador = data ? `${filtrando ? `${visiveis.length} de ` : ""}${plural(tarefas.length, "tarefa", "tarefas")}` : "";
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
    <Estado tipo="vazio" texto="Nenhuma tarefa registrada ainda." />
  ) : visiveis.length === 0 ? (
    <Estado tipo="vazio" texto="Nenhuma tarefa neste filtro" acao={{ rotulo: "Limpar filtros", onClick: limpar }} />
  ) : (
    <>
      <ul className="tarefa-cartoes">
        {mostradas.map((t) => (
          <Cartao key={t.numero} tarefa={t} agora={agora} />
        ))}
      </ul>
      {restam > 0 && (
        <button type="button" data-testid="tarefa-mais" onClick={() => setLimite(limite + PAGINA)}>
          Mostrar mais {restam}
        </button>
      )}
    </>
  );

  return (
    <>
      <div className="card tarefa-filtros" data-testid="tarefa-filtros">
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
        <span className="muted" data-testid="tarefa-count">
          {contador}
        </span>
      </div>
      <div data-testid="tarefa-lista">{conteudo}</div>
    </>
  );
}
