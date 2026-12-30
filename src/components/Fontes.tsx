"use client";
// A aba Ingestão diz de onde vêm os dados, como o painel os lê e por que isso importa. O detalhe técnico fica recolhido.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { Aviso, AvisoTipo, Efeito, Fonte, FonteId, Leitura, Parte, ParteId, Situacao } from "@/lib/fontes";
import { localAtual, t as geral, type Chave as ChaveGeral } from "@/lib/idioma";
import TEXTOS_DAQUI from "@/i18n/fontes.json";
import { Estado } from "./Estado";
import { useIdioma } from "./Idioma";
import { useBatida, useBusca, useLiveCalmo } from "./data";
import { dataCurta, dateTime, int } from "./format";
import "./fontes.css";
import { AoVivo } from "./AoVivo";
import { useCaminho } from "./Caminho";

// A tabela desta aba é lida aqui porque `src/lib/idioma.ts` ficou fora do contrato; somá-la lá tira este `t` local.
type Chave = ChaveGeral | keyof typeof TEXTOS_DAQUI;
/** Traduz pelos textos desta aba; o que não está neles vem da tabela geral. */
function t(chave: Chave, valores: Record<string, string | number> = {}): string {
  if (!Object.hasOwn(TEXTOS_DAQUI, chave)) return geral(chave as ChaveGeral, valores);
  const [es, en] = TEXTOS_DAQUI[chave as keyof typeof TEXTOS_DAQUI];
  const lingua = localAtual().slice(0, 2);
  const texto = lingua === "es" ? es! : lingua === "en" ? en! : chave;
  return texto.replace(/\{(\w+)\}/g, (lugar, nome: string) => String(valores[nome] ?? lugar));
}

const NOME: Record<FonteId, string> ={ claude: "Claude Code", codex: "Codex", factory: "Factory", orca: "Orca" };
const IDS: FonteId[] = ["claude", "codex", "factory", "orca"];
const O_QUE_E: Record<FonteId, Chave> = {
  claude: "conversas, subagentes e chamadas aos modelos",
  codex: "uma conversa por arquivo",
  factory: "contratos, resultados e lições de cada trabalho",
  orca: "tarefas, conversas dos bots e pastas de trabalho",
};
const PARTE: Record<ParteId, Chave> = {
  conversas: "Conversas", subagentes: "Conversas de subagentes", chamadas: "Registro de chamadas aos modelos",
  resultados: "Resultados", contratos: "Contratos", aceites: "Aceites", recibos: "Recibos", licoes: "Lições", decisoes: "Decisões",
  tarefas: "Tarefas", chats: "Conversas dos bots", pastas: "Pastas de trabalho", comentarios: "Comentários",
};
const ABAS: [Chave, string][] = [["Dashboard", "/"], ["Factories", "/factories"], ["Tarefas", "/tarefas"], ["Execuções", "/execucoes"], ["Traces", "/traces"], ["FinOps", "/finops"]];
const PASSOS: Chave[] = [
  "Confere a cada segundo o que mudou",
  "Lê só as linhas novas",
  "Só abre para ler: nada é alterado nem apagado",
  "Substitui senhas e chaves conhecidas por um aviso",
  "Guarda tudo só neste computador",
];

type Marca = "ok" | "alerta" | "espera" | "nota";
const SINAL: Record<Marca, string> = { ok: "✓", alerta: "⚠", espera: "◐", nota: "○" };
/** Símbolo da marca de estado, escondido do leitor de tela. */
const Icone = ({ marca }: { marca: Marca }) => (
  <span className="fontes-icone" data-marca={marca} aria-hidden="true">{SINAL[marca]}</span>
);

/** "há 4 segundos", "há 2 horas": no idioma de agora. Relógio adiantado conta como zero. */
function haQuanto(iso: string, agora: number): string {
  const s = Math.max(0, Math.floor((agora - Date.parse(iso)) / 1000));
  const [n, unidade] = s < 60 ? [s, "second" as const] : s < 3600 ? [s / 60, "minute" as const] : s < 86_400 ? [s / 3600, "hour" as const] : [s / 86_400, "day" as const];
  return new Intl.RelativeTimeFormat(localAtual(), { numeric: "always" }).format(-Math.floor(n), unidade);
}
/** Hora e minuto de um instante ISO. */
const hora = (iso: string) => dataCurta(iso).slice(-5);
/** Data de um instante ISO. */
const dia = (iso: string) => dateTime(iso).slice(0, 10);

/** "18.540 linhas" ou "1,3 milhão de linhas". */
function linhas(n: number): string {
  if (n === 1) return t("1 linha");
  if (n < 1_000_000) return t("{n} linhas", { n: int(n) });
  const milhoes = Math.round(n / 100_000) / 10;
  const texto = milhoes.toLocaleString(localAtual());
  return milhoes < 2 ? t("{n} milhão de linhas", { n: texto }) : t("{n} milhões de linhas", { n: texto });
}
/** "1 arquivo" ou "N arquivos". */
const arquivos = (n: number) => (n === 1 ? t("1 arquivo") : t("{n} arquivos", { n: int(n) }));

/** A frase de cima: o que está acontecendo com a leitura, e a marca dela. */
function fala(s: Situacao, agora: number): { marca: Marca; texto: string } {
  switch (s.tipo) {
    case "em-dia": return { marca: "ok", texto: s.quando === null ? t("Tudo em dia.") : t("Tudo em dia. A última novidade chegou {quando}.", { quando: haQuanto(s.quando, agora) }) };
    case "parada": return { marca: "alerta", texto: t("A leitura parou em {hora}. Os números das outras abas podem estar menores que o real.", { hora: hora(s.desde) }) };
    case "sumiu": return { marca: "alerta", texto: t("O painel não encontra mais a pasta do {fonte}. O que ele fizer agora não aparece nas outras abas.", { fonte: nomeDa(s.fonte) }) };
    case "nao-abriu": return { marca: "alerta", texto: s.quantos === 1 ? t("1 arquivo não abriu. O que está nele não aparece nas outras abas.") : t("{n} arquivos não abriram. O que está neles não aparece nas outras abas.", { n: int(s.quantos) }) };
    case "orca": return { marca: "espera", texto: t("O Orca não responde desde {hora}. Tarefas e conversas dos bots estão paradas nesse ponto.", { hora: hora(s.desde) }) };
    case "primeira": return { marca: "espera", texto: t("Lendo pela primeira vez: {n} arquivos até agora. As outras abas ainda estão incompletas.", { n: int(s.quantos) }) };
    case "vazio": return { marca: "nota", texto: t("Nenhum registro encontrado ainda. Quando um agente trabalhar neste computador, ele aparece aqui.") };
  }
}
/** Só "Claude Code" passa pela tabela; os outros nomes de produto são iguais nos três idiomas. */
const nomeDa = (id: FonteId): string => (id === "claude" ? t("Claude Code") : NOME[id]);

const HORA_MS = 3_600_000;
/** Estado de uma fonte: pasta sumida, leitura parada, Orca sem resposta, nada encontrado, sem novidade há mais de 1 h ou em dia. */
function estadoDa(f: Fonte, s: Situacao, agora: number, orcaAusente: boolean): { marca: Marca; texto: Chave } {
  if (f.sumiu) return { marca: "alerta", texto: "Pasta não encontrada" };
  if (s.tipo === "parada") return { marca: "alerta", texto: "Leitura parada" };
  if (f.id === "orca" && s.tipo === "orca") return { marca: "espera", texto: "Não responde" };
  if (f.id === "orca" && orcaAusente) return { marca: "nota", texto: "O Orca não foi encontrado. Ele é opcional: sem ele, Tarefas e Quadro ficam vazios." };
  if (!f.partes.some((p) => p.quantos > 0)) return { marca: "nota", texto: "Nada encontrado" };
  return f.ultima !== null && agora - Date.parse(f.ultima) > HORA_MS ? { marca: "nota", texto: "Sem novidade" } : { marca: "ok", texto: "Em dia" };
}

/** Linhas do desenho: de cada altura à esquerda até o meio, ou do meio até cada altura à direita. No celular, um traço com ponta de seta. */
function Liga({ alturas, saida = false }: { alturas: number[]; saida?: boolean }) {
  return (
    <div className="fontes-liga" aria-hidden="true">
      <svg className="fontes-setas" viewBox="0 0 56 162" preserveAspectRatio="none">
        {alturas.map((y) => <path key={y} d={saida ? `M2 81 C28 81 26 ${y} 48 ${y}` : `M4 ${y} C30 ${y} 26 81 48 81`} />)}
        {(saida ? alturas : [81]).map((y) => <path key={y} d={`M47 ${y - 4} 53 ${y} 47 ${y + 4}`} />)}
      </svg>
      <span className="fontes-ponta" data-testid="seta" />
    </div>
  );
}

/** Quantidade de uma parte, com as linhas quando há contagem. */
const contagem = (p: Parte): string => (p.linhas === null ? int(p.quantos) : `${int(p.quantos)} · ${linhas(p.linhas)}`);

/** Linha recolhível de uma fonte: estado, quantidade, última novidade e partes; sem data, diz isso. */
function LinhaDaFonte({ f, s, agora, orcaAusente }: { f: Fonte; s: Situacao; agora: number; orcaAusente: boolean }) {
  const e = estadoDa(f, s, agora, orcaAusente);
  return (
    <details className="fontes-fonte" data-testid={`fonte-${f.id}`} data-marca={e.marca}>
      <summary>
        <span className="fontes-nome"><strong>{nomeDa(f.id)}</strong> <span className="muted">{t(O_QUE_E[f.id])}</span></span>
        <span className="fontes-quantos">{f.id !== "orca" ? arquivos(f.quantos) : f.quantos === 1 ? t("1 tarefa") : t("{n} tarefas", { n: int(f.quantos) })}</span>
        <span className="fontes-quando" title={f.ultima ? dateTime(f.ultima) : undefined}>{f.ultima ? haQuanto(f.ultima, agora) : t("sem data registrada")}</span>
        <span className="fontes-estado" data-marca={e.marca}><Icone marca={e.marca} />{t(e.texto)}</span>
      </summary>
      <ul>
        {f.partes.map((p) => (
          <li key={p.id}>
            <span>{t(PARTE[p.id])}</span>
            <span className="fontes-quantos">{contagem(p)}</span>
          </li>
        ))}
      </ul>
    </details>
  );
}

const AVISO: Record<AvisoTipo, { marca: Marca; titulo: Chave }> = {
  "nao-abriu": { marca: "alerta", titulo: "Arquivo que não abriu" },
  consumo: { marca: "espera", titulo: "Registro novo com tokens que o painel ainda não soma" },
  incoerente: { marca: "espera", titulo: "Registro com números que não fecham" },
  quebrada: { marca: "nota", titulo: "Linha gravada pela metade" },
  novo: { marca: "nota", titulo: "Registro novo que o painel ainda não usa" },
};
// a ordem das chaves de AVISO é a de gravidade (a mesma do servidor)
const GRAVIDADE = Object.keys(AVISO);
/** Ordena os avisos pela gravidade. */
const porGravidade = (a: Aviso, b: Aviso) => GRAVIDADE.indexOf(a.tipo) - GRAVIDADE.indexOf(b.tipo);
const EFEITO: Record<Efeito, Chave> = {
  mexe: "Entra nos números das outras abas.",
  "nao-mexe": "Não entra nos números: a linha não tem consumo.",
  "sem-dado": "Pode ter tokens que o painel não consegue ler: o efeito não se sabe.",
};

/** Área de transferência negada ou ausente: só deixa de copiar. */
const Copiar = ({ texto }: { texto: string }) => (
  <button type="button" className="fontes-copiar" onClick={() => void navigator.clipboard?.writeText(texto).catch(() => {})}>{t("Copiar")}</button>
);

/** Aviso da leitura, com o efeito nos números e os exemplos de arquivo e linha. */
function LinhaDoAviso({ a }: { a: Aviso }) {
  const [aberto, setAberto] = useState(false);
  // no celular a lista mostra três (CSS); `todos` abre o resto
  const [todos, setTodos] = useState(false);
  const lista = useRef<HTMLUListElement>(null);
  const restam = a.exemplos.length - 3;
  // o botão some no clique: o foco vai para o "Copiar" do quarto
  useEffect(() => {
    if (todos) lista.current?.querySelectorAll<HTMLButtonElement>(".fontes-copiar")[3]?.focus();
  }, [todos]);
  const { marca, titulo } = AVISO[a.tipo];
  return (
    <li data-testid="fontes-aviso" data-tipo={a.tipo} data-linhas={a.linhas}>
      <Icone marca={marca} />
      <div>
        <p><strong>{t(titulo)}</strong>{(a.tipo === "novo" || a.tipo === "consumo") && <> {a.nome !== null ? <code>{a.nome}</code> : t("sem tipo")}</>}</p>
        <p className="muted">{t(EFEITO[a.efeito])}</p>
        {a.exemplos.length > 0 && (
          <button type="button" className="fontes-ver" aria-expanded={aberto} onClick={() => { setAberto(!aberto); setTodos(false); }}>{t("Ver arquivo e linha")}</button>
        )}
        {aberto && (
          <ul className="fontes-exemplos" ref={lista} data-todos={todos || undefined}>
            {a.exemplos.map((e) => <li key={`${e.arquivo}:${e.linha}`} data-testid="fontes-exemplo"><code>{e.arquivo}:{e.linha}</code><Copiar texto={`${e.arquivo}:${e.linha}`} /></li>)}
          </ul>
        )}
        {aberto && !todos && restam > 0 && (
          <button type="button" className="fontes-mais" onClick={() => setTodos(true)}>{restam === 1 ? t("Ver o outro") : t("Ver os outros {n}", { n: int(restam) })}</button>
        )}
      </div>
      <span className="fontes-quantos">{linhas(a.linhas)}</span>
    </li>
  );
}

/** Aba Ingestão: de onde vêm os dados e o estado da leitura; mostra carregando ou erro enquanto não há dado. */
export function Fontes() {
  useIdioma();
  // o nome da aba mora na faixa, fora da linha do conteúdo
  const { mostraTitulo } = useCaminho();
  // sem JavaScript a faixa não existe: o título vai no HTML inicial, e some depois que a faixa o leva (não repete)
  const [naFaixa, setNaFaixa] = useState(false);
  useLayoutEffect(() => {
    setNaFaixa(true);
    mostraTitulo("Ingestão");
    return () => mostraTitulo(null);
  }, [mostraTitulo]);
  // a batida: a leitura parada não manda aviso, então a página pergunta sozinha
  const { data, falhou, tentar, certo } = useBusca<{ leitura: Leitura }>("/api/ingest", useLiveCalmo(5_000) + useBatida(15_000));
  const l = data?.leitura;
  return (
    <main className="page fontes">
      {!naFaixa && <h1 className="sr-only">{t("Ingestão")}</h1>}
      <div className="ao-cab">
        <AoVivo dados={certo} />
      </div>
      {/* com dado na tela, a falha não mexe em nada: a pílula diz desde quando ele é */}
      {!l && (falhou ? <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} /> : <Estado tipo="carregando" />)}
      {l && <Corpo l={l} />}
    </main>
  );
}

/** Conteúdo da aba com a leitura: situação, caminho dos dados, fontes e detalhes. */
function Corpo({ l }: { l: Leitura }) {
  const agora = Date.parse(l.agora);
  const { marca, texto } = fala(l.situacao, agora);
  const { total, confianca } = l;
  const [antes, depois] = t("Para voltar a ler, feche o painel e abra de novo com {comando}.").split("{comando}");
  const semPreco = confianca.semPreco.reduce((n, m) => n + m.chamadas, 0);
  return (
    <>
      <section className="fontes-situacao" data-marca={marca} data-testid="fontes-situacao" aria-label={t("Situação da leitura")}>
        <p className="fontes-frase"><Icone marca={marca} /><span>{texto}</span></p>
        {/* só a troca de situação é anunciada: em dia, a frase sai sem o "há N segundos" */}
        <p className="sr-only" role="status">{l.situacao.tipo === "em-dia" ? t("Tudo em dia.") : texto}</p>
        {l.situacao.tipo === "parada" && <p>{antes}<code>{t("npm run start")}</code>{depois} <Copiar texto={t("npm run start")} /></p>}
        <p>{t("O painel não recebe dados de ninguém: ele lê os registros que os agentes deixam neste computador.")}</p>
      </section>

      <section className="card fontes-caminho" data-testid="fontes-caminho" aria-label={t("O caminho dos dados")}>
        <div className="fontes-colunas">
          <div className="fontes-coluna">
            <h2>{t("De onde vem")}</h2>
            <ul className="fontes-pilulas">{IDS.map((id) => <li key={id}>{nomeDa(id)}</li>)}</ul>
          </div>
          <Liga alturas={[18, 60, 102, 144]} />
          <div className="fontes-coluna">
            <h2>{t("O que o painel faz")}</h2>
            <ol className="fontes-no">{PASSOS.map((p) => <li key={p}>{t(p)}</li>)}</ol>
          </div>
          <Liga alturas={[18, 81, 144]} saida />
          <div className="fontes-coluna">
            <h2>{t("Onde aparece")}</h2>
            <ul className="fontes-pilulas fontes-abas">{ABAS.map(([nome, href]) => <li key={href}><a href={href}>{t(nome)}</a></li>)}</ul>
          </div>
        </div>
        <p className="fontes-porque"><strong>{t("Por que importa:")}</strong> {t("se uma fonte parar de ser lida, os valores e as horas das outras abas ficam menores que o real. Se isso acontecer, o aviso aparece nesta página.")}</p>
      </section>

      <section className="card fontes-lista" data-testid="fontes-lista" aria-label={t("As quatro fontes")}>
        <div className="fontes-cabeca" aria-hidden="true">
          <span>{t("Fonte")}</span><span className="fontes-quantos">{t("O que já foi lido")}</span><span className="fontes-quando">{t("Última novidade")}</span><span>{t("Estado")}</span>
        </div>
        {l.fontes.map((f) => <LinhaDaFonte key={f.id} f={f} s={l.situacao} agora={agora} orcaAusente={l.orcaAusente === true} />)}
      </section>

      <section className="card fontes-detalhes" data-testid="fontes-detalhes" aria-label={t("Detalhes técnicos")}>
        <details data-testid="fontes-avisos">
          <summary>{t("Avisos da leitura")} <span className="muted">{l.avisos.length === 0 ? t("nenhum") : l.avisos.length === 1 ? t("1 motivo") : t("{n} motivos", { n: l.avisos.length })}</span></summary>
          {l.avisos.length === 0 ? <p className="muted">{t("Nenhum aviso: todas as linhas lidas foram entendidas.")}</p> : <ul className="fontes-avisos">{[...l.avisos].sort(porGravidade).map((a) => <LinhaDoAviso key={a.id} a={a} />)}</ul>}
        </details>
        <details data-testid="fontes-como">
          <summary>{t("Como o painel lê")}</summary>
          <ul className="fontes-textos">
            <li>{t("Até agora:")} {[arquivos(total.arquivos), linhas(total.linhas), t("{n} chamadas a modelos", { n: int(total.chamadas) }), ...(total.desde ? [t("desde {dia}", { dia: dia(total.desde) })] : [])].join(" · ")}</li>
            <li>{t("O Orca não tem arquivo: o painel pergunta ao programa dele quando algo muda e confere tudo de novo a cada 60 segundos ou menos.")}</li>
            <li>{t("Se um arquivo original for apagado depois, o que já foi lido continua aqui. Hoje são {n} assim.", { n: int(total.apagados) })}</li>
            <li>{t("De mensagens muito longas, o painel guarda só o começo: os primeiros 32 KB.")}</li>
            {total.desde && <li>{t("O registro mais antigo é de {dia}. O que foi apagado antes de o painel ler não deixa rastro.", { dia: dia(total.desde) })}</li>}
            {l.conferido && <li>{t("Última conferência completa: {quando}.", { quando: haQuanto(l.conferido, agora) })}</li>}
          </ul>
        </details>
        <details data-testid="fontes-confianca">
          <summary>{t("Quanto dá para confiar nos números")}</summary>
          <ul className="fontes-textos">
            <li>{t("Os valores em dólar são uma estimativa: tokens usados × preço oficial da API no dia da chamada.")}</li>
            <li>{confianca.semTokens === 0 ? t("Todas as chamadas trouxeram o número de tokens.") : t("{n} de {total} chamadas vieram sem o número de tokens e ficam fora das somas.", { n: int(confianca.semTokens), total: int(total.chamadas) })}</li>
            <li>{semPreco === 0 ? t("Todos os modelos usados têm preço cadastrado.") : t("{n} chamadas são de modelos sem preço cadastrado: {modelos}.", { n: int(semPreco), modelos: confianca.semPreco.map((m) => m.modelo).join(", ") })}</li>
          </ul>
        </details>
      </section>
    </>
  );
}
