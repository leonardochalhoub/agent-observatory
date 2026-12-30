"use client";
// Rodapé de todas as telas (F33): réplica do rodapé do Caixa Forte, pedido do dono.
import { localAtual, t } from "@/lib/idioma";
import { useIdioma } from "./Idioma";
import "./rodape.css";

export const AUTOR = "Leonardo Chalhoub";
const LINKEDIN = "https://www.linkedin.com/in/leonardochalhoub";
const CODIGO = "https://github.com/leonardochalhoub/agent-observatory";
const EDICOES = { "0.7": "Revisão dos Mestres" } as const;

/** Dia e hora de São Paulo, na forma do idioma escolhido: "23/12/2026 11:02"; em inglês, com AM ou PM. */
function quando(iso: string): string {
  const d = new Date(iso);
  const local = localAtual();
  const relogio = local === "en-US" ? "h12" : "h23";
  const partes = { timeZone: "America/Sao_Paulo", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hourCycle: relogio } as const;
  return new Intl.DateTimeFormat(local, partes).format(d).replace(",", "");
}

/** `atualizadoEm`: quando esta versão foi compilada e entrou no ar. */
export function Rodape({ versao, atualizadoEm }: { versao: string; atualizadoEm: string }) {
  useIdioma();
  const hora = quando(atualizadoEm);
  const chaveEdicao = versao.split(".").slice(0, 2).join(".");
  const nomeEdicao = EDICOES[chaveEdicao as keyof typeof EDICOES];
  return (
    <footer className="rodape" data-testid="rodape">
      <div className="rodape-linha">
        <div className="rodape-lado">
          <span>
            {t("Feito por")} <span className="rodape-forte">{AUTOR}</span>
          </span>
          <a href={LINKEDIN} target="_blank" rel="noopener noreferrer" aria-label={t("LinkedIn (abre em outra aba)")}>
            <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
              <rect x="2" y="9" width="4" height="12" />
              <circle cx="4" cy="4" r="2" />
            </svg>
          </a>
          <span className="rodape-ponto" aria-hidden="true">·</span>
          <a href={CODIGO} target="_blank" rel="noopener noreferrer" aria-label={t("Código (abre em outra aba)")}>
            {t("Código")}
            <svg width="12" height="12" viewBox="0 0 24 24" aria-hidden="true">
              <path d="M7 17 17 7M8 7h9v9" />
            </svg>
          </a>
          <a href="/ingestao">{t("De onde vêm os dados")}</a>
        </div>
        <div className="rodape-lado rodape-versao">
          {nomeEdicao ? (
            <span>v{versao} · {chaveEdicao} - <span className="rodape-forte">{t(nomeEdicao)}</span></span>
          ) : (
            <span>v{versao} · <span className="rodape-forte">{t("em construção")}</span></span>
          )}
          <span aria-hidden="true">·</span>
          <time dateTime={atualizadoEm} title={t("Quando esta versão entrou no ar, no horário de Brasília")}>
            {t("atualizado em {quando}", { quando: hora })}
          </time>
        </div>
      </div>
    </footer>
  );
}
