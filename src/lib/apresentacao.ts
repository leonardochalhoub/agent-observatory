// Tokenomics, folha tokenomics-apresentacao (tarefa 293, parte 5): o gerador do HTML que o botão baixa.
// Puro: sem DOM e sem rede. O arquivo sai com CSS e JS embutidos, dez slides em cada idioma (pt, en, es)
// e os números da entrada. Todo texto de dado passa por `escapa`.
import { dolar, horas, numero, tk, type ChaveTk } from "@/components/format";
import { define, IDIOMAS, t, TEXTOS, type Chave, type Idioma } from "@/lib/idioma";
import { medidas } from "@/lib/medidas";
import tabela from "../i18n/apresentacao.json";

// A tabela desta tela entra em TEXTOS, para `t` achar as traduções (como format.ts faz com tokenomics.json).
Object.assign(TEXTOS, tabela);
export type ChaveApr = keyof typeof tabela;
/** Um texto desta tela no idioma de agora. Só aceita chave da tabela `apresentacao.json`. */
export const tr = (chave: ChaveApr, valores?: Record<string, string | number>): string => t(chave as string as Chave, valores);

export type Orientacao = "deitado" | "em-pe";
/** Os tokens de cor da aba (`--tk-*`), lidos no navegador. `card` é opcional: sem ele, vale o `paper`. */
export type Tokens = { paper: string; card?: string; ink: string; muted: string; team: string; fact: string; me: string; line: string; fora: string };
export type Periodo = "24h" | "dia" | "ontem" | "semana" | "mes" | "6meses" | "12meses" | "geral" | "intervalo";
/** O que a aba mostra no momento do clique. Ausência é `null`: nunca zero. */
export type EntradaApresentacao = {
  geradoEm: string;
  de: string;
  ate: string;
  periodo: Periodo;
  factory: string | null;
  tema: "claro" | "escuro";
  tokens: { claro: Tokens; escuro: Tokens };
  total: number | null;
  tres: { agentes: number | null; bots: number | null; aberto: number | null };
  custo: { total: number | null; bots: number | null; factorias: number | null; ligado: number | null; tarefas: number };
  factorias: { nome: string; horas: number | null; custo: number | null; tarefas: number }[];
  bots: { horas: number | null; custo: number | null };
  dias: { dia: string; agente: number | null; relogio: number | null }[];
  horaDoDia: number[] | null;
  equipe: { pessoas: number; provavel: number | null; faixa: [number, number] | null }[];
};
export type Opcoes = { orientacao: Orientacao; idioma?: Idioma };

const ORIENTACAO: Record<Orientacao, { W: number; H: number }> = { deitado: { W: 1920, H: 1080 }, "em-pe": { W: 1080, H: 1920 } };
const TAG: Record<Idioma, string> = { pt: "pt-BR", en: "en", es: "es" };
const IDIOMAS_DO_ARQUIVO: Idioma[] = ["pt", "en", "es"];
/** Os textos de interface do arquivo (botões e dicas), na ordem em que a tela os pede. */
const UI_ARQUIVO = ["Grade", "Tela cheia", "Mais", "Baixar", "Guardar como PDF pelo diálogo de impressão", "Escuro", "Claro", "Anterior", "Próximo", "Ir para", "Grade de slides", "Fechar", "Idioma"];
const ROTULO_PERIODO: Record<Exclude<Periodo, "intervalo">, ChaveTk> = { "24h": "Últimas 24 horas", dia: "Hoje", ontem: "Ontem", semana: "Semana", mes: "Mês", "6meses": "6 meses", "12meses": "12 meses", geral: "Geral" };

/** Escapa & < > e aspas para o texto entrar em HTML, inclusive em atributo. */
export function escapa(texto: string): string {
  return texto.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}

/** "2026-03-14" vira "14/03/2026". A data já vem no calendário que a aba usa. */
const dataBR = (iso: string): string => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;
/** O dia de São Paulo de um instante, aaaa-mm-dd: é o dia que vai no nome e na capa. */
const diaSP = (instante: string): string => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(instante));

/** O nome do arquivo: `tokenomics-AAAA-MM-DD-deitado.html` ou `-em-pe`, com o dia de geração em São Paulo. */
export function nomeDoArquivo(geradoEm: string, orientacao: Orientacao): string {
  return `tokenomics-${diaSP(geradoEm)}-${orientacao === "em-pe" ? "em-pe" : "deitado"}.html`;
}

/** O período que a capa mostra: o nome do período (se não é o intervalo) e as duas datas. */
function textoPeriodo(e: EntradaApresentacao): string {
  const intervalo = tk("de {de} a {ate}", { de: dataBR(e.de), ate: dataBR(e.ate) });
  return e.periodo === "intervalo" ? intervalo : `${tk(ROTULO_PERIODO[e.periodo])}, ${intervalo}`;
}

/** Índice do dia da semana, segunda = 0. Conta ao meio-dia UTC: o dia não muda com o fuso. */
const indiceSemana = (iso: string): number => (new Date(`${iso}T12:00:00Z`).getUTCDay() + 6) % 7;
/** Filtro de tipo: `true` quando o valor é número, `false` quando é `null`. */
const numeroOuNulo = (v: number | null): v is number => v !== null;
/** Soma de uma lista; `null` quando nenhum valor existe (nunca zero para dado que falta). */
const somaOuNulo = (vs: (number | null)[]): number | null => (vs.some(numeroOuNulo) ? vs.reduce<number>((s, v) => s + (v ?? 0), 0) : null);
/** Largura em % de `v` sobre `max`, a partir de zero. */
const pctDe = (v: number, max: number): string => `${max > 0 ? ((100 * v) / max).toFixed(2) : "0.00"}%`;

/** Os dez slides de um idioma. `define` troca o idioma de `numero`, `horas` e `dolar`; quem chama restaura. */
function secoes(e: EntradaApresentacao, L: Idioma): string[] {
  define(L);
  /** Texto da tabela da apresentação no idioma do slide, já escapado para HTML. */
  const T = (c: ChaveApr, v?: Record<string, string | number>) => escapa(tr(c, v));
  /** Texto da tabela da Tokenomics, já escapado para HTML. */
  const K = (c: ChaveTk, v?: Record<string, string | number>) => escapa(tk(c, v));
  /** Texto da tabela geral, já escapado para HTML. */
  const S = (c: Chave, v?: Record<string, string | number>) => escapa(t(c, v));
  /** "Sem dado" no idioma do slide, escapado. */
  const sem = () => S("sem dado");
  /** Horas formatadas e escapadas; `null` vira "sem dado". */
  const hv = (v: number | null) => (v === null ? sem() : escapa(horas(v)));
  /** Valor em US$ formatado e escapado; `null` vira "sem dado". */
  const uv = (v: number | null) => (v === null ? sem() : escapa(dolar(v)));
  /** Nome curto do dia da semana no idioma do slide, sem ponto final; `i` vai de 0 (segunda) a 6 (domingo). */
  const nomeDia = (i: number) => escapa(new Intl.DateTimeFormat(IDIOMAS[L].lang, { weekday: "short", timeZone: "UTC" }).format(new Date(Date.UTC(2026, 0, 5 + i))).replace(/\.$/, ""));
  /** Envolve o corpo na `section` de um slide, marcada com o idioma; `titulo` é o rótulo acessível. */
  const slide = (titulo: string, corpo: string) => `<section class="slide" data-l="${L}" aria-label="${titulo}">${corpo}</section>`;
  /** Barra vertical com altura de 0 a 100% de `max` (mesma unidade de `v`); `v` nulo não desenha nada. */
  const barra = (cls: string, cor: string, v: number | null, max: number) => (v === null ? "" : `<i class="b ${cls}" style="--c:${cor};height:${pctDe(v, max)}"></i>`);
  /** Barra horizontal com largura de 0 a 100% de `max`; `max` zero dá 0%. */
  const trilho = (cor: string, v: number, max: number) => `<div class="trilho"><i style="--c:${cor};left:0;width:${pctDe(v, max)}"></i></div>`;
  const geradoBR = dataBR(diaSP(e.geradoEm));
  const periodo = textoPeriodo(e);
  const factoria = e.factory ?? tk("todas as factories");
  const titulos = {
    capa: T("Tokenomics das factories"),
    total: T("Quanto trabalho foi feito"),
    tempo: T("Onde foi o tempo"),
    custo: T("Quanto custou"),
    factorias: T("Cada factory"),
    dia: T("Dia da semana e hora"),
    equipe: T("Comparação com equipes"),
    descontos: T("O que a conta de equipe desconta"),
    nao: T("O que a conta não prova"),
    fontes: T("De onde vêm os números"),
  };

  // 1. capa: período, factory e data
  const capa = slide(
    titulos.capa,
    `<div class="col capa-in"><p class="rot">Agent Observatory</p><h2 class="cap-t">${titulos.capa}</h2><p class="corpo">${T("Horas de agentes e custo do que a aba mostra.")}</p><div class="meta"><div>${T("Período: {periodo}", { periodo })}</div><div>${T("Factory: {factory}", { factory: factoria })}</div><div>${T("Gerado em {data}", { data: geradoBR })}</div></div></div>`,
  );

  // 2. total: as horas de agente e o gráfico por dia, com a mediana quando há dias
  const agentes = e.dias.map((d) => d.agente).filter(numeroOuNulo);
  const med = medidas(agentes);
  const maxDia = Math.max(0, ...e.dias.flatMap((d) => [d.agente ?? 0, d.relogio ?? 0]));
  const colunasDia = e.dias
    .map((d) => {
      const rotulo = `${escapa(d.dia.slice(8, 10))}`;
      const aria = `${escapa(dataBR(d.dia))}: ${T("Tempo de relógio")} ${hv(d.relogio)}, ${K("Tempo de agente")} ${hv(d.agente)}`;
      return `<div class="gcol" role="img" aria-label="${aria}"><div class="pares">${barra("rel", "var(--rel)", d.relogio, maxDia)}${barra("ag", "var(--ag)", d.agente, maxDia)}</div><span class="glbl">${rotulo}</span></div>`;
    })
    .join("");
  const grafico = e.dias.length
    ? `<div class="graf" style="--n:${e.dias.length}">${colunasDia}</div>`
    : `<p class="rot">${sem()}</p>`;
  const estatistica =
    med === null
      ? ""
      : `<p class="rot">${T("Mediana por dia: {m} (n = {n} dias)", { m: horas(med.mediana), n: String(med.casos) })}</p>` +
        (med.p90 !== null && med.p99 !== null
          ? `<p class="rot">${T("p90 de {p} e p99 de {q}", { p: horas(med.p90), q: horas(med.p99) })}</p>`
          : `<p class="rot">${T("maior dia: {x}", { x: horas(med.maior) })}</p>`);
  const total = slide(
    titulos.total,
    `<h2>${titulos.total}</h2><div class="grid2"><div class="col"><p class="grande">${hv(e.total)}</p><p class="corpo">${T("Horas de agente no recorte")}</p>${estatistica}</div><div class="col"><div class="leg"><span><i class="sw" style="--c:var(--rel)"></i>${T("Tempo de relógio")}</span><span><i class="sw" style="--c:var(--ag)"></i>${K("Tempo de agente")}</span></div>${grafico}<p class="cap">${T("Horas por dia no recorte")}</p></div></div>`,
  );

  // 3. os três tempos: o de agente tem número; o que a aba não mede sai como "sem dado", com o motivo
  const tempos = [e.tres.agentes, e.tres.bots, e.tres.aberto];
  const maxTempo = Math.max(0, ...tempos.map((v) => v ?? 0));
  /** Linha do slide de tempo, em horas, proporcional ao maior dos três tempos; `v` nulo mostra "sem dado" e trilho hachurado. */
  const linhaTempo = (nome: string, v: number | null, sub: string, cor: string) =>
    `<div class="linha tempo"><span class="nome">${nome}</span>${v === null ? `<span class="val sem" data-testid="tempo-sem-dado">${sem()}</span>` : `<span class="val">${hv(v)}</span>`}<span class="sub">${sub}</span>${v === null ? `<div class="trilho"><i class="vazio" style="left:0;width:100%"></i></div>` : trilho(cor, v, maxTempo)}</div>`;
  const naoMedido = T("não medido neste recorte: a aba não tem esta conta");
  const tempo = slide(
    titulos.tempo,
    `<h2>${titulos.tempo}</h2><div class="col" style="gap:36px;flex:1">${linhaTempo(K("Tempo de agente"), e.tres.agentes, T("soma das execuções do recorte"), "var(--ag)")}${linhaTempo(T("Tempo dos bots"), e.tres.bots, e.tres.bots === null ? naoMedido : "", "var(--bots)")}${linhaTempo(T("Tempo com a tarefa aberta"), e.tres.aberto, e.tres.aberto === null ? naoMedido : "", "var(--ab)")}<p class="corpo">${T("Cada linha é uma parte do tempo. Onde falta número, a conta não foi medida.")}</p></div>`,
  );

  // 4. custo: o total em dólar (equivalente de API) e as partes, com o motivo de cada que falta
  const c = e.custo;
  const motivoCusto = S("custo não calculado: falta o preço deste modelo");
  // sem gastos na resposta, nenhum custo tem número: o motivo é esse, não o do preço
  const motivoSemGastos = T("custo não medido neste recorte: a aba não trouxe os gastos");
  const motivoSepara = c.total === null ? motivoSemGastos : T("custo não separado dos bots neste recorte");
  const motivoBots = e.factory !== null ? T("conversas com os bots não são desta factory") : motivoSepara;
  /** Linha do slide de custo em US$, com a parte inteira em % do total. `v` nulo mostra "sem dado", o motivo e hachura; total nulo ou zero fica sem %. */
  const linhaCusto = (nome: string, v: number | null, motivo: string, sub: string) => {
    const tot = c.total;
    const parte = v !== null && tot !== null && tot > 0 ? v : null;
    // sem número, a barra fica hachurada, como a do tempo que a aba não mede
    const barraCusto = v === null || tot === null ? `<i class="vazio" style="left:0;width:100%"></i>` : parte === null ? "" : `<i style="--c:var(--ag);left:0;width:${pctDe(parte, tot)}"></i>`;
    const pct = parte === null || tot === null ? "" : escapa(`${Math.round((100 * parte) / tot)}%`);
    return `<div class="linha duas" data-testid="custo-linha"><span class="nome" data-testid="custo-rotulo">${nome}</span><div class="trilho">${barraCusto}</div><span class="pc">${pct}</span><span class="val" data-testid="custo-valor">${uv(v)}</span>${v === null ? `<span class="sub">${motivo}</span>` : sub ? `<span class="sub">${sub}</span>` : ""}</div>`;
  };
  const custo = slide(
    titulos.custo,
    `<h2>${titulos.custo}</h2><div class="grid2"><div class="col"><p class="grande dinheiro">${uv(c.total)}</p><p class="corpo">${T("Equivalente de API, não é cobrança.")}</p>${c.total === null ? `<p class="rot">${motivoSemGastos}</p>` : ""}</div><div class="col" style="gap:14px;justify-content:center">${linhaCusto(T("Custo total"), c.total, motivoSemGastos, "")}${linhaCusto(S("Conversas com os bots"), c.bots, motivoBots, "")}${linhaCusto(T("Nas factories"), c.factorias, motivoSepara, "")}${linhaCusto(T("Ligado às tarefas do recorte"), c.ligado, motivoCusto, c.tarefas === 1 ? K("1 tarefa") : K("{n} tarefas", { n: numero(c.tarefas) }))}</div></div>`,
  );

  // 5. factories: até cinco barras e "Outros", com o eixo a partir de zero
  const ordem = [...e.factorias].sort((a, b) => (b.horas ?? -1) - (a.horas ?? -1));
  const resto = ordem.slice(5);
  const linhasF = resto.length
    ? [...ordem.slice(0, 5), { nome: t("Outros ({n})" as Chave, { n: resto.length }), horas: somaOuNulo(resto.map((x) => x.horas)), custo: somaOuNulo(resto.map((x) => x.custo)), tarefas: resto.reduce((s, x) => s + x.tarefas, 0) }]
    : ordem;
  const maxF = Math.max(0, ...linhasF.map((x) => x.horas ?? 0));
  /** Legenda de uma factory: custo em US$ e número de tarefas. Sem horas diz que não há dado; sem custo diz que não foi calculado. */
  const detalheF = (x: { horas: number | null; custo: number | null; tarefas: number }) =>
    x.horas === null
      ? T("sem dado: nenhuma hora medida no recorte")
      : [x.custo === null ? K("custo não calculado: falta o preço deste modelo") : escapa(dolar(x.custo)), x.tarefas === 1 ? K("1 tarefa") : K("{n} tarefas", { n: numero(x.tarefas) })].join(" · ");
  const factorias = slide(
    titulos.factorias,
    `<h2>${titulos.factorias}</h2><p class="corpo">${T("Horas e custo de cada factory")}</p>${linhasF.length ? `<div class="facs">${linhasF.map((x) => `<div class="linha"><span class="nome">${escapa(x.nome)}</span><span class="val">${hv(x.horas)}</span>${x.horas === null ? `<div class="trilho"></div>` : trilho("var(--ag)", x.horas, maxF)}<span class="sub">${detalheF(x)}</span></div>`).join("")}</div>` : `<p class="rot">${T("sem dado: nenhuma hora medida no recorte")}</p>`}`,
  );

  // 6. dia da semana (média por dia com dados) e a hora do dia, na altura do texto
  const porDiaSemana: number[][] = [[], [], [], [], [], [], []];
  for (const d of e.dias) if (d.agente !== null) porDiaSemana[indiceSemana(d.dia)]!.push(d.agente);
  const medias = porDiaSemana.map((v) => (v.length ? v.reduce((s, x) => s + x, 0) / v.length : null));
  const maxMedia = Math.max(0, ...medias.map((m) => m ?? 0));
  // dia com dado é uma coluna; dias seguidos sem dado viram uma faixa só ("qui a dom: sem dado"), para o rótulo caber
  /** `true` quando o dia da semana `i` (0 a 6) não tem média. */
  const semDado = (i: number) => (medias[i] ?? null) === null;
  // o rótulo visível leva só o número (o título do gráfico já diz "horas"); o aria-label mantém a unidade
  let colunasSemana = "";
  for (let i = 0; i < 7; ) {
    const m = medias[i] ?? null;
    if (m !== null) {
      colunasSemana += `<div class="gcol" role="img" aria-label="${nomeDia(i)}: ${hv(m)}"><div class="pares">${barra("ag", "var(--ag)", m, maxMedia)}</div><span class="glbl">${nomeDia(i)}<br>${escapa(numero(m, 1))}</span></div>`;
      i++;
      continue;
    }
    let j = i;
    while (j < 6 && semDado(j + 1)) j++;
    const nomes = j > i ? T("{d1} a {d2}", { d1: nomeDia(i), d2: nomeDia(j) }) : nomeDia(i);
    // a hachura fica na linha das barras; a frase vai na linha dos rótulos, fora dela (a altura é a de dois rótulos de dia)
    colunasSemana += `<div class="faixaSem" style="grid-column:span ${j - i + 1}" role="img" aria-label="${nomes}: ${sem()}"><i class="hach"></i><span class="glbl">${nomes}: ${sem()}</span></div>`;
    i = j + 1;
  }
  // sem a hora do dia, ou com todas as horas zeradas, não há pico: o quadro diz "sem dado", nunca zero
  const maiorHora = e.horaDoDia === null ? 0 : Math.max(0, ...e.horaDoDia);
  const horaPico = e.horaDoDia === null || maiorHora <= 0 ? -1 : e.horaDoDia.indexOf(maiorHora);
  const caixaHora =
    horaPico < 0
      ? `<div class="caixa" data-testid="hora-caixa"><p class="corpo"><b>${T("Hora do dia")}</b></p><p class="rot">${T("sem dado: falta a conta por hora deste recorte")}</p></div>`
      : `<div class="caixa" data-testid="hora-caixa"><p class="corpo"><b>${T("Hora do dia")}</b></p><p class="rot">${T("Pico às {hora}: {h} de agente", { hora: `${String(horaPico).padStart(2, "0")}:00`, h: horas(maiorHora) })}</p></div>`;
  const dia = slide(
    titulos.dia,
    `<h2>${titulos.dia}</h2><div class="grid2"><div class="col"><p class="corpo">${T("Média de horas de agente por dia da semana")}</p><div class="graf grafSem" style="--n:7">${colunasSemana}</div></div><div class="col">${caixaHora}</div></div>`,
  );

  // 7. equipe: três tamanhos, sempre "conta em revisão" (a tarefa 295 não está aceita)
  const escalaEq = Math.max(0, ...e.equipe.map((q) => (q.faixa ? q.faixa[1] : (q.provavel ?? 0))));
  /** Posição em % na escala comum das equipes, a partir de dias úteis; só vale com escala maior que zero. */
  const pctEq = (v: number) => `${((100 * v) / escalaEq).toFixed(2)}%`;
  const linhasEq = e.equipe
    .map((q) => {
      const sub = q.provavel === null || q.faixa === null ? `${sem()} · ${T("sem dado: a conta de dias não fechou")}` : T("provável {p} dias úteis, de {lo} a {hi}", { p: numero(q.provavel), lo: numero(q.faixa[0]), hi: numero(q.faixa[1]) });
      const trilhoEq =
        q.faixa === null || escalaEq <= 0
          ? `<div class="trilho"><i class="vazio" style="left:0;width:100%"></i></div>`
          : `<div class="trilho"><i class="faixa" style="left:${pctEq(q.faixa[0])};width:${pctEq(q.faixa[1] - q.faixa[0])}"></i>${q.provavel === null ? "" : `<i class="marca" style="left:${pctEq(q.provavel)}"></i>`}</div>`;
      return `<div class="linha"><span class="nome">${K("{n} pessoas", { n: numero(q.pessoas) })}</span><span class="tag">${T("conta em revisão")}</span><span class="sub">${sub}</span>${trilhoEq}</div>`;
    })
    .join("");
  const equipe = slide(
    titulos.equipe,
    `<h2>${titulos.equipe}<span class="tag">${T("conta em revisão")}</span></h2><p class="corpo">${T("Comparar com equipes de 3, 8 e 20 pessoas, com as horas deste recorte.")}</p><div class="col" style="gap:34px">${linhasEq}<div class="eixoEq"><span>0</span><span>${escapa(numero(escalaEq / 2))}</span><span>${escapa(numero(escalaEq))} ${T("dias úteis")}</span></div></div>`,
  );

  // 8. descontos: nenhum é aplicado nesta conta
  const descontos = slide(
    titulos.descontos,
    `<h2>${titulos.descontos}<span class="tag">${T("conta em revisão")}</span></h2><p class="corpo">${T("A conta de equipe ainda não desconta férias, contratação nem espera.")}</p><div class="caixa"><ul class="lista">${[T("Férias: não descontadas nesta conta."), T("Contratação: não descontada nesta conta."), T("Espera: não descontada nesta conta.")].map((x) => `<li>${x}</li>`).join("")}</ul></div>`,
  );

  // 9. o que a conta não prova
  const nao = slide(
    titulos.nao,
    `<h2>${titulos.nao}</h2><ul class="lista larga">${[T("Não mostra quanto cada pessoa trabalhou."), T("Não prova que o resultado do agente está certo."), T("Não é cobrança: o custo é equivalente de API."), T("A estimativa de pessoa é uma estimativa, não uma medida.")].map((x) => `<li>${x}</li>`).join("")}</ul>`,
  );

  // 10. fontes e data de geração
  const fontes = slide(
    titulos.fontes,
    `<h2>${titulos.fontes}</h2><div class="col" style="gap:34px"><p class="fonte">${T("Fonte: a aba Tokenomics, no período {periodo}.", { periodo })}</p><p class="fonte">${T("As horas vêm das execuções registradas pelas factories.")}</p><p class="fonte">${T("O custo é uma estimativa em equivalente de API.")}</p><p class="fonte">${T("Os números são os da aba no momento em que o arquivo foi gerado.")}</p><p class="fonte">${T("Gerado em {data}", { data: geradoBR })}</p></div>`,
  );

  return [capa, total, tempo, custo, factorias, dia, equipe, descontos, nao, fontes];
}

/** Os textos de interface do arquivo num idioma, para o JS trocar sem recarregar. */
function interfaceDo(L: Idioma): Record<string, string> {
  define(L);
  return Object.fromEntries(UI_ARQUIVO.map((k) => [k, t(k as string as Chave)]));
}

/** As cores e o tamanho do formato: o `:root` do tema claro, e o `escuro` por cima. */
function cssDasCores(tokens: { claro: Tokens; escuro: Tokens }, W: number, H: number, orientacao: Orientacao): string {
  /** Converte os tokens de cor em declarações de variáveis CSS; sem `card`, usa `paper`. */
  const variaveis = (c: Tokens) => {
    const card = c.card ?? c.paper;
    return `--bg:${c.paper};--card:${card};--ink:${c.ink};--mut:${c.muted};--ag:${c.fact};--bots:${c.me};--ab:${c.team};--rel:${c.muted};--eixo:${c.muted};--faixa:${c.line};--trilho:${c.line};--foco:${c.ink};--fora:${c.fora}`;
  };
  const retrato = orientacao === "em-pe";
  // rótulo da semana (só o gráfico do slide 6): 24 px no deitado e 42 px no em pé; a 1272 × 649 sai com ~12 px reais nos dois
  const tamanhos = retrato
    ? "--m:96px;--titulo:56px;--corpo:44px;--rotulo:42px;--rotuloSemana:42px;--grande:140px;--capa:104px;--dinheiro:112px"
    : "--m:96px;--titulo:56px;--corpo:32px;--rotulo:32px;--rotuloSemana:24px;--grande:120px;--capa:96px;--dinheiro:96px";
  return `:root{--W:${W}px;--H:${H}px;--s:0.5;${tamanhos};${variaveis(tokens.claro)}}\nhtml[data-tema=escuro]{${variaveis(tokens.escuro)}}`;
}

/** O CSS fixo do arquivo: só `var(--...)`, nenhuma cor literal. */
const CSS = `*{box-sizing:border-box}
html,body{margin:0;height:100%;background:var(--bg);color:var(--ink);overflow:hidden;font-family:system-ui,"Segoe UI",Roboto,"Helvetica Neue",Arial,sans-serif}
button{font:600 15px system-ui,"Segoe UI",Roboto,Arial,sans-serif;min-height:44px;min-width:44px;padding:0 14px;border:1px solid var(--mut);background:var(--card);color:var(--ink);border-radius:8px;cursor:pointer}
button[aria-pressed=true],button.primario{background:var(--ink);color:var(--bg);border-color:var(--ink)}
button:disabled{opacity:.5;cursor:default}
button:focus-visible{outline:3px solid var(--foco);outline-offset:2px}
.barra{position:fixed;left:0;right:0;height:44px;display:flex;align-items:center;gap:8px;padding:0 10px;z-index:5;background:var(--bg)}
#barraTopo{top:0}
#barraBaixo{bottom:0}
.seg{display:inline-flex}
.seg button{border-radius:0;margin-left:-1px}
.seg button:first-child{border-radius:8px 0 0 8px}
.seg button:last-child{border-radius:0 8px 8px 0}
.esp{flex:1}
.nav{min-width:44px}
#contador{font-size:15px;font-weight:600;min-width:84px;text-align:center;font-variant-numeric:tabular-nums}
.prog{flex:1;height:6px;background:var(--trilho);border-radius:3px;overflow:hidden;min-width:60px}
.prog i{display:block;height:100%;width:0;background:var(--ag);transition:width .2s}
#palco{position:fixed;left:0;right:0;top:44px;bottom:44px;overflow:hidden}
.stage{position:absolute;left:50%;top:50%;width:var(--W);height:var(--H);transform:translate(-50%,-50%) scale(var(--s));transform-origin:50% 50%}
.slide[data-l]{display:none}
html[data-lang=pt] .slide[data-l=pt],html[data-lang=en] .slide[data-l=en],html[data-lang=es] .slide[data-l=es]{display:flex;flex-direction:column}
.slide{position:absolute;inset:0;padding:var(--m);padding-top:calc(var(--m) + 24px);background:var(--bg);opacity:0;visibility:hidden;transition:opacity .2s ease;overflow:hidden}
.slide.on{opacity:1;visibility:visible}
.slide h2{font-size:var(--titulo);line-height:1.15;margin:0 0 40px;font-weight:700}
.slide h2.cap-t{font-size:var(--capa);font-weight:800;line-height:1.05;margin:0 0 36px}
.slide p{margin:0 0 20px}
.grande{font-size:var(--grande);font-weight:800;line-height:1;font-variant-numeric:tabular-nums;margin:0 0 16px}
.dinheiro{white-space:nowrap;font-size:var(--dinheiro)}
.corpo{font-size:var(--corpo);line-height:1.35}
.rot{font-size:var(--rotulo);line-height:1.3;color:var(--mut)}
.sem{color:var(--mut);font-weight:600}
.grid2{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.6fr);gap:72px;flex:1;min-height:0}
html[data-orient=em-pe] .grid2{grid-template-columns:minmax(0,1fr);gap:56px}
html[data-orient=em-pe] .facs{grid-template-columns:1fr}
.col{min-width:0;display:flex;flex-direction:column;gap:18px}
.capa-in{justify-content:center;flex:1}
.cap{font-size:var(--rotulo);color:var(--mut);margin:10px 0 0}
.leg{display:flex;flex-wrap:wrap;gap:8px 28px;font-size:var(--rotulo);color:var(--mut);margin-bottom:16px}
.sw{display:inline-block;width:20px;height:20px;border-radius:3px;vertical-align:-4px;margin-right:8px;background:var(--c)}
.graf{display:grid;grid-template-columns:repeat(var(--n),minmax(0,1fr));gap:8px;flex:1;min-height:0;border-bottom:3px solid var(--eixo)}
.gcol{display:grid;grid-template-rows:minmax(0,1fr) auto;min-width:0;min-height:0}
.faixaSem{display:grid;grid-template-rows:minmax(0,1fr) auto;align-self:stretch;min-width:0;min-height:0}
.hach{display:block;border:3px dashed var(--eixo);border-radius:12px;background:repeating-linear-gradient(135deg,var(--eixo) 0 3px,transparent 3px 14px)}
.faixaSem .glbl{white-space:normal;overflow-wrap:anywhere}
.pares{display:flex;align-items:flex-end;justify-content:center;gap:4px;min-height:0}
.b{display:block;width:40%;max-width:44px;background:var(--c);min-height:2px}
.glbl{font-size:var(--rotulo);color:var(--mut);text-align:center;padding-top:6px;white-space:nowrap;line-height:1.25}
.grafSem .gcol{grid-template-columns:minmax(0,1fr)}
.grafSem .gcol .glbl{justify-self:center}
.grafSem .glbl{font-size:var(--rotuloSemana);font-variant-numeric:tabular-nums;min-height:calc(2lh + 6px)}
html[data-orient=em-pe] .grafSem{gap:40px}
.linha{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:6px 24px;align-items:baseline}
.linha .nome{font-size:var(--corpo);font-weight:600}
.linha .val{font-size:var(--corpo);font-weight:700;font-variant-numeric:tabular-nums;text-align:right}
.linha.tempo .val{grid-column:1/-1;text-align:left}
.linha .sub{grid-column:1/-1;font-size:var(--rotulo);color:var(--mut)}
.linha .trilho{grid-column:1/-1;position:relative;height:36px;background:var(--trilho);border-radius:4px;overflow:hidden}
.linha.duas{grid-template-columns:minmax(0,1fr) auto auto;align-items:center}
.linha.duas .nome{grid-column:1/-1}
.linha.duas .trilho{grid-column:1}
.linha.duas .pc{font-size:var(--rotulo);font-weight:700;min-width:48px;text-align:right;font-variant-numeric:tabular-nums}
.linha.duas .val{grid-column:3}
.trilho i{position:absolute;top:0;bottom:0;background:var(--c)}
.trilho i.vazio{background:repeating-linear-gradient(135deg,var(--eixo) 0 3px,transparent 3px 10px);opacity:.6}
.trilho i.faixa{background:var(--faixa);border:3px dashed var(--mut);box-sizing:border-box}
.trilho i.marca{width:4px;background:var(--ink)}
.facs{display:grid;grid-template-columns:1fr 1fr;gap:34px 72px;flex:1;min-height:0;align-content:start}
.lista{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:26px}
.lista li{font-size:var(--corpo);line-height:1.35;padding-left:44px;position:relative}
.lista li::before{content:"";position:absolute;left:0;top:.55em;width:22px;height:22px;border-radius:50%;background:var(--ag)}
.caixa{border:2px dashed var(--mut);border-radius:12px;padding:28px 32px;background:var(--card);align-self:flex-start}
.tag{display:inline-block;font-size:var(--rotulo);font-weight:700;padding:6px 14px;border-radius:999px;border:2px dashed var(--mut);color:var(--ink);margin-left:16px;vertical-align:middle}
.meta{display:flex;flex-direction:column;gap:14px;font-size:var(--corpo);margin:0}
.meta div{border-left:6px solid var(--ag);padding-left:20px}
.fonte{font-size:var(--rotulo);line-height:1.4;color:var(--mut);margin:0 0 22px}
.eixoEq{display:flex;justify-content:space-between;border-top:3px solid var(--eixo);padding-top:6px;font-size:var(--rotulo);color:var(--mut);font-variant-numeric:tabular-nums}
#grade{position:fixed;inset:0;z-index:20;background:var(--bg);overflow:auto;padding:70px 24px 24px}
#grade[hidden]{display:none}
.fechaG{position:fixed;top:8px;right:10px;z-index:21}
.soNarrow{display:none}
.mais{display:contents}
@media (max-width:600px){
  .soNarrow{display:inline-flex;align-items:center;justify-content:center}
  #bTela{display:none}
  .mais{display:none}
  .mais.aberto{display:flex;flex-direction:column;align-items:stretch;position:fixed;top:44px;left:0;right:0;background:var(--card);padding:12px;gap:12px;border-bottom:2px solid var(--mut);z-index:6}
  .mais.aberto .seg{justify-content:center}
  .mais.aberto #bBaixar,.mais.aberto #bTema{width:100%}
}
.gradeGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(var(--tw,260px),1fr));gap:20px}
.mini{display:flex;flex-direction:column;gap:8px;align-items:stretch;text-align:left;padding:8px;background:var(--card);border-radius:10px;font-size:14px}
.mini .caixaMini{position:relative;width:100%;overflow:hidden;border-radius:6px;background:var(--bg);border:1px solid var(--mut)}
.mini .mini-in{position:absolute;left:0;top:0;width:var(--W);height:var(--H);transform:scale(var(--k));transform-origin:0 0}
.mini .mini-in .slide{opacity:1;visibility:visible;transition:none}
.mini.atual{outline:3px solid var(--ink)}
@media (prefers-reduced-motion:reduce){.slide,.prog i{transition:none}}
@media print{
  @page{margin:0}
  html,body{overflow:visible;height:auto}
  .barra,#grade{display:none!important}
  #palco{position:static;overflow:visible}
  .stage{position:static;transform:none;width:auto;height:auto}
  .slide{position:relative;inset:auto;opacity:1;visibility:visible;transition:none;width:var(--W);height:var(--H);break-after:page}
}`;

/** O JS embutido: navegação por teclado e toque, grade, tema, idioma e impressão. Sem rede, e sem escrever HTML de texto. */
const JS = `(function () {
  "use strict";
  var doc = document.documentElement;
  var pal = document.getElementById("palco");
  var L = CFG.lang, cur = 0, buf = "";
  var todos = Array.prototype.slice.call(document.querySelectorAll("section.slide"));
  function $(id) { return document.getElementById(id); }
  function ui(k) { return CFG.ui[L][k]; }
  function lista() { return todos.filter(function (s) { return s.getAttribute("data-l") === L; }); }
  function titulo(s) { var h = s.querySelector("h2"); return h ? h.textContent : ""; }
  function go(i, force) {
    var els = lista(), n = els.length;
    if (!n) return;
    i = Math.max(0, Math.min(n - 1, i));
    if (!force && i === cur && els[i].classList.contains("on")) return;
    cur = i;
    todos.forEach(function (s) { s.classList.remove("on"); });
    els[i].classList.add("on");
    $("contador").textContent = buf ? ui("Ir para") + " " + buf : (i + 1) + " / " + n;
    $("prog").style.width = (100 * (i + 1) / n).toFixed(2) + "%";
    $("bAnt").disabled = i === 0;
    $("bProx").disabled = i === n - 1;
    document.title = titulo(els[i]) + " · " + (i + 1) + "/" + n;
    try { history.replaceState(null, "", "#" + (i + 1)); } catch (err) {}
  }
  function next() { go(cur + 1); }
  function prev() { go(cur - 1); }
  function textos() {
    $("bGrade").textContent = ui("Grade");
    $("bTela").textContent = ui("Tela cheia");
    $("bMais").textContent = ui("Mais");
    $("bBaixar").textContent = ui("Baixar");
    $("bBaixar").title = ui("Guardar como PDF pelo diálogo de impressão");
    $("bTema").textContent = doc.getAttribute("data-tema") === "escuro" ? ui("Claro") : ui("Escuro");
    $("bAnt").textContent = ui("Anterior");
    $("bAnt").setAttribute("aria-label", ui("Anterior"));
    $("bProx").textContent = ui("Próximo");
    $("bProx").setAttribute("aria-label", ui("Próximo"));
    $("gFecha").textContent = ui("Fechar");
    $("grade").setAttribute("aria-label", ui("Grade de slides"));
    $("grupoIdioma").setAttribute("aria-label", ui("Idioma"));
    Array.prototype.forEach.call(document.querySelectorAll("[data-lang]"), function (b) {
      b.setAttribute("aria-pressed", String(b.getAttribute("data-lang") === L));
    });
  }
  function lang(l) {
    L = l;
    doc.setAttribute("lang", CFG.tags[l]);
    doc.setAttribute("data-lang", l);
    buf = "";
    textos();
    go(cur, true);
    if (!$("grade").hidden) montaGrade();
  }
  function tema() {
    doc.setAttribute("data-tema", doc.getAttribute("data-tema") === "escuro" ? "claro" : "escuro");
    textos();
  }
  function tela() {
    if (!document.fullscreenElement) { if (doc.requestFullscreen) doc.requestFullscreen().catch(function () {}); }
    else if (document.exitFullscreen) document.exitFullscreen();
  }
  function escala() {
    var s = Math.min(window.innerWidth / CFG.W, Math.max(window.innerHeight - 88, 1) / CFG.H);
    doc.style.setProperty("--s", s.toFixed(5));
  }
  function montaGrade() {
    var box = $("gradeGrid");
    while (box.firstChild) box.removeChild(box.firstChild);
    var tw = 260, k = tw / CFG.W;
    box.style.setProperty("--tw", tw + "px");
    lista().forEach(function (s, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "mini" + (i === cur ? " atual" : "");
      b.setAttribute("aria-label", (i + 1) + ". " + titulo(s));
      var caixa = document.createElement("span");
      caixa.className = "caixaMini";
      caixa.style.height = (CFG.H * k).toFixed(1) + "px";
      var dentro = document.createElement("span");
      dentro.className = "mini-in";
      dentro.style.setProperty("--k", k.toFixed(5));
      dentro.appendChild(s.cloneNode(true));
      caixa.appendChild(dentro);
      b.appendChild(caixa);
      var rot = document.createElement("span");
      rot.textContent = (i + 1) + ". " + titulo(s);
      b.appendChild(rot);
      b.addEventListener("click", function () { fechaGrade(); go(i, true); });
      box.appendChild(b);
    });
  }
  function abreGrade() {
    montaGrade();
    $("grade").hidden = false;
    var a = document.querySelector("#gradeGrid .mini.atual") || document.querySelector("#gradeGrid .mini");
    if (a) a.focus();
  }
  function fechaGrade() { $("grade").hidden = true; $("bGrade").focus(); }
  $("bGrade").addEventListener("click", function () { if ($("grade").hidden) abreGrade(); else fechaGrade(); });
  $("gFecha").addEventListener("click", fechaGrade);
  $("grade").addEventListener("click", function (e) { if (e.target.id === "grade") fechaGrade(); });
  $("bTela").addEventListener("click", tela);
  $("bTema").addEventListener("click", tema);
  $("bMais").addEventListener("click", function () {
    var aberto = $("mais").classList.toggle("aberto");
    $("bMais").setAttribute("aria-expanded", String(aberto));
  });
  $("bAnt").addEventListener("click", prev);
  $("bProx").addEventListener("click", next);
  $("bBaixar").addEventListener("click", function () { window.print(); });
  Array.prototype.forEach.call(document.querySelectorAll("[data-lang]"), function (b) {
    b.addEventListener("click", function () { lang(b.getAttribute("data-lang")); });
  });
  if (!document.fullscreenEnabled) $("bTela").hidden = true;
  document.addEventListener("keydown", function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (!$("grade").hidden) {
      if (e.key === "Escape" || e.key === "g" || e.key === "G") { e.preventDefault(); fechaGrade(); }
      return;
    }
    var alvo = e.target && e.target.closest ? e.target.closest("button,input,select,textarea,a") : null;
    if (e.key.length === 1 && e.key >= "0" && e.key <= "9") { buf += e.key; go(cur, true); e.preventDefault(); return; }
    if (e.key === "Enter" && buf) { go(parseInt(buf, 10) - 1, true); buf = ""; go(cur, true); e.preventDefault(); return; }
    if (alvo && (e.key === "Enter" || e.key === " ")) return;
    var tratada = true;
    switch (e.key) {
      case "ArrowRight": case "ArrowDown": case "PageDown": case " ": next(); break;
      case "ArrowLeft": case "ArrowUp": case "PageUp": case "Backspace": prev(); break;
      case "Home": go(0); break;
      case "End": go(lista().length - 1); break;
      case "f": case "F": tela(); break;
      case "g": case "G": abreGrade(); break;
      case "Escape": if (buf) { buf = ""; go(cur, true); } break;
      default: tratada = false;
    }
    if (tratada) e.preventDefault();
  });
  var tx = null, ty = null;
  pal.addEventListener("touchstart", function (e) { tx = e.touches[0].clientX; ty = e.touches[0].clientY; }, { passive: true });
  pal.addEventListener("touchend", function (e) {
    if (tx === null) return;
    var dx = e.changedTouches[0].clientX - tx, dy = e.changedTouches[0].clientY - ty;
    tx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) { if (dx < 0) next(); else prev(); }
  }, { passive: true });
  window.addEventListener("resize", escala);
  window.addEventListener("hashchange", function () {
    var n = parseInt(location.hash.slice(1), 10);
    if (n > 0) go(n - 1, true);
  });
  var h0 = parseInt(location.hash.slice(1), 10);
  if (h0 > 0) cur = h0 - 1;
  escala();
  textos();
  go(cur, true);
})();`;

/** O HTML do arquivo baixado: um só arquivo, com CSS e JS embutidos, sem link, imagem, fonte nem pedido de rede. */
export function geraApresentacao(e: EntradaApresentacao, opcoes: Opcoes): string {
  const idioma = opcoes.idioma ?? "pt";
  const { W, H } = ORIENTACAO[opcoes.orientacao];
  try {
    const slides = IDIOMAS_DO_ARQUIVO.flatMap((L) => secoes(e, L));
    const ui = Object.fromEntries(IDIOMAS_DO_ARQUIVO.map((L) => [L, interfaceDo(L)]));
    define(idioma);
    const titulo = escapa(tr("Tokenomics das factories"));
    const cfg = { W, H, lang: idioma, tags: TAG, ui };
    // "<" vira escape para o JSON nunca fechar a tag <script> antes da hora
    const json = JSON.stringify(cfg).replace(/</g, "\\u003c");
    return [
      "<!doctype html>",
      `<html lang="${TAG[idioma]}" data-orient="${opcoes.orientacao}" data-tema="${e.tema}" data-lang="${idioma}">`,
      "<head>",
      '<meta charset="utf-8">',
      '<meta name="viewport" content="width=device-width, initial-scale=1">',
      `<title>${titulo}</title>`,
      "<style>",
      cssDasCores(e.tokens, W, H, opcoes.orientacao),
      CSS,
      "</style>",
      "</head>",
      "<body>",
      '<header class="barra" id="barraTopo">',
      '<button id="bGrade" type="button">Grade</button>',
      '<button id="bTela" type="button">Tela cheia</button>',
      '<span class="esp"></span>',
      '<button id="bMais" type="button" class="soNarrow" aria-expanded="false" aria-controls="mais">Mais</button>',
      '<div class="mais" id="mais">',
      '<button id="bTema" type="button">Escuro</button>',
      '<div class="seg" role="group" id="grupoIdioma" aria-label="Idioma">',
      `<button type="button" data-lang="pt" aria-label="${IDIOMAS.pt.nome}" aria-pressed="false">PT</button><button type="button" data-lang="es" aria-label="${IDIOMAS.es.nome}" aria-pressed="false">ES</button><button type="button" data-lang="en" aria-label="${IDIOMAS.en.nome}" aria-pressed="false">EN</button>`,
      "</div>",
      '<button id="bBaixar" type="button" class="primario">Baixar</button>',
      "</div>",
      "</header>",
      `<main id="palco"><div class="stage" id="pal">${slides.join("")}</div></main>`,
      '<footer class="barra" id="barraBaixo">',
      '<button id="bAnt" type="button" class="nav">Anterior</button>',
      '<div class="prog" aria-hidden="true"><i id="prog"></i></div>',
      '<span id="contador" aria-live="polite">1 / 10</span>',
      '<button id="bProx" type="button" class="nav">Próximo</button>',
      "</footer>",
      '<div id="grade" hidden role="dialog" aria-modal="true" aria-label="Grade de slides">',
      '<button id="gFecha" type="button" class="fechaG">Fechar</button>',
      '<div class="gradeGrid" id="gradeGrid"></div>',
      "</div>",
      "<script>",
      `var CFG = ${json};`,
      JS,
      "</script>",
      "</body>",
      "</html>",
    ].join("\n");
  } finally {
    define(idioma);
  }
}
