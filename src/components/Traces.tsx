"use client";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Papel, SortKey, TracePage, TraceRow, TraceStats } from "@/server/traces";
import { traduz } from "@/lib/idioma";
import { classeDaAbertura, TEXTO_ABERTURA } from "@/lib/papel";
import { RecorteDaLista, useCaminho } from "./Caminho";
import { dataCurta, duration, int, modeloCurto, NO_DATA, STATUS, usd } from "./format";

const PAGINA = 30;
type Ordem = { sort: SortKey; dir: "asc" | "desc" };
const PADRAO: Ordem = { sort: "inicio", dir: "desc" };
// papéis do filtro (ordem do select); a API aceita lista, a tela pede um por vez
const PAPEIS: Papel[] = ["supervisor", "worker", "sub-worker", "juiz", "agente"];
type Periodo = "dia" | "semana" | "mes" | "6meses";
const PERIODOS: { valor: Periodo; rotulo: string }[] = [
  { valor: "dia", rotulo: "Dia" },
  { valor: "semana", rotulo: "Semana" },
  { valor: "mes", rotulo: "Mês" },
  { valor: "6meses", rotulo: "6 meses" },
];
type Filtros = { papel: Papel | ""; tarefa: string; projeto: string; modelo: string; periodo: Periodo | ""; erro: boolean; q: string };
const SEM_FILTRO: Filtros = { papel: "", tarefa: "", projeto: "", modelo: "", periodo: "", erro: false, q: "" };
type Opcoes = TracePage["opcoes"];
const SEM_OPCOES: Opcoes = { tarefas: [], projetos: [], modelos: [] };
const ESPERA_BUSCA = 250;
const TAMANHO_BUSCA = 200;

/** Ordens da lista: o sentido de costume, o nome dele e o nome do sentido invertido. Uma lista só, para o seletor, o cabeçalho e o endereço. */
const ORDENS: Record<SortKey, [de: "asc" | "desc", costume: string, inverso: string]> = {
  inicio: ["desc", "Mais recentes", "Mais antigos"],
  duracao: ["desc", "Mais demorados", "Mais rápidos"],
  tokens: ["desc", "Mais tokens", "Menos tokens"],
  custo: ["desc", "Mais caros", "Mais baratos"],
  spans: ["desc", "Mais spans", "Menos spans"],
  ferramentas: ["desc", "Mais ferramentas", "Menos ferramentas"],
  erros: ["desc", "Mais erros", "Menos erros"],
  nome: ["asc", "Nome (A–Z)", "Nome (Z–A)"],
};
const CHAVES_ORDEM = Object.keys(ORDENS) as SortKey[];
/** Colunas na ordem do Designer. Só as com `chave` ordenam (o `sort` da API); `num` alinha à direita; `embaixo` desce para a linha de baixo até 1100 px. */
const COLUNAS: { rotulo: string; chave?: SortKey; num?: true; embaixo?: string }[] = [
  { rotulo: "Agente", chave: "nome" },
  { rotulo: "Tarefa / Projeto" },
  { rotulo: "Modelo · esforço" },
  { rotulo: "Início", chave: "inicio", embaixo: "duração" },
  { rotulo: "Duração", chave: "duracao", num: true },
  { rotulo: "Tokens", chave: "tokens", num: true },
  { rotulo: "Custo", chave: "custo", num: true, embaixo: "tokens" },
  { rotulo: "Estado" },
  { rotulo: "Atividade" },
];

const papelDe = (valor: string | null): Papel | "" => PAPEIS.find((p) => p === valor) ?? "";
/** Texto da busca: corta em 200 caracteres (como a API) e tira as pontas. */
const limpaQ = (texto: string) => texto.slice(0, TAMANHO_BUSCA).trim();
const periodoDe = (valor: string | null): Periodo | "" => PERIODOS.find((p) => p.valor === valor)?.valor ?? "";
const corta = (valor: string | null) => (valor ?? "").slice(0, TAMANHO_BUSCA);
/** Filtros e ordem da URL; valor fora da lista vira o padrão, sem erro. `tarefa` só com dígitos é o recorte (vem do caminho), não filtro de texto. Ordem inválida volta à padrão; sentido inválido volta ao de costume da ordem. */
function daUrl(search: string): { filtros: Filtros; ordem: Ordem } {
  const p = new URLSearchParams(search);
  const sort = CHAVES_ORDEM.find((k) => k === p.get("sort"));
  const dir = p.get("dir");
  const tarefaDaUrl = p.get("tarefa") ?? "";
  return {
    filtros: { papel: papelDe(p.get("papel")), tarefa: /^\d+$/.test(tarefaDaUrl) ? "" : corta(tarefaDaUrl), projeto: corta(p.get("projeto")), modelo: corta(p.get("modelo")), periodo: periodoDe(p.get("periodo")), erro: p.get("erro") === "1", q: limpaQ(p.get("q") ?? "") },
    ordem: sort ? { sort, dir: dir === "asc" || dir === "desc" ? dir : ORDENS[sort][0] } : PADRAO,
  };
}
/** Só o que sai do padrão, na ordem recorte (run, tarefa ou factory), papel, tarefa, projeto, modelo, periodo, erro, q, sort, dir. A ordem vai inteira (sort e dir) quando não é a padrão. */
function paraUrl(f: Filtros, o: Ordem, recorte: string | null): string {
  const p = new URLSearchParams();
  if (recorte) {
    const [nome, valor] = recorte.split("=") as [string, string];
    p.set(nome, valor);
  }
  if (f.papel) p.set("papel", f.papel);
  if (f.tarefa) p.set("tarefa", f.tarefa);
  if (f.projeto) p.set("projeto", f.projeto);
  if (f.modelo) p.set("modelo", f.modelo);
  if (f.periodo) p.set("periodo", f.periodo);
  if (f.erro) p.set("erro", "1");
  if (f.q) p.set("q", f.q);
  if (o.sort !== PADRAO.sort || o.dir !== PADRAO.dir) {
    p.set("sort", o.sort);
    p.set("dir", o.dir);
  }
  const qs = p.toString();
  return qs ? `?${qs}` : "";
}
const chaveDe = (o: Ordem, f: Filtros, recorte: string | null) => `${recorte ?? ""}|${o.sort}:${o.dir}|${f.papel}|${f.tarefa}|${f.projeto}|${f.modelo}|${f.periodo}|${f.erro}|${f.q}`;
/** Nome de uma ordem na lista ("inicio:desc" vira "Mais recentes"): o de costume quando o sentido é o de costume, o inverso quando não é. */
const nomeDaOrdem = (valor: string) => {
  const [sort, dir] = valor.split(":") as [SortKey, Ordem["dir"]];
  const [de, costume, inverso] = ORDENS[sort];
  return dir === de ? costume : inverso;
};

// o símbolo é decorativo: o papel sai sempre em texto (nunca só o ícone)
const SIMBOLO: Partial<Record<Papel, string>> = { supervisor: "✦", worker: "⚙", "sub-worker": "⚙", juiz: "⚖" };

const modelo = (t: TraceRow) => `${t.model ?? "modelo não registrado"} · ${t.effort ?? "sem esforço"}`;
// na tabela, o nome curto do modelo ("Sonnet 5.5"); o técnico segue no title
const modeloNome = (t: TraceRow) => `${modeloCurto(t.model) ?? "modelo não registrado"} · ${t.effort ?? "sem esforço"}`;
// o texto da temperatura vem pronto da API (inclusive `não registrado`); a tela só o exibe
const temperatura = (t: TraceRow) => `temperatura: ${t.temperature}`;
// na tabela, só a primeira parte ("temperatura: 1,0"); o texto inteiro vai no title
const temperaturaCurta = (t: TraceRow) => temperatura(t).split(" · ")[0]!;
// sem especialidade: o que a sessão diz no lugar dela (`abrindo`, ou o aviso depois de 2 min); sem isso, "sem especialista"
const semEspecialidade = (t: TraceRow) => (t.abertura ? traduz(TEXTO_ABERTURA[t.abertura]) : "sem especialista");
export const especialista = (t: TraceRow) => (t.especialista ? `especialista: ${t.especialista}` : semEspecialidade(t));
// na tabela, só a última parte do nome ("agentspec:dev:x" vira "x"); o nome inteiro vai no title
const especialistaCurto = (t: TraceRow) => (t.especialista ? t.especialista.split(":").pop()! : semEspecialidade(t));
// sem tarefa: o motivo (sem prova) ou "sem tarefa"; linha da API antiga (sem os campos) conta como sem tarefa
export const tarefa = (t: TraceRow) => t.tarefa ?? (t.semProva ? "tarefa não identificada" : "sem tarefa");
// o projeto não se repete: quando não há tarefa com prova, o motivo é que vai na linha de baixo
export const projeto = (t: TraceRow) => (!t.tarefa && t.semProva ? t.semProva : t.project);

export function PapelSelo({ papel }: { papel: Papel }) {
  return (
    <span className="trace-papel">
      <span aria-hidden="true">{SIMBOLO[papel] ? `${SIMBOLO[papel]} ` : ""}</span>
      <span data-testid="trace-papel">{papel}</span>
    </span>
  );
}

function Linha({ t }: { t: TraceRow }) {
  const router = useRouter();
  const abre = `/traces/${t.id}`;
  return (
    <tr
      data-testid="trace-linha"
      onClick={(e) => {
        // o link do nome já navega; o clique no resto da linha leva ao mesmo lugar
        if ((e.target as HTMLElement).closest("a")) return;
        router.push(abre);
      }}
    >
      <td>
        <a href={abre} className="trace-nome" title={t.name}>
          {t.name}
        </a>
        <div className="muted" title={especialista(t)}>
          <PapelSelo papel={t.papel} /> · <span className={classeDaAbertura(t.abertura)}>{especialistaCurto(t)}</span>
        </div>
      </td>
      <td>
        <div className="trace-duas-linhas" data-testid="trace-tarefa" title={tarefa(t)}>
          {tarefa(t)}
        </div>
        <div className="muted" data-testid="trace-projeto" title={projeto(t)}>
          {projeto(t)}
        </div>
      </td>
      <td>
        <div title={modelo(t)}>{modeloNome(t)}</div>
        <div className="muted" data-testid="trace-temperatura" title={temperatura(t)}>
          {temperaturaCurta(t)}
        </div>
      </td>
      <td className="trace-hora">
        {dataCurta(t.startedAt)}
        <span className="muted trace-embaixo">{duration(t.durationMs)}</span>
      </td>
      <td className="num">{duration(t.durationMs)}</td>
      <td className="num" data-testid="trace-tokens" title={int(t.tokens)}>
        {int(t.tokens)}
      </td>
      <td className="num">
        {usd(t.nanoUsd)}
        <span className="muted trace-embaixo">{int(t.tokens)}</span>
      </td>
      <td>
        {STATUS[t.status] ?? t.status}
        {t.errors > 0 ? (
          <div className="trace-erro-sim" data-testid="trace-erros">{`✕ ${int(t.errors)} ${t.errors === 1 ? "erro" : "erros"}`}</div>
        ) : (
          <div className="muted" data-testid="trace-erros">
            0 erros
          </div>
        )}
      </td>
      <td data-testid="trace-atividade">
        <div>{`${int(t.spans)} ${t.spans === 1 ? "span" : "spans"}`}</div>
        <div className="muted">{`${int(t.tools)} ${t.tools === 1 ? "ferramenta" : "ferramentas"}`}</div>
      </td>
    </tr>
  );
}

/** Mesmos números da linha, em cartão, para a tela de 390 px (a tabela some abaixo de 600 px). */
function Cartao({ t }: { t: TraceRow }) {
  return (
    <li>
      <a data-testid="trace-cartao" className="trace-cartao" href={`/traces/${t.id}`}>
        <strong>{t.name}</strong>
        <PapelSelo papel={t.papel} />
        <span className="muted" data-testid="trace-tarefa">{tarefa(t)}</span>
        <span className={`muted ${classeDaAbertura(t.abertura) ?? ""}`}>{especialista(t)}</span>
        <span className="muted">{modelo(t)}</span>
        <span className="muted" data-testid="trace-temperatura">{temperatura(t)}</span>
        <span className="trace-cartao-numeros">
          <span>{duration(t.durationMs)}</span>
          <span>{`${int(t.tokens)} tokens`}</span>
          <span>{usd(t.nanoUsd)}</span>
          <span>{`${t.spans} spans`}</span>
        </span>
      </a>
    </li>
  );
}

// tokens abreviados (9,7 bi); o número completo vai no `title`
const COMPACTO = new Intl.NumberFormat("pt-BR", { notation: "compact", maximumFractionDigits: 1 });
/** Taxa de erro dos ferramentas do recorte, com 1 casa; sem ferramenta não há taxa. */
const taxaErro = (s: TraceStats) =>
  s.tools === 0 ? NO_DATA : `${((s.errors / s.tools) * 100).toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

/** Um cartão do recorte: rótulo e valor, nesta ordem. O valor tem `data-testid="stat-<chave>"`. */
function Estatistica({ chave, rotulo, valor, title }: { chave: string; rotulo: string; valor: string; title?: string }) {
  return (
    <div data-testid="trace-stat" className="trace-stat">
      <span className="trace-stat-rotulo">{rotulo}</span>
      <strong data-testid={`stat-${chave}`} className="trace-stat-valor" title={title}>
        {valor}
      </strong>
    </div>
  );
}

/** Totais do recorte filtrado (vêm da mesma resposta das linhas): trace, span, tokens, custo, tempo e taxa de erro. O título fica só para o leitor de tela. */
function Recorte({ s }: { s: TraceStats }) {
  return (
    <section aria-label="Estatísticas" className="trace-recorte">
      <h2 className="sr-only">Recorte atual</h2>
      <div className="trace-stats">
        <Estatistica chave="traces" rotulo="Traces" valor={int(s.traces)} />
        <Estatistica chave="spans" rotulo="Spans" valor={int(s.spans)} />
        <Estatistica chave="tokens" rotulo="Tokens" valor={s.tokens === null ? NO_DATA : COMPACTO.format(s.tokens)} title={s.tokens === null ? undefined : int(s.tokens)} />
        <Estatistica chave="custo" rotulo="Custo" valor={usd(s.nanoUsd)} />
        <Estatistica chave="tempo" rotulo="Tempo total" valor={duration(s.durationMs)} />
        <Estatistica chave="erro" rotulo="Taxa de erro" valor={taxaErro(s)} />
      </div>
    </section>
  );
}

/** Um filtro ativo: o texto é o rótulo; o × sai por CSS, e o botão leva o nome do filtro. `titulo` põe o nome técnico no title. */
function Pilula({ texto, nome, titulo, onRemover }: { texto: string; nome: string; titulo?: string; onRemover: () => void }) {
  return (
    <span className="traces-pilula" data-testid="trace-pilula" data-largo={texto.length > 24 || undefined} title={titulo}>
      {texto}
      <button type="button" className="traces-pilula-x" aria-label={`Remover filtro ${nome}`} onClick={onRemover} />
    </span>
  );
}

/** Select de uma lista: o rótulo e a lista ficam juntos num `traces-campo`. `nome` diz como escrever cada opção; `titulo` o title dela; `children` vem ao lado (o botão de sentido). Valor da URL fora da lista entra como opção extra, para o controle refletir a URL. */
function Seletor({ id, rotulo, todos, valor, opcoes, nome = (o) => o, titulo, onEscolher, children }: { id: string; rotulo: string; todos?: string; valor: string; opcoes: string[]; nome?: (o: string) => string; titulo?: (o: string) => string; onEscolher: (v: string) => void; children?: ReactNode }) {
  const lista = valor && !opcoes.includes(valor) ? [...opcoes, valor] : opcoes;
  return (
    <span className="traces-campo">
      <label htmlFor={id}>{rotulo}</label>
      <select id={id} value={valor} onChange={(e) => onEscolher(e.target.value)}>
        {todos !== undefined && <option value="">{todos}</option>}
        {lista.map((o) => (
          <option key={o} value={o} title={titulo?.(o)}>
            {nome(o)}
          </option>
        ))}
      </select>
      {children}
    </span>
  );
}

/** Aba Traces: uma linha por agente (supervisor, worker, sub-worker, juiz), ordenável, 30 por vez, filtrável por papel, erro e busca. */
export function Traces() {
  const [ordem, setOrdem] = useState<Ordem>(PADRAO);
  const [filtros, setFiltros] = useState<Filtros>(SEM_FILTRO);
  // o campo mostra o que foi digitado; o filtro só muda 250 ms depois da última tecla
  const [texto, setTexto] = useState("");
  // a URL só é lida no cliente, depois da montagem: o HTML do servidor segue sem filtro
  const [lido, setLido] = useState(false);
  // o recorte do endereço (run, tarefa ou factory) vale para a lista inteira; os filtros se somam a ele
  const { alvo } = useCaminho();
  const chave = chaveDe(ordem, filtros, alvo);
  // as linhas da lista são de um recorte só; `chave` diz de qual. Enquanto o recorte novo não chega, a tela fica vazia.
  const [lista, setLista] = useState<{ chave: string; count: number; rows: TraceRow[]; stats: TraceStats | null; opcoes: Opcoes }>({ chave: "", count: 0, rows: [], stats: null, opcoes: SEM_OPCOES });
  const pendente = useRef<AbortController | null>(null);

  // offset 0 troca a lista; offset > 0 soma. Um pedido novo cancela o anterior, então resposta atrasada não entra no recorte errado.
  const buscar = (o: Ordem, f: Filtros, offset: number, recorte: string | null) => {
    pendente.current?.abort();
    const pedido = new AbortController();
    pendente.current = pedido;
    const k = chaveDe(o, f, recorte);
    const query = new URLSearchParams({ sort: o.sort, dir: o.dir, limit: String(PAGINA), offset: String(offset) });
    if (recorte) {
      const [nome, valor] = recorte.split("=") as [string, string];
      query.set(nome, valor);
    }
    if (f.papel) query.set("papel", f.papel);
    if (f.tarefa) query.set("tarefa", f.tarefa);
    if (f.projeto) query.set("projeto", f.projeto);
    if (f.modelo) query.set("modelo", f.modelo);
    if (f.periodo) query.set("periodo", f.periodo);
    if (f.erro) query.set("erro", "1");
    if (f.q) query.set("q", f.q);
    fetch(`/api/traces?${query}`, { signal: pedido.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status));
        const p = (await r.json()) as TracePage;
        if (pedido.signal.aborted) return;
        // `stats` é o total do recorte: a página seguinte não muda os cartões
        setLista((atual) => ({ chave: k, count: p.count, rows: offset > 0 ? [...atual.rows, ...p.rows] : p.rows, stats: offset > 0 ? atual.stats : p.stats, opcoes: p.opcoes ?? atual.opcoes }));
      })
      .catch(() => {
        // sem dado: a tabela fica vazia e o contador diz "0 de 0 traces"; sem `stats` o bloco não aparece; a página não quebra
        if (!pedido.signal.aborted && offset === 0) setLista((atual) => ({ chave: k, count: 0, rows: [], stats: null, opcoes: atual.opcoes }));
      });
  };

  // lê a URL uma vez, na montagem
  useEffect(() => {
    const inicial = daUrl(window.location.search);
    setOrdem(inicial.ordem);
    setFiltros(inicial.filtros);
    setTexto(inicial.filtros.q);
    setLido(true);
  }, []);

  // a busca depende só do recorte e da ordem (`buscar` é recriada a cada render, mas o resultado é o mesmo); antes de ler a URL não pede nada
  useEffect(() => {
    if (!lido) return;
    buscar(ordem, filtros, 0, alvo);
    return () => pendente.current?.abort();
  }, [lido, ordem, filtros, alvo]);

  // a URL acompanha o recorte e a ordem, sem recarregar a página; o `state` do histórico (do Next) fica como está
  useEffect(() => {
    if (!lido) return;
    window.history.replaceState(window.history.state, "", `${window.location.pathname}${paraUrl(filtros, ordem, alvo)}`);
  }, [lido, ordem, filtros, alvo]);

  // a busca espera 250 ms depois da última tecla
  useEffect(() => {
    const t = setTimeout(() => {
      const q = limpaQ(texto);
      setFiltros((f) => (f.q === q ? f : { ...f, q }));
    }, ESPERA_BUSCA);
    return () => clearTimeout(t);
  }, [texto]);

  const pronto = lista.chave === chave;
  // os cartões seguem as linhas: só aparecem com o recorte pronto, sem números de outro filtro
  const stats = pronto ? lista.stats : null;
  const linhas = pronto ? lista.rows : [];
  const restam = pronto ? lista.count - linhas.length : 0;
  const ativos = (filtros.papel ? 1 : 0) + (filtros.tarefa ? 1 : 0) + (filtros.projeto ? 1 : 0) + (filtros.modelo ? 1 : 0) + (filtros.periodo ? 1 : 0) + (filtros.erro ? 1 : 0) + (filtros.q ? 1 : 0);
  // clicar numa coluna nova usa o sentido de costume da ordem dela; a mesma coluna inverte
  const ordenar = (sort: SortKey) =>
    setOrdem((o) => (o.sort === sort ? { sort, dir: o.dir === "desc" ? "asc" : "desc" } : { sort, dir: ORDENS[sort][0] }));
  const limpar = () => {
    setTexto("");
    setFiltros(SEM_FILTRO);
  };

  return (
    <>
      {stats && <Recorte s={stats} />}
      <div className="traces-filtros" role="group" aria-label="Filtros de traces">
        <RecorteDaLista />
        <Seletor id="filtro-papel" rotulo="Papel" todos="Todos os papéis" valor={filtros.papel} opcoes={PAPEIS} onEscolher={(v) => setFiltros((f) => ({ ...f, papel: papelDe(v) }))} />
        <Seletor id="filtro-projeto" rotulo="Projeto" todos="Todos os projetos" valor={filtros.projeto} opcoes={lista.opcoes.projetos} onEscolher={(v) => setFiltros((f) => ({ ...f, projeto: corta(v) }))} />
        {/* dentro de uma tarefa, o seletor some: a tarefa do endereço é o recorte, e o parâmetro é o mesmo */}
        {!alvo?.startsWith("tarefa=") && <Seletor id="filtro-tarefa" rotulo="Tarefa" todos="Todas as tarefas" valor={filtros.tarefa} opcoes={lista.opcoes.tarefas} onEscolher={(v) => setFiltros((f) => ({ ...f, tarefa: corta(v) }))} />}
        <Seletor id="filtro-modelo" rotulo="Modelo" todos="Todos os modelos" valor={filtros.modelo} opcoes={lista.opcoes.modelos} nome={(m) => modeloCurto(m) ?? m} titulo={(m) => m} onEscolher={(v) => setFiltros((f) => ({ ...f, modelo: corta(v) }))} />
        <Seletor id="filtro-periodo" rotulo="Período" todos="Todo o período" valor={filtros.periodo} opcoes={PERIODOS.map((p) => p.valor)} nome={(v) => PERIODOS.find((p) => p.valor === v)?.rotulo ?? v} onEscolher={(v) => setFiltros((f) => ({ ...f, periodo: periodoDe(v) }))} />
        <Seletor
          id="filtro-ordem"
          rotulo="Ordem"
          valor={`${ordem.sort}:${ordem.dir}`}
          opcoes={CHAVES_ORDEM.map((k) => `${k}:${ORDENS[k][0]}`)}
          nome={nomeDaOrdem}
          onEscolher={(v) => {
            const [sort, dir] = v.split(":") as [SortKey, Ordem["dir"]];
            setOrdem({ sort, dir });
          }}
        >
          <button type="button" className="traces-sentido" aria-label="Inverter a ordem" onClick={() => setOrdem((o) => ({ ...o, dir: o.dir === "desc" ? "asc" : "desc" }))}>
            {ordem.dir === "desc" ? "↓" : "↑"}
          </button>
        </Seletor>
        <label>
          <input type="checkbox" checked={filtros.erro} onChange={(e) => setFiltros((f) => ({ ...f, erro: e.target.checked }))} />{" "}
          Só com erro
        </label>
        {/* busca e contador andam juntos: quando a barra quebra, o contador não fica sozinho numa linha */}
        <span className="traces-busca-linha">
          <label className="busca">
            Buscar{" "}
            <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} />
          </label>
          <p className="muted contador" data-testid="traces-contador">
            {pronto ? `${linhas.length} de ${int(lista.count)} traces` : ""}
          </p>
        </span>
        {ativos > 0 && (
          <>
            {!!filtros.papel && <Pilula texto={`Papel: ${filtros.papel}`} nome="Papel" onRemover={() => setFiltros((f) => ({ ...f, papel: "" }))} />}
            {!!filtros.tarefa && <Pilula texto={`Tarefa: ${filtros.tarefa}`} nome="Tarefa" onRemover={() => setFiltros((f) => ({ ...f, tarefa: "" }))} />}
            {!!filtros.projeto && <Pilula texto={`Projeto: ${filtros.projeto}`} nome="Projeto" onRemover={() => setFiltros((f) => ({ ...f, projeto: "" }))} />}
            {!!filtros.modelo && <Pilula texto={`Modelo: ${modeloCurto(filtros.modelo) ?? filtros.modelo}`} titulo={filtros.modelo} nome="Modelo" onRemover={() => setFiltros((f) => ({ ...f, modelo: "" }))} />}
            {!!filtros.periodo && <Pilula texto={`Período: ${PERIODOS.find((p) => p.valor === filtros.periodo)?.rotulo}`} nome="Período" onRemover={() => setFiltros((f) => ({ ...f, periodo: "" }))} />}
            {filtros.erro && <Pilula texto="Só com erro" nome="Só com erro" onRemover={() => setFiltros((f) => ({ ...f, erro: false }))} />}
            {!!filtros.q && (
              <Pilula
                texto={`Busca: ${filtros.q}`}
                nome="Busca"
                onRemover={() => {
                  setTexto("");
                  setFiltros((f) => ({ ...f, q: "" }));
                }}
              />
            )}
            <button type="button" className="ghost" onClick={limpar}>
              Limpar filtros
            </button>
          </>
        )}
      </div>
      {/* contêiner que rola sozinho quando a tabela não cabe: rola pelo teclado (tabIndex) e tem nome (region) */}
      <div className="traces-tabela" data-testid="traces-rolagem" role="region" aria-label="Tabela de traces" tabIndex={0}>
        <table aria-label="Traces" aria-busy={!pronto}>
          <thead>
            <tr>
              {COLUNAS.map((c) => {
                if (!c.chave) return <th key={c.rotulo} scope="col" className={c.num ? "num" : undefined}>{c.rotulo}</th>;
                const ativa = ordem.sort === c.chave;
                return (
                  <th
                    key={c.rotulo}
                    scope="col"
                    className={c.num ? "num" : undefined}
                    aria-sort={ativa ? (ordem.dir === "desc" ? "descending" : "ascending") : undefined}
                  >
                    <button type="button" className="ghost" onClick={() => ordenar(c.chave!)}>
                      {c.rotulo}
                    </button>
                    {c.embaixo && <span className="trace-embaixo-titulo"> · {c.embaixo}</span>}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {linhas.map((t) => (
              <Linha key={t.id} t={t} />
            ))}
          </tbody>
        </table>
      </div>
      <ul className="traces-cartoes">
        {linhas.map((t) => (
          <Cartao key={t.id} t={t} />
        ))}
      </ul>
      {pronto && linhas.length === 0 && ativos > 0 && (
        <div className="traces-vazio" data-testid="traces-vazio">
          <p className="muted">Nenhum trace para estes filtros.</p>
          <button type="button" className="ghost" onClick={limpar}>
            Limpar filtros
          </button>
        </div>
      )}
      {/* com recorte e sem filtro, a culpa não é de nenhum filtro: o recorte ainda não tem trace (sem botão de limpar) */}
      {pronto && linhas.length === 0 && ativos === 0 && alvo !== null && (
        <div className="traces-vazio" data-testid="traces-vazio">
          <p className="muted">Nenhum trace neste recorte ainda.</p>
        </div>
      )}
      {restam > 0 && (
        <button type="button" onClick={() => buscar(ordem, filtros, linhas.length, alvo)}>
          {`Mostrar mais ${Math.min(PAGINA, restam)}`}
        </button>
      )}
    </>
  );
}
