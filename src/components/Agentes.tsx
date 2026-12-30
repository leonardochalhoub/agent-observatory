"use client";
import "./agentes.css";
import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import type { LinhaDoAgente, SessaoAgentes } from "@/server/agentes";
import { abreviaTokens, CAMPOS, type Campo, ehTexto, exibe, filtra, ordena, rotuloPapel, separa, tokensTotal, valor } from "@/lib/agentes";
import { especialistaCurto, papelNaTela } from "@/lib/papel";
import { generoDoNome } from "@/lib/agora-texto";
import { IDIOMAS, t } from "@/lib/idioma";
import { AoVivo } from "./AoVivo";
import { useCaminho } from "./Caminho";
import { useBusca, useLiveCalmo } from "./data";
import { Estado } from "./Estado";
import { useFactory, usePeriodo } from "./FactoryNoTopo";
import { useIdioma } from "./Idioma";
import { contagem, dataCurta, dolar, int, minutos, modeloCurto, usd } from "./format";
import { AgenteDetalhe } from "./AgenteDetalhe";
import { Rankings, type AbrirAgente } from "./Rankings";

type Conta = {
  rows: (LinhaDoAgente | SessaoAgentes)[];
  catalogoLido: boolean;
  registrosFactoryExcluidos?: number;
};
type Largura = "cartao" | "seis" | "sete";
type Ordem = { campo: Campo; sentido: 1 | -1 };

/** Quantas linhas de agentes aparecem antes de "Ver a lista inteira" (B-14). */
const MOSTRA_ATE = 4;

const CARTAO = "(max-width: 600px)";
const SEIS = "(max-width: 984px)";

/** A largura da janela escolhe a disposição: cartões até 600 px, seis colunas até 984 px e sete a partir daí (B-13). */
function useLargura(limiteCartao = CARTAO): Largura {
  const [largura, setLargura] = useState<Largura>("sete");
  useEffect(() => {
    const cartao = window.matchMedia(limiteCartao);
    const seis = window.matchMedia(SEIS);
    /** Lê as duas consultas de largura e guarda a disposição que vale agora. */
    const ler = () => setLargura(cartao.matches ? "cartao" : seis.matches ? "seis" : "sete");
    ler();
    cartao.addEventListener("change", ler);
    seis.addEventListener("change", ler);
    return () => {
      cartao.removeEventListener("change", ler);
      seis.removeEventListener("change", ler);
    };
  }, [limiteCartao]);
  return largura;
}

/** O rótulo de cada campo no seletor "Ordenar por". Frase montada só com chaves que já existem. */
function rotulosDosCampos(): Record<Campo, string> {
  return {
    nome: t("Agente"),
    papel: t("Papel"),
    catalogo: t("Catálogo"),
    chamadas: t("Chamadas"),
    tarefas: t("Tarefas"),
    tokens: t("Tokens"),
    entrada: t("Entrada"),
    saida: t("Saída"),
    cache: `${t("Escrita de cache")} + ${t("Leitura de cache")}`,
    custo: t("Custo"),
    modelos: t("Modelos"),
    temperaturas: t("Esforço"),
    mediana: t("Tempo mediano"),
    p90: t("p90"),
    p99: t("p99"),
    casos: t("Tempo"),
    ultima: t("Última vez"),
  };
}

/** "Maior primeiro" ou "A a Z" (começo), e o contrário no segundo sentido. */
function sentidoTexto(campo: Campo, sentido: 1 | -1): string {
  if (ehTexto(campo)) return sentido === 1 ? t("A a Z") : t("Z a A");
  return sentido === -1 ? t("Maior primeiro") : t("Menor primeiro");
}

/** Soma das linhas mostradas. Tokens e custo ficam sem dado se algum falta; custo não entra quando não tem preço. */
function totais(linhas: LinhaDoAgente[]) {
  const chamadas = linhas.reduce((soma, l) => soma + l.chamadas, 0);
  const tokens = linhas.map((l) => tokensTotal(l.tokens));
  const comCusto = linhas.filter((l) => l.nanoUsd !== null);
  return {
    chamadas,
    tokens: tokens.some((x) => x === null) ? null : tokens.reduce<number>((soma, x) => soma + (x ?? 0), 0),
    custo: comCusto.length === 0 ? null : comCusto.reduce((soma, l) => soma + (l.nanoUsd ?? 0), 0),
    semCusto: linhas.length - comCusto.length,
  };
}

// ---------- células (as mesmas na tabela e no cartão) ----------

/** Célula de chamadas, com o número de tarefas embaixo. */
function celChamadas(l: LinhaDoAgente) {
  return (
    <>
      <span className="numero">{int(l.chamadas)}</span>
      <span className="pequeno">{contagem(l.tarefas.length, "{n} tarefa", "{n} tarefas")}</span>
    </>
  );
}

/** Formato da tela: idioma (para o separador decimal) e as unidades mil, mi, bi do idioma. */
type Formato = { local: string; un: [string, string, string] };

/** Célula de tokens: total e, embaixo, entrada, saída e cache; diz "nunca chamado" ou "sem dado" quando não há conta. */
function celTokens(l: LinhaDoAgente, f: Formato) {
  const e = exibe(l, "tokens");
  if (e !== "valor") return <span>{e === "nunca" ? t("nunca chamado") : t("sem dado")}</span>;
  const tk = l.tokens!;
  const cache = valor(l, "cache");
  /** Abrevia a contagem de tokens no formato do idioma; null vira "sem dado". */
  const ab = (x: number | null) => (x === null ? t("sem dado") : abreviaTokens(x, f.un, f.local));
  return (
    <>
      <span className="numero">{ab(tokensTotal(tk))}</span>
      <span className="pequeno">
        {ab(tk.input)} · {ab(tk.output)} · {ab(typeof cache === "number" ? cache : null)}
      </span>
    </>
  );
}

/** Célula do custo em dólar; diz "nunca chamado" ou "sem dado" quando não há custo. */
function celCusto(l: LinhaDoAgente) {
  const e = exibe(l, "custo");
  if (e !== "valor") return <span>{e === "nunca" ? t("nunca chamado") : t("sem dado")}</span>;
  return (
    <>
      <span className="numero">{usd(l.nanoUsd, l.semPreco)}</span>
    </>
  );
}

/** Célula dos dois primeiros modelos (mais a contagem dos outros) e dos esforços; falta aparece como "sem dado". */
function celModelos(l: LinhaDoAgente) {
  const nunca = l.chamadas === 0;
  const semModelo = nunca || l.modelos.length === 0;
  const semEsforco = nunca || l.temperaturas.length === 0;
  return (
    <>
      {semModelo ? (
        <span>{nunca ? t("nunca chamado") : t("sem dado")}</span>
      ) : (
        <span className="modelos">
          {l.modelos.slice(0, 2).map((m, i) => (
            <span key={i}>
              {i > 0 && ", "}
              <b>{modeloCurto(m.modelo) ?? m.modelo}</b>
            </span>
          ))}
          {l.modelos.length > 2 && <span> {t("+{n}", { n: int(l.modelos.length - 2) })}</span>}
        </span>
      )}
      <span className="pequeno">
        {semEsforco ? (
          <span>{nunca ? t("nunca chamado") : t("sem dado")}</span>
        ) : (
          <span>
            {l.temperaturas.map((x, i) => (
              <span key={i}>
                {i > 0 && " · "}
                {x.temperatura ?? t("sem dado")}
              </span>
            ))}
          </span>
        )}
      </span>
    </>
  );
}

/** Célula do tempo mediano, com p90 e p99 ou o maior caso; sem medida mostra "sem dado". */
function celTempo(l: LinhaDoAgente) {
  if (l.chamadas === 0) return <span>{t("nunca chamado")}</span>;
  const m = l.tempo;
  if (m === null) return <span>{t("sem dado")}</span>;
  const { p90, p99 } = m;
  return (
    <>
      <span className="numero">{minutos(m.mediana / 60)}</span>
      <span className="pequeno">
        {p90 !== null && p99 !== null ? (
          <>
            {t("p90")} {minutos(p90 / 60)} · {t("p99")} {minutos(p99 / 60)} · {contagem(m.casos, "{n} caso", "{n} casos")}
          </>
        ) : (
          <>
            {t("maior")} {minutos(m.maior / 60)} · {contagem(m.casos, "{n} caso", "{n} casos")}
          </>
        )}
      </span>
    </>
  );
}

/** Célula da data da última chamada, ou "nunca chamado". */
function celUltima(l: LinhaDoAgente) {
  return <span>{l.chamadas === 0 ? t("nunca chamado") : dataCurta(l.ultimaVez)}</span>;
}

/** O nome da linha: o botão que abre o detalhe e, embaixo, papel · catálogo. */
function Nome({ l, abrir }: { l: LinhaDoAgente; abrir: AbrirAgente }) {
  return (
    <>
      <button type="button" className="agente-nome" onClick={(e) => abrir(l, e.currentTarget)}>
        {l.semEspecialidade ? t("⚠ sem especialidade") : (l.especialidade ?? t("sem dado"))}
      </button>
      <span className="pequeno">{l.semEspecialidade ? t("falha de registro") : `${rotuloPapel(l.papel) ?? t("sem dado")} · ${l.origem ?? t("sem dado")}`}</span>
    </>
  );
}

/** Linha da tabela de agentes; com seis colunas, a última vez vai para baixo do custo. */
function Linha({ l, largura, abrir, f }: { l: LinhaDoAgente; largura: "seis" | "sete"; abrir: AbrirAgente; f: Formato }) {
  return (
    <tr className={l.semEspecialidade ? "sem-especialidade" : undefined}>
      <th scope="row">
        <Nome l={l} abrir={abrir} />
      </th>
      <td className="numero-col">{celChamadas(l)}</td>
      <td className="numero-col">{celTokens(l, f)}</td>
      <td className="numero-col">
        {celCusto(l)}
        {largura === "seis" && (
          <span className="pequeno">
            {t("Última vez")} {celUltima(l)}
          </span>
        )}
      </td>
      <td>{celModelos(l)}</td>
      <td className="numero-col">{celTempo(l)}</td>
      {largura === "sete" && <td className="numero-col">{celUltima(l)}</td>}
    </tr>
  );
}

/** Cartão do agente em tela estreita, com os mesmos números da tabela. */
function Cartao({ l, abrir, f }: { l: LinhaDoAgente; abrir: AbrirAgente; f: Formato }) {
  return (
    <li className={l.semEspecialidade ? "cartao-agente sem-especialidade" : "cartao-agente"}>
      <div className="cartao-topo">
        <Nome l={l} abrir={abrir} />
      </div>
      <dl className="cartao-campos">
        <div>
          <dt>{t("Chamadas")}</dt>
          <dd>{celChamadas(l)}</dd>
        </div>
        <div>
          <dt>{t("Tokens")}</dt>
          <dd>{celTokens(l, f)}</dd>
        </div>
        <div>
          <dt>
            {t("Custo")}
            <span className="pequeno">{t("equivalente em API")}</span>
          </dt>
          <dd>{celCusto(l)}</dd>
        </div>
        <div>
          <dt>{t("Modelos")}</dt>
          <dd>{celModelos(l)}</dd>
        </div>
        <div>
          <dt>{t("Tempo mediano")}</dt>
          <dd>{celTempo(l)}</dd>
        </div>
        <div>
          <dt>{t("Última vez")}</dt>
          <dd>{celUltima(l)}</dd>
        </div>
      </dl>
    </li>
  );
}

/** A página /agentes: a lista de agentes com ordem, busca, período e ao vivo (T308 parte 2). */
function AgentesLegados({ mostra, falhou, tentar, certo, data }: { mostra: ContaLegada | null; data: ContaLegada | null; falhou: boolean; tentar: () => void; certo: Parameters<typeof AoVivo>[0]["dados"] }) {
  const { idioma } = useIdioma();
  const largura = useLargura();
  const buscaId = useId();
  const ordemId = useId();
  const [busca, setBusca] = useState("");
  const [expandida, setExpandida] = useState(false);
  const [soSem, setSoSem] = useState(false);
  const [ordem, setOrdem] = useState<Ordem>({ campo: "chamadas", sentido: -1 });
  // com ponteiro ou foco dentro da lista, a tela segura a foto que estava: a atualização aplica quando eles saem
  const [retido, setRetido] = useState<{ dado: ContaLegada | null } | null>(null);
  // o detalhe guarda a linha e o botão do nome que o abriu (o foco volta a ele ao fechar)
  const [detalhe, setDetalhe] = useState<{ linha: LinhaDoAgente; origem: HTMLElement } | null>(null);
  /** Abre o detalhe do agente e guarda o botão que o abriu. */
  const abre: AbrirAgente = (linha, origem) => setDetalhe({ linha, origem });

  /** Segura a foto da lista enquanto há ponteiro ou foco nela, para a atualização não mexer sob a pessoa. */
  const segura = (on: boolean) => setRetido((r) => (on ? (r ?? { dado: data }) : null));
  mostra = retido ? retido.dado : mostra;
  const linhas = mostra?.rows ?? [];
  const { agentes, semEspecialidade } = separa(linhas);
  const achados = filtra(agentes, busca);
  const achadosSem = filtra(semEspecialidade, busca);
  const ordenados = ordena(achados, ordem.campo, ordem.sentido);
  const procurando = busca.trim() !== "";
  const aberta = procurando || expandida;
  const visiveis = soSem ? [] : aberta ? ordenados : ordenados.slice(0, MOSTRA_ATE);
  const semVisiveis = soSem || aberta ? achadosSem : [];
  const mostradas = [...visiveis, ...semVisiveis];
  // a linha sem especialidade escondida também pede "Ver a lista inteira", senão some sem caminho até ela
  const haEscondidas = !aberta && !soSem && (agentes.length > MOSTRA_ATE || semEspecialidade.length > 0);

  const chamados = agentes.filter((l) => l.chamadas > 0).length;
  const nunca = agentes.length - chamados;
  const execSem = semEspecialidade.reduce((soma, l) => soma + l.chamadas, 0);
  const resumo = [
    contagem(agentes.length, "{n} agente", "{n} agentes"),
    contagem(chamados, "{n} chamado", "{n} chamados"),
    contagem(nunca, "{n} nunca chamado", "{n} nunca chamados"),
  ].join(" · ");
  const textoSem = contagem(execSem, "{n} execução sem especialidade", "{n} execuções sem especialidade");
  const total = totais(mostradas);

  // clicar no mesmo campo inverte; um campo novo começa em "maior primeiro" (números) ou "A a Z" (textos)
  /** Ordena pelo campo clicado: repetido inverte o sentido, novo começa no padrão dele. */
  const clicaCampo = (campo: Campo) =>
    setOrdem((o) => (o.campo === campo ? { campo, sentido: o.sentido === 1 ? -1 : 1 } : { campo, sentido: ehTexto(campo) ? 1 : -1 }));
  /** Inverte o sentido da ordem atual. */
  const inverte = () => setOrdem((o) => ({ ...o, sentido: o.sentido === 1 ? -1 : 1 }));

  /** Cabeçalho de coluna ordenável, com a seta na coluna ativa. */
  const cabecalho = (campo: Campo, rotulo: string, sub?: string) => {
    const ativo = ordem.campo === campo;
    return (
      <th scope="col" aria-sort={ativo ? (ordem.sentido === -1 ? "descending" : "ascending") : "none"}>
        <button type="button" className="ordena" onClick={() => clicaCampo(campo)}>
          {rotulo}
          {ativo && <span aria-hidden="true">{ordem.sentido === -1 ? " ▼" : " ▲"}</span>}
        </button>
        {sub && <span className="pequeno">{sub}</span>}
      </th>
    );
  };

  const rotulos = rotulosDosCampos();
  const haCartoes = largura === "cartao";
  const formato: Formato = { local: IDIOMAS[idioma].lang, un: [t("mil"), t("mi"), t("bi")] };

  return (
    <main className="page agentes">
      <div className="agentes-cab">
        <p className="agentes-resumo">
          {mostra && resumo}
          {mostra && " · "}
          {mostra && (
            <button type="button" className="sem-botao" aria-pressed={soSem} onClick={() => setSoSem((v) => !v)}>
              {textoSem}
            </button>
          )}
        </p>
        <AoVivo dados={certo} />
      </div>

      {mostra && <Rankings linhas={mostra.rows} abrir={abre} />}

      <div className="agentes-busca">
        <label htmlFor={buscaId}>{t("Buscar")}</label>
        <input id={buscaId} type="search" value={busca} placeholder={haCartoes ? t("Buscar") : t("nome, modelo, tarefa…")} onChange={(e) => setBusca(e.target.value)} />
        <label htmlFor={ordemId}>{t("Ordenar por")}</label>
        <select id={ordemId} value={ordem.campo} onChange={(e) => setOrdem({ campo: e.target.value as Campo, sentido: ehTexto(e.target.value as Campo) ? 1 : -1 })}>
          {CAMPOS.map((c) => (
            <option key={c} value={c}>
              {rotulos[c]}
            </option>
          ))}
        </select>
        <button type="button" className="sentido" onClick={inverte}>
          {sentidoTexto(ordem.campo, ordem.sentido)}
        </button>
        {procurando && mostra && (
          <p className="contagem-busca" role="status">
            {t("{n} de {total} agentes", { n: int(achados.length), total: int(agentes.length) })}
          </p>
        )}
      </div>

      {mostra === null && (falhou ? <Estado tipo="erro" acao={{ rotulo: t("Tentar de novo"), onClick: tentar }} /> : <Estado tipo="carregando" linhas={2} />)}
      {procurando && mostra && achados.length === 0 && achadosSem.length === 0 && <p role="status">{t("Nenhum agente com esse texto.")}</p>}

      <div
        className="agentes-lista"
        role="region"
        aria-label={t("Lista de agentes")}
        aria-busy={mostra === null}
        tabIndex={0}
        onPointerEnter={() => segura(true)}
        onPointerLeave={(e) => {
          // o ponteiro sai, mas o foco de teclado pode ainda estar dentro: a lista segue retida até o foco sair
          if (!e.currentTarget.contains(document.activeElement)) segura(false);
        }}
        onFocus={() => segura(true)}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget as Node | null)) segura(false);
        }}
      >
        {haCartoes ? (
          <ul className="cartoes-agente">
            {mostradas.map((l, i) => (
              <Cartao key={i} l={l} abrir={abre} f={formato} />
            ))}
          </ul>
        ) : (
          <table>
            <thead>
              <tr>
                {cabecalho("nome", rotulos.nome)}
                {cabecalho("chamadas", rotulos.chamadas)}
                {cabecalho("tokens", rotulos.tokens, t("entrada · saída · cache"))}
                {cabecalho("custo", rotulos.custo, t("equivalente em API"))}
                {cabecalho("modelos", rotulos.modelos)}
                {cabecalho("mediana", rotulos.mediana)}
                {largura === "sete" && cabecalho("ultima", rotulos.ultima)}
              </tr>
            </thead>
            <tbody>
              {visiveis.map((l, i) => (
                <Linha key={`a${i}`} l={l} largura={largura === "seis" ? "seis" : "sete"} abrir={abre} f={formato} />
              ))}
              {semVisiveis.map((l, i) => (
                <Linha key={`s${i}`} l={l} largura={largura === "seis" ? "seis" : "sete"} abrir={abre} f={formato} />
              ))}
            </tbody>
          </table>
        )}
        {/* os controles de ver e recolher ficam dentro da região da lista: são dela */}
        {haEscondidas && (
          <button type="button" className="ver-lista" onClick={() => setExpandida(true)}>
            {t("Ver a lista inteira ({n})", { n: int(agentes.length) })}
          </button>
        )}
        {aberta && !procurando && (
          <button type="button" className="ver-lista" onClick={() => setExpandida(false)}>
            {t("Recolher")}
          </button>
        )}
      </div>

      {aberta && mostra && (
        <div className="agentes-total">
          <p>
            {t("Total das linhas mostradas: {chamadas} chamadas · {tokens} tokens · {custo}", {
              chamadas: int(total.chamadas),
              tokens: int(total.tokens),
              custo: total.custo === null ? t("sem dado") : dolar(total.custo / 1e9),
            })}
          </p>
          {total.semCusto > 0 && <p className="pequeno">{t("{n} sem dado de custo fora da soma", { n: int(total.semCusto) })}</p>}
        </div>
      )}
      {detalhe && <AgenteDetalhe linha={detalhe.linha} origem={detalhe.origem} onFechar={() => setDetalhe(null)} />}
    </main>
  );
}

type ContaLegada = { rows: LinhaDoAgente[]; catalogoLido: boolean };

/** Diz se a linha da rota é de uma sessão, e não de um agente somado. */
function ehSessao(linha: LinhaDoAgente | SessaoAgentes): linha is SessaoAgentes {
  return "sessaoId" in linha;
}

const CAMPOS_SESSAO = ["Papel", "Especialidade", "Modelo", "Esforço"] as const;
/** Texto "não registrado". */
const ausente = () => t("não registrado");

/** Agentes por página no celular. */
const POR_PAGINA = 20;

/** O papel no gênero do nome (a regra das frases de agora, tarefa 245); sem nome, como o registro diz. */
function papelDaSessao({ papel, nome }: SessaoAgentes): string {
  if (!papel) return ausente();
  if (papel === "executor") return papelNaTela("worker");
  const feminino = nome ? generoDoNome(nome.trim().split(/\s+/)[0]!) === "f" : papel === "supervisora" || papel === "juíza";
  if (papel === "supervisor" || papel === "supervisora") return feminino ? t("SUPERVISORA") : t("SUPERVISOR");
  if (papel === "juiz" || papel === "juíza") return feminino ? t("JUÍZA") : papelNaTela("juiz");
  return papelNaTela(papel);
}

/** O nome curto; o identificador inteiro aparece embaixo com o mouse, o foco ou o toque (agentes.css). */
function Especialidade({ id }: { id: string }) {
  const curto = especialistaCurto(id);
  if (curto === id) return <span className="esp-curto">{id}</span>;
  return (
    <span className="esp" tabIndex={0}>
      <span className="esp-curto">{curto}</span>
      <span className="esp-inteiro">{id}</span>
    </span>
  );
}

/** Valores de papel, especialidade, modelo e esforço da sessão, na ordem das colunas; o que falta sai como "não registrado". */
function camposSessao(linha: SessaoAgentes) {
  return [
    papelDaSessao(linha),
    linha.especialidade ? <Especialidade id={linha.especialidade} /> : ausente(),
    linha.modelos.length ? linha.modelos.map((modelo) => <strong key={modelo}>{modelo}</strong>) : ausente(),
    linha.esforcos.length ? linha.esforcos.join(" · ") : ausente(),
  ];
}

/** Nome da sessão (botão do detalhe) e as tarefas dela, com link; sem dado, "não registrado". */
function IdentidadeSessao({ linha, abrir, rotulos = false }: { linha: SessaoAgentes; abrir: () => void; rotulos?: boolean }) {
  return <>
    {rotulos && <span className="sessao-rotulo">{t("Agente")}</span>}
    <button className="agente-nome" type="button" onClick={abrir}>{linha.nome ?? ausente()}</button>
    {rotulos && <span className="sessao-rotulo">{t("Tarefa")}</span>}
    {rotulos && linha.tarefas.length === 0 && <span>{ausente()}</span>}
    {linha.tarefas.map((tarefa) => <a className="sessao-tarefa" href={`/tarefas/${tarefa.numero}`} key={tarefa.numero}><span>#{tarefa.numero}</span> <span>{tarefa.titulo}</span></a>)}
  </>;
}

/** Ficha em pares com os campos da sessão e, se pedido, o custo. */
function FichaSessao({ linha, detalhe }: { linha: SessaoAgentes; detalhe?: boolean }) {
  const valores = camposSessao(linha);
  return <dl className="sessao-ficha">
    {CAMPOS_SESSAO.map((rotulo, i) => <div key={rotulo}><dt>{t(rotulo)}</dt><dd>{valores[i]}</dd></div>)}
    {detalhe && <div><dt>{t("Custo")}</dt><dd className="sessao-custo">{linha.nanoUsd === null ? ausente() : dolar(linha.nanoUsd / 1e9)}</dd></div>}
  </dl>;
}

/** Lista de sessões com busca, filtro de dados ausentes, total de custo e detalhe em diálogo; no celular vem paginada. */
function ListaSessoes({ linhas, certo, registrosFactoryExcluidos }: {
  linhas: SessaoAgentes[];
  certo: Parameters<typeof AoVivo>[0]["dados"];
  registrosFactoryExcluidos?: number;
}) {
  useIdioma();
  const filtroId = useId();
  const movel = useLargura("(max-width: 760px)") === "cartao";
  const dialogo = useRef<HTMLDialogElement>(null);
  const [busca, setBusca] = useState("");
  const [soAusentes, setSoAusentes] = useState(false);
  const [detalhe, setDetalhe] = useState<SessaoAgentes | null>(null);
  // o detalhe é um diálogo por cima da lista: fechar deixa a página e a altura como estavam
  const [pagina, setPagina] = useState(0);
  const lista = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (detalhe && !dialogo.current?.open) dialogo.current?.showModal();
  }, [detalhe]);
  /** Diz se falta à sessão algum dado: nome, papel, especialidade, modelo, esforço ou custo. */
  const incompleta = (l: SessaoAgentes) => !l.nome || !l.papel || !l.especialidade || !l.modelos.length || !l.esforcos.length || l.nanoUsd === null;
  /** Tira acentos e caixa, para a busca comparar. */
  const normaliza = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase();
  const consulta = normaliza(busca.trim());
  const filtradas = linhas.filter((l) => (!soAusentes || incompleta(l)) && normaliza([
    l.nome, l.papel, papelDaSessao(l), l.especialidade, ...l.modelos, ...l.esforcos, ...l.tarefas.flatMap((tarefa) => [tarefa.numero, tarefa.titulo]),
  ].join(" ")).includes(consulta));
  const comPreco = filtradas.filter((l) => l.nanoUsd !== null);
  const total = comPreco.length ? dolar(comPreco.reduce((soma, l) => soma + l.nanoUsd!, 0) / 1e9) : ausente();
  const rotulos = ["Agente", ...CAMPOS_SESSAO] as const;
  // só o celular pagina; no computador as linhas rolam dentro da lista
  const ultima = Math.max(0, Math.ceil(filtradas.length / POR_PAGINA) - 1);
  const p = Math.min(pagina, ultima);
  const daPagina = filtradas.slice(p * POR_PAGINA, (p + 1) * POR_PAGINA);
  // ao trocar de página, o botão que tinha o foco fica no fim da lista: o foco vai para o nome do primeiro agente, sem rolar (a leitura fica no começo da lista)
  const focoNaPagina = useRef(false);
  useEffect(() => {
    if (!focoNaPagina.current) return;
    focoNaPagina.current = false;
    lista.current?.querySelector<HTMLButtonElement>(".agente-nome")?.focus({ preventScroll: true });
  }, [p]);
  /** Vai para outra página dentro do intervalo, rola ao começo da lista e marca o foco para o primeiro nome. */
  const irPara = (nova: number) => {
    if (nova < 0 || nova > ultima) return;
    focoNaPagina.current = true;
    setPagina(nova);
    lista.current?.scrollTo({ top: 0 });
    lista.current?.scrollIntoView({ block: "start" });
  };
  return <main className="page agentes agentes-sessoes">
    <div className="agentes-cab">
      <div>
        <p className="agentes-resumo">{contagem(linhas.length, "{n} agente", "{n} agentes")}</p>
        {registrosFactoryExcluidos !== undefined && <p className="pequeno agentes-criterio">
          {t("A contagem considera sessões com chamada no período.")}{" "}
          {contagem(registrosFactoryExcluidos,
            "{n} registro da Factory sem sessão própria ficou fora da contagem.",
            "{n} registros da Factory sem sessão própria ficaram fora da contagem.")}
        </p>}
      </div>
      <AoVivo dados={certo} />
    </div>
    <div className="agentes-busca">
      <label htmlFor={filtroId}>{t("Buscar")}</label>
      <input id={filtroId} type="search" value={busca} placeholder={t("nome, modelo, tarefa…")} onChange={(e) => { setBusca(e.target.value); setPagina(0); }} />
      <button type="button" className="sem-botao" aria-pressed={soAusentes} onClick={() => { setSoAusentes((valor) => !valor); setPagina(0); }}>{t("Dados ausentes")} ({int(linhas.filter(incompleta).length)})</button>
    </div>
    <div ref={lista} className="agentes-lista" role="region" aria-label={t("Lista de agentes")}>
      {!movel && <table className="sessoes-tabela">
        <colgroup>{rotulos.map((rotulo, i) => <col className={`sessao-col-${i}`} key={rotulo} />)}</colgroup>
        <thead><tr>{rotulos.map((rotulo) => <th scope="col" key={rotulo}>{t(rotulo)}</th>)}</tr></thead>
        <tbody>{filtradas.map((linha) => <tr key={linha.sessaoId}>
          <td role="rowheader"><IdentidadeSessao linha={linha} abrir={() => setDetalhe(linha)} /></td>
          {camposSessao(linha).map((valor, i) => <td key={CAMPOS_SESSAO[i]}>{valor}</td>)}
        </tr>)}</tbody>
      </table>}
      {movel && <ul className="sessoes-cartoes cartoes-agente">{daPagina.map((linha) => <li className="cartao-agente" key={linha.sessaoId}>
        <IdentidadeSessao linha={linha} abrir={() => setDetalhe(linha)} rotulos />
        <FichaSessao linha={linha} detalhe />
      </li>)}</ul>}
    </div>
    {movel && filtradas.length > 0 && <nav className="sessoes-paginas" aria-label={t("Páginas de agentes")}>
      {/* aria-disabled, não disabled: o botão no fim ou no começo não perde o foco */}
      <button type="button" aria-disabled={p === 0} onClick={() => irPara(p - 1)}>{t("Anterior")}</button>
      <span role="status">{t("{a}–{b} de {n}", { a: int(p * POR_PAGINA + 1), b: int(p * POR_PAGINA + daPagina.length), n: int(filtradas.length) })}</span>
      <button type="button" aria-disabled={p === ultima} onClick={() => irPara(p + 1)}>{t("Próxima")}</button>
    </nav>}
    <footer className="agentes-total" role="status">
      {t("{n} de {total} agentes", { n: int(filtradas.length), total: int(linhas.length) })} · {t("Custo")} <span className="sessao-custo">{total}</span>
      {comPreco.length !== filtradas.length && <p className="pequeno">{t("{n} sem dado de custo fora da soma", { n: int(filtradas.length - comPreco.length) })}</p>}
    </footer>
    <dialog className="sessao-detalhe" ref={dialogo} onClose={() => setDetalhe(null)} aria-labelledby="sessao-detalhe-titulo">
      {detalhe && <>
        <h2 id="sessao-detalhe-titulo">{detalhe.nome ?? ausente()}</h2>
        <FichaSessao linha={detalhe} detalhe />
        <form method="dialog"><button type="submit">{t("Fechar")}</button></form>
      </>}
    </dialog>
  </main>;
}

/** Página Agentes: lista por sessão quando a rota manda sessões; senão, a lista por agente. */
export function Agentes() {
  const { mostraTitulo } = useCaminho();
  useLayoutEffect(() => {
    mostraTitulo("Agentes");
    return () => mostraTitulo(null);
  }, [mostraTitulo]);
  const factory = useFactory();
  const { escolha } = usePeriodo();
  const aoVivo = useLiveCalmo(30_000);
  const q = new URLSearchParams({ period: escolha.p });
  if (escolha.p === "intervalo" && escolha.de && escolha.ate) {
    q.set("from", escolha.de);
    q.set("to", escolha.ate);
  }
  if (factory !== null) q.set("factory", factory);
  const { data, falhou, tentar, certo } = useBusca<Conta>(`/api/agentes?${q}`, aoVivo, { trocando: true });

  const rows = data?.rows ?? [];
  if (data?.registrosFactoryExcluidos !== undefined || rows.some((linha) => ehSessao(linha) || linha.sessoes !== undefined)) {
    return <ListaSessoes
      linhas={rows.flatMap((linha) => ehSessao(linha) ? [linha] : linha.sessoes ?? [])}
      certo={certo}
      registrosFactoryExcluidos={data?.registrosFactoryExcluidos}
    />;
  }
  const legado = data && { ...data, rows: rows.filter((linha): linha is LinhaDoAgente => !ehSessao(linha)) };
  return <AgentesLegados mostra={legado} data={legado} falhou={falhou} tentar={tentar} certo={certo} />;
}
