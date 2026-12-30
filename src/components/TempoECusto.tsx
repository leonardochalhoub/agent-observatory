"use client";
// FinOps: "Quanto leva e quanto custa". Os números vêm prontos do servidor; cada um abre a lista de onde saiu.
import { type MouseEvent, type ReactNode, type RefObject, useEffect, useRef, useState } from "react";
import type { BlocoTarefas, LinhaDoBloco, MedidaDoBloco } from "@/server/metrics";
import type { Medida } from "@/server/contas-tarefas";
import { type Chave, t } from "@/lib/idioma";
import { SEM_FABRICA } from "@/lib/operacoes";
import { contagem, dolar, duracaoTarefa, int, porcento } from "./format";
import { Estado } from "./Estado";
import { useImpressao } from "./RelatorioFinops";
import { Sigla, useSiglas, type Chaves } from "./Sigla";
import "./tempo-e-custo.css";

type Recorte = BlocoTarefas["atual"];
type Coluna = "tempo" | "custo";
/** O que um número abre: as listas do servidor que formam as linhas e as que só completam uma coluna. */
type Pedido = {
  titulo: string;
  como: string;
  medidas: MedidaDoBloco[];
  completa?: MedidaDoBloco[];
  colunas: Coluna[];
  execucoes?: boolean;
  factory?: string;
  /** o típico que o número mostra: a linha mais perto dele é marcada */
  tipico?: { coluna: Coluna; valor: number | null };
};

const POUCAS = 10;
const PAPEIS = [["SUPERVISOR", "supervisor"], ["WORKER", "worker"], ["SUB-WORKER", "sub-worker"]] as const;
const TIMEOUT_MS = 30_000;

const COMO_TEMPO: Chave = "Concluídas no período. Relógio em que algum agente trabalhou na tarefa; pausas até 10 min.";
const COMO_CUSTO: Chave = "Custo inteiro de cada tarefa concluída no período; estimativa em equivalente de API.";
const COMO_TOP: Chave = "Custo das mais caras ÷ custo de todas as tarefas concluídas.";
const DUAS: Chave = "Uma execução que serviu a duas tarefas conta nas duas.";
const COMO_EXEC: Chave = "Execuções cujo último registro caiu no período; pausas até 10 min.";
const COMO_ABERTAS: Chave = "Sem conclusão registrada. Vale hoje, em qualquer período.";
const COMO_SEM: Chave = "Concluídas sem prova de quando houve trabalho.";
const COMO_SOMA: Chave = "Gasto dentro do período: o das tarefas mais o de fora de tarefa, comparado com o total do FinOps.";

/** Nano-dólar em texto; sem número, "sem dado". */
const custo = (nano: number | null) => (nano === null ? t("sem dado") : dolar(nano / 1e9));
/** O número da linha na coluna pedida: minutos ou custo. */
const valorDe = (l: LinhaDoBloco, c: Coluna) => (c === "tempo" ? l.minutos : l.nanoUsd);
/** O nome da factory sem o prefixo "Factory"; o que não tem factory é "Sem factory". */
const nomeDe = (r: Recorte) => (r.factory === SEM_FABRICA ? t("Sem factory") : (r.nome ?? "").replace(/^Factory (?=.)/, ""));
/** A contagem de tarefas, no singular ou plural. */
const quantasTarefas = (n: number) => contagem(n, "{n} tarefa", "{n} tarefas");

/** Diz se a consulta de mídia vale e acompanha as mudanças. */
function useMidia(consulta: string) {
  const [vale, setVale] = useState(() => window.matchMedia(consulta).matches);
  useEffect(() => {
    const midia = window.matchMedia(consulta);
    /** Atualiza o estado com a consulta. */
    const muda = () => setVale(midia.matches);
    muda();
    midia.addEventListener("change", muda);
    return () => midia.removeEventListener("change", muda);
  }, [consulta]);
  return vale;
}

// ---------- a lista ----------

/** Pede as listas de tarefas e completa cada linha com a coluna que veio de outra lista. */
async function busca(pedido: Pedido, periodo: BlocoTarefas["periodo"], signal: AbortSignal): Promise<LinhaDoBloco[]> {
  /** Pede a lista de uma medida. */
  const uma = async (medida: MedidaDoBloco) => {
    const params = new URLSearchParams({ period: "intervalo", from: periodo.de, to: periodo.ate, medida, ...(pedido.factory ? { factory: pedido.factory } : {}) });
    const r = await fetch(`/api/finops/tarefas?${params}`, { signal });
    if (!r.ok) throw new Error(String(r.status));
    return ((await r.json()) as { linhas: LinhaDoBloco[] }).linhas;
  };
  const [principais, outras] = await Promise.all([Promise.all(pedido.medidas.map(uma)), Promise.all((pedido.completa ?? []).map(uma))]);
  // cada lista do servidor traz só o número dela: a outra coluna vem da lista que a tem, pela tarefa
  const extras = new Map<number, Partial<LinhaDoBloco>>();
  for (const l of outras.flat()) {
    if (l.tarefa === null) continue;
    const e = extras.get(l.tarefa) ?? {};
    if (l.minutos !== null) e.minutos = l.minutos;
    if (l.nanoUsd !== null) Object.assign(e, { nanoUsd: l.nanoUsd, parcial: l.parcial });
    extras.set(l.tarefa, e);
  }
  const linhas = principais.flat().map((l) => {
    const e = l.tarefa === null ? undefined : extras.get(l.tarefa);
    return e ? { ...l, minutos: l.minutos ?? e.minutos ?? null, nanoUsd: l.nanoUsd ?? e.nanoUsd ?? null, parcial: l.parcial || !!e.parcial } : l;
  });
  // duas listas juntas (as concluídas de uma factory): do maior tempo para o menor, sem registro por último
  return pedido.medidas.length > 1 ? linhas.sort((a, b) => (b.minutos ?? -1) - (a.minutos ?? -1)) : linhas;
}

/** O índice da linha mais perto do típico; sem típico, -1. */
function maisPerto(linhas: LinhaDoBloco[], tipico: Pedido["tipico"]) {
  if (!tipico || tipico.valor === null) return -1;
  let melhor = -1;
  let distancia = Infinity;
  linhas.forEach((l, i) => {
    const v = valorDe(l, tipico.coluna);
    if (v !== null && Math.abs(v - tipico.valor!) < distancia) [melhor, distancia] = [i, Math.abs(v - tipico.valor!)];
  });
  return melhor;
}

/** Total da coluna, dizendo quantas linhas estão sem dado; sem nenhuma com dado, "sem dado". */
function soma(linhas: LinhaDoBloco[], coluna: Coluna) {
  const com = linhas.flatMap((l) => valorDe(l, coluna) ?? []);
  if (!com.length) return t("sem dado");
  const total = com.reduce((a, b) => a + b, 0);
  const texto = coluna === "tempo" ? duracaoTarefa(total) : custo(total);
  const sem = linhas.length - com.length;
  return sem ? `${texto} ${t("({n} sem dado)", { n: int(sem) })}` : texto;
}

/** Tabela das tarefas ou execuções, com a típica marcada e o total no rodapé. */
function Linhas({ pedido, linhas, siglas }: { pedido: Pedido; linhas: LinhaDoBloco[]; siglas: Chaves }) {
  const marcada = maisPerto(linhas, pedido.tipico);
  /** O texto da célula, com "parcial" no custo incompleto. */
  const celula = (l: LinhaDoBloco, c: Coluna) => {
    if (c === "tempo") return duracaoTarefa(l.minutos);
    return l.parcial && l.nanoUsd !== null ? `${custo(l.nanoUsd)} (${t("parcial")})` : custo(l.nanoUsd);
  };
  return (
    <table>
      <thead>
        <tr>
          <th scope="col">{t(pedido.execucoes ? "Execução" : "Tarefa")}</th>
          {pedido.colunas.map((c) => (
            <th key={c} scope="col">{t(c === "tempo" ? "Tempo" : "Custo")}</th>
          ))}
        </tr>
      </thead>
      <tbody>
        {linhas.map((l, i) => (
          <tr key={`${l.tarefa}-${l.execucao}`} className={i === marcada ? "tipico" : undefined}>
            <th scope="row">
              {l.tarefa !== null && <Sigla numero={l.tarefa} chave={siglas[l.tarefa]} />}
              {l.titulo}
              {i === marcada && <span className="marca-tipico">{t("típico")}</span>}
            </th>
            {pedido.colunas.map((c) => (
              <td key={c}>{celula(l, c)}</td>
            ))}
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr>
          <th scope="row">{t("Total: {qtd}", { qtd: pedido.execucoes ? contagem(linhas.length, "{n} execução", "{n} execuções") : quantasTarefas(linhas.length) })}</th>
          {pedido.colunas.map((c) => (
            <td key={c}>{soma(linhas, c)}</td>
          ))}
        </tr>
      </tfoot>
    </table>
  );
}

/** Diálogo com a lista que está por trás de um número, com carregando, erro e prazo. */
function Lista({ dialogo, pedido, periodo, fecha }: { dialogo: RefObject<HTMLDialogElement | null>; pedido: Pedido | null; periodo: BlocoTarefas["periodo"] | undefined; fecha: () => void }) {
  const [carga, setCarga] = useState<{ pedido: Pedido; linhas?: LinhaDoBloco[] } | null>(null);
  const [tentativa, setTentativa] = useState(0);
  const siglas = useSiglas(pedido !== null);
  // o gesto começou fora da caixa? Arrastar de dentro para fora (selecionar texto) não fecha
  const comecouFora = useRef(false);
  useEffect(() => {
    if (!pedido || !periodo) return;
    setCarga(null);
    const controle = new AbortController();
    let fora = false;
    const limite = setTimeout(() => controle.abort(), TIMEOUT_MS);
    busca(pedido, periodo, controle.signal)
      .then((linhas) => !fora && setCarga({ pedido, linhas }))
      .catch(() => !fora && setCarga({ pedido }))
      .finally(() => clearTimeout(limite));
    return () => {
      fora = true;
      clearTimeout(limite);
      controle.abort();
    };
  }, [pedido, periodo, tentativa]);
  const atual = carga && carga.pedido === pedido ? carga : null;
  /** Diz se o clique caiu fora da caixa do diálogo. */
  const eFora = (e: MouseEvent<HTMLDialogElement>) => {
    if (e.target !== e.currentTarget) return false;
    const c = e.currentTarget.getBoundingClientRect();
    return e.clientX < c.left || e.clientX > c.right || e.clientY < c.top || e.clientY > c.bottom;
  };
  return (
    <dialog
      ref={dialogo}
      className="tq-lista"
      data-testid="tempo-lista"
      aria-labelledby="tempo-lista-titulo"
      onClose={fecha}
      onPointerDown={(e) => (comecouFora.current = eFora(e))}
      onClick={(e) => {
        if (!comecouFora.current || !eFora(e)) return;
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.close();
      }}
    >
      <div className="dlg-cab">
        <div>
          <h2 id="tempo-lista-titulo">{pedido?.titulo}</h2>
          <p>{pedido?.como}</p>
        </div>
        <button type="button" data-testid="tempo-fechar" onClick={() => dialogo.current?.close()}>
          {t("Fechar")}
        </button>
      </div>
      <div className="dlg-rola" tabIndex={0}>
        {pedido && !atual && <Estado tipo="carregando" />}
        {atual && !atual.linhas && <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: /** Pede a lista de novo. */ () => setTentativa((n) => n + 1) }} />}
        {atual?.linhas && <Linhas pedido={atual.pedido} linhas={atual.linhas} siglas={siglas} />}
      </div>
    </dialog>
  );
}

// ---------- os números ----------

type Abre = (pedido: Pedido) => void;

/** Um número que abre a lista; o nome falado diz de que número se trata. */
function Numero({ texto, sufixo, rotulo, classe, abre }: { texto: string; sufixo?: string; rotulo: string; classe: string; abre: () => void }) {
  return (
    <button type="button" className={`num ${classe}`} data-conta={classe === "conta" ? "" : undefined} aria-label={t("{nome}: {rotulo}", { nome: rotulo, rotulo: sufixo ? `${texto} ${sufixo}` : texto })} aria-haspopup="dialog" onClick={abre}>
      {texto}
      {/* a dica de clique: sai no papel */}
      {sufixo && <span className="ver-dica"> {sufixo}</span>}
    </button>
  );
}

/** O lugar do número quando não há dado. */
function SemDado() {
  return (
    <div className="val">
      <span className="grande">{t("sem dado")}</span>
    </div>
  );
}

/** Barra até onde ficam 9 em cada 10 e marca no típico; sem dado, vazia. */
function Trilha({ tipico, p90, max }: { tipico: number | null; p90: number | null; max: number | null }) {
  /** A posição do valor na barra, em porcentagem. */
  const onde = (v: number) => `${Math.min(100, (v / max!) * 100)}%`;
  return (
    <div className="trilha" aria-hidden="true">
      {tipico !== null && !!max && (
        <>
          {p90 !== null && <i style={{ width: onde(p90) }} />}
          <em style={{ left: onde(tipico) }} />
        </>
      )}
    </div>
  );
}

/** Frase de detalhe: cada trecho é indivisível e a quebra só acontece entre eles. */
const Detalhe = ({ trechos }: { trechos: ReactNode[] }) => (
  <div className="det">
    {trechos.map((x, i) => (
      <span key={i}>
        {i > 0 && " · "}
        <span className="tr">{x}</span>
      </span>
    ))}
  </div>
);

/** O título da medida e a pergunta que ela responde. */
const Nome = ({ titulo, pergunta }: { titulo: string; pergunta?: string }) => (
  <div className="nome">
    <b>{titulo}</b>
    {pergunta && <small>{pergunta}</small>}
  </div>
);

/** Uma medida de distribuição: o típico em número grande; 9 em cada 10, média e quantidade no detalhe. */
function Distribuicao(p: { classe: string; medida?: string; papel?: string; titulo: string; pergunta?: string; m: Medida | undefined; fmt: (v: number | null) => string; quantos: (n: number) => string; poucas: Chave; estreito: boolean; abre: () => void }) {
  const { m, fmt } = p;
  const tem = !!m && m.n > 0;
  const texto = tem ? p.quantos(m.n) : "";
  const quantidade = p.estreito ? <span data-conta="">{texto}</span> : <Numero classe="conta" texto={texto} rotulo={p.titulo} abre={p.abre} />;
  const poucas = tem && m.n < POUCAS;
  return (
    <li className={`linha ${p.classe}`} data-medida={p.medida} data-papel={p.papel}>
      <Nome titulo={p.titulo} pergunta={p.pergunta} />
      <Trilha tipico={tem && !poucas ? m.tipico : null} p90={m?.p90 ?? null} max={m?.p90 ?? null} />
      {tem ? (
        <div className="val">
          <Numero classe="grande" texto={fmt(m.tipico)} rotulo={p.titulo} abre={p.abre} />
        </div>
      ) : (
        <SemDado />
      )}
      {tem && <Detalhe trechos={poucas ? [t(p.poucas), quantidade] : [t("média {valor}", { valor: fmt(m.media) }), t("9 em cada 10 até {valor}", { valor: fmt(m.p90) }), quantidade]} />}
    </li>
  );
}

/** Tempo e custo de uma tarefa, concentração do gasto, duração por papel e tarefas abertas; o que falta aparece como "sem dado". */
function Medidas({ r, estreito, factory, abre }: { r: Recorte | undefined; estreito: boolean; factory?: string; abre: Abre }) {
  /** Abre a lista, no recorte de factory em uso. */
  const tarefas = (p: Omit<Pedido, "factory">) => abre({ ...p, factory });
  const nTop = r ? Math.min(POUCAS, r.custo.n) : 0;
  const tituloTop = nTop > 0 && nTop < POUCAS ? t("Gasto nas {n} mais caras", { n: nTop }) : t("Gasto nas dez mais caras");
  const top = r && r.top10.fracao !== null ? r.top10 : null;
  /** Abre as tarefas mais caras. */
  const abreTop = () => tarefas({ titulo: t("As tarefas mais caras"), como: `${t(COMO_TOP)} ${t(DUAS)}`, medidas: ["top10"], completa: ["tempo"], colunas: ["tempo", "custo"] });
  const ab = r?.abertas;
  const dias = ab && ab.n > 0 ? ab.maisAntigaDias : null;
  return (
    <ul>
      <Distribuicao classe="tempo" medida="tempo" titulo={t("Tempo de uma tarefa")} pergunta={t("Quanto leva?")} m={r?.tempo} fmt={duracaoTarefa} quantos={quantasTarefas} poucas="poucas tarefas" estreito={estreito}
        abre={() => tarefas({ titulo: t("Tempo de uma tarefa"), como: t(COMO_TEMPO), medidas: ["tempo"], completa: ["custo"], colunas: ["tempo", "custo"], tipico: { coluna: "tempo", valor: r!.tempo.tipico } })} />
      <Distribuicao classe="custo" medida="custo" titulo={t("Custo de uma tarefa")} pergunta={t("Quanto custa?")} m={r?.custo} fmt={custo} quantos={quantasTarefas} poucas="poucas tarefas" estreito={estreito}
        abre={() => tarefas({ titulo: t("Custo de uma tarefa"), como: t(COMO_CUSTO), medidas: ["custo"], completa: ["tempo"], colunas: ["tempo", "custo"], tipico: { coluna: "custo", valor: r!.custo.tipico } })} />
      <li className="linha custo" data-medida="top10">
        <Nome titulo={tituloTop} pergunta={t("O gasto se concentra?")} />
        <div className="trilha cheia" aria-hidden="true">{top && <i style={{ width: `${top.fracao! * 100}%` }} />}</div>
        {top ? (
          <div className="val">
            <Numero classe="grande" texto={porcento(top.fracao! * 100)} rotulo={tituloTop} abre={abreTop} />
          </div>
        ) : (
          <SemDado />
        )}
        {top && (
          <Detalhe trechos={[t("{a} de {b}", { a: custo(top.nano), b: custo(top.totalNano) }), estreito ? <span data-conta="">{quantasTarefas(nTop)}</span> : <Numero classe="conta" texto={quantasTarefas(nTop)} rotulo={tituloTop} abre={abreTop} />]} />
        )}
      </li>
      <li className="grupo">
        <Nome titulo={t("Quanto dura uma execução")} pergunta={t("Cada papel, na sua própria escala.")} />
        <ul>
          {PAPEIS.map(([papel, medida]) => (
            <Distribuicao key={papel} classe="tempo" papel={papel} titulo={t(papel)} m={r?.papeis[medida]} fmt={duracaoTarefa} quantos={(n) => contagem(n, "{n} execução", "{n} execuções")} poucas="poucas execuções" estreito={estreito}
              abre={() => tarefas({ titulo: t("Execuções de {papel}", { papel }), como: t(COMO_EXEC), medidas: [medida], colunas: ["tempo"], execucoes: true, tipico: { coluna: "tempo", valor: r!.papeis[medida].tipico } })} />
          ))}
        </ul>
      </li>
      <li className="linha abertas" data-medida="abertas">
        <Nome titulo={t("Abertas agora")} pergunta={t("O que ainda não fechou?")} />
        <div className="trilha" aria-hidden="true" />
        {ab ? (
          <div className="val">
            <Numero classe="grande" texto={int(ab.n)} rotulo={t("Abertas agora")} abre={() => tarefas({ titulo: t("Abertas agora"), como: t(COMO_ABERTAS), medidas: ["abertas"], colunas: ["tempo", "custo"] })} />
          </div>
        ) : (
          <SemDado />
        )}
        {dias !== null && <Detalhe trechos={[contagem(dias, "a mais antiga há {n} dia", "a mais antiga há {n} dias")]} />}
      </li>
    </ul>
  );
}

/** As medidas típicas por factory, "Sem factory" no fim; com poucas tarefas, diz isso. */
function Fabricas({ linhas, escolhida, estreito, abre }: { linhas: Recorte[]; escolhida?: string; estreito: boolean; abre: Abre }) {
  const largo = useMidia("(min-width: 1200px)");
  const [aberto, setAberto] = useState(largo);
  useEffect(() => setAberto(largo), [largo]);
  // no papel a lista vai aberta, sem mudar o que a pessoa deixou na tela
  const { imprimindo } = useImpressao();
  const ordenadas = [...linhas].sort((a, b) => Number(a.factory === SEM_FABRICA) - Number(b.factory === SEM_FABRICA));
  /** O maior 9 em cada 10 entre as factories com casos suficientes, para a escala das barras. */
  const maximo = (m: Coluna) => Math.max(0, ...linhas.filter((r) => r[m].n >= POUCAS).map((r) => r[m].p90 ?? 0));
  const max = { tempo: maximo("tempo"), custo: maximo("custo") };
  /** Diz se há casos, mas poucos. */
  const pouco = (m: Medida) => m.n > 0 && m.n < POUCAS;
  return (
    <details data-testid="tempo-fabricas" open={aberto || imprimindo} onToggle={(e) => !imprimindo && setAberto(e.currentTarget.open)}>
      <summary>{t("Por factory")}</summary>
      <div className="fab cab" aria-hidden="true">
        <span>{t("Factory")}</span>
        <span>{t("Tempo típico")}</span>
        <span>{t("Custo típico")}</span>
        <span>{t("Concluídas")}</span>
      </div>
      {ordenadas.map((r) => {
        const nome = nomeDe(r);
        const factory = r.factory!;
        // a frase aparece uma vez por linha: sob o custo; se só o tempo tem poucas, sob o tempo
        const aviso: Coluna | null = pouco(r.custo) ? "custo" : pouco(r.tempo) ? "tempo" : null;
        const feitas = r.tempo.n + r.semRegistro;
        /** O típico de tempo ou custo de uma factory. */
        const celula = (coluna: Coluna, fmt: (v: number | null) => string, rotulo: string) => {
          const m = r[coluna];
          return (
            <div className={`v ${coluna}`}>
              {m.n === 0 ? (
                <span className="pouco">{t("sem dado")}</span>
              ) : (
                <>
                  <Numero classe="grande" texto={fmt(m.tipico)} rotulo={t("{nome}: {rotulo}", { nome, rotulo })}
                    abre={() => abre({ titulo: t("{nome}: {rotulo}", { nome, rotulo: t(coluna === "tempo" ? "Tempo" : "Custo") }), como: t("Típico: metade fica abaixo."), medidas: [coluna], completa: [coluna === "tempo" ? "custo" : "tempo"], colunas: ["tempo", "custo"], factory, tipico: { coluna, valor: m.tipico } })} />
                  {aviso === coluna ? <span className="pouco">{t("poucas tarefas")}</span> : <Trilha tipico={m.n < POUCAS ? null : m.tipico} p90={m.p90} max={max[coluna]} />}
                </>
              )}
            </div>
          );
        };
        return (
          <div className="fab" key={factory} aria-current={factory === escolhida ? "true" : undefined}>
            <div className="nome">
              <b>{nome}</b>
            </div>
            {celula("tempo", duracaoTarefa, t("Tempo típico"))}
            {celula("custo", custo, t("Custo típico"))}
            <div className="v">
              {estreito || feitas === 0 ? (
                <span>{int(feitas)}</span>
              ) : (
                <Numero classe="conta" texto={int(feitas)} rotulo={t("{nome}: {rotulo}", { nome, rotulo: t("Concluídas") })}
                  abre={() => abre({ titulo: t("{nome}: {rotulo}", { nome, rotulo: t("Concluídas") }), como: t("Com e sem registro de tempo."), medidas: ["tempo", "sem-registro"], completa: ["custo"], colunas: ["tempo", "custo"], factory })} />
              )}
            </div>
          </div>
        );
      })}
    </details>
  );
}

/** A conta fecha? Com factory escolhida, parcela sem execução é zero de verdade. */
function Conta({ soma: s, uma }: { soma: Recorte["soma"] | undefined; uma: boolean }) {
  if (!s || (!uma && s.totalNano === null)) return <p data-testid="tempo-conta">{t("A conta")}: {t("sem dado")}</p>;
  const [a, b, z] = [s.tarefasNano ?? 0, s.foraNano ?? 0, s.totalNano ?? 0];
  const dif = s.diferencaNano || a + b - z;
  // meio centavo: abaixo disso é arredondamento
  if (Math.abs(dif) >= 5e6)
    return (
      <p data-testid="tempo-conta" className="nao">
        {t("✕ A conta não fecha: diferença {dif}", { dif: custo(Math.abs(dif)) })}
      </p>
    );
  const valores = { a: custo(a), b: custo(b), z: custo(z) };
  return (
    <p data-testid="tempo-conta">
      {uma ? t("✓ A conta fecha: tarefas {a} + fora de tarefa {b} = {z}, igual ao total desta factory", valores) : t("✓ A conta fecha: tarefas {a} + fora de tarefa {b} = {z}, igual ao total do FinOps", valores)}
    </p>
  );
}

/** O bloco "Quanto leva e quanto custa": medidas, por factory, o que ficou sem registro, a conta que fecha e como se conta. */
export function TempoECusto({ bloco, periodo, fabrica }: { bloco: BlocoTarefas | undefined; periodo: string; fabrica?: string }) {
  const escolhida = fabrica || undefined;
  const r = escolhida ? bloco?.porFactory.find((x) => x.factory === escolhida) : bloco?.atual;
  const estreito = useMidia("(max-width: 599px)");
  const dialogo = useRef<HTMLDialogElement>(null);
  const [pedido, setPedido] = useState<Pedido | null>(null);
  /** Guarda o pedido e abre o diálogo. */
  const abre: Abre = (p) => {
    setPedido(p);
    dialogo.current?.showModal();
  };
  const sem = r?.semRegistro;
  const explicacoes: [Chave, string][] = [
    ["Tempo de uma tarefa", t(COMO_TEMPO)],
    ["Custo de uma tarefa", t(COMO_CUSTO)],
    ["Gasto nas dez mais caras", `${t(COMO_TOP)} ${t(DUAS)}`],
    ["Quanto dura uma execução", t(COMO_EXEC)],
    ["Abertas agora", t(COMO_ABERTAS)],
    ["Sem registro de tempo", t(COMO_SEM)],
    ["A conta", t(COMO_SOMA)],
  ];
  return (
    <section className="card tq" data-testid="finops-tempo" aria-labelledby="tempo-titulo">
      <div className="tq-topo">
        <h2 id="tempo-titulo">{t("Quanto leva e quanto custa")}</h2>
      </div>
      <p className="tq-linha">{t("{periodo} · {fabrica} · número grande = típico (metade fica abaixo)", { periodo, fabrica: escolhida ? (r ? nomeDe(r) : t("sem dado")) : t("todas as factories") })}</p>
      <div className="tq-grade">
        <Medidas r={r} estreito={estreito} factory={escolhida} abre={abre} />
        <Fabricas linhas={bloco?.porFactory ?? []} escolhida={escolhida} estreito={estreito} abre={abre} />
      </div>
      <div className="pe">
        <p data-testid="tempo-semtempo">
          {t("Sem registro de tempo")}:{" "}
          {sem === undefined ? (
            t("sem dado")
          ) : sem === 0 ? (
            quantasTarefas(0)
          ) : (
            <Numero classe="conta ver" texto={quantasTarefas(sem)} sufixo={t("(ver)")} rotulo={t("Tarefas sem registro de tempo")}
              abre={() => abre({ titulo: t("Tarefas sem registro de tempo"), como: t(COMO_SEM), medidas: ["sem-registro"], completa: ["custo"], colunas: ["custo"], factory: escolhida })} />
          )}
        </p>
        <Conta soma={r?.soma} uma={!!escolhida} />
        <details data-testid="tempo-como">
          <summary>{t("Como contamos")}</summary>
          <p>{t("Tempo = relógio em que algum agente trabalhou na tarefa, com pausas de até 10 minutos; noite e dia parado não entram. Custo em US$ é estimativa em equivalente de API. Barra: de zero até onde ficam 9 em cada 10; círculo: o típico. O número grande e, na tela larga, a quantidade abrem a lista.")}</p>
          <dl>
            {explicacoes.map(([titulo, texto]) => (
              <div key={titulo}>
                <dt>{t(titulo)}</dt>
                <dd>{texto}</dd>
              </div>
            ))}
          </dl>
        </details>
      </div>
      <Lista dialogo={dialogo} pedido={pedido} periodo={bloco?.periodo} fecha={() => setPedido(null)} />
    </section>
  );
}
