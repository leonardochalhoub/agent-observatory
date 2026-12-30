"use client";
// A aba Agile, visão Quadro (F84): as cinco colunas do Dashboard, com uma faixa por épico (ou por responsável).
// Os dados vêm de `/api/agile` (prop `dados`). A ordem e a Revisão são gravadas nas rotas do Dashboard: a ordem é uma só.
import "./quadro.css";
import "./quadro-epico.css";
import "./muda.css";
import { useEffect, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { comSegundosNaColuna, horaDaConclusao, linkDoQuadro, Marcado, SINAL, useFaixa, useFala, useOrdem, type AutoriaDaTela } from "./Quadro";
import { BotaoPosicao, FaixaFalha, SeloOrdem, useArrasto } from "./MoverCartao";
import { BotaoTirar, ConfirmaTirar, FalhaTirar } from "./TirarCartao";
import { FiltroColuna } from "./FiltroColuna";
import { useBusca } from "./data";
import { periodoDaFaixa, qsDoPeriodo, usePeriodo } from "./FactoryNoTopo";
import { BotaoDaSprint, ChipForaDaSprint, DadosDoPapel, MUDOU_SPRINT, SeletorDePapel, SinaisDoPapel, SprintVazia } from "./sprint-quadro";
import "./sprint-quadro.css";
import { Fala, iniciais, semAcento, type Historia } from "./agile-pecas";
import { diaDeSP, sprintDoAno, type Sprint } from "@/lib/sprint";
import { diasNaColuna, diasUteisRestantes, sinaisDoPapel, type CartaoDoPapel, type Papel } from "@/lib/papel-quadro";
import type { Estado as EstadoDasSprints } from "@/server/agile/sprints";
import { trechoDoArraste, trechoDoBotao, type Acao } from "./arrasto";
import { gravaNoQuadro, TAG, textoDoPe } from "./revisao";
import { contagem, diaDoMarco, int, minutos, tk, usd } from "./format";
import { useIdioma } from "./Idioma";
import { atrasoEmDias, previstosDasSprints, somaDoProjeto } from "@/lib/projeto";
import { chaveDoFiltro, guardaTexto, leTexto, procura, type Achado, type Campo } from "@/lib/filtro-quadro";
import { datas, t, type Chave } from "@/lib/idioma";
import type { Trabalho } from "@/server/agile/trabalho";
import { faixaAberta, faixasDoQuadro, leEndereco, mudaFaixa, separaFaixas, textoDasFaixas, trocaPor, type Endereco, type FaixaDoQuadro, type Por } from "@/lib/quadro-agile";
import type { IdColuna } from "@/server/quadro";

export interface EpicoDoQuadro {
  chave: string;
  factory: string;
  nome: string;
  objetivo: string;
  cor: string;
}
/** A história como `/api/agile` a manda: a árvore usa os mesmos campos, mais os da ordem (folha 1). */
export type HistoriaDoQuadro = Historia & {
  lugar: number | null;
  revisao: boolean;
  estado: { codigo: string; texto: string } | null;
  desde: string | null;
};
export interface DadosDoQuadro {
  epicos: EpicoDoQuadro[];
  historias: HistoriaDoQuadro[];
  ordem: { versao: number; lista: number[] };
  /** a autoria da ordem, como em `/api/quadro` */
  autoria?: AutoriaDaTela;
}

/** A coluna como `useOrdem` a espera (a do Dashboard); aqui só entram id, nome e cartões. */
type ColunaDoServidor = Parameters<typeof useOrdem>[0]["colunas"][number];
interface Ui {
  por: string;
  epico: string;
  bots: string[];
  faixas: string;
}

const NOME_DO_PAPEL: Record<Papel, Chave> = { sm: "Scrum Master", po: "Product Owner", pm: "Project Manager" };
const COLUNAS: IdColuna[] = ["planejada", "andamento", "esperando", "erro", "concluida"];
const NOME: Record<IdColuna, Chave> = { planejada: "Planejada", andamento: "Em andamento", esperando: "Esperando", erro: "Com erro", concluida: "Concluída" };
/** Três cartões por célula; sem faixa (no quadro geral), a célula mostra doze. */
const LIMITE = 3;
const LIMITE_SEM_FAIXA = 12;
/** Fichas de pessoa no grupo "Responsável": até oito, as de mais histórias abertas primeiro. */
const FICHAS = 8;
/** Dias na coluna a partir dos quais a parada leva o alerta. */
const DIAS_DE_ALERTA = 3;
/** `AAAA-MM-DD` como a data do idioma. */
const dataDe = (dia: string): string => datas(dia.split("-").reverse().join("/"));
/** Valor do épico "sem épico" no endereço e no seletor. */
const SEM = "sem";
/** O papel do endereço (`papel=po`, `papel=pm`); sem ele, ou com outro valor, o Scrum Master. */
const leePapel = (v: string | null): Papel => (v === "po" || v === "pm" ? v : "sm");
/** Os pontos que o dono deu: só vêm com a escala dele. Sem ela, a pessoa ainda não deu, e o cartão diz "seus pontos?". */
const seuDe = (h: Historia): number | null => (h.pontos && "escala" in h.pontos && h.pontos.escala ? h.pontos.valor : null);
/** Põe um parâmetro na URL (ou tira, com valor vazio), sem entrada nova no histórico. */
const poeNaUrl = (nome: string, valor: string) => {
  const url = new URL(window.location.href);
  if (valor) url.searchParams.set(nome, valor);
  else url.searchParams.delete(nome);
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
};

/** O endereço de agora, em texto, para ler com `leEndereco`. */
const queryDe = (u: Ui): string => {
  const p = new URLSearchParams();
  if (u.por) p.set("por", u.por);
  if (u.epico) p.set("epico", u.epico);
  for (const b of u.bots) p.append("bot", b);
  if (u.faixas) p.set("faixas", u.faixas);
  return p.toString();
};

/** Os dados em que o filtro da coluna procura, escritos como o cartão os escreve. */
const camposDe = (h: HistoriaDoQuadro, nomeDo: Map<string, string>): Campo[] => [
  { id: "numero", texto: t("tarefa {n}", { n: h.numero }), visivel: false },
  { id: "chave", texto: h.chave, visivel: true },
  { id: "titulo", texto: h.titulo, visivel: true },
  { id: "bot", texto: h.bot, visivel: true },
  { id: "epico", texto: (h.epico && nomeDo.get(h.epico)) || "", visivel: false },
];

/** O diálogo de Filtros: épico e agrupamento, que só valem ao Aplicar; Esc ou Fechar deixam tudo como estava. */
function FiltrosDoQuadro({ epicos, epico, por, aplica, fecha }: { epicos: EpicoDoQuadro[]; epico: string; por: Por; aplica: (por: Por, epico: string) => void; fecha: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null);
  const uid = useId();
  const [escolha, setEscolha] = useState({ por, epico });
  useEffect(() => {
    if (!dialogo.current?.open) dialogo.current?.showModal();
  }, []);
  return (
    <dialog ref={dialogo} className="agile-dialogo" aria-labelledby={`${uid}-titulo`} onClose={fecha}>
      <form method="dialog" onSubmit={() => aplica(escolha.por, escolha.epico)}>
        <h2 id={`${uid}-titulo`}>{t("Filtros do quadro")}</h2>
        <label className="rotulo" htmlFor={`${uid}-epico`}>{t("Épico")}</label>
        {/* a chave é o valor (o mesmo que `epico=` no endereço): épicos de mesmo nome não se misturam */}
        <select id={`${uid}-epico`} value={escolha.epico} onChange={(e) => setEscolha({ ...escolha, epico: e.target.value })}>
          <option value="">{t("Todos")}</option>
          {epicos.map((e) => (
            <option key={e.chave} value={e.chave}>{e.nome}</option>
          ))}
          <option value={SEM}>{t("Ainda sem épico")}</option>
        </select>
        <label className="rotulo" htmlFor={`${uid}-por`}>{t("Agrupar por")}</label>
        <select id={`${uid}-por`} value={escolha.por} onChange={(e) => setEscolha({ ...escolha, por: e.target.value as Por })}>
          <option value="nada">{t("Sem grupos")}</option>
          <option value="epico">{t("Épico")}</option>
          <option value="bot">{t("Responsável")}</option>
        </select>
        <div className="pe">
          <button type="button" onClick={() => dialogo.current?.close()}>{t("Fechar")}</button>
          <button type="submit">{t("Aplicar")}</button>
        </div>
      </form>
    </dialog>
  );
}

/** O quadro por situação, em faixas por épico ou bot, com sprint, papel, filtros, arrasto e somas; o que não tem medida aparece como "sem dado". */
export function QuadroAgile({ cab, barra, dados, falhou, tentar, factory, q }: { cab: ReactNode; barra?: ReactNode; dados: DadosDoQuadro | null; falhou: boolean; tentar: () => void; factory: string | null; q: string }) {
  const { idioma } = useIdioma();
  const params = useSearchParams();
  const uid = useId();
  // o endereço da visão: começa do que a URL diz e fica nos cliques; cada escolha também vai para a URL
  const [ui, setUi] = useState<Ui>(() => ({ por: params.get("por") ?? "", epico: params.get("epico") ?? "", bots: params.getAll("bot"), faixas: params.get("faixas") ?? "" }));
  // a visão por papel e o chip "Fora da sprint" (`sprint=tudo`); a sprint e os custos vêm de suas rotas, e o quadro refaz depois de gravar
  const [papel, setPapel] = useState<Papel>(() => leePapel(params.get("papel")));
  const [mostraFora, setMostraFora] = useState(() => params.get("sprint") === "tudo");
  const [gravandoSprint, setGravandoSprint] = useState<Set<number>>(() => new Set());
  const [falhaSprint, setFalhaSprint] = useState(false);
  const sprints = useBusca<EstadoDasSprints>(`/api/agile/sprints${factory ? `?factory=${encodeURIComponent(factory)}` : ""}`);
  const custos = useBusca<Partial<Trabalho>>("/api/agile/trabalho");
  // o período da faixa: só a coluna Concluída o segue (ver `noPeriodo`)
  const { escolha } = usePeriodo();
  // `historia=` no endereço (o "Ver no quadro" da tarefa): o foco vai ao cartão dela
  const historiaPedida = Number(params.get("historia")) || null;
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);
  // no celular, a sprint e os papéis ficam atrás de um botão (quadro-epico.css); no computador ele some e tudo fica à vista
  const [sprintAberta, setSprintAberta] = useState(false);
  const [prontasAbertas, setProntasAbertas] = useState(false);
  const [celulasAbertas, setCelulasAbertas] = useState<Set<string>>(() => new Set());
  const [textos, setTextos] = useState<Record<IdColuna, string>>(() => Object.fromEntries(COLUNAS.map((id) => [id, leTexto(chaveDoFiltro("agile", id))])) as Record<IdColuna, string>);
  const [escolhida, setEscolhida] = useState<IdColuna | null>(null);
  const [confirma, setConfirma] = useState<number | null>(null);
  const [gravando, setGravando] = useState<Set<number>>(() => new Set());
  const [falhaTirar, setFalhaTirar] = useState<{ numero: number; titulo: string } | null>(null);
  // com um cartão na mão, o quadro fica com os dados de quando ele foi pego (B-15)
  const [segurando, setSegurando] = useState(false);
  const congelado = useRef<DadosDoQuadro | null>(null);
  const dadosAtuais = useRef<DadosDoQuadro | null>(dados);
  dadosAtuais.current = dados;
  const ponteiro = useRef({ x: 0, y: 0 });
  const foraDoGrupo = useRef(false);
  const focar = useRef<number | null>(null);
  // a faixa que o `historia=` abriu por cima do padrão, até a pessoa mexer nela
  const [faixaPedida, setFaixaPedida] = useState<string | null>(null);
  const [revelada, setRevelada] = useState(false);
  const raiz = useRef<HTMLElement>(null);
  const { fala, anuncia } = useFala();

  useEffect(() => {
    /** Guarda onde o ponteiro está. */
    const ponto = (e: PointerEvent) => {
      ponteiro.current = { x: e.clientX, y: e.clientY };
    };
    window.addEventListener("pointermove", ponto);
    return () => window.removeEventListener("pointermove", ponto);
  }, []);

  useLayoutEffect(() => {
    if (focar.current === null) return;
    const alvo = raiz.current?.querySelector<HTMLElement>(`[data-item="${focar.current}"] [data-testid="cartao-posicao"]`);
    focar.current = null;
    alvo?.focus({ preventScroll: true });
  });

  const usa = segurando && congelado.current ? congelado.current : dados;
  const historias = usa?.historias ?? [];
  const porNumero = new Map(historias.map((h) => [h.numero, h] as const));
  const nomeDo = new Map((usa?.epicos ?? []).map((e) => [e.chave, e.nome] as const));
  const pessoas = [...new Set(historias.map((h) => h.bot))];
  const end: Endereco = leEndereco(queryDe(ui), { epicos: (usa?.epicos ?? []).map((e) => e.chave), pessoas });
  const modo: Por = end.por;
  // as fichas: quem tem mais histórias abertas primeiro, no empate o nome; até FICHAS
  /** Quantas histórias não concluídas o bot tem. */
  const abertasDe = (bot: string): number => historias.filter((h) => h.bot === bot && h.coluna !== null && h.coluna !== "concluida").length;
  const fichas = pessoas
    .map((bot) => ({ bot, abertas: abertasDe(bot) }))
    .sort((a, b) => b.abertas - a.abertas || (a.bot < b.bot ? -1 : a.bot > b.bot ? 1 : 0))
    .slice(0, FICHAS);

  // a ordem da coluna inteira (a do servidor, com a que a pessoa pediu por cima): o movimento e o trecho usam ela
  const cheias = Object.fromEntries(COLUNAS.map((id) => [id, historias.filter((h) => !h.revisao && h.coluna === id).sort((a, b) => (a.lugar ?? 0) - (b.lugar ?? 0))])) as Record<IdColuna, HistoriaDoQuadro[]>;
  const colunasDoServidor = COLUNAS.map((id) => ({ id, nome: NOME[id], cartoes: cheias[id].map((h) => ({ numero: h.numero, titulo: h.titulo, esperaVoce: h.esperaVoce })) }));
  const colunasTipo = colunasDoServidor as unknown as ColunaDoServidor[];
  const { naOrdem, aoMover, volta, desfaz, selo, falha, setFalha } = useOrdem({ colunas: colunasTipo, ordem: usa ? { ...usa.ordem, autoria: usa.autoria } : undefined, tentar, anuncia });
  /** A coluna pelo id, no formato que a ordenação usa. */
  const colunaTipo = (id: IdColuna): ColunaDoServidor => colunasTipo.find((c) => c.id === id)!;
  /** As histórias da coluna na ordem em que aparecem. */
  const naTela = (id: IdColuna): HistoriaDoQuadro[] => naOrdem(colunaTipo(id)).cartoes.map((i) => porNumero.get(i.numero)!);
  const ordenadas = Object.fromEntries(COLUNAS.map((id) => [id, naTela(id)])) as Record<IdColuna, HistoriaDoQuadro[]>;

  // a sprint: a aberta, ou a planejada (o alvo de pôr e tirar). Só a aberta filtra, e só com histórias desta factory (B-3, B-4);
  // sem isso o quadro mostra tudo e diz em uma linha (B-1, B-2). Os membros são os da sprint alvo, com o chip para as de fora
  const estadoS = sprints.data;
  const alvo: Sprint | null = estadoS ? (estadoS.aberta ? sprintDoAno(estadoS.aberta.ano, estadoS.aberta.numero) : estadoS.proxima) : null;
  const membros = new Map((estadoS?.membros ?? []).map((m) => [m.numero, m] as const));
  /** Diz se a história é da factory escolhida; sem escolha, todas são. */
  const deFactory = (h: HistoriaDoQuadro): boolean => factory === null || h.factory === factory;
  // quantas histórias desta factory estão na sprint e aparecem no quadro: zero é a sprint aberta vazia (B-2)
  const naSprintDaFactory = historias.filter((h) => h.coluna !== null && deFactory(h) && membros.has(h.numero)).length;
  const filtra = Boolean(estadoS?.aberta) && naSprintDaFactory > 0;
  // a história pedida pelo endereço abre o quadro com ela, mesmo que esteja fora da sprint
  const fora = mostraFora || (historiaPedida !== null && filtra && porNumero.has(historiaPedida) && !membros.has(historiaPedida));
  const foraDaSprint = filtra ? historias.filter((h) => h.coluna !== null && deFactory(h) && !membros.has(h.numero)).length : 0;
  // o quadro está só na sprint quando filtra e o chip está desligado; sinais e dias úteis seguem esse mesmo conjunto (B-5)
  const soSprint = filtra && !fora;
  /** Diz se a história entra quando o quadro está só na sprint. */
  const naVisao = (n: number): boolean => !soSprint || membros.has(n);
  const custosDe = custos.data?.custos ?? {};
  const agora = new Date();
  const alcance = periodoDaFaixa(escolha, agora);
  // a coluna Concluída segue o período: só entra a que terminou nele. As outras mostram o agora, e o intervalo não as muda
  /** A concluída só entra se terminou no período; sem data de fim, segue à vista. */
  const noPeriodo = (h: HistoriaDoQuadro): boolean => {
    // sem `terminadaEm`, nada diz em que período ela caiu: segue visível, com o aviso no lugar da data (B-6)
    if (h.coluna !== "concluida" || !h.terminadaEm) return true;
    const fim = Date.parse(h.terminadaEm);
    return fim >= alcance.from.getTime() && fim < alcance.to.getTime();
  };
  /** Os dados da história que os sinais do papel usam. */
  const cartaoDe = (h: HistoriaDoQuadro): CartaoDoPapel => ({
    coluna: h.coluna,
    dias: h.desde ? diasNaColuna(h.desde, agora) : null,
    esperaVoce: h.esperaVoce,
    epico: h.epico,
    pontos: h.pontos?.valor ?? null,
    seu: seuDe(h),
    custo: custosDe[String(h.numero)] ?? null,
  });
  const diasRestantes = soSprint && alvo !== null && papel === "pm" ? diasUteisRestantes(diaDeSP(agora), alvo.fim) : null;
  const sinais = sinaisDoPapel(papel, historias.filter((h) => deFactory(h) && naVisao(h.numero)).map(cartaoDe), diasRestantes);

  // o que os filtros da página deixam ver: factory escolhida, épico, pessoa e busca
  /** Diz se o texto casa com a busca, sem contar acento. */
  const acha = (x: string) => semAcento(x).includes(q);
  /** Diz se a história casa com a busca, pelo épico, chave, título ou bot. */
  const casa = (h: HistoriaDoQuadro): boolean => {
    if (!q) return true;
    const nome = h.epico ? (nomeDo.get(h.epico) ?? "") : "";
    return (h.epico !== null && acha(`${h.epico} ${nome}`)) || acha(`${h.chave} ${h.titulo} ${h.bot}`);
  };
  /** Diz se a história passa por todos os filtros da página. */
  const passa = (h: HistoriaDoQuadro): boolean =>
    (factory === null || h.factory === factory) &&
    (end.epico === null || (end.epico === SEM ? h.epico === null : h.epico === end.epico)) &&
    (end.bots.length === 0 || end.bots.includes(h.bot)) &&
    naVisao(h.numero) &&
    noPeriodo(h) &&
    casa(h);
  const vis = Object.fromEntries(COLUNAS.map((id) => [id, ordenadas[id].filter(passa)])) as Record<IdColuna, HistoriaDoQuadro[]>;
  // na Concluída, quem cai no mesmo minuto de outro cartão da coluna mostra os segundos (B-3)
  const segundos = comSegundosNaColuna(vis.concluida.map((h) => ({ numero: h.numero, em: h.terminadaEm })));
  // o filtro de cada coluna, por cima do que a página deixa ver
  const achados = new Map<number, Achado>();
  const final = Object.fromEntries(
    COLUNAS.map((id) => {
      const texto = textos[id];
      if (!texto) return [id, vis[id]];
      return [
        id,
        vis[id].filter((h) => {
          const achado = procura(camposDe(h, nomeDo), texto);
          if (achado) achados.set(h.numero, achado);
          return achado !== null;
        }),
      ];
    }),
  ) as Record<IdColuna, HistoriaDoQuadro[]>;

  // as faixas saem do que a página deixa ver (não do filtro da coluna): faixa sem cartão nos filtros da página sai
  const faixas = faixasDoQuadro(COLUNAS.flatMap((id) => vis[id]), usa?.epicos ?? [], modo);
  /** A chave de uma faixa. */
  const chaveDe = (f: FaixaDoQuadro<HistoriaDoQuadro>): string => (f.tipo === "tudo" ? "tudo" : (f.chave ?? SEM));
  // a chave da faixa de uma história, igual à de `chaveDe`: o grupo do arrasto é faixa e coluna
  /** A chave da faixa em que a história cai no agrupamento atual. */
  const chaveDaHistoria = (h: HistoriaDoQuadro): string => (modo === "nada" ? "tudo" : modo === "bot" ? h.bot : (h.epico ?? SEM));
  /** A célula da história: faixa e coluna. */
  const grupoDe = (h: HistoriaDoQuadro): string => `${chaveDaHistoria(h)}|${h.coluna}`;
  const { vivas, prontas } = separaFaixas(faixas);
  // a linha de cada faixa: se está aberta (o padrão mais o que a pessoa mexeu) e se é das prontas
  /** A faixa com o que a tela precisa dela: se abre, e se é das prontas. */
  const linhaDe = (faixa: FaixaDoQuadro<HistoriaDoQuadro>, padrao: boolean, pronta: boolean) => ({
    faixa,
    padrao,
    pronta,
    aberta: modo === "nada" || faixaPedida === chaveDe(faixa) ? true : faixaAberta(padrao, end.faixas, chaveDe(faixa)),
  });
  const linhasVivas = modo === "nada" ? faixas.map((f) => linhaDe(f, true, false)) : vivas.map(({ faixa, aberta }) => linhaDe(faixa, aberta, false));
  const linhasProntas = modo === "nada" || !prontasAbertas ? [] : prontas.map((f) => linhaDe(f, false, true));
  const linhas = [...linhasVivas, ...linhasProntas];

  /** Os cartões filtrados de uma faixa numa coluna. */
  const cartoesDaCelula = (faixa: FaixaDoQuadro<HistoriaDoQuadro>, id: IdColuna): HistoriaDoQuadro[] => {
    const ids = new Set(faixa.hs.map((h) => h.numero));
    return final[id].filter((h) => ids.has(h.numero));
  };
  const limite = modo === "nada" ? LIMITE_SEM_FAIXA : LIMITE;
  /** Diz se alguma célula da coluna passa do limite ou está expandida. */
  const temMais = (id: IdColuna): boolean =>
    linhas.some((l) => cartoesDaCelula(l.faixa, id).length > limite || celulasAbertas.has(`${chaveDe(l.faixa)}|${id}`));
  /** Diz se há célula expandida na coluna. */
  const temAberta = (id: IdColuna): boolean => [...celulasAbertas].some((g) => g.endsWith(`|${id}`));
  /** Recolhe as células da coluna. */
  const recolhe = (id: IdColuna) => setCelulasAbertas((antes) => new Set([...antes].filter((g) => !g.endsWith(`|${id}`))));
  /** Expande ou recolhe uma célula. */
  const alternaCelula = (grupo: string) =>
    setCelulasAbertas((antes) => {
      const novo = new Set(antes);
      if (!novo.delete(grupo)) novo.add(grupo);
      return novo;
    });

  const padraoAba: IdColuna = ordenadas.esperando.some((h) => h.esperaVoce)
    ? "esperando"
    : ordenadas.erro.length > 0 && !ordenadas.andamento.some((h) => h.estado?.codigo === "andamento")
      ? "erro"
      : "andamento";
  const aba = escolhida ?? padraoAba;
  useFaixa(raiz, aba, setEscolhida);
  const erroVazia = vis.erro.length === 0;
  const emRevisao = historias.filter((h) => h.revisao && passa(h)).length;
  const pe = textoDoPe(emRevisao);

  // a volta da tarefa: com `historia=`, abre o que esconde o cartão (célula, faixa, prontos, coluna e filtro guardado)
  useEffect(() => {
    const h = historiaPedida === null ? undefined : porNumero.get(historiaPedida);
    if (!h || h.coluna === null) return;
    const id = h.coluna;
    const k = chaveDaHistoria(h);
    setFaixaPedida(k);
    if (prontas.some((f) => chaveDe(f) === k)) setProntasAbertas(true);
    setCelulasAbertas((antes) => new Set(antes).add(`${k}|${id}`));
    setEscolhida(id);
    setTextos((antes) => ({ ...antes, [id]: "" }));
    setRevelada(true);
  }, [historiaPedida, usa !== null]);
  // depois de revelado, o cartão leva o foco e fica à vista; sprint e custos mudam o que há em volta, e a volta se repete
  useEffect(() => {
    if (!revelada) return;
    const alvoDoLink = raiz.current?.querySelector<HTMLElement>(`[data-testid="quadro-cartao"][data-numero="${historiaPedida}"]`);
    alvoDoLink?.scrollIntoView({ block: "center" });
    alvoDoLink?.focus({ preventScroll: true });
  }, [revelada, sprints.data !== null, custos.data !== null]);

  // o que o cartão e as somas dizem de projeto: tempo, data (só com sprint) e valor
  const periodoDoLink = qsDoPeriodo(escolha);
  const hoje = diaDeSP(agora);
  const previstos = estadoS ? previstosDasSprints(estadoS) : new Map<number, string>();
  const parciais = new Set(custos.data?.parciais ?? []);
  const comFiltro = Boolean(q) || factory !== null || end.epico !== null || end.bots.length > 0 || COLUNAS.some((id) => textos[id] !== "");
  const aVista = COLUNAS.flatMap((id) => final[id]);

  /** `noCabecalho`: a soma do épico que vai na linha do nome, dentro do botão da faixa (um botão não tem `p`). */
  const soma = (hs: HistoriaDoQuadro[], rotulo: string, testid: "soma-epico" | "soma-total", epico?: string, noCabecalho = false) => {
    const s = somaDoProjeto(hs.map((h) => ({ nanoUsd: custosDe[String(h.numero)] ?? null, pontos: h.pontos?.valor ?? null, parcial: parciais.has(h.numero) })));
    /** A ressalva de parcial, com quantas histórias estão sem dado. */
    const semDado = (n: number) => `(${t("parcial: {n} sem dado", { n: int(n) })})`;
    const valor = s.nanoUsd === null ? t("valor: sem dado") : `${usd(s.nanoUsd)}${s.semValor > 0 ? ` ${semDado(s.semValor)}` : s.parciais > 0 ? ` (${t("parcial")})` : ""}`;
    const pontos = s.pontos === null ? t("pontos: sem dado") : `${contagem(s.pontos, "{n} ponto", "{n} pontos")}${s.semPontos > 0 ? ` ${semDado(s.semPontos)}` : ""}`;
    const Quem = noCabecalho ? "span" : "p";
    return (
      <Quem key={epico ?? "total"} className="qp-soma" data-testid={testid} data-epico={epico}>
        {noCabecalho && " · "}
        {rotulo && `${rotulo}: `}
        {contagem(s.historias, "1 história", "{n} histórias")} · <span className="qp-soma-valor" data-testid="soma-valor">{valor}</span> · {pontos}
      </Quem>
    );
  };
  /** O épico da história, ou a chave dos sem épico. */
  const epicoDe = (h: HistoriaDoQuadro): string => h.epico ?? SEM;
  const total = soma(aVista, comFiltro ? t("Total no filtro") : t("Total"), "soma-total");
  // os épicos sem faixa própria na tela (outro agrupamento ou pronto fechado) ganham a linha depois dos cartões
  const comFaixa = new Set(modo === "epico" ? linhas.map((l) => chaveDe(l.faixa)) : []);
  const somasSoltas = [...(usa?.epicos ?? []).map((e) => e.chave), SEM]
    .filter((k) => !comFaixa.has(k))
    .flatMap((k) => {
      const hs = aVista.filter((h) => epicoDe(h) === k);
      return hs.length ? [soma(hs, k === SEM ? t("Ainda sem épico") : (nomeDo.get(k) ?? k), "soma-epico", k)] : [];
    });

  // o endereço: cada escolha vai para a URL com `replaceState` (a visão é que usa `pushState`, em ComoTrabalhamos)
  /** Aplica a escolha e a grava no endereço. */
  const mudaUi = (nova: Ui) => {
    setUi(nova);
    const url = new URL(window.location.href);
    for (const chave of ["por", "epico", "bot", "faixas"]) url.searchParams.delete(chave);
    if (nova.por) url.searchParams.set("por", nova.por);
    if (nova.epico) url.searchParams.set("epico", nova.epico);
    for (const b of nova.bots) url.searchParams.append("bot", b);
    if (nova.faixas) url.searchParams.set("faixas", nova.faixas);
    window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);
  };
  // trocar o agrupamento apaga as faixas mexidas; escolher o mesmo não mexe nelas
  /** Troca o agrupamento; trocar apaga as faixas abertas ou fechadas à mão. */
  const trocaAgrupamento = (p: Por, epico: string = end.epico ?? "") => {
    const nova = p === end.por ? end : trocaPor(end, p);
    mudaUi({ por: nova.por, epico, bots: nova.bots, faixas: textoDasFaixas(nova.faixas) });
  };
  /** Abre ou recolhe uma faixa e grava a escolha. */
  const alternaFaixa = (faixa: FaixaDoQuadro<HistoriaDoQuadro>, padrao: boolean, abertaAgora: boolean) => {
    if (faixaPedida === chaveDe(faixa)) setFaixaPedida(null);
    mudaUi({ ...ui, faixas: textoDasFaixas(mudaFaixa(end.faixas, chaveDe(faixa), !abertaAgora, padrao)) });
  };
  /** Muda o filtro da coluna e o guarda. */
  const mudaTexto = (id: IdColuna, v: string) => {
    setTextos((antes) => ({ ...antes, [id]: v }));
    guardaTexto(chaveDoFiltro("agile", id), v);
  };
  /** Não faz nada. */
  const ignora = () => undefined;

  // o arrasto: a célula é o grupo (mesma faixa e mesma coluna); soltar fora dela não manda nada
  /** Diante de qual cartão o arrastado cairia; fora da própria célula, nenhum. */
  const alvoDoArraste = (numero: number, y: number): number | null => {
    const h = porNumero.get(numero);
    const x = ponteiro.current.x;
    const sob = [...document.querySelectorAll<HTMLElement>(".qe-cel")].find((c) => {
      const r = c.getBoundingClientRect();
      return x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
    });
    foraDoGrupo.current = !h || !sob || sob.dataset.grupo !== grupoDe(h);
    if (foraDoGrupo.current || !h || h.coluna === null || !sob) return null;
    const outros = [...sob.querySelectorAll<HTMLElement>('[data-testid="quadro-item"]')].filter((li) => li.dataset.item !== String(numero));
    const abaixo = outros.find((li) => {
      const r = li.getBoundingClientRect();
      return r.top + r.height / 2 > y;
    });
    if (abaixo) return Number(abaixo.dataset.item);
    const colunaNums = naTela(h.coluna).map((c) => c.numero);
    const resto = colunaNums.filter((n) => n !== numero);
    const ultimo = outros.at(-1);
    return ultimo ? (resto[resto.indexOf(Number(ultimo.dataset.item)) + 1] ?? null) : (colunaNums[colunaNums.indexOf(numero) + 1] ?? null);
  };
  /** Manda o novo trecho da ordem da coluna. */
  const mudaOrdem = (numero: number, id: IdColuna, trecho: number[], colunaNums: number[]) => {
    aoMover(id, { numero, titulo: porNumero.get(numero)?.titulo ?? "", trecho, ordem: [...trecho, ...colunaNums.filter((n) => !trecho.includes(n))] });
  };
  const { mao, aperta, arrastado } = useArrasto(
    (numero, y) => alvoDoArraste(numero, y),
    (numero, abaixoDe) => {
      if (foraDoGrupo.current) return;
      const h = porNumero.get(numero);
      if (!h || h.coluna === null) return;
      const colunaNums = naTela(h.coluna).map((c) => c.numero);
      const trecho = trechoDoArraste(colunaNums, numero, abaixoDe);
      if (!trecho) return;
      focar.current = numero;
      mudaOrdem(numero, h.coluna, trecho, colunaNums);
    },
    (numero) => {
      if (numero !== null) congelado.current = dadosAtuais.current;
      setSegurando(numero !== null);
    },
  );
  /** Move o cartão pelo menu de posição, entre os que estão à vista. */
  const pelaPosicao = (numero: number, acao: Acao, id: IdColuna, cartoes: HistoriaDoQuadro[]) => {
    const colunaNums = naTela(id).map((c) => c.numero);
    const trecho = trechoDoBotao(colunaNums, cartoes.map((c) => c.numero), numero, acao);
    if (!trecho) return;
    focar.current = numero;
    mudaOrdem(numero, id, trecho, colunaNums);
  };

  /** Tira o cartão do quadro, um pedido por vez por história; se falha, avisa. */
  const tira = async (numero: number, titulo: string) => {
    if (gravando.has(numero)) return;
    setFalha(null);
    setFalhaTirar(null);
    setGravando((antes) => new Set(antes).add(numero));
    const ok = await gravaNoQuadro(numero, true);
    setGravando((antes) => {
      const novo = new Set(antes);
      novo.delete(numero);
      return novo;
    });
    setConfirma(null);
    if (ok) tentar();
    else setFalhaTirar({ numero, titulo });
  };

  /** Troca a visão por papel e a grava no endereço. */
  const mudaPapel = (p: Papel) => {
    setPapel(p);
    poeNaUrl("papel", p === "sm" ? "" : p);
  };
  /** Mostra ou esconde as histórias fora da sprint. */
  const mudaFora = () => {
    setMostraFora(!fora);
    poeNaUrl("sprint", fora ? "" : "tudo");
  };
  /** Pôr ou tirar a história da sprint. Um pedido por vez por história; depois, o quadro e a barra refazem a pertença. */
  const pertencaDaSprint = async (numero: number, acao: "entrar" | "sair") => {
    if (gravandoSprint.has(numero)) return;
    setFalhaSprint(false);
    setGravandoSprint((antes) => new Set(antes).add(numero));
    let ok = false;
    try {
      const resp = await fetch("/api/agile/sprints", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ acao, historia: numero, factory: estadoS?.factory }) });
      ok = resp.ok;
    } catch {
      ok = false;
    }
    setGravandoSprint((antes) => {
      const novo = new Set(antes);
      novo.delete(numero);
      return novo;
    });
    sprints.tentar();
    if (ok) window.dispatchEvent(new Event(MUDOU_SPRINT));
    else setFalhaSprint(true);
  };

  /** Pontos, tempo previsto e real, datas, tempo parado e valor do cartão; o que falta aparece como "sem dado". */
  const dadosDoProjeto = (h: HistoriaDoQuadro, id: IdColuna) => {
    const tempo = custos.data?.tempos?.[String(h.numero)];
    const previsto = tempo?.previstoMin ?? null;
    const real = tempo?.realMin ?? null;
    // concluída não está em aberto, mesmo que o servidor mande `aberta` (a causa dele é outra folha)
    const aberto = real !== null && tempo!.aberta && id !== "concluida" ? ` ${t("(em aberto)")}` : "";
    const dataPrevista = previstos.get(h.numero) ?? null;
    const terminada = id === "concluida" && h.terminadaEm ? diaDeSP(new Date(h.terminadaEm)) : null;
    const dataReal = id !== "concluida" ? t("real em aberto") : t("real {r}", { r: terminada ? dataDe(terminada) : t("sem dado") });
    // concluída sem a hora do fim: não dá para dizer se atrasou
    const atraso = id === "concluida" && terminada === null ? null : atrasoEmDias(dataPrevista, terminada, hoje);
    const dias = h.desde ? diasNaColuna(h.desde, agora) : null;
    const nano = custosDe[String(h.numero)] ?? null;
    return (
      <>
        <span className="qp-dado">{h.pontos ? contagem(h.pontos.valor, "{n} ponto", "{n} pontos") : t("Pontos: sem dado")}</span>
        <span className="qp-dado" data-testid="cartao-tempo">
          {`${t("Tempo previsto {p} · real {r}", { p: minutos(previsto), r: minutos(real) })}${aberto}`}
        </span>
        {dataPrevista !== null && (
          <span className="qp-dado" data-testid="cartao-datas">
            {`${t("Data prevista {d}", { d: dataDe(dataPrevista) })} · ${dataReal}`}
            {atraso !== null && atraso > 0 && <span data-alerta=""> ⚠ {contagem(atraso, "atrasou 1 dia", "atrasou {n} dias")}</span>}
          </span>
        )}
        {id !== "concluida" && (
          <span className="qp-dado" data-alerta={dias !== null && dias >= DIAS_DE_ALERTA ? "" : undefined}>
            {dias === null ? t("parado há: sem dado") : `${dias >= DIAS_DE_ALERTA ? "⚠ " : ""}${contagem(dias, "parado há 1 dia", "parado há {n} dias")}`}
          </span>
        )}
        <span className="qp-dado">
          {nano === null ? t("Valor investido: sem dado") : `${t("{valor} investidos", { valor: usd(nano) })}${parciais.has(h.numero) ? ` (${t("parcial")})` : ""}`}
        </span>
      </>
    );
  };

  /** Um cartão do quadro, com os controles de tirar, mudar de posição e pôr na sprint. */
  const cartao = (h: HistoriaDoQuadro, id: IdColuna, grupo: string, cartoes: HistoriaDoQuadro[]) => {
    const confirmando = confirma === h.numero;
    const naMao = mao?.numero === h.numero ? mao : null;
    const Caixa = confirmando ? "div" : "a";
    const link = confirmando ? {} : { href: `/tarefas/${h.numero}`, draggable: false, onDragStart: /** Impede o arrasto nativo do link. */ (e: React.DragEvent) => e.preventDefault() };
    const comentarios = contagem(h.comentarios, "1 comentário", "{n} comentários");
    const epico = h.epico ? nomeDo.get(h.epico) : undefined;
    // a Concluída mostra a data e a hora do fim junto do status (B-1, B-2); sem `terminadaEm`, o aviso (B-6)
    const conclusao = id !== "concluida" ? null : !h.terminadaEm ? t("sem data de conclusão") : `${diaDoMarco(h.terminadaEm, agora.getTime())} ${horaDaConclusao(h.terminadaEm, segundos.has(h.numero), idioma)}`;
    return (
      <li
        key={h.numero}
        className="quadro-item"
        data-testid="quadro-item"
        data-item={h.numero}
        data-situacao={id}
        data-grupo={grupo}
        data-arrastando={naMao ? "" : undefined}
        style={naMao ? { position: "fixed", left: naMao.left, top: naMao.top, width: naMao.largura, transform: `translate3d(0, ${naMao.dy}px, 0)` } : undefined}
        data-confirma={confirmando ? "" : undefined}
        onPointerDown={
          confirmando
            ? undefined
            : (e) => {
                ponteiro.current = { x: e.clientX, y: e.clientY };
                aperta(e, h.numero);
              }
        }
        onKeyDown={(e) => {
          if (e.key !== "Escape" || !confirmando) return;
          e.stopPropagation();
          setConfirma(null);
        }}
        onClickCapture={(e) => {
          // o clique que o navegador dá ao soltar um arrasto não abre a tarefa; detail 0 é o Enter do teclado
          if (arrastado.current && e.detail > 0) e.preventDefault();
        }}
      >
        <Caixa {...link} className="quadro-cartao" data-testid="quadro-cartao" data-numero={h.numero} data-estado={h.estado?.codigo ?? id} data-espera={h.esperaVoce ? "" : undefined}>
          <span className="quadro-cabeca">
            <span className="quadro-titulo" data-testid="quadro-titulo">
              {/* o lugar do botão de tirar: um float, só na primeira linha */}
              <span className="quadro-tirar-vao" data-testid="cartao-controle" aria-hidden="true" />
              {/* a sigla começa o nome, na primeira linha, com um espaço de texto antes do título */}
              <span className="agile-chave">{h.chave}</span>{" "}
              <Marcado texto={h.titulo} faixas={achados.get(h.numero)?.marcas.titulo} />
            </span>
          </span>
          <span className="qp-dado qp-sit" data-testid="cartao-situacao" data-sit={id}>
            <i aria-hidden="true">
              <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.5">
                {SINAL[id]}
              </svg>
            </i>
            <span>
              {t(NOME[id])}
              {conclusao !== null && ` · ${conclusao}`}
            </span>
          </span>
          {dadosDoProjeto(h, id)}
          <span className="qe-linha">
            {h.comentarios > 0 && (
              <span className="agile-fala" title={comentarios}>
                <Fala />
                {int(h.comentarios)}
              </span>
            )}
            {h.esperaVoce && <span className="qe-voce">{t("espera você")}</span>}
            {!confirmando && (
              <DadosDoPapel papel={papel} seu={seuDe(h)} depois={membros.get(h.numero)?.depois ?? false} />
            )}
          </span>
          {modo === "nada" && epico && (
            <span className="qe-epico">
              <span className="agile-marca" aria-hidden="true" />
              {epico}
            </span>
          )}
        </Caixa>
        {confirmando ? (
          <ConfirmaTirar gravando={gravando.has(h.numero)} tira={() => void tira(h.numero, h.titulo)} cancela={() => setConfirma(null)} />
        ) : (
          <>
            <BotaoTirar titulo={h.titulo} onClick={() => setConfirma(h.numero)} />
            <BotaoPosicao
              titulo={h.titulo}
              noTopo={ordenadas[id][0]?.numero === h.numero}
              primeiro={cartoes[0]?.numero === h.numero}
              ultimo={cartoes.at(-1)?.numero === h.numero}
              move={(acao) => pelaPosicao(h.numero, acao, id, cartoes)}
            />
            {alvo !== null && (
              <BotaoDaSprint dentro={membros.has(h.numero)} titulo={h.titulo} ocupado={gravandoSprint.has(h.numero)} muda={() => void pertencaDaSprint(h.numero, membros.has(h.numero) ? "sair" : "entrar")} />
            )}
          </>
        )}
        {!confirmando && (
          <a className="quadro-link" data-testid="link-tarefas" draggable={false} href={linkDoQuadro(`/?historia=${h.numero}`, periodoDoLink, factory)} aria-label={`${t("Ver nas tarefas")}: ${h.chave}`}>
            {t("Ver nas tarefas")}
          </a>
        )}
      </li>
    );
  };

  /** Uma célula: os cartões até o limite e o botão de ver mais; vazia, diz "Nenhuma aqui". */
  const celula = (l: ReturnType<typeof linhaDe>, id: IdColuna) => {
    const k = chaveDe(l.faixa);
    const grupo = `${k}|${id}`;
    const cartoes = cartoesDaCelula(l.faixa, id);
    const exp = celulasAbertas.has(grupo);
    const mostra = exp ? cartoes : cartoes.slice(0, limite);
    return (
      <div key={id} className="qe-cel" data-situacao={id} data-escolhida={aba === id ? "true" : "false"} data-grupo={grupo}>
        {cartoes.length === 0 && <p className="qe-nenhum">{t("Nenhuma aqui")}</p>}
        <ul className="quadro-lista">{mostra.map((h) => cartao(h, id, grupo, cartoes))}</ul>
        {cartoes.length > limite && (
          <button type="button" className="qe-mais" aria-expanded={exp} onClick={() => alternaCelula(grupo)}>
            {exp ? t("Recolher") : tk("Ver mais {n}", { n: int(cartoes.length - limite) })}
          </button>
        )}
      </div>
    );
  };

  /** Uma faixa: o cabeçalho recolhível (fora do modo nada), com a soma do épico (no modo épico, se houver história à vista) e a grade de colunas. */
  const faixa = (l: ReturnType<typeof linhaDe>) => {
    const k = chaveDe(l.faixa);
    const nome = l.faixa.tipo === "tudo" ? "" : l.faixa.tipo === "epico" ? (l.faixa.chave === null ? t("Ainda sem épico") : (nomeDo.get(l.faixa.chave) ?? l.faixa.chave)) : (l.faixa.chave ?? "");
    const abertas = l.faixa.hs.filter((h) => h.coluna !== null && h.coluna !== "concluida").length;
    // a soma do épico vai na linha do nome; sem história à vista ela não aparece (não há zero para dizer)
    const daFaixa = aVista.filter((h) => epicoDe(h) === k);
    return (
      <section key={`${l.pronta ? "p" : "v"}${k}`} className="qe-faixa" data-faixa={k}>
        {modo !== "nada" && (
          <button
            type="button"
            className="qe-faixa-cab"
            aria-expanded={l.aberta}
            aria-label={abertas === 1 ? t("{nome}, 1 aberta", { nome }) : t("{nome}, {n} abertas", { nome, n: int(abertas) })}
            onClick={() => alternaFaixa(l.faixa, l.padrao, l.aberta)}
          >
            <span className="qe-seta" aria-hidden="true">
              <svg width="12" height="12" viewBox="0 0 12 12">
                <path d="M4 2.5 8 6 4 9.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
              </svg>
            </span>
            {/* a sigla do épico vem antes do nome; "Ainda sem épico" e as faixas de pessoa não têm sigla */}
            {l.faixa.tipo === "epico" && l.faixa.chave !== null && <span className="agile-chave">{l.faixa.chave}</span>}{" "}
            <b>{nome}</b>
            {modo === "epico" && daFaixa.length > 0 && soma(daFaixa, "", "soma-epico", k, true)}
          </button>
        )}
        {l.aberta && (
          <div className="quadro-grade" data-erro={erroVazia ? "vazia" : "cheia"}>
            {COLUNAS.map((id) => celula(l, id))}
          </div>
        )}
      </section>
    );
  };

  return (
    <>
      <div className="agile-cab qe-cab" data-sprint={sprintAberta ? "" : undefined}>
        {cab}
        {barra}
        <div className="qe-barra">
          <div className="qe-visao">
            <div className="qe-modos" role="group" aria-label={t("Visualização do quadro")}>
              <button type="button" aria-pressed={modo === "nada"} onClick={() => trocaAgrupamento("nada")}>{t("Quadro geral")}</button>
              <button type="button" aria-pressed={modo === "epico"} onClick={() => trocaAgrupamento("epico")}>{t("Por épico")}</button>
            </div>
            <button type="button" className="qe-filtros" aria-haspopup="dialog" onClick={() => setFiltrosAbertos(true)}>
              {modo === "bot" ? t("Por responsável") : end.epico !== null ? t("Filtros (1)") : t("Filtros")}
              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                <path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
              </svg>
            </button>
          </div>
          <div className="qe-gente" role="group" aria-label={t("Responsável")}>
            {fichas.map(({ bot, abertas }) => {
              const ativa = end.bots.includes(bot);
              const rotulo = abertas === 1 ? t("{nome}, 1 aberta", { nome: bot }) : t("{nome}, {n} abertas", { nome: bot, n: int(abertas) });
              return (
                <button
                  key={bot}
                  type="button"
                  aria-pressed={ativa}
                  aria-label={bot}
                  title={rotulo}
                  onClick={() => mudaUi({ ...ui, bots: ativa ? end.bots.filter((b) => b !== bot) : [...end.bots, bot] })}
                >
                  <span className="agile-bot" aria-hidden="true">{iniciais(bot)}</span>
                </button>
              );
            })}
          </div>
          <button type="button" className="qe-sprint" data-testid="sprint-abre" aria-expanded={sprintAberta} onClick={() => setSprintAberta(!sprintAberta)}>
            {alvo ? `${t("Sprint {n}", { n: alvo.numero })} · ${t(NOME_DO_PAPEL[papel])}` : t(NOME_DO_PAPEL[papel])}
            <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
              <path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" strokeWidth="1.8" />
            </svg>
          </button>
          <SeletorDePapel papel={papel} muda={mudaPapel} />
          {filtra && usa && <ChipForaDaSprint n={foraDaSprint} aberto={fora} muda={mudaFora} />}
          {usa && historias.length > 0 && <SinaisDoPapel sinais={sinais} />}
        </div>
        {end.bots.length > 0 && (
          <button type="button" className="qe-limpa" onClick={() => mudaUi({ ...ui, bots: [] })}>
            {t("Limpar filtro")}
          </button>
        )}
      </div>
      {filtrosAbertos && (
        <FiltrosDoQuadro
          epicos={usa?.epicos ?? []}
          epico={end.epico ?? ""}
          por={end.por}
          aplica={(por, epico) => trocaAgrupamento(por, epico)}
          fecha={() => setFiltrosAbertos(false)}
        />
      )}
      {falhaSprint && <p role="alert" className="sq-sinais">{t("Não foi possível gravar. A tela foi atualizada.")}</p>}
      <section ref={raiz} className="quadro qe" data-testid="quadro" aria-busy={!usa} aria-labelledby={`${uid}-titulo`}>
        <div className="quadro-cab">
          <h2 id={`${uid}-titulo`}>{t("Quadro do projeto")}</h2>
          <a className="quadro-link" data-testid="ver-tarefas" href={linkDoQuadro("/", periodoDoLink, factory)}>
            {t("Ver nas tarefas")}
          </a>
          {/* o total fica no alto, junto do título: vê-se sem rolar, em qualquer largura */}
          {usa && historias.length > 0 && total}
        </div>
        {!usa && !falhou && (
          <div className="quadro-grade" aria-hidden="true">
            {[0, 1, 2, 3, 4].map((i) => (
              <div key={i} className="quadro-coluna">
                <span className="esqueleto" />
                <span className="esqueleto" />
                <span className="esqueleto" />
              </div>
            ))}
          </div>
        )}
        {!usa && falhou && (
          <div className="agile-vazio" role="alert">
            <p>{t("Não foi possível carregar os dados.")}</p>
            <button type="button" className="agile-todos" onClick={tentar}>{t("Tentar de novo")}</button>
          </div>
        )}
        {usa && historias.length === 0 && <p className="quadro-vazia-geral">{t("Nenhuma tarefa registrada ainda.")}</p>}
        {usa && historias.length > 0 && (
          <>
            {/* as abas do Dashboard (AbasDoQuadro), com rótulo e contagem separados: no celular, ícone e contagem em cima, o nome embaixo */}
            <div role="group" aria-label={t("Escolher coluna")} className="quadro-abas">
              {COLUNAS.map((id) => (
                <button key={id} type="button" data-testid={`aba-${id}`} data-coluna={id} aria-pressed={aba === id} onClick={() => setEscolhida(id)}>
                  <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.5">
                    {SINAL[id]}
                  </svg>
                  <span className="qe-aba-nome">{t(NOME[id])}</span> <span className="qe-aba-total">{vis[id].length}</span>
                </button>
              ))}
            </div>
            {falha && <FaixaFalha titulo={falha.titulo} tentar={falha.tentar} />}
            {falhaTirar && <FalhaTirar titulo={falhaTirar.titulo} tentar={() => void tira(falhaTirar.numero, falhaTirar.titulo)} />}
            {/* sem filtro, a linha diz por que todas estão à vista; sem a resposta de sprints (estadoS nulo), não afirma nada (QS-4) */}
            {estadoS && !filtra && <SprintVazia n={estadoS.aberta ? estadoS.aberta.numero : null} />}
            <div className="qe-cabs">
              <div className="quadro-grade" data-erro={erroVazia ? "vazia" : "cheia"}>
                {COLUNAS.map((id) => {
                  const s = selo(colunaTipo(id));
                  return (
                    <section key={id} className="quadro-coluna" data-coluna={id} data-testid={`coluna-${id}`} data-vazia={vis[id].length === 0 ? "" : undefined} data-escolhida={aba === id ? "true" : "false"} aria-labelledby={`${uid}-${id}`}>
                      <div className="quadro-coluna-cab">
                        <h3 id={`${uid}-${id}`}>{t(NOME[id])}</h3>
                        <p className="quadro-total" data-testid="coluna-total">
                          {vis[id].length}
                          <span className="sr-only">{` ${vis[id].length === 1 ? t("tarefa") : t("tarefas")}`}</span>
                        </p>
                        {vis[id].length > 0 && (
                          <FiltroColuna coluna={t(NOME[id])} texto={textos[id]} ficam={final[id].length} total={vis[id].length} muda={(v) => mudaTexto(id, v)} emUso={ignora} />
                        )}
                        {/* sem tarefa na coluna, o selo de ordem não aparece (B-3) */}
                        {s !== null && vis[id].length > 0 && <SeloOrdem automatica={s.automatica} retorno={s.retorno} volta={() => volta(id)} desfaz={() => desfaz(id)} />}
                        {temMais(id) && (
                          <button
                            type="button"
                            className="quadro-mais"
                            data-testid="coluna-mais"
                            aria-expanded={temAberta(id)}
                            aria-label={t("Recolher {coluna}", { coluna: t(NOME[id]) })}
                            onClick={() => recolhe(id)}
                          >
                            <span className="quadro-mais-texto">{t("Recolher")}</span>
                            <span className="quadro-mais-seta">
                              <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true">
                                <path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke="currentColor" strokeWidth="2" />
                              </svg>
                            </span>
                          </button>
                        )}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
            {linhasVivas.map((l) => faixa(l))}
            {modo !== "nada" && prontas.length > 0 && (
              <button type="button" className="qe-prontos" aria-expanded={prontasAbertas} onClick={() => setProntasAbertas(!prontasAbertas)}>
                {prontas.length === 1 ? t("1 épico pronto, sem nada aberto") : t("{n} épicos prontos, sem nada aberto", { n: int(prontas.length) })}
              </button>
            )}
            {linhasProntas.map((l) => faixa(l))}
            {somasSoltas}
            {pe && (
              <a className="quadro-revisao" data-testid="coluna-revisao" href={`/tarefas?tag=${TAG}`}>
                {t(pe.chave, { n: int(pe.n) })}
              </a>
            )}
            <p className="qp-legenda">{t("⚠ marca data passada ou 3 dias ou mais parado. O valor investido é uma estimativa.")}</p>
          </>
        )}
        <p data-testid="quadro-fala" role="status" className="sr-only">
          {fala}
        </p>
      </section>
    </>
  );
}
