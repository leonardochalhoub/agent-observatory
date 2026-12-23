"use client";
import "./caminho.css";
import { createContext, useContext, useEffect, useId, useMemo, useState, type ReactNode } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { useBusca, useLiveCalmo } from "./data";
import type { Caminho as CaminhoDoServidor, Passo as PassoDoServidor } from "@/server/recorte";

/** A resposta de `/api/caminho`. Alvo que o banco não conhece vem com `passos` vazio e `abas` nulo. */
type Resposta = { passos: PassoDoServidor[]; abas: CaminhoDoServidor["abas"] | null };
type Valor = { alvo: string | null; lista: string | null; caminho: Resposta | null; falhou: boolean };

const Contexto = createContext<Valor>({ alvo: null, lista: null, caminho: null, falhou: false });
/** O alvo, o nome da lista (se a página é uma) e a resposta de `/api/caminho`, buscada uma vez para a faixa e as abas. */
export const useCaminho = (): Valor => useContext(Contexto);

// ---------- o alvo a partir do endereço ----------

/** Parâmetros da URL: `URLSearchParams` e `useSearchParams()` servem. */
type Parametros = { get(nome: string): string | null };

const NUMERO = /^\d{1,15}$/;
const FABRICA = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** `nome=valor` quando o valor está no formato; fora dele conta como ausente. */
const pelo = (formato: RegExp, nome: string, valor: string | null): string | null => (valor !== null && valor.length <= 64 && formato.test(valor) ? `${nome}=${valor}` : null);
const fabricaDe = (params: Parametros) => pelo(FABRICA, "factory", params.get("factory"));

/**
 * O alvo que `/api/caminho` recebe (`"tarefa=10"`, ou null) e o nome da aba quando a página é uma lista.
 * Com mais de um parâmetro, vale o mais específico que a lista aceita: run > tarefa > factory.
 */
export function alvoDoEndereco(rota: string, params: Parametros): { alvo: string | null; lista: string | null } {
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

export function CaminhoProvider({ children }: { children: ReactNode }) {
  const rota = usePathname();
  const params = useSearchParams();
  const { alvo, lista } = alvoDoEndereco(rota, params);
  const [versao, setVersao] = useState(0);
  const { data, falhou } = useBusca<Resposta>(alvo === null ? null : `/api/caminho?${alvo}`, versao);
  const valor = useMemo<Valor>(() => ({ alvo, lista, caminho: data, falhou }), [alvo, lista, data, falhou]);
  return (
    <Contexto.Provider value={valor}>
      {alvo !== null && <Ritmo aoMudar={setVersao} />}
      {children}
    </Contexto.Provider>
  );
}

// ---------- a faixa ----------

const PALAVRA: Record<PassoDoServidor["tipo"], string | null> = { factory: null, tarefa: "Tarefa", execucao: "Execução", trace: "Trace" };

/** Um passo na faixa: a palavra do tipo (se houver), o nome, o link (ou nenhum) e se é onde a pessoa está. */
type Item = { palavra: string | null; nome: string; href: string | null; atual: boolean };

/** Os passos do servidor, e na lista o próprio nome da aba como o último (o atual). Sem link, sem palavra. */
function itensDe(passos: PassoDoServidor[], lista: string | null): Item[] {
  const itens: Item[] = passos.map((p, i) => ({
    palavra: p.href === null ? null : PALAVRA[p.tipo],
    nome: p.nome,
    href: p.href,
    atual: lista === null && i === passos.length - 1,
  }));
  if (lista !== null) itens.push({ palavra: null, nome: lista, href: null, atual: true });
  return itens;
}

function Nome({ item }: { item: Item }) {
  if (item.atual) return <span aria-current="page" title={item.nome}>{item.nome}</span>;
  if (item.href === null) return <span className="caminho-sem">{item.nome}</span>;
  return <a href={item.href} title={item.nome}>{item.nome}</a>;
}

/** O passo de cima, na linha do celular: a palavra vai junto no link. */
function PassoDeCima({ item }: { item: Item }) {
  if (item.href === null) return <span className="caminho-sem">{item.nome}</span>;
  return <a href={item.href} title={item.nome}>{item.palavra !== null ? `${item.palavra} ${item.nome}` : item.nome}</a>;
}

/** A faixa: cada passo, e o último é onde a pessoa está. Até 600 px é uma linha com o passo de cima e o botão "Caminho", que abre a lista. */
export function Caminho() {
  const { alvo, lista, caminho, falhou } = useCaminho();
  const id = useId();
  const [aberto, setAberto] = useState(false);
  if (alvo === null || falhou) return null;
  // enquanto a resposta chega, a faixa ocupa o mesmo espaço (sem salto)
  if (caminho === null) return <div className="caminho" aria-hidden="true" />;
  // alvo que o banco não conhece: sem faixa
  if (caminho.passos.length === 0) return null;
  const itens = itensDe(caminho.passos, lista);
  const acima = itens.length > 1 ? itens[itens.length - 2] : undefined;
  return (
    <nav aria-label="Caminho" className="caminho" data-testid="caminho" data-aberto={aberto ? "true" : undefined}>
      <div className="caminho-celular">
        {acima && <span className="caminho-seta" aria-hidden="true">{"‹ "}</span>}
        {acima && <PassoDeCima item={acima} />}
        <button type="button" aria-expanded={aberto} aria-controls={id} onClick={() => setAberto((a) => !a)}>
          Caminho
        </button>
      </div>
      <ol id={id} className="caminho-passos">
        {itens.map((item, i) => (
          <li key={i}>
            {item.palavra !== null && (
              <>
                <span className="caminho-tipo">{item.palavra}</span>{" "}
              </>
            )}
            <Nome item={item} />
          </li>
        ))}
      </ol>
    </nav>
  );
}
