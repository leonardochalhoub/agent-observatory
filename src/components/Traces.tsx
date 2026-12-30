"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useMemo, useRef, useState, type ReactNode } from "react";
import type { Papel, SortKey, TracePage, TraceRow, TraceStats } from "@/server/traces";
import { t, traduz, type Chave } from "@/lib/idioma";
import { curto, porcento } from "@/lib/numero";
import { classeDaAbertura, especialistaCurto, NOME_DO_PAPEL, TEXTO_ABERTURA } from "@/lib/papel";
import { csvDosTraces, todasAsLinhas } from "@/lib/csv";
import { BaixarCsv } from "./BaixarCsv";
import { RecorteDaLista, useCaminho, type Numeros } from "./Caminho";
import { useBusca, useLiveCalmo } from "./data";
import { AoVivo } from "./AoVivo";
import { Estado } from "./Estado";
import { enderecoDaFactory } from "./FactoryNoTopo";
import { contagem, dataCurta, duration, int, modeloCurto, NO_DATA, STATUS, usd } from "./format";
import { useIdioma } from "./Idioma";
import { Sigla, useSiglas, type Chaves } from "./Sigla";
import { PeriodoDaLista, paramsDoPeriodo, periodoDoEndereco, type Escolhido, type Intervalo } from "./Periodo";
import "./traces-cartoes.css";

const PAGINA = 30;
const escreveTrace = (n: number) => contagem(n, "{n} trace", "{n} traces");
type Ordem = { sort: SortKey; dir: "asc" | "desc" };
const PADRAO: Ordem = { sort: "inicio", dir: "desc" };
// papéis do filtro (ordem do select); a API aceita lista, a tela pede um por vez
const PAPEIS: Papel[] = ["supervisor", "worker", "sub-worker", "juiz", "agente"];
// o período é o grupo da faixa; Semana é o padrão e não aparece no endereço
type Filtros = { papel: Papel | ""; tarefa: string; projeto: string; modelo: string; periodo: Escolhido; intervalo: Intervalo | null; erro: boolean; q: string };
const SEM_FILTRO: Filtros = { papel: "", tarefa: "", projeto: "", modelo: "", periodo: "semana", intervalo: null, erro: false, q: "" };
type Opcoes = TracePage["opcoes"];
const SEM_OPCOES: Opcoes = { tarefas: [], projetos: [], modelos: [] };
const ESPERA_BUSCA = 250;
const TAMANHO_BUSCA = 200;

/** Ordens da lista: o sentido de costume, o nome dele e o nome do sentido invertido. Uma lista só, para o seletor, o cabeçalho e o endereço. */
const ORDENS: Record<SortKey, [de: "asc" | "desc", costume: Chave, inverso: Chave]> = {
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
const COLUNAS: { rotulo: Chave; chave?: SortKey; num?: true; embaixo?: Chave }[] = [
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
const corta = (valor: string | null) => (valor ?? "").slice(0, TAMANHO_BUSCA);
/** Filtros e ordem da URL; valor fora da lista vira o padrão, sem erro (o período inválido vira Semana e `periodoInvalido` diz para avisar). `tarefa` só com dígitos é o recorte (vem do caminho), não filtro de texto. Ordem inválida volta à padrão; sentido inválido volta ao de costume da ordem. */
function daUrl(search: string): { filtros: Filtros; ordem: Ordem; periodoInvalido: boolean } {
  const p = new URLSearchParams(search);
  const sort = CHAVES_ORDEM.find((k) => k === p.get("sort"));
  const dir = p.get("dir");
  const tarefaDaUrl = p.get("tarefa") ?? "";
  const periodo = periodoDoEndereco(search);
  return {
    filtros: { papel: papelDe(p.get("papel")), tarefa: /^\d+$/.test(tarefaDaUrl) ? "" : corta(tarefaDaUrl), projeto: corta(p.get("projeto")), modelo: corta(p.get("modelo")), periodo: periodo.escolhido, intervalo: periodo.intervalo, erro: p.get("erro") === "1", q: limpaQ(p.get("q") ?? "") },
    ordem: sort ? { sort, dir: dir === "asc" || dir === "desc" ? dir : ORDENS[sort][0] } : PADRAO,
    periodoInvalido: periodo.invalido,
  };
}
/** Só o que sai do padrão, na ordem recorte (run, tarefa ou factory), papel, tarefa, projeto, modelo, periodo (com de e ate no intervalo), erro, q, sort, dir. A ordem vai inteira (sort e dir) quando não é a padrão. */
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
  if (f.periodo !== "semana") p.set("periodo", f.periodo);
  if (f.periodo === "intervalo" && f.intervalo) {
    p.set("de", f.intervalo.de);
    p.set("ate", f.intervalo.ate);
  }
  if (f.erro) p.set("erro", "1");
  if (f.q) p.set("q", f.q);
  if (o.sort !== PADRAO.sort || o.dir !== PADRAO.dir) {
    p.set("sort", o.sort);
    p.set("dir", o.dir);
  }
  const qs = p.toString();
  return qs ? `?${qs}` : "";
}
const chaveDe = (o: Ordem, f: Filtros, recorte: string | null) => `${recorte ?? ""}|${o.sort}:${o.dir}|${f.papel}|${f.tarefa}|${f.projeto}|${f.modelo}|${f.periodo}:${f.intervalo?.de ?? ""}..${f.intervalo?.ate ?? ""}|${f.erro}|${f.q}`;
/** A consulta de `/api/traces`: a mesma para a lista da tela e para o CSV. */
function consulta(o: Ordem, f: Filtros, offset: number, recorte: string | null, limite: number): URLSearchParams {
  const query = new URLSearchParams({ sort: o.sort, dir: o.dir, limit: String(limite), offset: String(offset) });
  if (recorte) {
    const [nome, valor] = recorte.split("=") as [string, string];
    query.set(nome, valor);
  }
  if (f.papel) query.set("papel", f.papel);
  if (f.tarefa) query.set("tarefa", f.tarefa);
  if (f.projeto) query.set("projeto", f.projeto);
  if (f.modelo) query.set("modelo", f.modelo);
  // Semana vai explícita à API; o intervalo leva from e to
  paramsDoPeriodo(f.periodo, f.intervalo).forEach((valor, chave) => query.set(chave, valor));
  if (f.erro) query.set("erro", "1");
  if (f.q) query.set("q", f.q);
  return query;
}
/** Nome de uma ordem na lista ("inicio:desc" vira "Mais recentes"): o de costume quando o sentido é o de costume, o inverso quando não é. */
const nomeDaOrdem = (valor: string) => {
  const [sort, dir] = valor.split(":") as [SortKey, Ordem["dir"]];
  const [de, costume, inverso] = ORDENS[sort];
  return t(dir === de ? costume : inverso);
};

// o símbolo é decorativo: o papel sai sempre em texto (nunca só o ícone)
const SIMBOLO: Partial<Record<Papel, string>> = { supervisor: "✦", worker: "⚙", "sub-worker": "⚙", juiz: "⚖" };

const esforco = (x: TraceRow) => ` · ${x.effort ?? t("sem esforço")}`;
const modelo = (x: TraceRow) => `${x.model ?? t("modelo não registrado")}${esforco(x)}`;
// na tabela, o nome curto do modelo ("Sonnet 5.5") em negrito; o esforço e a reserva ficam no peso normal. O técnico segue no title
const modeloNome = (x: TraceRow) => {
  const curto = modeloCurto(x.model);
  return curto ? <><strong>{curto}</strong>{esforco(x)}</> : `${t("modelo não registrado")}${esforco(x)}`;
};
// o texto da temperatura vem pronto da API (inclusive `não registrado`); a tela só o traduz
const temperatura = (x: TraceRow) => t("temperatura: {t}", { t: traduz(x.temperature) });
// na tabela, só a primeira parte ("temperatura: 1,0"); o texto inteiro vai no title
const temperaturaCurta = (x: TraceRow) => temperatura(x).split(" · ")[0]!;
// sem especialidade: o que a sessão diz no lugar dela (`abrindo`, ou o aviso depois de 2 min); sem isso, "sem especialista"
const semEspecialidade = (x: TraceRow) => (x.abertura ? traduz(TEXTO_ABERTURA[x.abertura]) : t("sem especialista"));
export const especialista = (x: TraceRow) => (x.especialista ? t("especialista: {nome}", { nome: x.especialista }) : semEspecialidade(x));
// na tabela, só a última parte do nome ("agentspec:dev:x" vira "x"); o nome inteiro vai no title
const especialidadeDaLinha = (x: TraceRow) => (x.especialista ? especialistaCurto(x.especialista) : semEspecialidade(x));
// sem tarefa: o motivo (sem prova) ou "sem tarefa"; linha da API antiga (sem os campos) conta como sem tarefa
export const tarefa = (x: TraceRow) => x.tarefa ?? t(x.semProva ? "tarefa não identificada" : "sem tarefa");
// projeto e tarefa são dado: só as reservas do servidor, por igualdade, passam pela tabela
const RESERVAS: Chave[] = ["tarefa não identificada", "pasta temporária sem folha registrada"];
const reserva = (texto: string) => {
  const chave = RESERVAS.find((r) => r === texto);
  return chave ? t(chave) : texto;
};
// o projeto não se repete: quando não há tarefa com prova, o motivo é que vai na linha de baixo
export const projeto = (x: TraceRow) => reserva(!x.tarefa && x.semProva ? x.semProva : x.project);
// o nome é dado; só o nome de JUIZ que o servidor monta muda de idioma (outro "JUIZ …" poderia casar com "{a} e {b}")
const NOME_DE_JUIZ = /^JUIZ (de código e SQL|de fidelidade dos números|\(tipo não registrado\)) · /;
const SEM_TAREFA_NO_NOME = ` · ${RESERVAS[0]}`;
const PAPEL_AGENTE = `${NOME_DO_PAPEL.agente} · `;
/** O nome que o servidor montou, no idioma da tela: o do JUIZ inteiro; nos outros, o papel "Agente" do começo e a reserva sem tarefa (título e especialista são dado). */
export function nomeNaTela(x: { name: string; papel?: Papel }): string {
  if ((x.papel ?? "juiz") === "juiz" && NOME_DE_JUIZ.test(x.name)) return traduz(x.name);
  let nome = x.name === RESERVAS[0] ? t("tarefa não identificada") : x.name;
  if (nome.endsWith(SEM_TAREFA_NO_NOME)) nome = `${nome.slice(0, -SEM_TAREFA_NO_NOME.length)} · ${t("tarefa não identificada")}`;
  if (nome.startsWith(PAPEL_AGENTE)) nome = `${t("Agente")} · ${nome.slice(PAPEL_AGENTE.length)}`;
  return nome;
}

export function PapelSelo({ papel }: { papel: Papel }) {
  return (
    <span className="trace-papel">
      <span aria-hidden="true">{SIMBOLO[papel] ? `${SIMBOLO[papel]} ` : ""}</span>
      <span data-testid="trace-papel">{t(NOME_DO_PAPEL[papel])}</span>
    </span>
  );
}

function EspecialidadeDaLinha({ x }: { x: TraceRow }) {
  const texto = useRef<HTMLSpanElement>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const [cortado, setCortado] = useState(false);
  const curto = especialidadeDaLinha(x);
  useEffect(() => {
    const elemento = texto.current;
    if (!elemento) return;
    const medir = () => {
      const botao = elemento.nextElementSibling;
      const espaco = elemento.clientWidth + (botao ? botao.clientWidth + 4 : 0);
      setCortado(elemento.scrollWidth > espaco);
    };
    const observador = new ResizeObserver(medir);
    observador.observe(elemento);
    medir();
    return () => observador.disconnect();
  }, [curto, cortado]);
  return (
    <div className="trace-identidade-secundaria muted">
      <PapelSelo papel={x.papel} />
      <span aria-hidden="true">·</span>
      <span ref={texto} className={`trace-especialidade ${classeDaAbertura(x.abertura) ?? ""}`} title={especialista(x)}>{curto}</span>
      {cortado && (
        <>
          <button type="button" className="ghost" aria-haspopup="dialog" onClick={() => dialogo.current?.showModal()}>{t("Ver")}</button>
          <dialog ref={dialogo} aria-label={especialista(x)}>
            <p>{especialista(x)}</p>
            <form method="dialog"><button type="submit">{t("Fechar")}</button></form>
          </dialog>
        </>
      )}
    </div>
  );
}

/**
 * O título da tarefa na linha. Cabendo inteiro, é texto. Cortado em duas linhas, vira botão: o foco abre a dica com o título
 * inteiro, o clique a fixa (e não leva ao trace), e o Esc fecha. O `title` segue para o mouse. A dica fica na árvore sempre,
 * com `hidden` quando fechada. Tradeoff: o título continua sendo o mesmo elemento nos dois casos, para o corte ser medido
 * sempre no mesmo lugar (um `<button>` no lugar mudaria o corte e faria a medição oscilar).
 */
function TituloDaTarefa({ x }: { x: TraceRow }) {
  const texto = useRef<HTMLDivElement>(null);
  const id = useId();
  const [cortado, setCortado] = useState(false);
  const [aberto, setAberto] = useState(false);
  const [fixo, setFixo] = useState(false);
  const titulo = tarefa(x);
  useEffect(() => {
    const elemento = texto.current;
    if (!elemento) return;
    const medir = () => {
      const corte = elemento.scrollHeight > elemento.clientHeight;
      setCortado(corte);
      // sem corte não há dica: fecha, para ela não abrir sozinha quando o título voltar a cortar
      if (!corte) {
        setAberto(false);
        setFixo(false);
      }
    };
    const observador = new ResizeObserver(medir);
    observador.observe(elemento);
    medir();
    return () => observador.disconnect();
  }, [titulo]);
  useEffect(() => {
    if (!aberto) return;
    const tecla = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setAberto(false);
      setFixo(false);
    };
    document.addEventListener("keydown", tecla);
    return () => document.removeEventListener("keydown", tecla);
  }, [aberto]);
  // o clique alterna: a primeira vez fixa a dica; a segunda a fecha
  const alterna = () => {
    setFixo(!fixo);
    setAberto(!fixo);
  };
  return (
    <>
      <div
        ref={texto}
        className="trace-duas-linhas"
        data-testid="trace-tarefa"
        title={titulo}
        role={cortado ? "button" : undefined}
        tabIndex={cortado ? 0 : undefined}
        aria-expanded={cortado ? aberto : undefined}
        aria-controls={cortado ? id : undefined}
        onFocus={cortado ? () => setAberto(true) : undefined}
        onBlur={
          cortado
            ? () => {
                if (!fixo) setAberto(false);
              }
            : undefined
        }
        onClick={cortado ? alterna : undefined}
        onKeyDown={
          cortado
            ? (e) => {
                if (e.key !== "Enter" && e.key !== " ") return;
                e.preventDefault();
                alterna();
              }
            : undefined
        }
      >
        {titulo}
      </div>
      {cortado && (
        <div id={id} role="tooltip" className="trace-titulo-dica" hidden={!aberto} data-testid="trace-titulo-dica">
          {titulo}
        </div>
      )}
    </>
  );
}

function Linha({ x, siglas }: { x: TraceRow; siglas: Chaves }) {
  const router = useRouter();
  const abre = `/traces/${x.id}`;
  return (
    <tr
      data-testid="trace-linha"
      onClick={(e) => {
        // o link do nome já navega; o clique no resto da linha leva ao mesmo lugar, menos no título cortado (botão, que abre a dica)
        if ((e.target as HTMLElement).closest("a, button, dialog, [role=button]")) return;
        router.push(abre);
      }}
    >
      <td>
        <a href={abre} className="trace-nome" title={nomeNaTela(x)}>
          {nomeNaTela(x)}
        </a>
        <EspecialidadeDaLinha x={x} />
      </td>
      <td>
        {x.tarefaNumero !== null && <Sigla numero={x.tarefaNumero} chave={siglas[x.tarefaNumero]} />}
        <TituloDaTarefa x={x} />
        <div className="muted trace-projeto-curto" data-testid="trace-projeto" title={projeto(x)}>
          {projeto(x)}
        </div>
      </td>
      <td>
        <div title={t("Modelo: {valor}", { valor: modelo(x) })}>{modeloNome(x)}</div>
        <div className="muted" data-testid="trace-temperatura" title={temperatura(x)}>
          {temperaturaCurta(x)}
        </div>
      </td>
      <td className="trace-hora">
        {dataCurta(x.startedAt)}
        <span className="muted trace-embaixo">{duration(x.durationMs)}</span>
      </td>
      <td className="num">{duration(x.durationMs)}</td>
      <td className="num" data-testid="trace-tokens" title={int(x.tokens)}>
        {int(x.tokens)}
      </td>
      <td className="num">
        {usd(x.nanoUsd)}
        <span className="muted trace-embaixo">{int(x.tokens)}</span>
      </td>
      <td>
        {STATUS[x.status] ? t(STATUS[x.status]!) : x.status}
        {x.errors > 0 ? (
          <div className="trace-erro-sim" data-testid="trace-erros">{`✕ ${contagem(x.errors, "{n} erro", "{n} erros")}`}</div>
        ) : (
          <div className="muted" data-testid="trace-erros">
            {t("{n} erros", { n: 0 })}
          </div>
        )}
      </td>
      <td data-testid="trace-atividade">
        <div>{contagem(x.spans, "{n} span", "{n} spans")}</div>
        <div className="muted">{contagem(x.tools, "{n} ferramenta", "{n} ferramentas")}</div>
      </td>
    </tr>
  );
}

/** Mesmos números da linha, em cartão, para a tela de 390 px (a tabela some abaixo de 600 px). */
function Cartao({ x, siglas }: { x: TraceRow; siglas: Chaves }) {
  return (
    <li>
      <a data-testid="trace-cartao" className="trace-cartao" href={`/traces/${x.id}`}>
        <strong>{nomeNaTela(x)}</strong>
        <PapelSelo papel={x.papel} />
        {x.tarefaNumero !== null && <Sigla numero={x.tarefaNumero} chave={siglas[x.tarefaNumero]} />}
        <span className="muted" data-testid="trace-tarefa">{tarefa(x)}</span>
        <span className={`muted trace-cartao-especialidade ${classeDaAbertura(x.abertura) ?? ""}`}>{especialista(x)}</span>
        <span className="muted" title={t("Modelo: {valor}", { valor: modelo(x) })}>{modeloNome(x)}</span>
        <span className="muted" data-testid="trace-temperatura">{temperatura(x)}</span>
        <span className="trace-cartao-numeros">
          <span>{duration(x.durationMs)}</span>
          <span>{t("{n} tokens", { n: int(x.tokens) })}</span>
          <span>{usd(x.nanoUsd)}</span>
          <span>{contagem(x.spans, "{n} span", "{n} spans")}</span>
        </span>
      </a>
    </li>
  );
}

/** Taxa de erro dos ferramentas do recorte; sem ferramenta não há taxa. */
const taxaErro = (s: TraceStats) => (s.tools === 0 ? t(NO_DATA) : porcento((s.errors / s.tools) * 100));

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
    <section aria-label={t("Estatísticas")} className="trace-recorte">
      <h2 className="sr-only">{t("Recorte atual")}</h2>
      <div className="trace-stats">
        <Estatistica chave="traces" rotulo={t("Traces")} valor={int(s.traces)} />
        <Estatistica chave="spans" rotulo={t("Spans")} valor={int(s.spans)} />
        {/* tokens abreviados (9,7 bi); o número completo vai no `title` */}
        <Estatistica chave="tokens" rotulo={t("Tokens")} valor={s.tokens === null ? t(NO_DATA) : curto(s.tokens)} title={s.tokens === null ? undefined : int(s.tokens)} />
        <Estatistica chave="custo" rotulo={t("Custo")} valor={usd(s.nanoUsd)} />
        <Estatistica chave="tempo" rotulo={t("Tempo total")} valor={duration(s.durationMs)} />
        <Estatistica chave="erro" rotulo={t("Taxa de erro")} valor={taxaErro(s)} />
      </div>
    </section>
  );
}

/** Um filtro ativo: o texto é o rótulo; o × sai por CSS, e o botão leva o nome do filtro. `titulo` põe o nome técnico no title. */
function Pilula({ texto, nome, titulo, onRemover }: { texto: string; nome: string; titulo?: string; onRemover: () => void }) {
  return (
    <span className="traces-pilula" data-testid="trace-pilula" data-largo={texto.length > 24 || undefined} title={titulo}>
      {texto}
      <button type="button" className="traces-pilula-x" aria-label={t("Remover filtro {nome}", { nome })} onClick={onRemover} />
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
  useIdioma();
  const siglas = useSiglas();
  const [ordem, setOrdem] = useState<Ordem>(PADRAO);
  const [filtros, setFiltros] = useState<Filtros>(SEM_FILTRO);
  // o campo mostra o que foi digitado; o filtro só muda 250 ms depois da última tecla
  const [texto, setTexto] = useState("");
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  const [movel, setMovel] = useState(false);
  useEffect(() => {
    const largura = window.matchMedia("(max-width: 600px)");
    const atualiza = () => setMovel(largura.matches);
    atualiza();
    largura.addEventListener("change", atualiza);
    return () => largura.removeEventListener("change", atualiza);
  }, []);
  // a URL só é lida no cliente, depois da montagem: o HTML do servidor segue sem filtro
  const [lido, setLido] = useState(false);
  // o período do endereço trazia um valor que não vale (a tela mostra Semana e avisa, até a primeira escolha)
  const [linkInvalido, setLinkInvalido] = useState(false);
  // o recorte do endereço (run, tarefa ou factory) vale para a lista inteira; os filtros se somam a ele
  const { alvo, fabricas, mostraTitulo, mostraNumeros } = useCaminho();
  const chave = chaveDe(ordem, filtros, alvo);
  // as linhas da lista são de um recorte só; `chave` diz de qual. Enquanto o recorte novo não chega, ficam as linhas antigas, marcadas como antigas.
  // `erro`: o pedido deste recorte falhou (sem linhas, com "Tentar de novo"). `porFactory`: a conta por factory, quando o servidor a manda.
  // `certo`: a hora (ms) dos números da última resposta deste recorte (`x-dados-de`), que a pílula mostra
  const [lista, setLista] = useState<{ chave: string; count: number; rows: TraceRow[]; stats: TraceStats | null; opcoes: Opcoes; porFactory: Record<string, number> | null; erro: boolean; certo: number | null }>({ chave: "", count: 0, rows: [], stats: null, opcoes: SEM_OPCOES, porFactory: null, erro: false, certo: null });
  // com a factory escolhida, a conta das linhas da faixa vem de um pedido sem ela (`limit=1`: só a conta)
  const idDaFactory = alvo?.startsWith("factory=") ? alvo.slice("factory=".length) : null;
  // a conta da factory vem com o mesmo período da lista (só a conta: `limit=1`)
  const contaDaFactoria = paramsDoPeriodo(filtros.periodo, filtros.intervalo);
  contaDaFactoria.set("limit", "1");
  const semFactoria = useBusca<{ count: number; porFactory?: Record<string, number> }>(idDaFactory !== null ? `/api/traces?${contaDaFactoria}` : null);
  const nomeDaFactory = (idDaFactory === null ? "" : (fabricas?.find((f) => f.id === idDaFactory)?.nome ?? idDaFactory)).replace(/^Factory /, "");
  // a conta de cada linha da faixa; sem ela, a linha fica vazia (nunca zero)
  // `idDaFactory` vem do endereço: a mudança dele já aparece em `semFactoria`
  const numeros = useMemo<Numeros>(() => {
    const conta = idDaFactory !== null ? semFactoria.data : lista.porFactory ? { count: lista.count, porFactory: lista.porFactory } : null;
    return conta?.porFactory ? { texto: escreveTrace, total: conta.count, porId: conta.porFactory } : null;
  }, [idDaFactory, semFactoria.data, lista]);
  // o título da aba vai para a faixa, e a conta para as linhas dela
  useEffect(() => {
    mostraTitulo("Traces");
    return () => mostraTitulo(null);
  }, [mostraTitulo]);
  useEffect(() => {
    mostraNumeros(numeros);
    return () => mostraNumeros(null);
  }, [numeros, mostraNumeros]);
  const pendente = useRef<AbortController | null>(null);

  // offset 0 troca a lista; offset > 0 soma. Um pedido novo cancela o anterior, então resposta atrasada não entra no recorte errado.
  const buscar = (o: Ordem, f: Filtros, offset: number, recorte: string | null, limite = PAGINA) => {
    pendente.current?.abort();
    const pedido = new AbortController();
    pendente.current = pedido;
    const k = chaveDe(o, f, recorte);
    fetch(`/api/traces?${consulta(o, f, offset, recorte, limite)}`, { signal: pedido.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status));
        const p = (await r.json()) as TracePage & { porFactory?: Record<string, number> };
        if (pedido.signal.aborted) return;
        const certo = Date.parse(r.headers.get("x-dados-de") ?? "") || Date.now();
        // `stats` é o total do recorte: a página seguinte não muda os cartões
        setLista((atual) => ({ chave: k, count: p.count, rows: offset > 0 ? [...atual.rows, ...p.rows] : p.rows, stats: offset > 0 ? atual.stats : p.stats, opcoes: p.opcoes ?? atual.opcoes, porFactory: p.porFactory ?? atual.porFactory, erro: false, certo }));
      })
      .catch(() => {
        // falha: o dado antigo sai e entra o erro com "Tentar de novo"; sem `stats` o bloco não aparece; a página não quebra. A hora dos números fica (a pílula diz desde quando)
        if (!pedido.signal.aborted && offset === 0) setLista((atual) => ({ chave: k, count: 0, rows: [], stats: null, opcoes: atual.opcoes, porFactory: null, erro: true, certo: atual.certo }));
      });
  };

  // lê a URL uma vez, na montagem
  useEffect(() => {
    const inicial = daUrl(window.location.search);
    setOrdem(inicial.ordem);
    setFiltros(inicial.filtros);
    setTexto(inicial.filtros.q);
    setLinkInvalido(inicial.periodoInvalido);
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
    const espera = setTimeout(() => {
      const q = limpaQ(texto);
      setFiltros((f) => (f.q === q ? f : { ...f, q }));
    }, ESPERA_BUSCA);
    return () => clearTimeout(espera);
  }, [texto]);

  const pronto = lista.chave === chave;
  // o CSV saiu com menos ou mais linhas que o total: a lista mudou entre as páginas. O aviso vale só para o recorte em que saiu
  const [divergiu, setDivergiu] = useState<{ chave: string; x: number; n: number } | null>(null);
  // o CSV pede as próprias páginas: não usa o `AbortController` da lista nem muda o que está na tela
  const geraCsv = async () => {
    setDivergiu(null);
    let total = 0;
    const todas = await todasAsLinhas<TraceRow>(async (offset) => {
      const r = await fetch(`/api/traces?${consulta(ordem, filtros, offset, alvo, 200)}`);
      if (!r.ok) throw new Error(String(r.status));
      const p = (await r.json()) as TracePage;
      total = p.count;
      return p;
    });
    if (todas.length !== total) setDivergiu({ chave, x: todas.length, n: total });
    return csvDosTraces(todas, projeto);
  };
  // as linhas antigas ficam na tela, marcadas, até o recorte novo chegar; o bloco de estatísticas só aparece com o recorte pronto
  const stats = pronto ? lista.stats : null;
  const linhas = lista.rows;
  const trocando = !pronto && linhas.length > 0;
  const erro = pronto && lista.erro;
  const restam = pronto ? lista.count - linhas.length : 0;
  // só filtros que fogem do estado inicial entram na contagem
  const ativos = (filtros.papel ? 1 : 0) + (filtros.tarefa ? 1 : 0) + (filtros.projeto ? 1 : 0) + (filtros.modelo ? 1 : 0) + (filtros.erro ? 1 : 0) + (filtros.q ? 1 : 0) + (filtros.periodo !== "semana" ? 1 : 0);
  // a lista se refaz sozinha a cada aviso ao vivo (no máximo a cada 15 s): mesmo recorte, e as linhas já mostradas ficam (200 é o máximo do servidor)
  const aoVivo = useLiveCalmo(15_000);
  useEffect(() => {
    if (!lido || aoVivo === 0) return;
    buscar(ordem, filtros, 0, alvo, Math.min(200, Math.max(PAGINA, linhas.length)));
  }, [aoVivo]);
  // clicar numa coluna nova usa o sentido de costume da ordem dela; a mesma coluna inverte
  const ordenar = (sort: SortKey) =>
    setOrdem((o) => (o.sort === sort ? { sort, dir: o.dir === "desc" ? "asc" : "desc" } : { sort, dir: ORDENS[sort][0] }));
  const limpar = () => {
    setTexto("");
    setFiltros(SEM_FILTRO);
  };
  // o período muda o filtro e vai para o endereço (Semana não vai); a faixa do grupo é a da página inteira
  const mudaPeriodo = (valor: Escolhido, dias: Intervalo | null) => setFiltros((f) => ({ ...f, periodo: valor, intervalo: valor === "intervalo" ? dias : null }));

  return (
    <>
      <div className="ao-cab">
        <AoVivo dados={pronto ? lista.certo : null} />
      </div>
      {stats && <Recorte s={stats} />}
      <div className="traces-filtros traces-lista-filtros" role="group" aria-label={t("Filtros de traces")}>
        <button type="button" className="traces-filtros-abrir" aria-expanded={filtrosAbertos} aria-controls="traces-lista-opcoes" onClick={() => setFiltrosAbertos((abertos) => !abertos)}>
          {t("Filtros")}{ativos > 0 ? ` (${int(ativos)})` : ""}
        </button>
        <div id="traces-lista-opcoes" className="traces-lista-opcoes" data-aberto={filtrosAbertos}>
          <PeriodoDaLista naFaixa={!movel} escolhido={filtros.periodo} intervalo={filtros.intervalo} linkInvalido={linkInvalido} onMuda={mudaPeriodo} />
          <RecorteDaLista />
          <Seletor id="filtro-papel" rotulo={t("Papel")} todos={t("Todos os papéis")} valor={filtros.papel} opcoes={PAPEIS} nome={(p) => t(NOME_DO_PAPEL[p as Papel])} onEscolher={(v) => setFiltros((f) => ({ ...f, papel: papelDe(v) }))} />
          <Seletor id="filtro-projeto" rotulo={t("Projeto")} todos={t("Todos os projetos")} valor={filtros.projeto} opcoes={lista.opcoes.projetos} onEscolher={(v) => setFiltros((f) => ({ ...f, projeto: corta(v) }))} />
          {/* dentro de uma tarefa, o seletor some: a tarefa do endereço é o recorte, e o parâmetro é o mesmo */}
          {!alvo?.startsWith("tarefa=") && <Seletor id="filtro-tarefa" rotulo={t("Tarefa")} todos={t("Todas as tarefas")} valor={filtros.tarefa} opcoes={lista.opcoes.tarefas} onEscolher={(v) => setFiltros((f) => ({ ...f, tarefa: corta(v) }))} />}
          <Seletor id="filtro-modelo" rotulo={t("Modelo")} todos={t("Todos os modelos")} valor={filtros.modelo} opcoes={lista.opcoes.modelos} nome={(m) => modeloCurto(m) ?? m} titulo={(m) => m} onEscolher={(v) => setFiltros((f) => ({ ...f, modelo: corta(v) }))} />
          <label>
            <input type="checkbox" checked={filtros.erro} onChange={(e) => setFiltros((f) => ({ ...f, erro: e.target.checked }))} />{" "}
            {t("Só com erro")}
          </label>
          {ativos > 0 && (
            <>
              {!!filtros.papel && <Pilula texto={t("Papel: {valor}", { valor: t(NOME_DO_PAPEL[filtros.papel]) })} nome={t("Papel")} onRemover={() => setFiltros((f) => ({ ...f, papel: "" }))} />}
              {!!filtros.tarefa && <Pilula texto={t("Tarefa: {titulo}", { titulo: filtros.tarefa })} nome={t("Tarefa")} onRemover={() => setFiltros((f) => ({ ...f, tarefa: "" }))} />}
              {!!filtros.projeto && <Pilula texto={t("Projeto: {valor}", { valor: filtros.projeto })} nome={t("Projeto")} onRemover={() => setFiltros((f) => ({ ...f, projeto: "" }))} />}
              {!!filtros.modelo && <Pilula texto={t("Modelo: {valor}", { valor: modeloCurto(filtros.modelo) ?? filtros.modelo })} titulo={filtros.modelo} nome={t("Modelo")} onRemover={() => setFiltros((f) => ({ ...f, modelo: "" }))} />}
              {filtros.erro && <Pilula texto={t("Só com erro")} nome={t("Só com erro")} onRemover={() => setFiltros((f) => ({ ...f, erro: false }))} />}
              {!!filtros.q && (
                <Pilula
                  texto={t("Busca: {valor}", { valor: filtros.q })}
                  nome={t("Busca")}
                  onRemover={() => {
                    setTexto("");
                    setFiltros((f) => ({ ...f, q: "" }));
                  }}
                />
              )}
              <button type="button" className="ghost" onClick={limpar}>
                {t("Limpar filtros")}
              </button>
            </>
          )}
        </div>
        <Seletor
          id="filtro-ordem"
          rotulo={t("Ordem")}
          valor={`${ordem.sort}:${ordem.dir}`}
          opcoes={CHAVES_ORDEM.map((k) => `${k}:${ORDENS[k][0]}`)}
          nome={nomeDaOrdem}
          onEscolher={(v) => {
            const [sort, dir] = v.split(":") as [SortKey, Ordem["dir"]];
            setOrdem({ sort, dir });
          }}
        >
          <button type="button" className="traces-sentido" aria-label={t("Inverter a ordem")} onClick={() => setOrdem((o) => ({ ...o, dir: o.dir === "desc" ? "asc" : "desc" }))}>
            {ordem.dir === "desc" ? "↓" : "↑"}
          </button>
        </Seletor>
        {/* busca e contador andam juntos: quando a barra quebra, o contador não fica sozinho numa linha */}
        {/* div: o grupo do botão é um bloco, e não cabe dentro de um span */}
        <div className="traces-busca-linha">
          <label className="busca">
            {t("Buscar")}{" "}
            <input type="search" value={texto} onChange={(e) => setTexto(e.target.value)} />
          </label>
          {linhas.length > 0 && (
            <div className="baixar-cab">
              <span className="baixar-aviso" role="status">{divergiu?.chave === chave ? t("O CSV saiu com {x} de {n} linhas. Baixe de novo.", { x: int(divergiu.x), n: int(divergiu.n) }) : ""}</span>
              <BaixarCsv base="traces" linhas={lista.count} desligado={!pronto} gera={geraCsv} />
            </div>
          )}
          <p className="muted contador" data-testid="traces-contador">
            {pronto && !erro ? t(lista.count === 1 ? "{x} de {n} trace" : "{x} de {n} traces", { x: int(linhas.length), n: int(lista.count) }) : ""}
          </p>
        </div>
      </div>
      {/* contêiner que rola sozinho quando a tabela não cabe: rola pelo teclado (tabIndex) e tem nome (region) */}
      <div className="traces-tabela" data-testid="traces-rolagem" role="region" aria-label={t("Tabela de traces")} tabIndex={0}>
        <table aria-label={t("Traces")} aria-busy={!pronto} style={trocando ? { opacity: 0.55 } : undefined}>
          <thead>
            <tr>
              {COLUNAS.map((c) => {
                if (!c.chave) return <th key={c.rotulo} scope="col" className={c.num ? "num" : undefined}>{t(c.rotulo)}</th>;
                const ativa = ordem.sort === c.chave;
                return (
                  <th
                    key={c.rotulo}
                    scope="col"
                    className={c.num ? "num" : undefined}
                    aria-sort={ativa ? (ordem.dir === "desc" ? "descending" : "ascending") : undefined}
                  >
                    <button type="button" className="ghost" onClick={() => ordenar(c.chave!)}>
                      {t(c.rotulo)}
                    </button>
                    {c.embaixo && <span className="trace-embaixo-titulo"> · {t(c.embaixo)}</span>}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {linhas.map((x) => (
              <Linha key={x.id} x={x} siglas={siglas} />
            ))}
          </tbody>
        </table>
      </div>
      <ul className="traces-cartoes" style={trocando ? { opacity: 0.55 } : undefined}>
        {linhas.map((x) => (
          <Cartao key={x.id} x={x} siglas={siglas} />
        ))}
      </ul>
      {!pronto && linhas.length === 0 && <Estado tipo="carregando" />}
      {erro && <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: () => buscar(ordem, filtros, 0, alvo) }} />}
      {pronto && !erro && linhas.length === 0 && ativos > 0 && (
        <div className="traces-vazio" data-testid="traces-vazio">
          <p className="muted">{t("Nenhum trace para estes filtros.")}</p>
          <button type="button" className="ghost" onClick={limpar}>
            {t("Limpar filtros")}
          </button>
        </div>
      )}
      {/* a factory sem trace: diz o nome e leva de volta a todas (o período fica no endereço) */}
      {pronto && !erro && linhas.length === 0 && ativos === 0 && idDaFactory !== null && (
        <Estado
          tipo="vazio"
          texto={t("A factory «{nome}» ainda não tem traces.", { nome: nomeDaFactory })}
          acao={{ rotulo: t("Todas as factories"), onClick: () => window.history.pushState(null, "", `${window.location.pathname}${enderecoDaFactory(window.location.search, null)}`) }}
        />
      )}
      {/* com recorte e sem filtro, a culpa não é de nenhum filtro: o recorte ainda não tem trace (sem botão de limpar) */}
      {pronto && !erro && linhas.length === 0 && ativos === 0 && alvo !== null && idDaFactory === null && (
        <div className="traces-vazio" data-testid="traces-vazio">
          <p className="muted">{t("Nenhum trace neste recorte ainda.")}</p>
        </div>
      )}
      {restam > 0 && (
        <button type="button" onClick={() => buscar(ordem, filtros, linhas.length, alvo)}>
          {t("Mostrar mais {n}", { n: Math.min(PAGINA, restam) })}
        </button>
      )}
    </>
  );
}
