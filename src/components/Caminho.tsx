"use client";
import "./caminho.css";
import { createContext, useContext, useEffect, useId, useMemo, useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useBusca, useLiveCalmo } from "./data";
import { useIdioma } from "./Idioma";
import { paramsDoPeriodo, periodoDoEndereco } from "./Periodo";
import { datas, localAtual, t, traduz, type Chave, type Idioma } from "@/lib/idioma";
import { nomeDaExecucao } from "@/lib/nome-da-execucao";
import { canonico } from "@/lib/endereco";
import type { Caminho as CaminhoDoServidor,Passo as PassoDoServidor } from "@/server/recorte";
import { nomeNaTela } from "./format";

/** A resposta de `/api/caminho`. Alvo que o banco não conhece vem com `passos` vazio e `abas` nulo. */
type Resposta = { passos: PassoDoServidor[]; abas: CaminhoDoServidor["abas"] | null };
/** O span aberto num trace; só vale quando o alvo é o trace dele. */
type SpanDoTrace = { trace: string; nome: string };
type Valor = {
  alvo: string | null;
  /** O nome da lista (chave da tabela), se a página é uma lista. */
  lista: Chave | null;
  caminho: Resposta | null;
  falhou: boolean;
  span: SpanDoTrace | null;
  /** O `set` do estado do span: identidade estável, para o efeito de quem chama não entrar em laço. */
  mostraSpan: Dispatch<SetStateAction<SpanDoTrace | null>>;
  /** A linha de data e duração que a página do trace põe embaixo do caminho. */
  quando: string | null;
  mostraQuando: Dispatch<SetStateAction<string | null>>;
  /** O título que a página entrega à faixa (chave da tabela). */
  titulo: Chave | null;
  mostraTitulo: Dispatch<SetStateAction<Chave | null>>;
  /** Os números da lista de factories (a aba entrega; `null` = sem número, ex.: carregando). */
  numeros: Numeros;
  mostraNumeros: Dispatch<SetStateAction<Numeros>>;
  /** As factories declaradas (id e nome), para a frase de vazio e a faixa. */
  fabricas: Fabrica[] | null;
  mostraFabricas: Dispatch<SetStateAction<Fabrica[] | null>>;
};

/** Uma factory declarada: o id e o nome que a pessoa lê. */
export type Fabrica = { id: string; nome: string };
/** Os números da lista: `texto` escreve um número no idioma de agora; `porId` traz a conta de cada factory (`sem-factory` incluso). */
export type Numeros = { texto: (n: number) => string; total: number; porId: Record<string, number> } | null;

const Contexto = createContext<Valor>({
  alvo: null,
  lista: null,
  caminho: null,
  falhou: false,
  span: null,
  /** Sem provedor, guardar o span não faz nada. */
  mostraSpan: () => {},
  quando: null,
  /** Sem provedor, guardar a hora não faz nada. */
  mostraQuando: () => {},
  titulo: null,
  /** Sem provedor, guardar o título não faz nada. */
  mostraTitulo: () => {},
  numeros: null,
  /** Sem provedor, guardar os números não faz nada. */
  mostraNumeros: () => {},
  fabricas: null,
  /** Sem provedor, guardar as factories não faz nada. */
  mostraFabricas: () => {},
});
/** O alvo, o nome da lista (se a página é uma), a resposta de `/api/caminho` (buscada uma vez para a faixa e as abas) e o span aberto. */
export const useCaminho = (): Valor => useContext(Contexto);

// ---------- o alvo a partir do endereço ----------

/** Parâmetros da URL: `URLSearchParams` e `useSearchParams()` servem. */
type Parametros = { get(nome: string): string | null };

const NUMERO = /^\d{1,15}$/;
const FABRICA = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** `nome=valor` quando o valor está no formato; fora dele conta como ausente. */
const pelo = (formato: RegExp, nome: string, valor: string | null): string | null => (valor !== null && valor.length <= 64 && formato.test(valor) ? `${nome}=${valor}` : null);
/** Parâmetro factory do endereço, quando está no formato. */
const fabricaDe = (params: Parametros) => pelo(FABRICA, "factory", params.get("factory"));

/**
 * O alvo que `/api/caminho` recebe (`"tarefa=10"`, ou null) e o nome da aba quando a página é uma lista.
 * Com mais de um parâmetro, vale o mais específico que a lista aceita: run > tarefa > factory.
 */
export function alvoDoEndereco(rota: string, params: Parametros): { alvo: string | null; lista: Chave | null } {
  const [, secao = "", id, resto] = rota.split("/");
  if (resto !== undefined) return { alvo: null, lista: null };
  if (id !== undefined) {
    const alvo = secao === "factories" ? pelo(FABRICA, "factory", id) : secao === "tarefas" ? pelo(NUMERO, "tarefa", id) : secao === "traces" ? pelo(NUMERO, "trace", id) : null;
    return { alvo, lista: null };
  }
  switch (secao) {
    case "":
      return { alvo: pelo(NUMERO, "run", params.get("run")), lista: null };
    case "tarefas":
      return { alvo: fabricaDe(params), lista: "Tarefas" };
    case "execucoes":
      return { alvo: pelo(NUMERO, "tarefa", params.get("tarefa")) ?? fabricaDe(params), lista: "Execuções" };
    case "traces":
      return { alvo: pelo(NUMERO, "run", params.get("run")) ?? pelo(NUMERO, "tarefa", params.get("tarefa")) ?? fabricaDe(params), lista: "Traces" };
    case "desempenho":
      return { alvo: fabricaDe(params), lista: "Desempenho" };
    default:
      return { alvo: null, lista: null };
  }
}

// ---------- ao vivo: só quando há caminho ----------

/** Existe só com alvo: o ritmo ao vivo (no máximo um aviso a cada 30 s) pede a resposta de novo. */
function Ritmo({ aoMudar }: { aoMudar: (n: number) => void }) {
  const n = useLiveCalmo(30_000);
  useEffect(() => {
    aoMudar(n);
  }, [n, aoMudar]);
  return null;
}

/** Fornece o caminho da página e o que ela entrega à faixa (título, números, span). */
export function CaminhoProvider({ children }: { children: ReactNode }) {
  const rota = canonico(usePathname());
  const params = useSearchParams();
  const { alvo, lista } = alvoDoEndereco(rota, params);
  // o período que a lista usa (Semana sem ele): a aba de Execuções conta no mesmo recorte que a lista mostra
  const { escolhido, intervalo } = periodoDoEndereco(params.toString());
  const [versao, setVersao] = useState(0);
  const [span, setSpan] = useState<SpanDoTrace | null>(null);
  const [quando, setQuando] = useState<string | null>(null);
  const [titulo, setTitulo] = useState<Chave | null>(null);
  const [numeros, setNumeros] = useState<Numeros>(null);
  const [fabricas, setFabricas] = useState<Fabrica[] | null>(null);
  const { data, falhou } = useBusca<Resposta>(alvo === null ? null : `/api/caminho?${alvo}&${paramsDoPeriodo(escolhido, intervalo)}`, versao);
  // o span só vale no trace dele: em outra página, ele não entra no caminho
  const spanDeAgora = span !== null && alvo === `trace=${span.trace}` ? span : null;
  const valor = useMemo<Valor>(
    () => ({
      alvo,
      lista,
      caminho: data,
      falhou,
      span: spanDeAgora,
      mostraSpan: setSpan,
      quando,
      mostraQuando: setQuando,
      titulo,
      mostraTitulo: setTitulo,
      numeros,
      mostraNumeros: setNumeros,
      fabricas,
      mostraFabricas: setFabricas,
    }),
    [alvo, lista, data, falhou, spanDeAgora, quando, titulo, numeros, fabricas],
  );
  return (
    <Contexto.Provider value={valor}>
      {alvo !== null && <Ritmo aoMudar={setVersao} />}
      {children}
    </Contexto.Provider>
  );
}

// ---------- a faixa ----------

/** A palavra de cada tipo de passo: a chave da tabela; `t` a escreve no idioma de agora. */
export const PALAVRA: Record<PassoDoServidor["tipo"], Chave | null> = { factory: null, tarefa: "Tarefa", execucao: "Execução", trace: "Trace" };

/** Um passo na faixa: a palavra do tipo (se houver), o nome, o link (ou nenhum) e se é onde a pessoa está. */
type Item = { palavra: Chave | null; nome: string; titulo: string; href: string | null; atual: boolean };

/** O nome de um passo na tela: o da execução, o do passo sem link e o "Sem factory" são texto da interface; no trace, só o que o servidor montou. */
const noIdioma = (p: PassoDoServidor) => {
  if (p.tipo === "execucao" || p.href === null) return traduz(datas(p.nome));
  if (p.href === "/factories/sem-factory") return t("Sem factory");
  return p.tipo === "trace" ? nomeNaTela({ name: p.nome }) : p.nome;
};
/** O nome que se lê: o da execução leva o número dela. */
export const nomeDoPasso = (p: PassoDoServidor) => (p.tipo === "execucao" ? nomeDaExecucao(noIdioma(p), p.href, localAtual().slice(0, 2) as Idioma) : noIdioma(p));

/**
 * Os passos do servidor, e na lista o próprio nome da aba como o último (o atual). No trace com span, o último é o span (o atual)
 * e o passo do trace vira link. Sem link, sem palavra.
 */
function itensDe(passos: PassoDoServidor[], lista: Chave | null, span: SpanDoTrace | null): Item[] {
  const itens: Item[] = passos.map((p, i) => ({
    palavra: p.href === null ? null : PALAVRA[p.tipo],
    nome: nomeDoPasso(p),
    titulo: noIdioma(p),
    href: p.href,
    atual: lista === null && span === null && i === passos.length - 1,
  }));
  if (lista !== null) itens.push({ palavra: null, nome: t(lista), titulo: t(lista), href: null, atual: true });
  if (span !== null) itens.push({ palavra: null, nome: span.nome, titulo: span.nome, href: null, atual: true });
  return itens;
}

/** Um passo do caminho: o atual, um link ou só texto. */
function Nome({ item }: { item: Item }) {
  if (item.atual) return <span aria-current="page" title={item.titulo}>{item.nome}</span>;
  if (item.href === null) return <span className="caminho-sem">{item.nome}</span>;
  return <a href={item.href} title={item.titulo}>{item.nome}</a>;
}

/** O endereço do passo de cima (o mais próximo com link), para o voltar do celular. */
export function useAcima(): string | null {
  const { alvo, lista, caminho, falhou, span } = useCaminho();
  if (alvo === null || falhou || caminho === null || caminho.passos.length === 0) return null;
  return itensDe(caminho.passos, lista, span).slice(0, -1).filter((i) => i.href !== null).at(-1)?.href ?? null;
}

/**
 * O caminho: cada passo, e o último é onde a pessoa está. Até 600 px é só o botão "Caminho", que abre a lista (o passo de cima é o Voltar da faixa).
 * Lista com só a factory da pílula (inclusive "Sem factory") não tem caminho: a factory já está na faixa.
 */
export function Caminho() {
  useIdioma();
  const { alvo, lista, caminho: caminhoRecebido, falhou, span, quando } = useCaminho();
  const rota = canonico(usePathname());
  const fac = useSearchParams().get("factory");
  // na página de uma tarefa com ?factory=, e na página da própria factory, o passo repete o seletor da faixa: sai
  const naFactory = caminhoRecebido !== null && /^\/factories\/[^/]+$/.test(rota) && caminhoRecebido.passos.length === 1 && caminhoRecebido.passos[0]?.tipo === "factory" && caminhoRecebido.passos[0].href === rota;
  const naTarefa = /^\/tarefas\/[^/]+$/.test(rota) && fac !== null;
  const caminho = caminhoRecebido && (naFactory || naTarefa)
    ? { ...caminhoRecebido, passos: caminhoRecebido.passos.filter((p) => !(p.tipo === "factory" && ((naFactory && p.href === rota) || (naTarefa && p.href === `/factories/${fac}`)))) }
    : caminhoRecebido;
  const id = useId();
  const [aberto, setAberto] = useState(false);
  if (alvo === null || falhou) return null;
  // enquanto a resposta chega, a faixa ocupa o mesmo espaço (sem salto)
  if (caminho === null) return <div className="caminho" aria-hidden="true" />;
  // alvo que o banco não conhece: sem faixa
  if (caminho.passos.length === 0) return null;
  // a factory da pílula é o único passo de uma lista: ela já está na faixa, então não há caminho
  if (lista !== null && span === null && caminho.passos.every((p) => p.tipo === "factory")) return null;
  const itens = itensDe(caminho.passos, lista, span);
  return (
    <nav aria-label={t("Caminho")} className="caminho" data-testid="caminho" data-aberto={aberto ? "true" : undefined}>
      <div className="caminho-celular">
        <button type="button" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto((a) => !a)}>
          {t("Caminho")}
        </button>
      </div>
      <div className="caminho-corpo">
        <ol id={id} className="caminho-passos">
          {itens.map((item, i) => (
            <li key={i}>
              {item.palavra !== null && (
                <>
                  <span className="caminho-tipo">{t(item.palavra)}</span>{" "}
                </>
              )}
              <Nome item={item} />
            </li>
          ))}
        </ol>
        {quando !== null && (
          <span className="caminho-quando" data-testid="caminho-quando">{quando}</span>
        )}
      </div>
    </nav>
  );
}

// ---------- o recorte da lista: a pílula e o × ----------

/**
 * Cada recorte: a chave do × (com o tipo), o texto antes da resposta do caminho (só o número, com o lugar `{n}` ou `{id}`) e depois (o nome dele). A factory não tem pílula: ela está na faixa.
 */
const RECORTE: Record<string, { quem: Chave; antes: Chave; depois: Chave }> = {
  tarefa: { quem: "Tirar o recorte de tarefa", antes: "Tarefa {n}", depois: "Tarefa «{nome}»" },
  run: { quem: "Tirar o recorte de execução", antes: "Execução {id}", depois: "Execução {nome}" },
};

/**
 * A pílula do recorte, na barra de filtros de uma lista (Tarefas, Execuções, Traces). Antes da resposta do caminho diz o número; depois, o nome.
 * O × volta um nível: o passo de cima que tem link. Sem ele (ou se o caminho falhou), leva à lista inteira.
 * Enquanto o caminho não responde, o × é só texto: ainda não se sabe para onde voltar. Sem recorte, ou fora de uma lista, não aparece.
 */
export function RecorteDaLista() {
  useIdioma();
  const { alvo, lista, caminho, falhou } = useCaminho();
  const rota = canonico(usePathname());
  const [tipo = "", valor = ""] = alvo?.split("=") ?? [];
  const f = RECORTE[tipo];
  if (alvo === null || lista === null || !f) return null;
  const passos = caminho?.passos ?? [];
  const ultimo = passos.at(-1);
  const pedaco = ultimo === undefined ? t(f.antes, { n: valor, id: valor }) : t(f.depois, { nome: nomeDoPasso(ultimo) });
  const texto = t("Recorte: {nome}", { nome: pedaco });
  const acima = passos.slice(0, -1).filter((p) => p.href !== null).at(-1);
  const subiu = acima?.href ? alvoDoEndereco(acima.href, new URLSearchParams()).alvo : null;
  const href = subiu ? `${rota}?${subiu}` : rota;
  const pronto = caminho !== null || falhou;
  return (
    <span className="filtro-tarefa-pilula" data-testid="recorte">
      <span className="recorte-nome" title={texto}>{texto}</span>
      {pronto ? <a href={href} aria-label={t(f.quem)}>×</a> : <span aria-hidden="true">×</span>}
    </span>
  );
}
