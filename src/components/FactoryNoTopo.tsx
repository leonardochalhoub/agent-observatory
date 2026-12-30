"use client";
import "./factory-no-topo.css";
import "./dashboard.css";
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Caminho, useAcima, useCaminho, type Fabrica } from "./Caminho";
import { useIdioma } from "./Idioma";
import { AoVivo, registraFaixa, registraLugar } from "./AoVivo";
import { Periodo, type Intervalo } from "./Periodo";
import { enderecoDaAba } from "./ThemeButton";
import { doEndereco, paraEndereco, type Escolha } from "./tokenomics/filtro";
import { t } from "@/lib/idioma";
import { periodRange } from "@/lib/period";
import { canonico } from "@/lib/endereco";

const TODAS = "todas";
const SEM = "sem-factory";
const ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
/** Com mais factories que isto, a lista ganha a busca. */
const SEM_BUSCA_ATE = 8;

/** O endereço depois de escolher uma factory (`null` = todas): período e filtros ficam; o que é da factory anterior sai. */
export function enderecoDaFactory(search: string, id: string | null): string {
  const p = new URLSearchParams(search);
  for (const chave of ["tarefa", "run", "id", "offset"]) p.delete(chave);
  if (id === null) p.delete("factory");
  else p.set("factory", id);
  const q = p.toString();
  return q ? `?${q}` : "";
}

/** O período do endereço, como a tela o mostra: o que não existe vira Semana, e `linkInvalido` avisa disso. */
export function usePeriodo(): { escolha: Escolha; linkInvalido: boolean } {
  const params = useSearchParams();
  const escolha = doEndereco(params.toString(), []);
  const bruto = params.get("periodo");
  return { escolha, linkInvalido: bruto !== null && bruto !== escolha.p };
}

/** O que a API recebe: `periodo=<chave>`, ou o intervalo com `from` e `to`. */
export function pedidoDoPeriodo(e: Escolha): string {
  return e.p === "intervalo" && e.de && e.ate ? `periodo=intervalo&from=${e.de}&to=${e.ate}` : `periodo=${e.p}`;
}

/** O período num link da página (`?periodo=mes`, ou o intervalo com `de` e `ate`). Semana fica de fora, como no endereço. */
export function qsDoPeriodo(e: Escolha): string {
  return paraEndereco({ p: e.p, f: "", t: null, de: e.de, ate: e.ate });
}

/** O endereço com o período trocado: os outros parâmetros ficam como estão; Semana sai do endereço. */
export function enderecoDoPeriodo(busca: string, p: Escolha["p"], dias: Intervalo | null): string {
  const q = new URLSearchParams(busca);
  q.delete("periodo");
  q.delete("de");
  q.delete("ate");
  new URLSearchParams(paraEndereco({ p, f: "", t: null, de: dias?.de, ate: dias?.ate })).forEach((valor, chave) => q.set(chave, valor));
  return q.size ? `?${q}` : "";
}

/** O intervalo do período da faixa, de `agora` (o fim é exclusivo): De e Até valem os dois dias; sem intervalo válido, o período de calendário. */
export function periodoDaFaixa(e: Escolha, agora: Date): ReturnType<typeof periodRange> {
  if (e.p === "intervalo" && e.de && e.ate) return periodRange("intervalo", agora, { from: e.de, to: e.ate });
  return periodRange(e.p === "intervalo" ? "semana" : e.p, agora);
}

/** A ordem da lista: todas no alto, as factories na ordem dada e "Sem factory" no fim. */
export function ordemDaLista(ids: string[]): string[] {
  return [TODAS, ...ids, SEM];
}

/** A factory escolhida: a da página dela ou a do `?factory=`. Fora do formato, ou com 64 letras, conta como ausente. */
export function useFactory(): string | null {
  const [, secao, daPagina] = canonico(usePathname()).split("/");
  const doEndereco = useSearchParams().get("factory");
  const id = secao === "factories" && daPagina ? daPagina : doEndereco;
  return id !== null && id.length < 64 && ID.test(id) ? id : null;
}

/** O link com a factory junto. Na página de factories, a factory vira o endereço da página dela. Quem já diz a factory fica como veio. */
export function comFactory(href: string, id: string | null): string {
  if (id === null) return href;
  const [rota, q = ""] = href.split("?");
  if (rota === "/factories") return `/factories/${id}`;
  const p = new URLSearchParams(q);
  if (!p.has("factory")) p.set("factory", id);
  return `${rota}?${p}`;
}

/** Quem trabalha agora (pedido ao montar e a cada abertura). Sem resposta, a lista fica sem anel. */
function useVivas() {
  const [vivas, setVivas] = useState<string[] | null>(null);
  /** Pede quem está trabalhando agora; falhando, a lista fica sem marca. */
  const pedeVivas = useCallback(() => {
    fetch("/api/faixa")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((r: { trabalhando: string[] }) => setVivas(r.trabalhando))
      .catch(() => setVivas([]));
  }, []);
  useEffect(pedeVivas, [pedeVivas]);
  return { vivas, pedeVivas };
}

/** A faixa abaixo da barra do topo: a factory (nome e setinha), o título entregue pela página e o caminho. */
export function FactoryNoTopo({ fabricas }: { fabricas: Fabrica[] }) {
  useIdioma();
  const rota = canonico(usePathname());
  const params = useSearchParams();
  const router = useRouter();
  const escolhida = useFactory();
  const { escolha, linkInvalido } = usePeriodo();
  const acima = useAcima();
  const { titulo, numeros, mostraFabricas } = useCaminho();
  const { vivas, pedeVivas } = useVivas();
  // a lista de factories vai para a página (a frase de vazio da aba Tarefas usa o nome)
  useEffect(() => {
    mostraFabricas(fabricas);
  }, [fabricas, mostraFabricas]);
  const [aberto, setAberto] = useState(false);
  const [ativo, setAtivo] = useState(TODAS);
  const [busca, setBusca] = useState("");
  // antes de a página ficar interativa o clique na setinha se perderia: ela se diz indisponível até lá
  const [pronta, setPronta] = useState(false);
  useEffect(() => setPronta(true), []);
  const seta = useRef<HTMLButtonElement>(null);
  const lista = useRef<HTMLUListElement>(null);
  const campo = useRef<HTMLInputElement>(null);
  const digitado = useRef({ texto: "", quando: 0 });

  const [, secao = "", sub] = rota.split("/");
  // Ingestão e as provas de Como trabalhamos valem para todas as factories: sem setinha
  const comoTrabalhamos = secao === "agile" && params.get("visao") === "como";
  const leitura = secao === "ingestao" || comoTrabalhamos;
  // o grupo Período da faixa vale para Factories (a lista e a página de uma), Desempenho, FinOps, Tokenomics, Agentes, Tipos e as listas de Tarefas e Agile;
  // Dashboard, Execuções e Traces desenham o deles, que também vai para a faixa
  const listaDeTarefasOuAgile = (secao === "tarefas" || secao === "agile") && sub === undefined;
  const comPeriodo = comoTrabalhamos || (!leitura && (["factories", "desempenho", "bots", "finops", "tokenomics", "agentes", "tipos-de-tarefas"].includes(secao) || listaDeTarefasOuAgile));
  // a pílula ao vivo fica na faixa só na página de uma tarefa, à direita do nome da factory
  const naTarefa = secao === "tarefas" && sub !== undefined && !leitura;
  // os nomes vêm no HTML; o anel de quem trabalha entra quando /api/faixa responder
  const visivel = aberto && !leitura;
  /** Nome de tela da factory pelo id. */
  const nomeDe = (id: string) => (id === TODAS ? t("Todas as factories") : id === SEM ? t("Sem factory") : (fabricas.find((f) => f.id === id)?.nome ?? id));
  const nome = nomeDe(escolhida ?? TODAS);
  const comBusca = fabricas.length > SEM_BUSCA_ATE;
  const procurado = busca.trim().toLowerCase();
  const ids = ordemDaLista(fabricas.map((f) => f.id)).filter((id) => !procurado || nomeDe(id).toLowerCase().includes(procurado));
  const atual = ids.includes(ativo) ? ativo : ids[0];

  /** Abre a lista de factories na escolhida, atualizando quem trabalha. */
  const abre = () => {
    pedeVivas();
    setBusca("");
    setAtivo(escolhida ?? TODAS);
    setAberto(true);
  };
  /** Fecha a lista e devolve o foco à setinha. */
  const fecha = () => {
    setAberto(false);
    seta.current?.focus();
  };
  /** Vai para a factory escolhida, na tela que faz sentido para onde se está. */
  const escolhe = (id: string) => {
    fecha();
    const nova = id === TODAS ? null : id;
    if (secao === "factories") router.push(nova === null ? "/factories" : `/factories/${nova}`);
    // dentro de uma tarefa, de um trace ou de uma execução: vai para a lista daquilo, na factory escolhida
    else if (sub !== undefined) router.push(`/${secao}${enderecoDaFactory("", nova)}`);
    else if (secao === "" && params.has("run")) router.push(`/execucoes${enderecoDaFactory("", nova)}`);
    else window.history.pushState(null, "", `${rota}${enderecoDaFactory(window.location.search, nova)}`);
  };

  // o período troca o endereço sem recarregar: a lista e a página leem o período dele (usePeriodo)
  /** Troca o período no endereço, sem recarregar. */
  const troca = (p: Escolha["p"], dias: Intervalo | null) => window.history.replaceState(null, "", `${window.location.pathname}${enderecoDoPeriodo(window.location.search, p, dias)}`);

  useEffect(() => setAberto(false), [rota]);
  useLayoutEffect(() => {
    if (visivel) (campo.current ?? lista.current)?.focus({ preventScroll: true });
  }, [visivel]);
  useLayoutEffect(() => {
    if (visivel) document.getElementById(`op-${atual}`)?.scrollIntoView({ block: "nearest" });
  }, [visivel, atual]);
  // o clique fora só fecha a lista; no seletor de idioma e nos outros da barra, fecha e segue o clique
  useEffect(() => {
    if (!aberto) return;
    /** Clique fora fecha a lista. */
    const fora = (e: MouseEvent) => {
      const alvo = e.target as Element;
      if (alvo.closest(".faixa-caixa, .faixa-seta")) return;
      setAberto(false);
      if (alvo.closest(".idioma, [popovertarget]")) return;
      e.preventDefault();
      e.stopPropagation();
    };
    window.addEventListener("click", fora, true);
    return () => window.removeEventListener("click", fora, true);
  }, [aberto]);

  // um link de uma tela para outra aba leva a factory e o período: o endereço é completado no clique, antes de o navegador seguir
  useEffect(() => {
    // o que cada link dizia antes de ser completado: o próximo clique parte dele, não do endereço já escrito
    const completados = new WeakMap<HTMLAnchorElement, { de: string; para: string }>();
    /** Antes de o navegador seguir um link para outra aba, põe nele a factory e o período. */
    const completa = (e: MouseEvent) => {
      const a = (e.target as Element).closest<HTMLAnchorElement>("a[href]");
      // de outra origem, com download ou blob: (a origem de um blob: é a do site) o endereço fica como veio
      if (!a || a.origin !== window.location.origin || a.hasAttribute("download") || a.protocol === "blob:") return;
      const escrito = a.getAttribute("href")!;
      const antes = completados.get(a);
      const original = antes?.para === escrito ? antes.de : escrito;
      const url = new URL(original, window.location.href);
      // um arquivo (com `download`) ou um endereço que não é http nem https (`blob:`) sai como veio: completá-lo cancela o download
      if (a.hasAttribute("download") || (url.protocol !== "http:" && url.protocol !== "https:")) return;
      const aba = canonico(url.pathname);
      // a mesma tela (limpar um filtro), a execução (`?run=`) e o link que já diz o período ficam como vieram
      if (aba === canonico(window.location.pathname) || ["periodo", "de", "run"].some((c) => url.searchParams.has(c))) return;
      const de = `${aba}${url.search}`;
      // "/factories" sem id é a lista de todas: não ganha factory
      const novo = enderecoDaAba(de, aba === "/factories" ? null : escolhida, window.location.search);
      if (novo === de) return;
      const para = `${novo}${url.hash}`;
      completados.set(a, { de: original, para });
      a.setAttribute("href", para);
    };
    window.addEventListener("click", completa, true);
    return () => window.removeEventListener("click", completa, true);
  }, [escolhida]);

  /** Move a opção ativa, dando a volta nas pontas. */
  const anda = (passo: number) => setAtivo(ids[(ids.indexOf(atual!) + passo + ids.length) % ids.length]!);
  /** A letra (ou o começo do nome, digitado em seguida) leva à opção; "Factory " no começo do nome não conta. */
  const pelaLetra = (letra: string) => {
    const agora = Date.now();
    const texto = (agora - digitado.current.quando > 800 ? "" : digitado.current.texto) + letra.toLowerCase();
    digitado.current = { texto, quando: agora };
    const de = ids.indexOf(atual!) + (texto.length === 1 ? 1 : 0);
    const achada = [...ids.slice(de), ...ids.slice(0, de)].find((id) => {
      const n = nomeDe(id).toLowerCase();
      return n.startsWith(texto) || n.replace(/^factory /, "").startsWith(texto);
    });
    if (achada) setAtivo(achada);
  };
  /** Teclado da lista: setas, Home, End, Enter, Esc, Tab e a letra inicial. */
  const teclado = (e: KeyboardEvent) => {
    const k = e.key;
    if (k === "Tab") {
      fecha();
      return;
    }
    if (k === "Escape") fecha();
    else if (atual === undefined) return;
    else if (k === "ArrowDown") anda(1);
    else if (k === "ArrowUp") anda(-1);
    else if (k === "Home") setAtivo(ids[0]!);
    else if (k === "End") setAtivo(ids[ids.length - 1]!);
    else if (k === "Enter" || (k === " " && !comBusca)) escolhe(atual);
    else if (!comBusca && k.length === 1 && !e.ctrlKey && !e.metaKey && !e.altKey) pelaLetra(k);
    else return;
    e.preventDefault();
  };
  const descendente = atual === undefined ? undefined : `op-${atual}`;

  return (
    <div ref={registraFaixa} className="faixa" data-testid="faixa" data-titulo={titulo !== null ? "" : undefined} data-tarefa={naTarefa ? "" : undefined}>
      {acima !== null && (
        <button type="button" className="faixa-volta" aria-label={t("Voltar")} onClick={() => router.push(acima)}>
          <span aria-hidden="true">{"‹"}</span>
        </button>
      )}
      {leitura ? (
        <>
          <span className="faixa-todas" data-testid="faixa-nome">{t("Todas as factories")}</span>
          <span className="faixa-nota">{comoTrabalhamos ? t("As provas valem para todas as factories.") : t("A leitura vale para todas as factories.")}</span>
        </>
      ) : (
        <div className="faixa-pilula">
          <a className="faixa-nome" data-testid="faixa-nome" href={escolhida === null ? "/factories" : `/factories/${escolhida}`} title={nome}>
            <span>{nome}</span>
          </a>
          <span className="faixa-fio" aria-hidden="true" />
          <button
            ref={seta}
            type="button"
            className="faixa-seta"
            data-testid="faixa-seta"
            aria-haspopup="listbox"
            aria-disabled={!pronta || undefined}
            aria-expanded={visivel}
            aria-controls={visivel ? "faixa-lista" : undefined}
            aria-label={t("{factory}, trocar de factory", { factory: nome })}
            onClick={() => (aberto ? fecha() : abre())}
            onKeyDown={(e) => {
              if (!aberto && (e.key === "ArrowDown" || e.key === "Enter" || e.key === " ")) {
                e.preventDefault();
                abre();
              } else if (aberto && e.key === "Escape") fecha();
            }}
          >
            <svg viewBox="0 0 12 12" aria-hidden="true" focusable="false">
              <path d="M3 4.5 6 7.5 9 4.5" />
            </svg>
          </button>
        </div>
      )}
      {comPeriodo && (
        <Periodo
          escolhido={escolha.p}
          intervalo={escolha.p === "intervalo" && escolha.de && escolha.ate ? { de: escolha.de, ate: escolha.ate } : null}
          linkInvalido={linkInvalido}
          onEscolhe={(chave) => troca(chave, null)}
          onAplica={(dias) => troca("intervalo", dias)}
        />
      )}
      {/* aqui se desenha o grupo Período, o desta faixa e o das páginas (portal) */}
      <span ref={registraLugar} className="faixa-periodo" />
      {naTarefa && <AoVivo />}
      {visivel && (
        <div className="faixa-caixa" onKeyDown={teclado}>
          {comBusca && (
            <input ref={campo} type="search" className="faixa-busca" aria-label={t("Buscar factory")} placeholder={t("Buscar factory")} aria-controls="faixa-lista" aria-activedescendant={descendente} value={busca} onChange={(e) => setBusca(e.target.value)} />
          )}
          <ul ref={lista} id="faixa-lista" className="faixa-lista" data-testid="faixa-lista" role="listbox" tabIndex={-1} aria-label={t("Factories")} aria-activedescendant={descendente}>
            {ids.map((id) => {
              const viva = id !== TODAS && (vivas?.includes(id) ?? false);
              return (
                <li key={id} id={`op-${id}`} role="option" data-id={id} data-viva={viva || undefined} data-ativo={id === atual || undefined} aria-selected={id === (escolhida ?? TODAS)} onMouseMove={() => setAtivo(id)} onClick={() => escolhe(id)}>
                  <span className={viva ? "faixa-viva" : "faixa-parada"} aria-hidden="true" />
                  <span className="faixa-opcao">
                    {nomeDe(id)}
                    {viva && <span className="sr-only">{", "}{t("em andamento")}</span>}
                  </span>
                  <span data-testid="faixa-numero" className="faixa-numero">
                    {numeros === null ? "" : numeros.texto(id === TODAS ? numeros.total : (numeros.porId[id] ?? 0))}
                  </span>
                  <svg className="faixa-certo" viewBox="0 0 16 16" aria-hidden="true" focusable="false">
                    <path d="m3 8.5 3.2 3.2L13 5" />
                  </svg>
                </li>
              );
            })}
          </ul>
          {comBusca && procurado !== "" && !fabricas.some((f) => ids.includes(f.id)) && (
            <p className="faixa-recado" role="status">{t("Nenhuma factory encontrada")}</p>
          )}
        </div>
      )}
      {titulo !== null && (
        <h1 className="faixa-titulo" data-testid="faixa-titulo">
          <span>{t(titulo)}</span>
        </h1>
      )}
      <Caminho />
    </div>
  );
}
