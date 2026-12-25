"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { TarefaComTotais } from "@/server/tarefas";
import type { Metric } from "@/server/metrics";
import { datas, t, traduz, type Chave } from "@/lib/idioma";
import { formatDateTime, lePeriodo, periodRange, type Periodo } from "@/lib/period";
import { cruza, intervalos, opcoes, ordena, PAGINA, semExecucao, type Ordem } from "@/lib/tarefas-lista";
import { Estado } from "./Estado";
import { useCaminho, type Numeros } from "./Caminho";
import { enderecoDaFactory, useFactory } from "./FactoryNoTopo";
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

/** A tarefa como a rota a entrega: com a factory (o id; `sem-factory` para as sem factory). */
type Linha = TarefaComTotais & { factory: string };

/** O texto de um número da lista. Função de módulo: a faixa a recebe e não muda a cada render. */
const escreve = (n: number) => contagem(n, "{n} tarefa", "{n} tarefas");

/** Os filtros de estado, bot, período e revisão (o da factory fica de fora). */
type Filtro = { estado: string; bot: string; soRevisao: boolean; alcance: ReturnType<typeof periodRange> | null; agora: number };
function passaFiltros(t: Linha, f: Filtro): boolean {
  return (!f.soRevisao || Boolean(t.revisao)) && (!f.estado || t.estado === f.estado) && (!f.bot || t.bot === f.bot) && (!f.alcance || cruza(intervalos(t, f.agora), f.alcance.from.getTime(), f.alcance.to.getTime()));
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
  const { mostraTitulo, mostraNumeros, fabricas } = useCaminho();
  // a factory escolhida na faixa (o id): a lista filtra no navegador, sem pedido novo
  const factory = useFactory();
  // a lista se atualiza sozinha, no máximo a cada 30 s (o aviso chega pelo `useLiveCalmo`)
  const aoVivo = useLiveCalmo(30_000);
  const { data, falhou, tentar, certo } = useBusca<{ tarefas: Linha[] }>("/api/tarefas", aoVivo);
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
  // a factory vem primeiro: o filtro só tira linhas, e a ordem escolhida vale antes dele
  const visiveis = ordena(tarefas, ordem).filter((t) => (!factory || t.factory === factory) && passaFiltros(t, { estado, bot, soRevisao, alcance, agora }));
  const mostradas = visiveis.slice(0, limite);
  const quantas = opcoes(visiveis.length);
  // o total da factory escolhida (ou de todas): o contador com filtro diz "de quantas"
  const n = tarefas.filter((t) => !factory || t.factory === factory).length;
  const contador = !data
    ? ""
    : filtrando
      ? t(n === 1 ? "{n} de {total} tarefa" : "{n} de {total} tarefas", { n: int(visiveis.length), total: int(n) })
      : contagem(n, "{n} tarefa", "{n} tarefas");
  // a conta de cada linha da faixa: os filtros sem o da factory (a aba mostra a que a pessoa escolheu)
  const numeros = useMemo<Numeros>(() => {
    if (!data) return null;
    const momento = Date.now();
    const periodoDeAgora = periodo ? periodRange(periodo, new Date(momento)) : null;
    const porId: Record<string, number> = {};
    let total = 0;
    for (const t of data.tarefas) {
      if (!passaFiltros(t, { estado, bot, soRevisao, alcance: periodoDeAgora, agora: momento })) continue;
      total += 1;
      porId[t.factory] = (porId[t.factory] ?? 0) + 1;
    }
    return { texto: escreve, total, porId };
  }, [data, estado, bot, periodo, soRevisao]);
  // o título da aba vai para a faixa; a conta vai para as linhas dela (sem data, nenhuma linha tem número)
  useEffect(() => {
    mostraTitulo("Tarefas");
    return () => mostraTitulo(null);
  }, [mostraTitulo]);
  useEffect(() => {
    mostraNumeros(numeros);
    return () => mostraNumeros(null);
  }, [numeros, mostraNumeros]);
  // ao trocar de factory, a lista volta a dez à vista
  useEffect(() => {
    setLimite(PAGINA);
  }, [factory]);
  const nomeDaFactory = factory === null ? "" : (fabricas?.find((f) => f.id === factory)?.nome ?? factory).replace(/^Factory /, "");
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
  ) : tarefas.length === 0 && factory === null ? (
    <Estado tipo="vazio" texto={t("Nenhuma tarefa registrada ainda.")} />
  ) : visiveis.length === 0 ? (
    factory !== null && !filtrando ? (
      // a factory sem tarefa: diz o nome e leva de volta a todas (o período fica no endereço)
      <Estado
        tipo="vazio"
        texto={t("A factory «{nome}» ainda não tem tarefas.", { nome: nomeDaFactory })}
        acao={{ rotulo: t("Todas as factories"), onClick: () => window.history.pushState(null, "", `/tarefas${enderecoDaFactory(window.location.search, null)}`) }}
      />
    ) : (
      <Estado tipo="vazio" texto={t("Nenhuma tarefa neste filtro")} acao={{ rotulo: t("Limpar filtros"), onClick: limpar }} />
    )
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
      <CabecaDaLista titulo="Tarefas" dados={certo} naFaixa />
      <div className="card tarefa-filtros" data-testid="tarefa-filtros">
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
