"use client";
import { useCallback, useEffect, useState, type FormEvent } from "react";
import { useIdioma } from "./Idioma";
import { t, traduz, type Chave } from "@/lib/idioma";
import { percursoDoGiro } from "@/lib/percurso";
import type { Etapa, EtapaResumo, GiroResumo, Papel, UsoDoAgente } from "@/server/giro";
import { Fluxo } from "./Fluxo";
import "./giro.css";

// a ordem é a de ETAPAS em src/server/giro.ts; repetida aqui para o navegador não carregar o pipeline do servidor
const ETAPAS: Etapa[] = ["pedido", "spec", "aprova", "plano", "implementa", "verifica", "evidencia", "pr", "release"];
const ROTULO: Record<Etapa, Chave> = {
  pedido: "Pedido", spec: "Spec", aprova: "Aprovação", plano: "Plano", implementa: "Implementação",
  verifica: "Verificação", evidencia: "Evidência", pr: "PR simulado", release: "Release simulado",
};
const PAPEL: Record<Papel, Chave> = { supervisor: "Supervisor", worker: "Worker" };
const COM_AGENTE: readonly Etapa[] = ["plano", "implementa"];
// rótulo e cor de cada estado; a cor vai em data-cor, e as cores estão em globals.css
const ESTADO_ETAPA: Record<EtapaResumo["estado"], { rotulo: Chave; cor: string }> = {
  feita: { rotulo: "feita", cor: "concluido" },
  falhou: { rotulo: "falhou", cor: "falhou" },
  "sem registro": { rotulo: "sem registro", cor: "sem-resultado" },
};
const ESTADO_GIRO: Record<GiroResumo["estado"], { rotulo: Chave; cor: string }> = {
  "em andamento": { rotulo: "em andamento", cor: "andamento" },
  concluido: { rotulo: "concluído", cor: "concluido" },
  falhou: { rotulo: "falhou", cor: "falhou" },
};

// o que não foi medido nunca vira zero: sai como "sem registro"
const numero = (valor: number | null | undefined): string => (typeof valor === "number" ? String(valor) : t("sem registro"));
const tempo = (ms: number | null): string => (typeof ms === "number" ? `${ms} ${t("ms")}` : t("sem registro"));
const dolar = (usd: number | null): string => (typeof usd === "number" ? `US$ ${usd.toFixed(6)}` : t("sem registro"));
const htmlDo = (id: string): string => `/api/teste-simples/giro?html=${encodeURIComponent(id)}`;
const semEtapa = (id: Etapa): EtapaResumo => ({ id, estado: "sem registro", em: null, ms: null, simulado: false, prova: null, agente: null });

function AgenteDaEtapa({ agente }: { agente: UsoDoAgente | null }) {
  const tokens: [Chave, number | null | undefined][] = [
    ["entrada", agente?.tokens.entrada], ["escrita curta", agente?.tokens.escritaCurta], ["escrita longa", agente?.tokens.escritaLonga],
    ["leitura", agente?.tokens.leitura], ["saída", agente?.tokens.saida],
  ];
  return (
    <dl className="giro-agente">
      <dt>{t("Papel")}</dt>
      <dd>{agente ? t(PAPEL[agente.papel]) : t("sem registro")}</dd>
      <dt>{t("Especialista")}</dt>
      <dd>{agente?.especialista ?? t("sem registro")}</dd>
      <dt>{t("Modelo")}</dt>
      <dd>{agente?.modelo ?? t("sem registro")}</dd>
      <dt>{t("Chamadas")}</dt>
      <dd>{numero(agente?.chamadas)}</dd>
      <dt>{t("Tokens")}</dt>
      <dd>{tokens.map(([nome, valor]) => `${t(nome)} ${numero(valor)}`).join(" · ")}</dd>
      <dt>{t("Custo")}</dt>
      <dd>{dolar(agente ? agente.usd : null)}</dd>
    </dl>
  );
}

export function GiroCompleto() {
  // o idioma de agora: ao trocar, a tela redesenha
  useIdioma();
  const [palavra, setPalavra] = useState("");
  const [giros, setGiros] = useState<GiroResumo[]>([]);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState("");

  const carrega = useCallback(async () => {
    try {
      const resposta = await fetch("/api/teste-simples/giro", { cache: "no-store" });
      const corpo = (await resposta.json()) as { giros?: GiroResumo[]; erro?: string };
      if (!resposta.ok || !corpo.giros) {
        setErro(traduz(corpo.erro ?? "não foi possível ler o histórico do giro"));
        return;
      }
      setErro("");
      setGiros(corpo.giros);
    } catch {
      setErro(t("não foi possível ler o histórico do giro"));
    }
  }, []);

  useEffect(() => {
    void carrega();
  }, [carrega]);

  // enquanto o envio roda, relê o histórico a cada segundo; sem envio em curso, não relê
  useEffect(() => {
    if (!enviando) return;
    const relogio = setInterval(() => void carrega(), 1000);
    return () => clearInterval(relogio);
  }, [enviando, carrega]);

  async function envia(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const valor = palavra.trim();
    if (valor === "" || enviando) return;
    setEnviando(true);
    setErro("");
    try {
      const resposta = await fetch("/api/teste-simples/giro", {
        method: "POST",
        cache: "no-store",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ palavra: valor }),
      });
      if (!resposta.ok) {
        const corpo = (await resposta.json()) as { erro?: string };
        setErro(traduz(corpo.erro ?? "não foi possível rodar ou gravar o giro"));
      }
    } catch {
      setErro(t("não foi possível rodar ou gravar o giro"));
    } finally {
      setEnviando(false);
      await carrega();
    }
  }

  // o giro mais recente é o que a tela mostra; os outros ficam abaixo
  const atual = giros[0] ?? null;
  const etapas: EtapaResumo[] = atual ? atual.etapas : ETAPAS.map(semEtapa);
  const anteriores = giros.slice(1);

  return (
    <section className="giro">
      <p className="giro-intro">{t("Uma palavra passa pelas nove etapas da esteira. O que não foi medido aparece como sem registro.")}</p>
      <form className="giro-form" onSubmit={envia}>
        <label htmlFor="giro-palavra">{t("Uma palavra")}</label>
        <div className="giro-linha">
          <input id="giro-palavra" type="text" maxLength={40} autoComplete="off" value={palavra} onChange={(e) => setPalavra(e.target.value)} />
          <button type="submit" disabled={enviando || palavra.trim() === ""}>{t("Rodar giro")}</button>
        </div>
      </form>
      {erro ? <p role="alert" className="giro-erro">{erro}</p> : null}

      <Fluxo percurso={percursoDoGiro(atual)} />

      <ol className="giro-mapa" data-testid="giro-mapa">
        {etapas.map((e) => (
          <li key={e.id} className="giro-etapa" data-etapa={e.id} data-estado={e.estado === "sem registro" ? "sem-registro" : e.estado}>
            <div className="giro-etapa-topo">
              <strong>{t(ROTULO[e.id])}</strong>
              <span className="giro-estado" data-cor={ESTADO_ETAPA[e.estado].cor}>{t(ESTADO_ETAPA[e.estado].rotulo)}</span>
              <span className="giro-tempo">{tempo(e.ms)}</span>
            </div>
            {COM_AGENTE.includes(e.id) ? <AgenteDaEtapa agente={e.agente} /> : null}
          </li>
        ))}
      </ol>

      <div className="giro-total" data-testid="giro-total">
        <span>{t("Total")}{atual && atual.estado !== "concluido" ? ` (${t("parcial")})` : ""}</span>
        <span>{atual ? tempo(atual.totalMs) : t("sem registro")}</span>
        <span>{atual ? dolar(atual.totalUsd) : t("sem registro")}</span>
        {atual ? <a href={htmlDo(atual.id)} target="_blank" rel="noopener">{t("Abrir HTML")}</a> : null}
      </div>

      {anteriores.length > 0 ? (
        <section className="giro-caixa">
          <h3>{t("Giros anteriores")}</h3>
          <ul className="giro-anteriores">
            {anteriores.map((g) => (
              <li key={g.id}>
                <span>{g.palavra}</span>
                <span className="giro-estado" data-cor={ESTADO_GIRO[g.estado].cor}>{t(ESTADO_GIRO[g.estado].rotulo)}</span>
                <span>{dolar(g.totalUsd)}</span>
                <a href={htmlDo(g.id)} target="_blank" rel="noopener">{t("Abrir HTML")}</a>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {giros.length === 0 ? <p className="giro-intro">{t("Ainda não há giros registrados.")}</p> : null}
    </section>
  );
}
