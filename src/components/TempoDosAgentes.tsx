import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { t } from "@/lib/idioma";
import { tresTempos } from "@/lib/tempos";
import { horasDePessoa, int, NO_DATA, usd } from "./format";
import { VerAFonte, type Source } from "./Provenance";

/** Os números da faixa, em ms (o total e as partes). `null` quando falta o dado; zero de verdade quando não houve execução. */
export interface DadosDaFaixa {
  total: number | null;
  agentes: number | null;
  /** `null` dentro de uma factory: os bots não são dela */
  bots: number | null;
  /** custo de "Sem factory", em nano-dólar; `null` quando não se calcula */
  custoBots: number | null;
  daFactory: boolean;
}

/** De onde vem cada número, para a janela "Ver a fonte". */
export interface FontesDaFaixa {
  agentes: Source;
  bots: Source;
  aberto: Source;
}

/** Endereço da lista de cada parte; sem ele, o número não é link (o "tempo só aberto" não tem lista). */
export interface ListasDaFaixa {
  agentes?: string;
  bots?: string;
}

function Parte({ id, valor, texto, nome, fonte, carregando, lista, semLista }: { id: "agentes" | "bots" | "aberto"; valor: number | null; texto?: string; nome: string; fonte?: Source; carregando: boolean; lista?: string; semLista?: boolean }) {
  // sem dado: a palavra no lugar do número e sem a unidade; carregando: a barra no lugar, na mesma geometria
  let numero: ReactNode;
  if (carregando) numero = <span className="esqueleto" aria-hidden="true" />;
  else if (valor === null) numero = texto ?? t(NO_DATA);
  else numero = lista ? <a className="abre" href={lista}>{int(valor)}</a> : int(valor);
  return (
    <div className="tempo-bloco" data-testid={`tempo-${id}`}>
      <span className={`tempo-marca ${id}`} aria-hidden="true" />
      <span className="tempo-numero">{numero}</span>
      {!carregando && valor !== null && <span className="tempo-unidade">h</span>}
      <span className="tempo-nome">{nome}</span>
      {semLista && !carregando && valor !== null && <span className="nota-sem-lista">{t("sem lista com este número ainda")}</span>}
      {fonte && !carregando && valor !== null && <VerAFonte src={fonte} id={id} />}
    </div>
  );
}

/** A faixa "Tempo dos agentes": o total e as três partes numa linha, com o "?" que explica (B-1 a B-16). */
export function TempoDosAgentes({ dados, fontes, listas = {} }: { dados: DadosDaFaixa | null; fontes: FontesDaFaixa | null; listas?: ListasDaFaixa }) {
  const carregando = dados === null;
  const [aberta, setAberta] = useState(false);
  const ajuda = useRef<HTMLDivElement>(null);
  const botao = useRef<HTMLButtonElement>(null);
  const idDaExplicacao = useId();
  // com a explicação aberta, Esc a fecha (e devolve o foco ao "?") e um clique fora também
  useEffect(() => {
    if (!aberta) return;
    const foraDaAjuda = (e: PointerEvent) => {
      if (!ajuda.current?.contains(e.target as Node)) setAberta(false);
    };
    const comEsc = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setAberta(false);
      botao.current?.focus();
    };
    document.addEventListener("pointerdown", foraDaAjuda);
    document.addEventListener("keydown", comEsc);
    return () => {
      document.removeEventListener("pointerdown", foraDaAjuda);
      document.removeEventListener("keydown", comEsc);
    };
  }, [aberta]);

  const tres = dados ? tresTempos(dados.total, dados.agentes, dados.bots) : null;
  const daFactory = dados?.daFactory ?? false;
  const custo = dados?.custoBots ?? null;
  // os pedaços da barra, proporcionais às horas. Sem agentes ou sem só aberto, não há barra (uma parte sozinha ocuparia tudo);
  // dentro de uma factory os bots não entram (`null`) e a barra fica com as duas; hora zero não tem pedaço
  const pedacos =
    tres && tres.agentes !== null && tres.aberto !== null
      ? [
          { id: "agentes", horas: tres.agentes },
          { id: "bots", horas: tres.bots },
          { id: "aberto", horas: tres.aberto },
        ].filter((p): p is { id: string; horas: number } => p.horas !== null && p.horas > 0)
      : [];
  // o custo do FinOps no rótulo (B-3); sem custo calculado diz por que falta, e carregando não mostra valor
  const nomeDosBots = daFactory
    ? t("fora das factories · só no total")
    : custo === null
      ? carregando
        ? t("fora das factories · custa")
        : t("fora das factories · custo não calculado")
      : t("fora das factories · custa {usd}", { usd: usd(custo) });

  return (
    <section className="tempos" data-testid="tempos-faixa" aria-busy={carregando}>
      <h2>
        {t("Tempo dos agentes")} ·{" "}
        {carregando ? <span className="esqueleto" aria-hidden="true" /> : horasDePessoa(tres?.trabalho ?? null)}
      </h2>
      <div className="tempo-partes">
        <Parte id="agentes" valor={tres?.agentes ?? null} nome={t("agentes trabalhando")} fonte={fontes?.agentes} carregando={carregando} lista={listas.agentes} />
        <Parte id="bots" valor={tres?.bots ?? null} texto={daFactory ? "–" : undefined} nome={nomeDosBots} fonte={daFactory ? undefined : fontes?.bots} carregando={carregando} lista={daFactory ? undefined : listas.bots} />
        <Parte id="aberto" valor={tres?.aberto ?? null} nome={t("tempo só aberto · não custa")} fonte={fontes?.aberto} carregando={carregando} semLista />
      </div>
      <div className="tempo-ajuda" ref={ajuda} onMouseEnter={() => setAberta(true)} onMouseLeave={() => setAberta(false)}>
        <button
          ref={botao}
          type="button"
          className="tempo-explica"
          aria-label={t("Explicar os três tempos")}
          aria-expanded={aberta}
          aria-controls={aberta ? idDaExplicacao : undefined}
          onClick={() => setAberta(true)}
        >
          ?
        </button>
        {aberta && (
          <div id={idDaExplicacao} className="tempo-explicacao" data-testid="tempo-explicacao" role="note">
            <p>{t("Agentes trabalhando: WORKERS e SUPERVISORES em tarefas das factories. Custa.")}</p>
            <p>
              {daFactory
                ? t("Fora das factories: não são desta factory; aparecem só no total.")
                : custo === null
                  ? t("Fora das factories: você falando com os bots, um bot falando com outro, automações e outros usos sem factory. Custo não calculado.")
                  : t("Fora das factories: você falando com os bots, um bot falando com outro, automações e outros usos sem factory. Custa {usd}; o valor é o do FinOps no mesmo período.", { usd: usd(custo) })}
            </p>
            <p>{t("Tempo só aberto: sessão aberta e parada, sem ninguém trabalhando. Não custa.")}</p>
          </div>
        )}
      </div>
      {/* sempre no DOM, com ou sem pedaços: os 4 px de altura (abaixo de 984 px, no fluxo) não mudam quando o número chega */}
      <div className="tempo-barra" aria-hidden="true">
        {pedacos.map((p) => (
          <span key={p.id} className={p.id} style={{ flexGrow: p.horas }} />
        ))}
      </div>
    </section>
  );
}
