"use client";
// Linhagem: de onde vem cada tabela e cada coluna do banco do painel, e para onde vai. O servidor lê o esquema e junta o mapa (src/app/linhagem/page.tsx); aqui só se mostra o que chega.
import { useState, type KeyboardEvent, type ReactNode } from "react";
import { localAtual, t as geral, type Chave } from "@/lib/idioma";
import linhagem from "@/i18n/linhagem.json";
import type { DadosLinhagem, Fonte, Lingua, Relacao, TabelaTela } from "@/server/linhagem";
import { useIdioma } from "./Idioma";
import "./linhagem.css";

// Os textos desta tela ficam na sua tabela (src/i18n/linhagem.json). `src/lib/idioma.ts` está fora do contrato, então o resto vem da tabela geral.
const DAQUI = linhagem as Record<string, string[]>;
/** Traduz pelos textos desta tela; o que não está neles vem da tabela geral. */
function t(chave: string, valores: Record<string, string | number> = {}): string {
  if (!Object.hasOwn(DAQUI, chave)) return geral(chave as Chave, valores);
  const [es, en] = DAQUI[chave]!;
  const lingua = localAtual().slice(0, 2);
  const texto = lingua === "es" ? es! : lingua === "en" ? en! : chave;
  return texto.replace(/\{(\w+)\}/g, (lugar, nome: string) => String(valores[nome] ?? lugar));
}

/** Texto do mapa no idioma atual. */
const lingua = (f: Lingua): string => {
  const atual = localAtual().slice(0, 2);
  return atual === "es" ? f.es : atual === "en" ? f.en : f.pt;
};

/** A tela começa nesta tabela quando não há caminho com prova; se houver, começa no caminho. */
const INICIAL = "run";

type Modo = "grafo" | "lista";
type Tipo = "tabela" | "fonte";
/** A tabela `de` liga à `para` pela coluna `coluna`. Vale a relação do mapa e a origem de cada coluna. */
type Ligacao = { de: string; coluna: string; para: string };
type No = { nome: string; tipo: Tipo; coluna: string; filhos: No[] };
type Coluna = TabelaTela["colunas"][number];
type Caminho = { tabela: string; coluna: string };
/** Uma seta comprovada: `de` alimenta `para` pela coluna. A prova é o arquivo que o mapa cita. */
type Seta = { de: string; para: string; coluna: string; prova: string };

/** Todas as ligações da tela, sem repetição e sem laço da tabela consigo mesma. */
function ligacoes(tabelas: TabelaTela[], relacoes: Relacao[]): Ligacao[] {
  const todas: Ligacao[] = [
    ...relacoes.map(({ de, coluna, para }) => ({ de, coluna, para })),
    ...tabelas.flatMap((tab) => tab.colunas.flatMap((c) => (c.origem ? [{ de: tab.nome, coluna: c.nome, para: c.origem.de }] : []))),
  ];
  const vistas = new Set<string>();
  return todas.filter((l) => {
    const chave = JSON.stringify([l.de, l.coluna, l.para]);
    if (l.de === l.para || vistas.has(chave)) return false;
    vistas.add(chave);
    return true;
  });
}

/** A relação `r` é o destino comprovado de `coluna`: aponta para ela, vem de outra tabela do banco e tem prova. */
function consumoDe(r: Relacao, tabela: string, coluna: string, nomes: Set<string>): boolean {
  return r.para === tabela && r.coluna === coluna && r.de !== r.para && r.de !== tabela && nomes.has(r.de) && r.prova.length > 0;
}

/** Regra do caminho inicial: percorre as tabelas na ordem recebida e as colunas na ordem do esquema; a primeira coluna com origem comprovada e destino comprovado em outra tabela. Sem par, `null`: nada é inferido. */
function caminhoInicial(tabelas: TabelaTela[], relacoes: Relacao[]): Caminho | null {
  const nomes = new Set(tabelas.map((x) => x.nome));
  for (const tab of tabelas)
    for (const c of tab.colunas)
      if (c.origem && c.origem.prova.length > 0 && relacoes.some((r) => consumoDe(r, tab.nome, c.nome, nomes))) return { tabela: tab.nome, coluna: c.nome };
  return null;
}

/** As setas de uma coluna: a origem comprovada que entra na tabela e os destinos comprovados que saem dela. Só o que o mapa prova. */
function setasDaColuna(tab: TabelaTela, coluna: Coluna, relacoes: Relacao[], nomes: Set<string>): { entra: Seta | null; sai: Seta[] } {
  const entra = coluna.origem && coluna.origem.de !== tab.nome ? { de: coluna.origem.de, para: tab.nome, coluna: coluna.nome, prova: coluna.origem.prova } : null;
  const sai = relacoes.filter((r) => consumoDe(r, tab.nome, coluna.nome, nomes)).map((r) => ({ de: tab.nome, para: r.de, coluna: coluna.nome, prova: r.prova }));
  return { entra, sai };
}

/** Até três níveis. Lado "o": para onde a tabela aponta e de onde recebe. Lado "d": quem aponta para ela. O primeiro nível tem uma linha por coluna ligada; nos níveis de baixo, cada tabela aparece uma vez, para a árvore não repetir ciclos. */
function arvore(nome: string, lado: "o" | "d", ligs: Ligacao[], tabelas: Set<string>, nivel = 1): No[] {
  if (nivel > 3) return [];
  const feitos = new Set<string>();
  const nos: No[] = [];
  for (const l of ligs) {
    const [ponto, alvo] = lado === "o" ? [l.de, l.para] : [l.para, l.de];
    if (ponto !== nome) continue;
    if (nivel > 1 && feitos.has(alvo)) continue;
    feitos.add(alvo);
    const ehTabela = tabelas.has(alvo);
    nos.push({ nome: alvo, tipo: ehTabela ? "tabela" : "fonte", coluna: l.coluna, filhos: ehTabela ? arvore(alvo, lado, ligs, tabelas, nivel + 1) : [] });
  }
  return nos;
}

/** Ícone só de traço: o texto ao lado diz o mesmo, então não é só cor. */
function Icone({ tipo }: { tipo: "ok" | "alerta" }) {
  return (
    <svg className={`ic ic-${tipo}`} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      {tipo === "ok" ? (
        <path d="M20 6 9 17l-5-5" />
      ) : (
        <>
          <path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" />
          <path d="M12 9v4M12 17h.01" />
        </>
      )}
    </svg>
  );
}

/** Seta comprovada: traço, texto com a coluna e os dados que a tela e o teste leem. */
function Seta({ de, para, coluna }: { de: string; para: string; coluna: string }) {
  return (
    <span className="seta" data-testid="lineage-edge" data-from-table={de} data-to-table={para}>
      <span className="seta-ic" aria-hidden="true" />
      <span className="seta-txt">{coluna}</span>
    </span>
  );
}

/** Setas para cima e para baixo andam pela lista (o foco vai ao botão vizinho). Lista aninhada trata a tecla e para a propagação. */
function andaComSetas(e: KeyboardEvent<HTMLUListElement>) {
  if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
  const botoes = Array.from(e.currentTarget.querySelectorAll<HTMLButtonElement>("button"));
  const i = botoes.indexOf(document.activeElement as HTMLButtonElement);
  if (i < 0) return;
  e.preventDefault();
  e.stopPropagation();
  botoes[(i + (e.key === "ArrowDown" ? 1 : botoes.length - 1)) % botoes.length]?.focus();
}

// O parecer: a pergunta, a resposta, as razões e os limites. Os textos estão em src/i18n/linhagem.json.
const RAZOES = [
  "Há um centro: cada consumo do modelo e cada acontecimento apontam para uma execução.",
  "Modelo, projeto e data não têm tabelas próprias: são textos repetidos nas linhas.",
  "As execuções também se ligam entre si (por exemplo, quem abriu quem), formando uma rede e não só uma estrela.",
  "As tarefas do Orca não têm tabela própria: a lista fica dentro de um único bloco de texto. Só os acontecimentos de cada tarefa, como os comentários, têm tabela.",
  "O registro de consumo guarda as quantidades; o custo estimado sobre ele é calculado na leitura, com a tabela de preços. O custo que a própria fonte informa é guardado em outra tabela.",
];
const LIMITES = [
  "Não abri o banco real: volume, velocidade e qualidade dos dados não foram conferidos.",
  "Li o código que cria o banco, grava os dados, deduz as ligações e guarda as conversas; do código que faz as contas, só trechos.",
  "Não li o código que lê cada fonte nem os arquivos que o painel guarda fora do banco.",
];

/** Tela Linhagem: grafo da tabela em foco, lista de tabelas, colunas e parecer; sem esquema, avisa e oferece tentar de novo. */
export function Linhagem({ dados }: { dados: DadosLinhagem | null }) {
  useIdioma();
  const tabelas = dados?.tabelas ?? [];
  const relacoes = dados?.relacoes ?? [];
  const nomes = new Set(tabelas.map((x) => x.nome));
  const inicio = caminhoInicial(tabelas, relacoes);
  const tabelaInicio = inicio?.tabela ?? (tabelas.some((x) => x.nome === INICIAL) ? INICIAL : (tabelas[0]?.nome ?? ""));
  /** Índice da tabela pelo nome; não achando, a primeira. */
  const posicao = (nome: string) => Math.max(0, tabelas.findIndex((x) => x.nome === nome));
  const [escolhida, setEscolhida] = useState(() => posicao(tabelaInicio));
  const [coluna, setColuna] = useState<string | null>(inicio?.coluna ?? null);
  const [modo, setModo] = useState<Modo>("grafo");
  const [filtro, setFiltro] = useState("");
  const [aberto, setAberto] = useState({ o: false, d: false });

  const parecer = (
    <section id="parecer" className="card" aria-labelledby="parecer-tit">
      <h2 id="parecer-tit">{t("Parecer")}</h2>
      <p className="assin">{t("26/12/2026 · autor: Claude Sonnet 5.6, esforço médio · versão 1 · revisado por outro WORKER")}</p>
      <dl className="parecer">
        <dt>{t("Há star schema?")}</dt>
        <dd className="resp">{t("Em parte")}</dd>
        <dd>
          <h3>{t("Razões")}</h3>
          <ol>
            {RAZOES.map((r) => (
              <li key={r}>{t(r)}</li>
            ))}
          </ol>
        </dd>
        <dd>
          <h3>{t("Limites desta leitura")}</h3>
          <ul>
            {LIMITES.map((r) => (
              <li key={r}>{t(r)}</li>
            ))}
          </ul>
        </dd>
      </dl>
    </section>
  );

  const tab = tabelas[escolhida];
  if (!dados || !tab) {
    return (
      <div className="linhagem">
        <h1>{t("Linhagem")}</h1>
        <p className="vazio" role="alert">
          {t("Não foi possível ler o esquema do banco do painel.")} <button type="button" onClick={() => window.location.reload()}>{t("Tentar de novo")}</button>
        </p>
        {parecer}
      </div>
    );
  }

  const fontes: Fonte[] = dados.fontes;
  const ligs = ligacoes(tabelas, relacoes);
  /** Nome de tela de uma fonte de fora, ou o próprio nome da tabela. */
  const nomeDe = (nome: string): string => {
    const f = fontes.find((x) => x.id === nome);
    return f ? lingua(f.nome) : nome;
  };
  /** Diz se o nome é de uma fonte de fora do banco. */
  const ehFonte = (nome: string): boolean => fontes.some((x) => x.id === nome);
  /** Selo "tabela" ou "de fora do banco". */
  const selo = (tipo: Tipo) => <span className="selo">{t(tipo === "tabela" ? "tabela" : "de fora do banco")}</span>;
  // Tabela é botão que troca o foco; fonte de fora do banco é só texto.
  /** Muda o foco para a tabela e a coluna pedidas; nome que não é tabela é ignorado. */
  const irPara = (nome: string, colunaNova: string | null = null) => {
    const i = tabelas.findIndex((x) => x.nome === nome);
    if (i < 0) return;
    setEscolhida(i);
    setColuna(colunaNova);
  };
  /** Nome de um nó: botão se for tabela, texto se for fonte de fora. */
  const nomeNo = (no: { nome: string; tipo: Tipo }): ReactNode =>
    no.tipo === "tabela" ? (
      <button type="button" className="no-nome tab" data-node-id={no.nome} onClick={() => irPara(no.nome)}>
        {nomeDe(no.nome)}
      </button>
    ) : (
      <span className="no-nome" data-source-id={no.nome}>
        {nomeDe(no.nome)}
      </span>
    );

  const colEscolhida = tab.colunas.find((c) => c.nome === coluna) ?? null;
  const setas: { entra: Seta | null; sai: Seta[] } = colEscolhida ? setasDaColuna(tab, colEscolhida, relacoes, nomes) : { entra: null, sai: [] };
  const origem = colEscolhida?.origem ?? null;
  const termo = filtro.trim().toLowerCase();
  /** Diz se a coluna passa no filtro. */
  const visivel = (nome: string) => termo === "" || nome.toLowerCase().includes(termo);
  const visiveis = tab.colunas.filter((c) => visivel(c.nome)).length;
  const textoEscolha = colEscolhida
    ? [
        t(origem ? "{tabela}.{coluna}: com prova de origem." : "{tabela}.{coluna}: sem prova de origem.", { tabela: tab.nome, coluna: colEscolhida.nome }),
        origem ? t("O valor vem de {origem}.", { origem: nomeDe(origem.de) }) : null,
        setas.sai.length > 0 ? t("Vai para {destino}.", { destino: setas.sai.map((s) => nomeDe(s.para)).join(", ") }) : null,
      ]
        .filter(Boolean)
        .join(" ")
    : t("Escolha uma coluna para ver de onde ela vem.");
  const funcao = tab.funcao ? lingua(tab.funcao) : t("sem descrição no mapa");

  /** Desenha a árvore de ligações em listas aninhadas. */
  const renderNos = (lista: No[]): ReactNode => (
    <ul className="arvore" onKeyDown={andaComSetas}>
      {lista.map((no) => (
        <li className="no" key={`${no.tipo}:${no.nome}:${no.coluna}`}>
          <div className="no-linha">
            {nomeNo(no)}
            {selo(no.tipo)}
            <span className="no-det" data-column-id={no.coluna}>{t("pela coluna {coluna}", { coluna: no.coluna })}</span>
          </div>
          {no.filhos.length > 0 && renderNos(no.filhos)}
        </li>
      ))}
    </ul>
  );

  // Com coluna escolhida, cada lado mostra só o caminho dela: a origem comprovada e os destinos comprovados, ou a falta de prova. Sem coluna, a árvore da tabela.
  /** Coluna de origem ou de destino: o caminho da coluna escolhida, ou a árvore da tabela; sem prova, diz isso. */
  const lado = (l: "o" | "d") => {
    const abre = aberto[l];
    const nos = arvore(tab.nome, l, ligs, nomes);
    let corpo: ReactNode;
    if (colEscolhida) {
      if (l === "o") {
        corpo = origem ? (
          <div className="no-linha caminho">
            {nomeNo({ nome: origem.de, tipo: ehFonte(origem.de) ? "fonte" : "tabela" })}
            {selo(ehFonte(origem.de) ? "fonte" : "tabela")}
            <span className="no-det">{t("prova: {arquivo}", { arquivo: origem.prova })}</span>
          </div>
        ) : (
          <p className="vazio">{t("nenhuma origem comprovada para esta coluna")}</p>
        );
      } else {
        corpo = setas.sai.length > 0 ? (
          setas.sai.map((s) => (
            <div className="no-linha caminho" key={s.para}>
              {nomeNo({ nome: s.para, tipo: "tabela" })}
              {selo("tabela")}
              <span className="no-det">{t("prova: {arquivo}", { arquivo: s.prova })}</span>
            </div>
          ))
        ) : (
          <p className="vazio">{t("nenhum destino comprovado para esta coluna")}</p>
        );
      }
    } else {
      corpo = (
        <>
          <button
            type="button"
            className="expande"
            aria-expanded={abre}
            aria-controls={abre ? `arvore-${l}` : undefined}
            onClick={() => setAberto((a) => ({ o: l === "o" ? !a.o : a.o, d: l === "d" ? !a.d : a.d }))}
          >
            <span aria-hidden="true">{abre ? "−" : "+"}</span> {t(l === "o" ? "Ver origem" : "Ver destino")}
          </button>
          {abre && (
            <div id={`arvore-${l}`}>
              {nos.length > 0 ? (
                renderNos(nos)
              ) : (
                <div className="faixa-sem-ligacao">
                  <Icone tipo="alerta" />
                  <span className="faixa-txt">{t(l === "o" ? "nenhuma coluna desta tabela tem origem comprovada" : "nenhuma tabela aponta para esta")}</span>
                </div>
              )}
            </div>
          )}
        </>
      );
    }
    return (
      <div className="lado" data-lado={l} data-testid="lineage-graph-column">
        <div className="cab-lado">
          <h3>{t(l === "o" ? "Origem" : "Destino")}</h3>
          <span className="vem">{t(l === "o" ? "vem de" : "vai para")}</span>
          {!colEscolhida && <span className="conta">{t("Ligações: {n}", { n: nos.length })}</span>}
        </div>
        {corpo}
      </div>
    );
  };

  return (
    <div className={modo === "lista" ? "linhagem lista" : "linhagem"}>
      <div className="cabeca">
        <h1>{t("Linhagem")}</h1>
        <div className="barra">
          <label className="barra-rot" htmlFor="linhagem-foco">
            {t("Tabela em foco")}
          </label>
          <select id="linhagem-foco" data-testid="lineage-focus-select" value={tab.nome} onChange={(e) => irPara(e.target.value)}>
            {tabelas.map((x) => (
              <option key={x.nome} value={x.nome}>
                {x.nome}
              </option>
            ))}
          </select>
          <div className="modos" role="group" aria-label={t("Modo de exibição")} data-testid="lineage-view-mode">
            <button type="button" aria-pressed={modo === "grafo"} onClick={() => setModo("grafo")}>
              {t("Grafo")}
            </button>
            <button type="button" aria-pressed={modo === "lista"} onClick={() => setModo("lista")}>
              {t("Lista")}
            </button>
          </div>
        </div>
      </div>

      <div className="grafo" data-testid="lineage-graph">
        <p className="frase">{t("De onde vem cada tabela e coluna do banco do painel, e para onde vai cada uma.")}</p>
        <h2 id="ligacoes-tit">{t("Ligações desta tabela")}</h2>
        <div className="escolha" aria-live="polite">
          <p className="escolha-txt">{textoEscolha}</p>
          {colEscolhida && (
            <button type="button" className="limpar" data-testid="lineage-reset" onClick={() => setColuna(null)}>
              {t("Limpar escolha")}
            </button>
          )}
          <button type="button" className="ir-inicio" data-testid="lineage-home" onClick={() => irPara(tabelaInicio, inicio?.coluna ?? null)}>
            {t("Voltar ao início")}
          </button>
          {!colEscolhida && !inicio && <p className="vazio">{t("Nenhuma coluna tem origem e destino comprovados neste mapa: nenhuma seta é desenhada.")}</p>}
        </div>
        <div className="diagrama">
          <div className="colunas-3">
            {lado("o")}
            <div className="ligacao">{setas.entra && <Seta de={setas.entra.de} para={setas.entra.para} coluna={setas.entra.coluna} />}</div>
            <div className="meio" data-testid="lineage-graph-column">
              <div className="raiz" data-testid="lineage-focus">
                <span className="rotulo">{t("Tabela escolhida")}</span>
                <button type="button" className="nome-raiz" data-testid="lineage-focus-table" data-table-id={tab.nome} onClick={() => irPara(tab.nome)}>
                  {tab.nome}
                </button>
                <span className="funcao-raiz">{funcao}</span>
                <span className="qtd">{t("{n} colunas", { n: tab.colunas.length })}</span>
              </div>
            </div>
            <div className="ligacao">
              {setas.sai.map((s) => (
                <Seta key={s.para} de={s.de} para={s.para} coluna={s.coluna} />
              ))}
            </div>
            {lado("d")}
          </div>
        </div>
      </div>

      <section aria-labelledby="tabelas-tit">
        {modo === "lista" ? <h2 id="tabelas-tit">{t("Tabelas do banco")}</h2> : <p className="legenda" id="tabelas-tit">{t("Tabelas do banco")}</p>}
        <ul className="tabelas" onKeyDown={andaComSetas}>
          {tabelas.map((x, i) => {
            const comOrigem = x.colunas.filter((c) => c.origem).length;
            const inteira = comOrigem === x.colunas.length;
            return (
              <li key={x.nome}>
                <button type="button" className="tabela" aria-pressed={i === escolhida} onClick={() => irPara(x.nome)}>
                  <span className="nome">{x.nome}</span>
                  <span className="funcao">{x.funcao ? lingua(x.funcao) : t("sem descrição no mapa")}</span>
                  <span className="qtd">{t("{n} colunas", { n: x.colunas.length })}</span>
                  <span className="marca-tab">
                    <Icone tipo={inteira ? "ok" : "alerta"} />
                    {t(comOrigem === 0 ? "sem prova de origem" : inteira ? "origem comprovada" : "origem parcial")}
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </section>

      <section className="colunas-tit" aria-labelledby="colunas-tit">
        <h2 id="colunas-tit">{t("Colunas desta tabela")}</h2>
        <div className="filtro">
          <label>
            {t("Filtrar colunas")}
            <input type="search" value={filtro} onChange={(e) => setFiltro(e.target.value)} />
          </label>
          <p className="contador" data-contador aria-live="polite">
            {t("{n} de {m} colunas", { n: visiveis, m: tab.colunas.length })}
          </p>
        </div>
        {visiveis === 0 && <p className="vazio">{t("Nenhuma coluna com «{termo}».", { termo: filtro.trim() })}</p>}
        <table className="colunas">
          <thead>
            <tr>
              <th scope="col">{t("Coluna")}</th>
              <th scope="col">{t("Tipo")}</th>
              <th scope="col">{t("Papel")}</th>
              <th scope="col">{t("Origem")}</th>
            </tr>
          </thead>
          <tbody>
            {tab.colunas.map((c) => (
              <tr key={c.nome} hidden={!visivel(c.nome)}>
                <td>
                  <button type="button" className="botao-col" aria-pressed={coluna === c.nome} onClick={() => setColuna(c.nome)}>
                    {c.nome}
                  </button>
                </td>
                <td>{c.tipo}</td>
                <td>{t(c.pk ? "chave primária" : "coluna comum")}</td>
                <td>
                  {c.origem ? (
                    <span className="chave">
                      <Icone tipo="ok" />
                      {nomeDe(c.origem.de)}
                    </span>
                  ) : (
                    <span className="sem">
                      <Icone tipo="alerta" />
                      {t("sem prova de origem")}
                    </span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {parecer}
    </div>
  );
}
