"use client";
// A visão "Relatórios" da aba Agile: seis cartões sobre o trabalho. Os épicos e as histórias vêm de `/api/agile` (a aba passa para cá);
// passagens e custos, de `/api/agile/trabalho` (ao vivo, de 30 s). As contas são de `@/lib/relatorios`.
import "./agile.css";
import "./relatorios.css";
import { useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { Barra } from "./Agile";
import { NOMES, Sinal, type Historia } from "./agile-pecas";
import { useBatida, useBusca, useLiveCalmo } from "./data";
import { contagem, dataCurta, diaCurto, int, NO_DATA, usd } from "./format";
import { useIdioma } from "./Idioma";
import { Sigla } from "./Sigla";
import { localAtual, t, type Chave } from "@/lib/idioma";
import { tempo } from "@/lib/passagens";
import { abertas, doPedidoAoFim, grade, oQueFalta, porDia, porSituacao, porTamanho, type Passagens } from "@/lib/relatorios";

const DIA = 864e5;
/** Brasília é UTC−3 o ano todo: o dia começa às 03:00 UTC. */
const FUSO = 3 * 36e5;
const SEM_FACTORY = "sem-factory";
const MARCA = "\u0000";
/** De baixo para cima no gráfico, e a ordem das colunas da tabela. */
const PILHA = ["concluida", "andamento", "esperando", "planejada"] as const;
const FAIXAS_DO_PEDIDO: Chave[] = ["até 1 h", "de 1 h a 1 dia", "mais de 1 dia"];
const FAIXAS_DE_IDADE: Chave[] = ["até 1 dia", "2 a 3 dias", "4 a 7 dias", "mais de 7 dias"];

interface Dados {
  factories: { id: string; nome: string }[];
  epicos: { chave: string; nome: string; cor: string }[];
  historias: Historia[];
}
interface Trabalho {
  passagens: Passagens;
  custos: Record<string, number>;
}

/** Meia-noite de Brasília do dia do instante, em ms. */
const meiaNoite = (ms: number) => Math.floor((ms - FUSO) / DIA) * DIA + FUSO;
/** "dd/mm" de Brasília, de um instante. */
const dia = (ms: number) => dataCurta(new Date(ms).toISOString()).slice(0, 5);
/** Nome curto do dia da semana, em Brasília. */
const semana = (ms: number) => new Date(ms).toLocaleDateString(localAtual(), { weekday: "short", timeZone: "America/Sao_Paulo" }).replace(".", "");
/** Duração em ms escrita no idioma atual. */
const duracao = (ms: number) => tempo(ms, int, (u) => t(u));
/** Número no idioma atual com no máximo uma casa decimal. */
const umaCasa = (x: number) => x.toLocaleString(localAtual(), { maximumFractionDigits: 1 });
/** Aceita variáveis de CSS no estilo do React. */
const estilo = (v: Record<string, string | number>) => v as CSSProperties;

/** Moldura de um cartão de relatório, com explicação e, se couber, o botão que troca o gráfico pela tabela. */
function Cartao({ id, titulo, explica, largo, tabela, alterna, children }: { id: string; titulo: Chave; explica?: string; largo?: boolean; tabela?: boolean; alterna?: () => void; children?: ReactNode }) {
  return (
    <section className={largo ? "rel-cartao rel-largo" : "rel-cartao"} aria-labelledby={`rel-${id}`}>
      <div className="rel-cab">
        <div>
          <h2 id={`rel-${id}`}>{t(titulo)}</h2>
          {explica && <p>{explica}</p>}
        </div>
        {alterna && (
          <button type="button" aria-pressed={tabela} aria-label={`${t("Tabela")}: ${t(titulo)}`} onClick={alterna}>
            <svg viewBox="0 0 16 16" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M2.5 3h11v10h-11z M2.5 6.5h11 M6.5 6.5V13" />
            </svg>
            {t("Tabela")}
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

/** A tabela de um gráfico: a primeira coluna é o dia, as outras são números. */
function TabelaDeDias({ colunas, linhas }: { colunas: Chave[]; linhas: [string, ...number[]][] }) {
  return (
    <div className="rel-rola">
      <table className="rel-tabela">
        <thead>
          <tr>
            <th>{t("Dia")}</th>
            {colunas.map((c) => (
              <th key={c} data-n>{t(c)}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {linhas.map(([rotulo, ...numeros], i) => (
            // pela posição: depois de um ano, o mesmo "dd/mm" volta
            <tr key={i}>
              <td>{rotulo}</td>
              {numeros.map((n, k) => (
                <td key={k} data-n>{int(n)}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** As linhas de grade de uma escala, do zero ao topo. */
function Grade({ passo, topo }: { passo: number; topo: number }) {
  return Array.from({ length: Math.round(topo / passo) + 1 }, (_, k) => (
    <div key={k} className="rel-grade" data-zero={k === 0 ? "" : undefined} style={{ bottom: `${((k * passo) / topo) * 100}%` }}>
      <span>{int(k * passo)}</span>
    </div>
  ));
}

/** Cartão "Histórias em cada situação": áreas empilhadas no tempo ou tabela; sem passagem, "sem dado". */
function Situacoes({ historias, passagens, agora, largura }: { historias: Historia[]; passagens: Passagens; agora: number; largura: number }) {
  const [tabela, setTabela] = useState(false);
  const { inicio, amostras, dias } = porSituacao(historias, passagens, agora);
  let corpo: ReactNode = <p>{t(NO_DATA)}</p>;
  if (inicio !== null && tabela) {
    corpo = <TabelaDeDias colunas={PILHA.map((s) => NOMES[s])} linhas={dias.map((d) => [d.dia === null ? t("agora") : diaCurto(d.dia), ...PILHA.map((s) => d[s])])} />;
  } else if (inicio !== null) {
    const N = amostras.length - 1;
    const escala = grade(Math.max(...amostras.map((a) => PILHA.reduce((soma, s) => soma + a[s], 0))), 6);
    /** Altura no gráfico, de 0 a 100, de um valor da escala. */
    const y = (v: number) => (100 - (v / escala.topo) * 100).toFixed(2);
    const base = amostras.map(() => 0);
    const hoje: { s: (typeof PILHA)[number]; meio: number; n: number }[] = [];
    const areas = PILHA.map((s) => {
      const cima = amostras.map((a, k) => base[k]! + a[s]);
      const d = `M${cima.map((v, k) => `${k} ${y(v)}`).join("L")}L${base.map((v, k) => `${k} ${y(v)}`).reverse().join("L")}Z`;
      hoje.push({ s, meio: ((base[N]! + amostras[N]![s] / 2) / escala.topo) * 100, n: amostras[N]![s] });
      cima.forEach((v, k) => (base[k] = v));
      return <path key={s} data-situacao={s} d={d} />;
    });
    // a legenda fica na altura de cada faixa, sem uma em cima da outra (20 px entre elas)
    const alt = largura < 700 ? 220 : 232;
    const minimo = (20 / alt) * 100;
    hoje.sort((a, b) => a.meio - b.meio);
    for (let k = 1; k < hoje.length; k++) hoje[k]!.meio = Math.max(hoje[k]!.meio, hoje[k - 1]!.meio + minimo);
    if (hoje[hoje.length - 1]!.meio > 98) for (let k = hoje.length - 1; k >= 0; k--) hoje[k]!.meio = Math.min(hoje[k]!.meio, 98 - (hoje.length - 1 - k) * minimo);
    const janela = Math.max(1, agora - inicio);
    const datas: number[] = [];
    for (let d = meiaNoite(inicio) + DIA; d < agora; d += DIA) datas.push(d);
    const pxDoDia = Math.max(1, largura < 700 ? largura - 100 : largura - 280) / (janela / DIA);
    const cada = Math.max(1, Math.ceil(52 / pxDoDia));
    corpo = (
      <div className="rel-fluxo">
        <div className="rel-quadro" style={estilo({ "--alt": `${alt}px` })}>
          <Grade {...escala} />
          <svg viewBox={`0 0 ${N} 100`} preserveAspectRatio="none" aria-hidden="true">{areas}</svg>
          {datas.map((d, k) =>
            (datas.length - 1 - k) % cada === 0 ? (
              <span key={d} className="rel-data" style={{ left: `${((d - inicio) / janela) * 100}%` }}>{dia(d + 36e5)}</span>
            ) : null,
          )}
        </div>
        <ul className="rel-hoje" style={estilo({ "--alt": `${alt}px` })}>
          {hoje.reverse().map(({ s, meio, n }) => (
            <li key={s} data-situacao={s} style={{ top: `${100 - meio}%` }}>
              <Sinal s={s} lado={14} />
              <span>
                {`${t(NOMES[s])} `}
                <b>{int(n)}</b>
              </span>
            </li>
          ))}
        </ul>
      </div>
    );
  }
  return (
    <Cartao id="situacoes" titulo="Histórias em cada situação" explica={t("Verde crescendo é entrega. Se o laranja ou o roxo engordam, o trabalho está parando antes do fim.")} largo tabela={tabela} alterna={() => setTabela((v) => !v)}>
      {corpo}
    </Cartao>
  );
}

/** Cartão "Entregas por dia": histórias e pontos por dia, com mediana e cauda; sem dia, "sem dado". */
function Entregas({ historias, passagens, agora, largura }: { historias: Historia[]; passagens: Passagens; agora: number; largura: number }) {
  const [tabela, setTabela] = useState(false);
  const { dias, medidas } = porDia(historias, passagens, agora);
  const n = dias.length;
  // a chave do dia é a de Brasília: meio-dia não muda de dia com o fuso
  const instantes = dias.map((d) => Date.parse(`${d.dia}T12:00:00-03:00`));

  let frase: string | undefined;
  if (medidas) {
    const v = { n: contagem(medidas.mediana, "1 história", "{n} histórias"), d: int(medidas.casos) };
    const medida =
      medidas.p90 === null || medidas.p99 === null
        ? t("Na mediana, {n} por dia; no maior dia, {a}. Dias contados: {d}.", { ...v, a: int(medidas.maior) })
        : t("Na mediana, {n} por dia; p90 de {a} e p99 de {b}. Dias contados: {d}.", { ...v, a: umaCasa(medidas.p90), b: umaCasa(medidas.p99) });
    frase = `${medida} ${t("Os pontos dizem se foram grandes ou pequenas.")}`;
  }

  /** Gráfico de colunas de uma medida, com o maior dia e o de hoje escritos. */
  const serie = (nome: Chave, campo: "historias" | "pontos", alt: number, cor: string, linhas: number, comDatas: boolean) => {
    const escala = grade(Math.max(...dias.map((d) => d[campo])), linhas);
    const pico = dias.reduce((m, d, j) => (d[campo] > dias[m]![campo] ? j : m), 0);
    const pxDaColuna = Math.max(1, largura < 900 ? largura - 100 : (largura - 60) / 2 - 72) / n;
    const cada = Math.max(1, Math.ceil(44 / pxDaColuna));
    return (
      <div className="rel-serie">
        <h3>{t(nome)}</h3>
        <div className="rel-quadro" style={estilo({ "--alt": `${alt}px`, "--barra": cor })}>
          <Grade {...escala} />
          <div className="rel-colunas">
            {dias.map((d, j) => (
              <span
                key={d.dia}
                style={estilo({ "--v": `${(d[campo] / escala.topo) * 100}%` })}
                title={`${semana(instantes[j]!)} ${diaCurto(d.dia)}\n${contagem(d.historias, "1 história", "{n} histórias")}\n${contagem(d.pontos, "1 ponto", "{n} pontos")}`}
                data-vespera={j === pico && j === n - 2 ? "sim" : undefined}
              >
                <i />
                {(j === pico || j === n - 1) && d[campo] > 0 && <b>{int(d[campo])}</b>}
                {comDatas && (n - 1 - j) % cada === 0 && (
                  <span className="rel-data" style={{ left: "50%" }}>{j === n - 1 ? t("hoje") : diaCurto(d.dia)}</span>
                )}
              </span>
            ))}
          </div>
        </div>
      </div>
    );
  };

  let corpo: ReactNode;
  if (!n) corpo = <p>{t(NO_DATA)}</p>;
  else if (tabela)
    corpo = <TabelaDeDias colunas={["Histórias", "Pontos"]} linhas={dias.map((d, j): [string, number, number] => [j === n - 1 ? t("hoje") : diaCurto(d.dia), d.historias, d.pontos]).reverse()} />;
  else
    corpo = (
      <>
        {serie("Histórias", "historias", 132, "var(--ok)", 4, false)}
        {serie("Pontos", "pontos", 70, "var(--semsin)", 2, true)}
      </>
    );
  return (
    <Cartao id="entregas" titulo="Entregas por dia" explica={frase} tabela={tabela} alterna={() => setTabela((v) => !v)}>
      {corpo}
    </Cartao>
  );
}

/** Cartão "Quanto custa cada tamanho": custo mediano e cauda por pontos; sem história pronta, avisa. */
function Custo({ historias, custos }: { historias: Historia[]; custos: Record<string, number> }) {
  const tamanhos = porTamanho(historias, custos);
  const maximo = Math.max(...tamanhos.map((x) => x.mediana));
  return (
    <Cartao id="custo" titulo="Quanto custa cada tamanho" explica={t("Metade das histórias prontas de cada tamanho custou até a barra. p90: 9 em 10 custaram até ele; p99: 99 em 100.")}>
      {tamanhos.length ? (
        <ul className="rel-linhas" style={estilo({ "--rotulo": "34px", "--folga": "190px" })}>
          {tamanhos.map((x) => (
            <li key={x.pontos}>
              <span className="agile-pontos" data-origem="estimado" title={contagem(x.pontos, "1 ponto", "{n} pontos")}>{int(x.pontos)}</span>
              <span className="rel-pista">
                <i style={estilo({ "--v": `${(x.mediana / maximo) * 100}%` })} />
                <span>
                  <b>{usd(x.mediana)}</b>
                  {` · ${contagem(x.casos, "1 história", "{n} histórias")}`}
                </span>
              </span>
              <span className="rel-cauda">{x.p90 === null || x.p99 === null ? t("o maior {a}", { a: usd(x.maior) }) : `p90 ${usd(x.p90)} · p99 ${usd(x.p99)}`}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p>{t("Nenhuma história pronta ainda.")}</p>
      )}
    </Cartao>
  );
}

/** Cartão "Do pedido ao fim": tempo por factory, com as esperas; sem história pronta, avisa. */
function DoPedido({ historias, passagens, factories, todas }: { historias: Historia[]; passagens: Passagens; factories: Dados["factories"]; todas: boolean }) {
  /** Nome da factory sem o prefixo, ou "Sem factory". */
  const nomeDe = (f: Dados["factories"][number]) => (f.id === SEM_FACTORY ? t("Sem factory") : f.nome.replace(/^Factory /, ""));
  const porFactory = factories.flatMap((f) => {
    const r = doPedidoAoFim(historias.filter((h) => h.factory === f.id), passagens);
    return r ? [{ id: f.id, nome: nomeDe(f), r }] : [];
  });
  const geral = todas ? doPedidoAoFim(historias, passagens) : null;
  const linhas = geral ? [{ id: "", nome: t("Todas"), r: geral }, ...porFactory] : porFactory;
  return (
    <Cartao id="pedido" titulo="Do pedido ao fim" explica={t("Quanto tempo leva uma história, com as esperas junto. p90: 9 em 10 ficam até ele; p99: 99 em 100.")}>
      {linhas.length ? (
        <>
          <div className="rel-rola">
            <table className="rel-tabela">
              <thead>
                <tr>
                  {(["Factory", "Prontas", "Metade até", "p90 até", "p99 até"] as Chave[]).map((c, k) => (
                    <th key={c} data-n={k > 0 ? "" : undefined}>{t(c)}</th>
                  ))}
                  <th className="rel-divide" />
                </tr>
              </thead>
              <tbody>
                {linhas.map(({ id, nome, r }) => {
                  const faixas = r.faixas.map((q, k) => `${t(FAIXAS_DO_PEDIDO[k]!)}: ${int(q)}`);
                  return (
                    <tr key={id}>
                      <td>{id ? nome : <b>{nome}</b>}</td>
                      <td data-n>{int(r.casos)}</td>
                      <td data-n>
                        <b>{duracao(r.mediana)}</b>
                      </td>
                      {r.p90 === null || r.p99 === null ? (
                        <td data-n colSpan={2}>{t("o maior: {v}", { v: duracao(r.maior) })}</td>
                      ) : (
                        <>
                          <td data-n>{duracao(r.p90)}</td>
                          <td data-n>{duracao(r.p99)}</td>
                        </>
                      )}
                      <td className="rel-divide">
                        <span className="rel-faixas" role="img" aria-label={faixas.join(", ")} title={faixas.join("\n")}>
                          {r.faixas.map((q, k) => (q > 0 ? <i key={k} data-tempo={k} style={estilo({ "--v": q })} /> : null))}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <ul className="rel-legenda">
            {FAIXAS_DO_PEDIDO.map((rotulo, k) => (
              <li key={rotulo}>
                <i data-tempo={k} />
                {t(rotulo)}
              </li>
            ))}
            {porFactory.some((l) => l.r.casos < 10) && <li data-nota="">{t("Com menos de 10 prontas, no lugar do p90 e do p99 vai o maior tempo.")}</li>}
          </ul>
        </>
      ) : (
        <p>{t("Nenhuma história pronta ainda.")}</p>
      )}
    </Cartao>
  );
}

/** Cartão "Há quanto tempo está aberto": faixas de idade e as cinco histórias mais antigas; sem aberta, avisa. */
function Abertas({ historias, passagens, agora }: { historias: Historia[]; passagens: Passagens; agora: number }) {
  const r = abertas(historias, passagens, agora);
  const maximo = Math.max(1, ...r.faixas);
  const porNumero = new Map(historias.map((h) => [h.numero, h]));
  return (
    <Cartao id="aberto" titulo="Há quanto tempo está aberto" explica={r.n ? contagem(r.n, "1 história aberta, contada desde o pedido.", "{n} histórias abertas, contadas desde o pedido.") : undefined}>
      {r.n ? (
        <>
          <ul className="rel-linhas" style={estilo({ "--rotulo": "104px", "--folga": "48px" })}>
            {r.faixas.map((q, k) => (
              <li key={k}>
                {t(FAIXAS_DE_IDADE[k]!)}
                <span className="rel-pista">
                  {q > 0 && <i style={estilo({ "--v": `${(q / maximo) * 100}%` })} />}
                  <span>
                    <b>{int(q)}</b>
                  </span>
                </span>
              </li>
            ))}
          </ul>
          <div>
            <h3 className="rel-sub">{t("As cinco mais antigas")}</h3>
            <ul className="rel-velhas">
              {r.velhas.map(({ numero, idade }) => {
                const h = porNumero.get(numero)!;
                const s = h.coluna!;
                return (
                  <li key={numero}>
                    <span className="sg-nome">
                      <Sigla numero={numero} chave={h.chave} classe="agile-chave" />
                      <a href={`/tarefas/${numero}`}>{h.titulo}</a>
                    </span>
                    <span data-situacao={s} title={t(NOMES[s])}>
                      <Sinal s={s} lado={12} />
                      <span className="sr-only">{t(NOMES[s])}</span>
                      {duracao(idade)}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        </>
      ) : (
        <p>{t("Nenhuma história aberta.")}</p>
      )}
    </Cartao>
  );
}

/** Cartão "Onde está o que falta": épicos com pontos abertos; sem nenhum, avisa. */
function Falta({ historias, epicos }: { historias: Historia[]; epicos: Dados["epicos"] }) {
  const porChave = new Map(epicos.map((e) => [e.chave, e]));
  const linhas = oQueFalta(historias, epicos);
  return (
    <Cartao id="falta" titulo="Onde está o que falta" explica={t("Os épicos com mais pontos abertos, do maior para o menor.")} largo>
      {linhas.length ? (
        <ul className="rel-falta">
          {linhas.map(({ epico, total, falta }) => {
            const e = porChave.get(epico)!;
            const [antes, depois] = t(falta === 1 ? "falta {a} de {b}" : "faltam {a} de {b}", { a: MARCA, b: int(total) }).split(MARCA);
            return (
              <li key={epico} data-cor-epico={e.cor}>
                <a href={`/agile/epicos/${epico}`}>
                  <span className="agile-marca" aria-hidden="true" />
                  <Sigla chave={epico} />
                  <span>{e.nome}</span>
                </a>
                <Barra historias={historias.filter((h) => h.epico === epico)} medida="pontos" />
                <span className="agile-num">
                  {antes}
                  <b>{int(falta)}</b>
                  {depois}
                </span>
              </li>
            );
          })}
        </ul>
      ) : (
        <p>{t("Nenhum ponto aberto.")}</p>
      )}
    </Cartao>
  );
}

/** Visão Relatórios do Agile: seis cartões sobre as histórias; mostra lugares vazios, erro ou aviso quando falta dado. */
export function Relatorios({ cab, dados, falhou, tentar, factory }: { cab: ReactNode; dados: Dados | null; falhou: boolean; tentar: () => void; factory: string | null }) {
  useIdioma();
  const aoVivo = useLiveCalmo(30_000);
  const batida = useBatida(30_000);
  const trab = useBusca<Trabalho>("/api/agile/trabalho", aoVivo + batida);
  // a largura decide de quantos em quantos dias o gráfico escreve a data
  const [largura, setLargura] = useState(1248);
  useEffect(() => {
    /** Guarda a largura da janela, que decide o espaço entre as datas. */
    const mede = () => setLargura(document.documentElement.clientWidth);
    mede();
    window.addEventListener("resize", mede);
    return () => window.removeEventListener("resize", mede);
  }, []);

  const semDados = !dados && falhou;
  const semTrabalho = !trab.data && trab.falhou;
  // a hora dos dados, nunca a do relógio: com a pausa, a idade não anda
  const agora = trab.certo;
  let corpo: ReactNode;
  if (semDados || semTrabalho) {
    corpo = (
      <div className="agile-vazio" role="alert">
        <p>{t("Não foi possível carregar os dados.")}</p>
        <button
          type="button"
          className="agile-todos"
          onClick={() => {
            if (semDados) tentar();
            if (semTrabalho) trab.tentar();
          }}
        >
          {t("Tentar de novo")}
        </button>
      </div>
    );
  } else if (!dados || !trab.data || agora === null) {
    // carregando: os seis lugares, nas mesmas colunas
    corpo = (
      <div className="rel" aria-hidden="true">
        {[340, 320, 320, 320, 320, 320].map((altura, k) => (
          <div key={k} className={k === 0 || k === 5 ? "agile-factory rel-largo" : "agile-factory"} style={{ height: altura }} />
        ))}
      </div>
    );
  } else {
    const escolhida = dados.factories.find((f) => f.id === factory);
    const factories = escolhida ? [escolhida] : dados.factories;
    // canceladas (sem coluna) não contam em nenhum dos seis
    const historias = dados.historias.filter((h) => h.coluna !== null && (!escolhida || h.factory === escolhida.id));
    const { passagens, custos } = trab.data;
    corpo =
      escolhida && !dados.historias.some((h) => h.factory === escolhida.id) ? (
        <div className="agile-vazio">{t("Ainda não há histórias em {factory}.", { factory: escolhida.id === SEM_FACTORY ? t("Sem factory") : escolhida.nome })}</div>
      ) : (
        // a chave troca com a factory: a tabela aberta de uma não passa para a outra
        <div className="rel" key={escolhida?.id ?? ""}>
          <Situacoes historias={historias} passagens={passagens} agora={agora} largura={largura} />
          <Entregas historias={historias} passagens={passagens} agora={agora} largura={largura} />
          <Custo historias={historias} custos={custos} />
          <DoPedido historias={historias} passagens={passagens} factories={factories} todas={!escolhida} />
          <Abertas historias={historias} passagens={passagens} agora={agora} />
          <Falta historias={historias} epicos={dados.epicos} />
        </div>
      );
  }
  return (
    <>
      <div className="agile-cab">{cab}</div>
      {corpo}
    </>
  );
}
