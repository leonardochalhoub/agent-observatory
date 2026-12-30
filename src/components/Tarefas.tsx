"use client";
import { useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import type { TarefaComTotais } from "@/server/tarefas";
import type { Metric } from "@/server/metrics";
import { t, traduz, type Chave } from "@/lib/idioma";
import { cruza, intervalos, opcoes, ordena, PAGINA, semExecucao, type Ordem } from "@/lib/tarefas-lista";
import { Estado } from "./Estado";
import { useCaminho, type Numeros } from "./Caminho";
import { enderecoDaFactory, enderecoDoPeriodo, periodoDaFaixa, useFactory, usePeriodo } from "./FactoryNoTopo";
import { CabecaDaLista } from "./CabecaDaLista";
import { contagem, dataDoPasso, duration, int, usd } from "./format";
import { useBusca, useLiveCalmo } from "./data";
import { useIdioma } from "./Idioma";
import { TAG } from "./revisao";
import { Sigla, useSiglas } from "./Sigla";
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
/** Símbolo, rótulo e cor do estado; fora da lista, "Estado desconhecido". */
const pilula = (estado: string | null) => (estado !== null && Object.hasOwn(PILULA, estado) ? PILULA[estado]! : DESCONHECIDO);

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
type Filtro = { estado: string; bot: string; soRevisao: boolean; alcance: ReturnType<typeof periodoDaFaixa>; agora: number };
/** Diz se a tarefa passa nos filtros de estado, bot, revisão e período. */
function passaFiltros(t: Linha, f: Filtro): boolean {
  return (!f.soRevisao || Boolean(t.revisao)) && (!f.estado || t.estado === f.estado) && (!f.bot || t.bot === f.bot) && cruza(intervalos(t, f.agora), f.alcance.from.getTime(), f.alcance.to.getTime());
}

/** Uma data de passo em duas linhas: o dia em cima e a hora embaixo ("23/12" e "14:07"). O espaço entre elas fica no texto; o traço "–" fica sozinho. */
function DiaEHora({ texto }: { texto: string }) {
  const corte = texto.lastIndexOf(" ");
  if (corte < 0) return <span className="d-dia">{texto}</span>;
  return (
    <>
      <span className="d-dia">{texto.slice(0, corte)}</span>{" "}
      <span className="d-hora">{texto.slice(corte + 1)}</span>
    </>
  );
}

/** Cartão de uma tarefa: estado, tempo, custo e datas; sem medida, diz isso. */
function Cartao({ tarefa, agora, chave }: { tarefa: TarefaComTotais; agora: number; chave: string | undefined }) {
  const p = pilula(tarefa.estado);
  const n = tarefa.execucoes.length;
  // sem execução, o tempo dá lugar ao que dizer ("Na fila"); com execução e sem tempo medido, diz que não foi medido
  const semRodada = semExecucao(tarefa.estado);
  const tempo = n === 0 ? (semRodada === null ? null : traduz(semRodada)) : tarefa.total.durationMs === null ? t("tempo não medido") : tarefa.total.durationMs > 0 ? duration(tarefa.total.durationMs) : null;
  // o período saiu da linha: ficam as três datas dos passos (folha datas-dos-passos, B-12)
  const meta = [tarefa.bot, tempo].filter(Boolean).join(" · ");
  const pedida = dataDoPasso(tarefa.marcos.pedida, "pedida", agora);
  const comecou = dataDoPasso(tarefa.marcos.comecou, "comecou", agora);
  const concluida = dataDoPasso(tarefa.marcos.concluida, "concluida", agora);
  const custo = custoDe(tarefa.total);
  // execuções são os supervisores (o primeiro de cada despacho), sem repetir; traces são todos
  const execucoes = new Set(tarefa.despachos.flatMap((d) => d.execucoes.slice(0, 1))).size;
  const traces = tarefa.execucoes.length;
  return (
    <li data-testid="tarefa-cartao" className="tarefa-cartao">
      <a data-testid="tarefa-link" className="tarefa-link" href={`/tarefas/${tarefa.numero}`}>
        <Sigla numero={tarefa.numero} chave={chave} />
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
        <span className="tarefa-datas">
          <span data-testid="tarefa-pedida" aria-label={pedida.rotulo} title={pedida.dica}><DiaEHora texto={pedida.texto} /></span>
          <span data-testid="tarefa-comecou" aria-label={comecou.rotulo} title={comecou.dica}><DiaEHora texto={comecou.texto} /></span>
          <span data-testid="tarefa-concluida" aria-label={concluida.rotulo} title={concluida.dica}><DiaEHora texto={concluida.texto} /></span>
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
  const siglas = useSiglas();
  const { mostraTitulo, mostraNumeros, fabricas } = useCaminho();
  // a factory escolhida na faixa (o id): a lista filtra no navegador, sem pedido novo
  const factory = useFactory();
  // a lista se atualiza sozinha, no máximo a cada 30 s (o aviso chega pelo `useLiveCalmo`)
  const aoVivo = useLiveCalmo(30_000);
  const { data, falhou, tentar, certo } = useBusca<{ tarefas: Linha[] }>("/api/tarefas", aoVivo);
  const [estado, setEstado] = useState("");
  const [bot, setBot] = useState("");
  // o período é o do grupo da faixa (o endereço): Semana sem nada nele, e vale para as outras abas
  const { escolha } = usePeriodo();
  const urlAtual = useSearchParams();
  const [ordem, setOrdem] = useState<Ordem>("situacao");
  // o pé da coluna do quadro leva a ?tag=revisao
  const [soRevisao, setSoRevisao] = useState(() => urlAtual.get("tag") === TAG);
  // Infinity = "Tudo"; o número é o que aparece agora
  const [limite, setLimite] = useState<number>(PAGINA);
  const tarefas = data?.tarefas ?? [];
  const bots = [...new Set(tarefas.map((t) => t.bot))].sort();
  const agora = Date.now();
  // a lista só tem as tarefas com atividade no período da faixa (Semana por padrão)
  const alcance = periodoDaFaixa(escolha, new Date(agora));
  // a factory vem primeiro: o filtro só tira linhas, e a ordem escolhida vale antes dele
  const visiveis = ordena(tarefas, ordem).filter((t) => (!factory || t.factory === factory) && passaFiltros(t, { estado, bot, soRevisao, alcance, agora }));
  const mostradas = visiveis.slice(0, limite);
  const quantas = opcoes(visiveis.length);
  // o total da factory escolhida (ou de todas): o contador diz "de quantas", porque o período sempre filtra
  const n = tarefas.filter((t) => !factory || t.factory === factory).length;
  const contador = !data ? "" : n === 0 ? contagem(n, "{n} tarefa", "{n} tarefas") : t(n === 1 ? "{n} de {total} tarefa" : "{n} de {total} tarefas", { n: int(visiveis.length), total: int(n) });
  // a conta de cada linha da faixa: os filtros sem o da factory (a aba mostra a que a pessoa escolheu)
  const { p, de, ate } = escolha;
  const numeros = useMemo<Numeros>(() => {
    if (!data) return null;
    const momento = Date.now();
    const alcanceDeAgora = periodoDaFaixa({ p, f: "", t: null, de, ate }, new Date(momento));
    const porId: Record<string, number> = {};
    let total = 0;
    for (const t of data.tarefas) {
      if (!passaFiltros(t, { estado, bot, soRevisao, alcance: alcanceDeAgora, agora: momento })) continue;
      total += 1;
      porId[t.factory] = (porId[t.factory] ?? 0) + 1;
    }
    return { texto: escreve, total, porId };
  }, [data, estado, bot, soRevisao, p, de, ate]);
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
  // Limpar volta a Semana (sai do endereço) e tira os filtros de estado, bot e revisão
  /** Volta a Semana e tira os filtros de estado, bot e revisão. */
  const limpar = () => {
    setEstado("");
    setBot("");
    setSoRevisao(false);
    setLimite(PAGINA);
    window.history.replaceState(null, "", `${window.location.pathname}${enderecoDoPeriodo(window.location.search, "semana", null)}`);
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
    factory !== null && n === 0 ? (
      // a factory sem tarefa: diz o nome e leva de volta a todas (o período fica no endereço)
      <Estado
        tipo="vazio"
        texto={t("A factory «{nome}» ainda não tem tarefas.", { nome: nomeDaFactory })}
        acao={{ rotulo: t("Todas as factories"), onClick: /** Volta a faixa para todas as factories. */ () => window.history.pushState(null, "", `/tarefas${enderecoDaFactory(window.location.search, null)}`) }}
      />
    ) : (
      <Estado tipo="vazio" texto={t("Nenhuma tarefa neste filtro")} acao={{ rotulo: t("Limpar filtros"), onClick: limpar }} />
    )
  ) : (
    <>
      <ul className="tarefa-cartoes">
        {mostradas.map((tarefa) => (
          <Cartao key={tarefa.numero} tarefa={tarefa} agora={agora} chave={siglas[tarefa.numero]} />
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
