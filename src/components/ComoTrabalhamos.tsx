"use client";
// A visão "Como trabalhamos" da aba Agile: as ideias do Manifesto com a prova de cada uma. Só lê `/api/agile/como`.
import "./agile.css";
import "./como-trabalhamos.css";
import "./visoes.css";
import { Fragment } from "react";
import { useSearchParams } from "next/navigation";
import { AoVivo } from "./AoVivo";
import { useBatida, useBusca } from "./data";
import { dataCurta, dateTime, diaCurto, int, numeroAte, tk, usd } from "./format";
import { useIdioma } from "./Idioma";
import { PdfBotao } from "./tokenomics/pdf";
import { selos, type Medida, type Numero, type RespostaComo, type Selo } from "@/lib/como";
import { datas, relogio, t, type Chave } from "@/lib/idioma";
import manifesto from "@/lib/manifesto.json";

// nomes próprios, iguais nos três idiomas
const DORA = String("DORA");
const CALMS = String("CALMS");
const FOWLER = manifesto.autores[5]!;
const URL_FOWLER = "https://martinfowler.com/bliki/DevOpsCulture.html";
const URL_DORA = "https://dora.dev/guides/dora-metrics/";
const URL_DORA_2025 = "https://dora.dev/insights/dora-2025-year-in-review/";
const URL_CALMS = "https://www.atlassian.com/devops/frameworks/calms-framework";
const FONTES: [string, Chave | null][] = [
  ["https://agilemanifesto.org/", null],
  [URL_DORA, "DORA, as cinco medidas"],
  ["https://dora.dev/capabilities/generative-organizational-culture/", "DORA, cultura"],
  [URL_FOWLER, "Martin Fowler, cultura DevOps"],
  ["https://itrevolution.com/articles/the-three-ways-principles-underpinning-devops/", "IT Revolution, os três caminhos"],
  ["https://www.atlassian.com/devops/what-is-devops/devops-culture", "Atlassian, cultura DevOps"],
];
const NOME_DO_SELO: Record<Selo, Chave> = { sim: "cumprido", parte: "em parte", nao: "ainda não" };

/** Número com até uma casa, no idioma da tela. */
const num = (v: number) => numeroAte(v, 1);
const porCento = (v: number) => `${num(v)}%`;

/** O selo tem forma além da cor: cheio com visto, meio cheio ou tracejado. */
function SinalDoSelo({ selo, lado }: { selo: Selo; lado: number }) {
  return (
    <svg viewBox="0 0 14 14" width={lado} height={lado} aria-hidden="true">
      {selo === "sim" ? (
        <>
          <circle cx="7" cy="7" r="6" fill="currentColor" />
          <path d="M4.3 7.2 6.2 9.1 9.7 5.2" fill="none" stroke="var(--color-subtle)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      ) : (
        <circle cx="7" cy="7" r="5.25" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray={selo === "nao" ? "2.3 1.824" : undefined} />
      )}
      {selo === "parte" && <path d="M7 1.75a5.25 5.25 0 0 1 0 10.5Z" fill="currentColor" />}
    </svg>
  );
}

function SeloDaIdeia({ selo }: { selo: Selo }) {
  return (
    <span className="ct-selo" data-selo={selo}>
      <SinalDoSelo selo={selo} lado={14} />
      {t(NOME_DO_SELO[selo])}
    </span>
  );
}

/** As visões da aba, nesta ordem: o valor do endereço (`visao`) e o nome. "" é a árvore. */
const VISOES: [string, Chave][] = [
  ["", "Épicos"],
  ["quadro", "Quadro"],
  ["backlog", "Backlog"],
  ["tempo", "Linha do tempo"],
  ["relatorios", "Relatórios"],
  ["como", "Como trabalhamos"],
  ["agenda", "Agenda"],
  ["pessoas", "Pessoas"],
];

/** As visões da linha do título: botões no computador, lista (`select`) no celular. A troca é só no endereço: os outros parâmetros ficam. */
export function VisoesDaAgile() {
  useIdioma();
  const bruto = useSearchParams().get("visao") ?? "";
  const atual = VISOES.some(([v]) => v === bruto) ? bruto : "";
  const vai = (valor: string) => {
    if (valor === bruto) return;
    const novo = new URLSearchParams(window.location.search);
    if (valor) novo.set("visao", valor);
    else novo.delete("visao");
    const texto = novo.toString();
    window.history.pushState(null, "", texto ? `${window.location.pathname}?${texto}` : window.location.pathname);
  };
  return (
    <>
      <div className="agile-visoes" role="group" aria-label={t("Visão")}>
        {VISOES.map(([valor, nome]) => (
          <button key={valor || "epicos"} type="button" aria-pressed={atual === valor} onClick={() => vai(valor)}>{t(nome)}</button>
        ))}
      </div>
      <select className="agile-visao" aria-label={t("Visão")} value={atual} onChange={(e) => vai(e.target.value)}>
        {VISOES.map(([valor, nome]) => (
          <option key={valor || "epicos"} value={valor}>{t(nome)}</option>
        ))}
      </select>
    </>
  );
}

// ---------- as 16 ideias ----------

interface Base {
  titulo: Chave;
  contra?: Chave;
  /** números que a prova mostra: faltando um, a ideia diz "ainda não medimos" */
  usa: Numero[];
  prova: (n: Record<Numero, number>, dias: number) => [string, string];
  fonte: Chave;
  /** sem regra: conversa só por escrito, sempre em parte */
  regra?: Chave;
  motivo?: Chave;
}

const ORCA: Chave = "Histórico das histórias no Orca, de {de} a {ate}.";
const GITHUB: Chave = "Pull requests juntados no GitHub, de {de} a {ate}.";
const mudancas = (n: Record<Numero, number>) => n.mudouNoMeio + n.reabertas;

const VALORES: Base[] = [
  {
    titulo: "Gente conversando", contra: "mais que processo e ferramenta", usa: ["perguntas", "pararam", "respostas", "respostaMin"], fonte: ORCA,
    motivo: "Em parte porque aqui a conversa é escrita, e quase todo o time é de agentes.",
    prova: (n) => [int(n.perguntas), t("perguntas ao dono, em {n} histórias. As {m} respostas medidas levaram {t} min, na mediana.", { n: int(n.pararam), m: int(n.respostas), t: num(n.respostaMin) })],
  },
  {
    titulo: "Software que funciona", contra: "mais que documento completo", usa: ["entregas", "diasComEntrega", "projetos"], fonte: GITHUB, regra: "ao menos uma entrega por dia",
    prova: (n) => [int(n.entregas), t("entregas juntadas em {d} dias, em {p} projetos.", { d: int(n.diasComEntrega), p: int(n.projetos) })],
  },
  {
    titulo: "Trabalhar com quem pede", contra: "mais que negociar contrato", usa: ["pararam", "diasComODono"], fonte: ORCA, regra: "o dono presente em 8 de cada 10 dias",
    prova: (n) => [int(n.pararam), t("histórias pararam para ouvir o dono antes de seguir.")],
  },
  {
    titulo: "Mudar quando é preciso", contra: "mais que seguir o plano", usa: ["mudouNoMeio", "reabertas"], fonte: ORCA, regra: "ao menos uma mudança aceita",
    prova: (n) => [int(mudancas(n)), t("mudanças aceitas: {a} no meio do caminho e {b} depois de pronto.", { a: int(n.mudouNoMeio), b: int(n.reabertas) })],
  },
];

const PRINCIPIOS: Base[] = [
  {
    titulo: "Entregar valor cedo, e sempre", usa: ["medianaMin", "prontas"], fonte: ORCA, regra: "mediana de até 24 horas",
    prova: (n) => [`${int(n.medianaMin)} min`,t("do pedido ao fim, na mediana de {n} histórias prontas.", { n: int(n.prontas) })],
  },
  {
    titulo: "Aceitar mudança, mesmo tarde", usa: ["mudouNoMeio", "reabertas"], fonte: ORCA, regra: "ao menos uma mudança aceita",
    prova: (n) => [int(mudancas(n)), t("histórias mudaram com o trabalho andando ou já pronto.")],
  },
  {
    titulo: "Entregar a toda hora", usa: ["entregas"], fonte: GITHUB, regra: "ao menos uma entrega por dia",
    prova: (n, dias) => [int(Math.round(n.entregas / dias)),t("entregas por dia, em média.")],
  },
  {
    titulo: "Quem pede e quem faz, juntos todo dia", usa: ["diasComODono"], fonte: "Mensagens digitadas nos chats e respostas no quadro, só a contagem.", regra: "o dono presente em 8 de cada 10 dias",
    prova: (n, dias) => [t("{a} de {b}", { a: int(n.diasComODono), b: int(dias) }), t("dias com o dono escrevendo aos agentes.")],
  },
  {
    titulo: "Dar o que o time precisa, e confiar", usa: ["semParar", "historias"], fonte: ORCA, regra: "ao menos metade das histórias sem parar",
    prova: (n) => [int(n.semParar), t("das {n} histórias andaram sem parar para perguntar.", { n: int(n.historias) })],
  },
  {
    titulo: "Falar direto, sem intermediário", usa: ["comentarios"], fonte: ORCA, motivo: "Em parte porque não há conversa ao vivo.",
    prova: (n) => [int(n.comentarios), t("comentários escritos e nenhuma conversa cara a cara.")],
  },
  {
    titulo: "Progresso é software funcionando", usa: ["etapasAceitas", "etapasRecusadas"], fonte: "Registros da Factory, de {de} a {ate}.", regra: "ao menos uma etapa aceita",
    prova: (n) => [int(n.etapasAceitas), t("etapas passaram no teste e entraram; {n} foram recusadas e refeitas ou paradas.", { n: int(n.etapasRecusadas) })],
  },
  {
    titulo: "Um ritmo que dá para manter", usa: ["madrugadaPct"], fonte: GITHUB, regra: "até 10% das entregas nesse horário",
    motivo: "Em parte porque o computador ainda trabalha de madrugada.",
    prova: (n) => [porCento(n.madrugadaPct), t("das entregas saíram entre 0h e 6h.")],
  },
  {
    titulo: "Cuidado técnico o tempo todo", usa: ["checksVerdes", "checks"], fonte: "GitHub Actions dos projetos, na versão principal.", regra: "ao menos 90% das conferências verdes",
    prova: (n) => [t("{a} de {b}", { a: int(n.checksVerdes), b: int(n.checks) }), t("conferências automáticas verdes na versão principal.")],
  },
  {
    titulo: "Fazer só o necessário", usa: ["ate400Pct"], fonte: GITHUB, regra: "ao menos metade das entregas nesse tamanho",
    motivo: "Em parte porque os lotes ainda são grandes.",
    prova: (n) => [porCento(n.ate400Pct), t("das entregas têm até 400 linhas.")],
  },
  {
    titulo: "O time se organiza", usa: ["comTime", "historias"], fonte: "Execuções lidas por este painel.", regra: "ao menos metade das histórias em time",
    prova: (n) => [int(n.comTime), t("histórias feitas em time: um SUPERVISOR e os especialistas que ele escolhe.")],
  },
  {
    titulo: "Parar, pensar e ajustar", usa: ["licoes"], fonte: "Biblioteca de lições da Factory.", regra: "ao menos uma lição escrita",
    prova: (n) => [int(n.licoes), t("lições escritas a partir de erros reais, hoje regra da Factory.")],
  },
];

interface Ideia extends Base { id: string; no: number; selo: Selo; falta: boolean }

function ideias(m: Medida, base: Base[], quadro: Selo[], prefixo: "valor" | "principio"): Ideia[] {
  return base.map((b, i) => {
    const falta = b.usa.some((k) => m.numeros[k] === null);
    return { ...b, id: `${prefixo}-${i + 1}`, no: i + 1, falta, selo: falta ? "nao" : quadro[i]! };
  });
}

/** "dd/mm"; com o ano quando o período passa de um ano para outro. */
function periodo(p: Medida["periodo"]) {
  const viraOAno = p.de.slice(0, 4) !== p.ate.slice(0, 4);
  const dia = (iso: string) => (viraOAno ? datas(`${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`) : diaCurto(iso));
  return { de: dia(p.de), ate: dia(p.ate) };
}

function Prova({ i, m }: { i: Ideia; m: Medida }) {
  const [numero, frase] = i.falta ? [t("ainda não medimos"), ""] : i.prova(m.numeros as Record<Numero, number>, m.periodo.dias);
  const regra = i.regra ? t("Vale cumprido com {regra}.", { regra: t(i.regra) }) : t("Com conversa só por escrito, fica sempre em parte.");
  return (
    <div className="ct-prova">
      <b>{numero}</b>
      {frase}{" "}
      <details className="ct-fonte">
        <summary>{t("medido")}</summary>
        <span>{t(i.fonte, periodo(m.periodo))} {regra}</span>
      </details>
      {!i.falta && i.selo !== "sim" && <small>{i.selo === "parte" && i.motivo ? t(i.motivo) : regra}</small>}
    </div>
  );
}

function Placar({ valores, principios }: { valores: Ideia[]; principios: Ideia[] }) {
  const todas = [...valores, ...principios];
  const com = (s: Selo) => todas.filter((i) => i.selo === s);
  const vai = (id: string) => document.getElementById(id)?.focus();
  const grupos: [Chave, Chave, Ideia[]][] = [["Valores", "Os 4 valores", valores], ["Princípios", "Os 12 princípios", principios]];
  const quais: [Chave, Selo][] = [["Em parte:", "parte"], ["Ainda não:", "nao"]];
  return (
    <div className="ct-placar">
      <div className="ct-pontos">
        {grupos.map(([nome, rotuloDoGrupo, lista]) => (
          <div key={nome} role="group" aria-label={t(rotuloDoGrupo)}>
            <small aria-hidden="true">{t(nome)}</small>
            <div>
              {lista.map((i) => {
                const rotulo = `${t(i.titulo)}: ${t(NOME_DO_SELO[i.selo])}`;
                return (
                  <button key={i.id} type="button" className="ct-ponto" data-selo={i.selo} aria-label={rotulo} title={rotulo} onClick={() => vai(i.id)}>
                    <SinalDoSelo selo={i.selo} lado={22} />
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>
      <p>
        <b>{int(com("sim").length)}</b> {t("cumpridos")}, <b>{int(com("parte").length)}</b> {t("em parte")}, <b>{int(com("nao").length)}</b> {t("ainda não")}, {t("de {n} ideias: 4 valores e 12 princípios.", { n: int(todas.length) })}
      </p>
      {/* o div separa estas linhas da contagem, que é o único <p> direto do placar */}
      <div>
        {quais.map(([nome, selo]) =>
          com(selo).length === 0 ? null : (
            <p key={selo} className="ct-quais">
              <span>{t(nome)}</span>
              {com(selo).map((i) => (
                <button key={i.id} type="button" onClick={() => vai(i.id)}>{t(i.titulo)}</button>
              ))}
            </p>
          ),
        )}
      </div>
    </div>
  );
}

/** A história contada em cenas, cada uma com o dia e a hora. */
function Historia({ h }: { h: NonNullable<Medida["historia"]> }) {
  const { idioma } = useIdioma();
  /** A hora de uma cena: "14h07" em português, 24 h em espanhol, AM/PM em inglês. */
  const hora = (em: string) => (idioma === "pt" ? em.slice(11, 16).replace(":", "h") : relogio(em.slice(11, 16)));
  return (
    <section id="historia" className="ct-bloco">
      <h2>{t("Primeiro, uma história de verdade")}</h2>
      <p className="ct-corpo">{h.abre[idioma]}</p>
      <ol className="ct-cenas">
        {h.cenas.map((c, i) => (
          <li key={i}>
            <time className="ct-hora" dateTime={c.em}>
              {c.em.slice(0, 10) !== h.cenas[i - 1]?.em.slice(0, 10) && <small>{diaCurto(c.em.slice(0, 10))}</small>}
              {hora(c.em)}
            </time>
            <div>
              <h3>{c.titulo[idioma]}</h3>
              <p>{c.texto[idioma]}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="ct-corpo">
        {t("Custou {valor} em agentes, pelo preço oficial.", { valor: usd(h.nanoUsd) })}{" "}
        <a href={`/tarefas/${h.tarefa}?aba=conversa`}>{t("Abrir essa história, com a conversa inteira")}</a>.
      </p>
    </section>
  );
}

// ---------- DevOps ----------

function DevOps({ m }: { m: Medida }) {
  const q = selos(m);
  const n = m.numeros;
  const lentes: { letra: string; nome: Chave; texto: Chave; valor: number | null; unidade: Chave; selo: Selo }[] = [
    { letra: "C", nome: "Cultura", texto: "Erro vira lição, não culpa.", valor: n.licoes, unidade: "lições escritas", selo: q.calms[0]! },
    { letra: "A", nome: "Automação", texto: "Máquina confere o que é repetido.", valor: n.checks, unidade: "conferências automáticas", selo: q.calms[1]! },
    { letra: "L", nome: "Lean", texto: "Pouca coisa ao mesmo tempo, em lotes pequenos.", valor: n.ate400Pct === null ? null : n.tarefasPorVez, unidade: q.calms[2] === "sim" ? "tarefas por vez" : "tarefas por vez; os lotes ainda são grandes", selo: q.calms[2]! },
    { letra: "M", nome: "Medição", texto: "Tempo, custo e resultado de cada etapa.", valor: n.etapas, unidade: "etapas medidas", selo: q.calms[3]! },
    { letra: "S", nome: "Compartilhamento", texto: "O que um projeto aprende serve a todos.", valor: n.agentes, unidade: "agentes na biblioteca comum", selo: q.calms[4]! },
  ];
  const semMedida = t("ainda não medimos");
  const { mudanca, frequencia, recuperacao: r } = m.dora;
  const semCasos = r.casos === 0;
  // um pedaço por projeto: a linha só quebra entre eles
  const projetos = (lista: string[]) =>
    lista.length
      ? lista.map((x, i) => (
          <Fragment key={i}>
            {i > 0 && " "}
            <span>{i < lista.length - 1 ? `${x},` : x}</span>
          </Fragment>
        ))
      : semMedida;
  const medidas = [
    { nome: t("Tempo da mudança"), valor: projetos(mudanca.map((p) => `${p.projeto} ${int(p.min)} min`)), nota: t("do primeiro registro no código até entrar na versão principal, na mediana") },
    { nome: t("Frequência de entrega"), valor: projetos(frequencia.map((p) => t("{projeto} {n} por dia", { projeto: p.projeto, n: int(Math.round(p.porDia)) }))), nota: t("média de {n} dias", { n: int(m.periodo.dias) }) },
    {
      nome: t("Tempo para se recuperar"),
      valor: semCasos || r.horas === null ? semMedida : `${num(r.horas)} h`,
      nota: semCasos ? t("nenhum caso no período") : r.casos === 1 ? t("só um caso no período: pouco para tirar média") : t("mediana de {n} casos no período", { n: int(r.casos) }),
    },
    { nome: t("Entregas que falham"), valor: semMedida, nota: t("falta ligar cada falha no ar à entrega que a causou") },
    { nome: t("Entregas de conserto"), valor: semMedida, nota: t("falta marcar qual entrega nasceu de um problema no ar") },
  ];
  return (
    <section id="devops" className="ct-bloco">
      <h2>{t("E a cultura DevOps")}</h2>
      <p className="ct-corpo">
        {t("DevOps é, antes de ferramenta, um jeito de trabalhar: quem constrói também cuida do que está no ar.")} <a href={URL_FOWLER}>{FOWLER}</a>{" "}
        {t("chama isso de responsabilidade compartilhada. Para olhar um time inteiro, usamos cinco lentes, conhecidas em inglês pela sigla")} <a href={URL_CALMS}>{CALMS}</a>.
      </p>
      <div className="ct-calms">
        {lentes.map((l) => (
          <article key={l.letra}>
            <span className="ct-letra" aria-hidden="true">{l.letra}</span>
            <h3>{t(l.nome)}</h3>
            <p>{t(l.texto)}</p>
            <div className="ct-prova">
              <b>{l.valor === null ? semMedida : int(l.valor)}</b>
              {l.valor !== null && t(l.unidade)}
            </div>
            <SeloDaIdeia selo={l.valor === null ? "nao" : l.selo} />
          </article>
        ))}
      </div>
      <h3 className="ct-sub">{t("As cinco medidas de entrega")}</h3>
      <p className="ct-corpo">
        {t("São as do")} <a href={URL_DORA}>{DORA}</a>
        {t(", pesquisa anual sobre entrega de software. A de 2025 traz um aviso que vale para nós: a IA faz entregar mais, mas")} <a href={URL_DORA_2025}>{t("costuma custar estabilidade")}</a> {t("quando a base não é firme.")}
      </p>
      <dl className="ct-dora">
        {medidas.map((d, i) => (
          <div key={i}>
            <dt>{d.nome}</dt>
            <dd>
              <b>{d.valor}</b>
              <span>{d.nota}</span>
            </dd>
            <dd>
              <SeloDaIdeia selo={q.dora[i]!} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

// ---------- o que falta ----------

function Falta({ m, principios }: { m: Medida; principios: Ideia[] }) {
  const { linhasMediana, tarefasPorVez } = m.numeros;
  // falhas ainda não têm conta (selo sempre "nao"); os outros dois saem quando o número cumpre
  const itens: [Chave, string][] = [["Medir o que quebra", t("Sabemos quanto entregamos e em quanto tempo. Ainda não sabemos quantas entregas causaram problema.")]];
  if (principios[9]!.selo !== "sim")
    itens.push(["Entregar em pedaços menores", linhasMediana === null ? t("ainda não medimos") : t("Metade das entregas passa de {n} linhas. Pedaço menor é mais fácil de conferir e de desfazer.", { n: int(linhasMediana) })]);
  if (principios[7]!.selo !== "sim")
    itens.push(["Um ritmo para a máquina", tarefasPorVez === null ? t("ainda não medimos") : t("Tudo roda num computador só. O limite de {n} tarefas por vez protege, mas faz fila.", { n: int(tarefasPorVez) })]);
  return (
    <section id="falta" className="ct-bloco">
      <h2>{t("O que ainda falta")}</h2>
      <div className="ct-falta">
        {itens.map(([titulo, texto]) => (
          <div key={titulo}>
            <h3>{t(titulo)}</h3>
            <p>{texto}</p>
          </div>
        ))}
      </div>
    </section>
  );
}

// ---------- o Manifesto e as fontes ----------

function Manifesto() {
  const { idioma } = useIdioma();
  const linguas = idioma === "en" ? (["en"] as const) : ([idioma, "en"] as const);
  return (
    <section id="manifesto" className="ct-bloco">
      <h2>{t("O Manifesto, inteiro")}</h2>
      <details className="ct-inteiro">
        <summary>
          {t("Ler os 4 valores e os 12 princípios no texto original")}
          <svg viewBox="0 0 16 16" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
            <path d="M3.5 6 8 10.5 12.5 6" />
          </svg>
        </summary>
        <div className="ct-dois">
          {linguas.map((l) => {
            const x = manifesto[l];
            return (
              <div key={l} className="ct-mani" lang={l === "pt" ? "pt-BR" : l}>
                <h3>{x.t}</h3>
                <p>{x.i}</p>
                <ul>
                  {x.v.map(([a, b]) => (
                    <li key={a}>
                      <b>{a}</b> {x.m} {b}
                    </li>
                  ))}
                </ul>
                <p>{x.f}</p>
                <p className="ct-miudo">{manifesto.autores.join(" · ")}</p>
                <p className="ct-miudo">{x.a}</p>
                <h4>{x.pt}</h4>
                <p>{x.pi}</p>
                <ol>
                  {x.p.map((p) => (
                    <li key={p}>{p}</li>
                  ))}
                </ol>
                {"tr" in x && <p className="ct-miudo">{t("Tradução por {nomes}.", { nomes: x.tr })}</p>}
              </div>
            );
          })}
        </div>
      </details>
    </section>
  );
}

function Fontes({ m }: { m: Medida | null }) {
  const quando = (iso: string | null) => (iso && !Number.isNaN(Date.parse(iso)) ? dataCurta(iso) : t("ainda não medimos"));
  return (
    <p className="ct-fontes">
      {t("Fontes:")}{" "}
      {FONTES.map(([url, nome], i) => (
        <span key={url}>
          {i > 0 && " · "}
          <a href={url}>{nome ? t(nome) : new URL(url).host}</a>
        </span>
      ))}
      {m && (
        <>
          {". "}
          {t("Números medidos em {a}; os do GitHub, em {b}.", { a: quando(m.medidoEm), b: quando(m.githubEm) })}
        </>
      )}
    </p>
  );
}

// ---------- a página ----------

function Provas({ m }: { m: Medida }) {
  const q = selos(m);
  const valores = ideias(m, VALORES, q.valores, "valor");
  const principios = ideias(m, PRINCIPIOS, q.principios, "principio");
  return (
    <>
      <Placar valores={valores} principios={principios} />
      {m.historia && <Historia h={m.historia} />}
      <section id="valores" className="ct-bloco">
        <h2>{t("Os quatro valores")}</h2>
        <div className="ct-valores">
          {valores.map((i) => (
            <article key={i.id} id={i.id} tabIndex={-1}>
              <h3>
                {t(i.titulo)}
                <span>{t(i.contra!)}</span>
              </h3>
              <Prova i={i} m={m} />
              <SeloDaIdeia selo={i.selo} />
            </article>
          ))}
        </div>
      </section>
      <section id="principios" className="ct-bloco">
        <h2>{t("Os doze princípios")}</h2>
        <div className="ct-doze">
          {principios.map((i) => (
            <article key={i.id} id={i.id} tabIndex={-1}>
              <div className="ct-cab">
                <span className="ct-no">{int(i.no)}</span>
                <SeloDaIdeia selo={i.selo} />
              </div>
              <h3>{t(i.titulo)}</h3>
              <Prova i={i} m={m} />
            </article>
          ))}
        </div>
      </section>
      <DevOps m={m} />
      <Falta m={m} principios={principios} />
    </>
  );
}

export function ComoTrabalhamos() {
  useIdioma();
  const { data, falhou, tentar, certo } = useBusca<RespostaComo>("/api/agile/como", useBatida(60_000));
  const medida = data?.estado === "ok" ? data.medida : null;
  const hoje = dateTime(new Date().toISOString()).slice(0, 10);
  return (
    <div className="agile">
      <div className="agile-cab">
        <h1 className="sr-only">{t("Agile")}</h1>
        <AoVivo dados={certo} />
        <VisoesDaAgile />
      </div>
      {/* o PDF (cabeçalho e aviso do pé, só no papel) e o botão ficam fora do artigo, que é o texto da página */}
      <style>{`@page { @bottom-left { content: ${JSON.stringify(tk("Cópia da tela em {data}", { data: hoje }))}; } }`}</style>
      <div className="pdf-cabecalho ct-cabecalho-pdf">
        <p>{t("Como trabalhamos")}</p>
        <p>{hoje}</p>
      </div>
      <div className="ct-barra">
        <PdfBotao />
      </div>
      <article className="ct">
        <h2 className="ct-titulo">{t("Seguimos o Manifesto Ágil? Veja as provas.")}</h2>
        <p className="ct-abre">{t("Aqui uma pessoa pede e decide, e agentes especialistas constroem. Abaixo, cada ideia do Manifesto vem com um número do nosso trabalho. Onde ainda não chegamos, está escrito.")}</p>
        {medida ? (
          <Provas m={medida} />
        ) : data ? (
          <div className="ct-placar">
            <h3>{t("Os números desta página ainda não foram medidos.")}</h3>
            <p>{t("A medida roda uma vez por hora. Quando ela chegar, as provas aparecem aqui sozinhas.")}</p>
          </div>
        ) : falhou ? (
          <div className="ct-placar" role="alert">
            <p>{t("Não foi possível carregar os dados.")}</p>
            <button type="button" className="agile-todos" onClick={tentar}>{t("Tentar de novo")}</button>
          </div>
        ) : (
          // carregando: o lugar do placar
          <div className="ct-placar" aria-hidden="true" style={{ height: 180 }} />
        )}
        <Manifesto />
        <Fontes m={medida} />
      </article>
    </div>
  );
}
