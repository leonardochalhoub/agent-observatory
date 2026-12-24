"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import type { TarefaComTotais } from "@/server/tarefas";
import type { Metric } from "@/server/metrics";
import { datas, t, traduz, type Chave } from "@/lib/idioma";
import { formatDateTime, lePeriodo, periodRange, type Periodo } from "@/lib/period";
import { cruza, intervalos, opcoes, ordena, PAGINA, semExecucao, type Ordem } from "@/lib/tarefas-lista";
import { Estado } from "./Estado";
import { RecorteDaLista, useCaminho } from "./Caminho";
import { CabecaDaLista } from "./CabecaDaLista";
import { contagem, duration, int, usd } from "./format";
import { useBusca, useLiveCalmo } from "./data";
import { useIdioma } from "./Idioma";
import { TAG } from "./revisao";
import "./tarefas.css";

// o estado do filtro (rótulos da lista de opções): as palavras do quadro
type Rotulo = { simbolo: string; rotulo: Chave };
const ESTADOS: Record<string, Rotulo> = {
  done: { simbolo: "✓", rotulo: "Concluída" },
  in_progress: { simbolo: "…", rotulo: "Em andamento" },
  needs_you: { simbolo: "!", rotulo: "Esperando você" },
  waiting: { simbolo: "⏸", rotulo: "Esperando" },
  planned: { simbolo: "○", rotulo: "Planejada" },
  canceled: { simbolo: "✕", rotulo: "Cancelada" },
};

// a pílula do cartão: o símbolo é decorativo; o texto e a cor (`data-cor`) dizem o mesmo, sem depender só da cor
const PILULA: Record<string, { simbolo: string; rotulo: Chave; cor: string }> = {
  planned: { simbolo: "◌", rotulo: "Planejada", cor: "criado" },
  in_progress: { simbolo: "●", rotulo: "Em andamento", cor: "andamento" },
  needs_you: { simbolo: "◐", rotulo: "Esperando você", cor: "esperando" },
  waiting: { simbolo: "◐", rotulo: "Esperando", cor: "esperando" },
  done: { simbolo: "✓", rotulo: "Concluída", cor: "concluido" },
  canceled: { simbolo: "–", rotulo: "Cancelada", cor: "sem-resultado" },
};
const DESCONHECIDO = { simbolo: "?", rotulo: "Estado desconhecido" as Chave, cor: "sem-sinal" };
const pilula = (estado: string | null) => (estado !== null && Object.hasOwn(PILULA, estado) ? PILULA[estado]! : DESCONHECIDO);

const PERIODOS: [Periodo, Chave][] = [
  ["dia", "Dia"],
  ["semana", "Semana"],
  ["mes", "Mês"],
  ["6meses", "6 meses"],
];

const dia = (ms: number) => formatDateTime(new Date(ms)).slice(0, 10);

/** Período do cartão: "21/12/2026", ou "20/12/2026 a 21/12/2026" quando cruza dias (na ordem do idioma). */
function periodoDe(ivs: [number, number][]): string {
  if (!ivs.length) return t("sem data registrada");
  const de = dia(Math.min(...ivs.map(([a]) => a)));
  const ate = dia(Math.max(...ivs.map(([, b]) => b)));
  return de === ate ? datas(de) : t("{de} a {ate}", { de: datas(de), ate: datas(ate) });
}

/** Custo só quando houve chamadas: sem preço, diz por quê. Sem chamada, nada (nunca "US$ 0,00"). */
function custoDe(total: Metric): string | null {
  if (total.calls === 0) return null;
  return total.nanoUsd === null ? t("custo não calculado: falta o preço deste modelo") : usd(total.nanoUsd, total.missing);
}

function Cartao({ tarefa, agora }: { tarefa: TarefaComTotais; agora: number }) {
  const p = pilula(tarefa.estado);
  const n = tarefa.execucoes.length;
  // sem execução, o tempo dá lugar ao que dizer ("Na fila"); com execução e sem tempo medido, diz que não foi medido
  const semRodada = semExecucao(tarefa.estado);
  const tempo = n === 0 ? (semRodada === null ? null : traduz(semRodada)) : tarefa.total.durationMs === null ? t("tempo não medido") : tarefa.total.durationMs > 0 ? duration(tarefa.total.durationMs) : null;
  const meta = [tarefa.bot, periodoDe(intervalos(tarefa, agora)), tempo].filter(Boolean).join(" · ");
  const custo = custoDe(tarefa.total);
  // execuções são os supervisores (o primeiro de cada despacho), sem repetir; traces são todos
  const execucoes = new Set(tarefa.despachos.flatMap((d) => d.execucoes.slice(0, 1))).size;
  const traces = tarefa.execucoes.length;
  return (
    <li data-testid="tarefa-cartao" className="tarefa-cartao">
      <a data-testid="tarefa-link" className="tarefa-link" href={`/tarefas/${tarefa.numero}`}>
        <span data-testid="tarefa-titulo" className="tarefa-titulo">{tarefa.titulo}</span>
        <span className="tarefa-linha">
          <span data-testid="tarefa-estado" className="tarefa-estado" data-cor={p.cor}>
            <span aria-hidden="true">{p.simbolo} </span>
            {t(p.rotulo)}
          </span>
          {tarefa.revisao && (
            <span data-testid="tag-revisao" className="tarefa-estado" data-cor="sem-resultado">
              {t("Revisão")}
            </span>
          )}
          <span data-testid="tarefa-meta" className="muted">{meta}</span>
        </span>
      </a>
      {(traces > 0 || custo) && (
        <div data-testid="tarefa-numeros" className="tarefa-numeros">
          {execucoes > 0 && <a href={`/execucoes?tarefa=${tarefa.numero}`}>{contagem(execucoes, "{n} execução", "{n} execuções")}</a>}
          {traces > 0 && <a href={`/traces?tarefa=${tarefa.numero}`}>{contagem(traces, "{n} trace", "{n} traces")}</a>}
          {custo && <span>{custo}</span>}
        </div>
      )}
    </li>
  );
}

/** Aba Tarefas: cartões curtos por situação (ou mais recentes), filtros de estado, bot e período, 10 à vista. */
export function Tarefas() {
  useIdioma();
  // na lista de uma factory (?factory=), o pedido e o contador são só das tarefas dela
  const { alvo } = useCaminho();
  const factory = alvo?.startsWith("factory=") ? alvo.slice("factory=".length) : null;
  // a lista se atualiza sozinha, no máximo a cada 30 s (o aviso chega pelo `useLiveCalmo`)
  const aoVivo = useLiveCalmo(30_000);
  const { data, falhou, tentar, certo } = useBusca<{ tarefas: TarefaComTotais[] }>(factory ? `/api/tarefas?${new URLSearchParams({ factory })}` : "/api/tarefas", aoVivo);
  const [estado, setEstado] = useState("");
  const [bot, setBot] = useState("");
  // o período vem do atalho da factory (?periodo=); sem ele, a lista sem filtro de período
  const urlAtual = useSearchParams();
  const [periodo, setPeriodo] = useState<"" | Periodo>(() => lePeriodo(urlAtual.get("periodo")) ?? "");
  const [ordem, setOrdem] = useState<Ordem>("situacao");
  // o pé da coluna do quadro leva a ?tag=revisao
  const [soRevisao, setSoRevisao] = useState(() => urlAtual.get("tag") === TAG);
  // Infinity = "Tudo"; o número é o que aparece agora
  const [limite, setLimite] = useState<number>(PAGINA);
  const tarefas = data?.tarefas ?? [];
  const bots = [...new Set(tarefas.map((t) => t.bot))].sort();
  const filtrando = estado !== "" || bot !== "" || periodo !== "" || soRevisao;
  const agora = Date.now();
  const alcance = periodo ? periodRange(periodo, new Date(agora)) : null;
  // a ordem escolhida vale antes do filtro; o filtro só tira linhas
  const visiveis = ordena(tarefas, ordem).filter(
    (t) =>
      (!soRevisao || Boolean(t.revisao)) &&
      (!estado || t.estado === estado) &&
      (!bot || t.bot === bot) &&
      (!alcance || cruza(intervalos(t, agora), alcance.from.getTime(), alcance.to.getTime())),
  );
  const mostradas = visiveis.slice(0, limite);
  const quantas = opcoes(visiveis.length);
  const n = tarefas.length;
  const contador = !data
    ? ""
    : factory !== null
      ? contagem(n, "{n} tarefa desta factory", "{n} tarefas desta factory")
      : filtrando
        ? t(n === 1 ? "{n} de {total} tarefa" : "{n} de {total} tarefas", { n: int(visiveis.length), total: int(n) })
        : contagem(n, "{n} tarefa", "{n} tarefas");
  const limpar = () => {
    setEstado("");
    setBot("");
    setPeriodo("");
    setSoRevisao(false);
    setLimite(PAGINA);
  };

  const conteudo = !data ? (
    falhou ? (
      <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} />
    ) : (
      <Estado tipo="carregando" linhas={6} />
    )
  ) : tarefas.length === 0 ? (
    <Estado tipo="vazio" texto={factory ? t("Nenhuma tarefa desta factory ainda.") : t("Nenhuma tarefa registrada ainda.")} />
  ) : visiveis.length === 0 ? (
    <Estado tipo="vazio" texto={t("Nenhuma tarefa neste filtro")} acao={{ rotulo: t("Limpar filtros"), onClick: limpar }} />
  ) : (
    <>
      <ul className="tarefa-cartoes">
        {mostradas.map((tarefa) => (
          <Cartao key={tarefa.numero} tarefa={tarefa} agora={agora} />
        ))}
      </ul>
      {quantas.length > 0 && (
        <div role="group" aria-label={t("Quantas tarefas mostrar")} data-testid="tarefa-quantas" className="tarefa-quantas">
          {quantas.map((q) => {
            const tudo = q === visiveis.length;
            return (
              <button key={q} type="button" aria-pressed={tudo ? limite >= q : limite === q} onClick={() => setLimite(tudo ? Infinity : q)}>
                {tudo ? t("Tudo ({n})", { n: int(q) }) : String(q)}
              </button>
            );
          })}
        </div>
      )}
    </>
  );

  return (
    <>
      <CabecaDaLista titulo="Tarefas" dados={certo} />
      <div className="card tarefa-filtros" data-testid="tarefa-filtros">
        <RecorteDaLista />
        <span className="tarefa-campo">
          <label htmlFor="filtro-estado">{t("Estado")}</label>
          <select
            id="filtro-estado"
            value={estado}
            onChange={(e) => {
              setEstado(e.target.value);
              setLimite(PAGINA);
            }}
          >
            <option value="">{t("Todos os estados")}</option>
            {Object.entries(ESTADOS).map(([valor, r]) => (
              <option key={valor} value={valor}>
                {t(r.rotulo)}
              </option>
            ))}
          </select>
        </span>
        <span className="tarefa-campo">
          <label htmlFor="filtro-bot">{t("Bot")}</label>
          <select
            id="filtro-bot"
            value={bot}
            onChange={(e) => {
              setBot(e.target.value);
              setLimite(PAGINA);
            }}
          >
            <option value="">{t("Todos os bots")}</option>
            {bots.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </span>
        <span className="tarefa-campo">
          <label htmlFor="filtro-periodo">{t("Período")}</label>
          <select
            id="filtro-periodo"
            value={periodo}
            onChange={(e) => {
              setPeriodo(e.target.value as "" | Periodo);
              setLimite(PAGINA);
            }}
          >
            <option value="">{t("Todos os períodos")}</option>
            {PERIODOS.map(([valor, rotulo]) => (
              <option key={valor} value={valor}>
                {t(rotulo)}
              </option>
            ))}
          </select>
        </span>
        <span className="tarefa-campo">
          <label htmlFor="filtro-ordem">{t("Ordem")}</label>
          <select id="filtro-ordem" value={ordem} onChange={(e) => setOrdem(e.target.value as Ordem)}>
            <option value="situacao">{t("Por situação")}</option>
            <option value="recentes">{t("Mais recentes")}</option>
          </select>
        </span>
        {/* o filtro que veio pelo endereço precisa de saída à vista */}
        {soRevisao && (
          <button type="button" onClick={limpar}>
            {t("Limpar filtros")}
          </button>
        )}
        <span className="muted tarefa-count" data-testid="tarefa-count">
          {contador}
        </span>
      </div>
      <div data-testid="tarefa-lista">{conteudo}</div>
    </>
  );
}
