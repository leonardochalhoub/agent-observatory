"use client";
import { useEffect, useRef, useState } from "react";
import { t } from "@/lib/idioma";
import { useIdioma } from "./Idioma";
import { baixaFoto, type Foto } from "./foto";
import "./foto.css";

type Fase = "pronto" | "gerando" | "baixada" | "falhou";
/** Quanto tempo a etapa "Baixada" fica antes de voltar ao botão. */
const BAIXADA_MS = 2000;
/** Um instante antes de começar, para a etapa "Gerando…" aparecer. */
const ANTES_MS = 50;

/** O botão de baixar a imagem de uma arquitetura. `foto` é lida de novo a cada volta da espera: a tela é ao vivo. */
export function BaixarImagem({ foto, de }: { foto: () => Foto; de?: string }) {
  // a língua mexe no texto: o botão redesenha na troca
  useIdioma();
  const [fase, setFase] = useState<Fase>("pronto");
  const [arquivo, setArquivo] = useState("");
  const agora = useRef(foto);
  agora.current = foto;
  // bloqueia o segundo aperto antes do estado chegar, e guarda o temporizador da etapa "Baixada"
  const ocupado = useRef(false);
  const volta = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(volta.current), []);

  /** Gera e baixa a imagem uma vez por vez, mostrando as fases gerando, baixada ou falhou. */
  const clica = () => {
    if (ocupado.current) return;
    ocupado.current = true;
    clearTimeout(volta.current);
    setFase("gerando");
    setTimeout(() => {
      baixaFoto(() => agora.current())
        .then((nome) => {
          setArquivo(nome);
          setFase("baixada");
          volta.current = setTimeout(() => setFase("pronto"), BAIXADA_MS);
        })
        .catch((erro: unknown) => {
          console.error(erro);
          setFase("falhou");
        })
        .finally(() => {
          ocupado.current = false;
        });
    }, ANTES_MS);
  };

  const texto = { pronto: t("Baixar imagem"), gerando: t("Gerando…"), baixada: t("Baixada"), falhou: t("Tentar de novo") }[fase];
  const aviso = { pronto: "", gerando: t("Gerando a imagem"), baixada: t("Imagem baixada: {arquivo}", { arquivo }), falhou: t("Não foi possível gerar a imagem") }[fase];
  return (
    <>
      <button
        type="button"
        className="baixar"
        data-testid="baixar-imagem"
        data-fase={fase}
        aria-disabled={fase === "gerando" ? "true" : undefined}
        aria-busy={fase === "gerando" ? "true" : undefined}
        aria-label={de === undefined ? undefined : t("Baixar imagem deste grupo: {nome}", { nome: de })}
        title={t("Baixa toda a arquitetura em PNG, com o tema desta tela")}
        onClick={clica}
      >
        <span className="baixar-marca" aria-hidden="true">
          {fase === "pronto" && (
            <svg className="baixar-icone" width="16" height="16" viewBox="0 0 16 16" focusable="false" aria-hidden="true">
              <path d="M5 3H3.5a1 1 0 0 0-1 1v8.5a1 1 0 0 0 1 1h9a1 1 0 0 0 1-1V4a1 1 0 0 0-1-1H11" />
              <path className="baixar-seta" d="M8 1.5V9.5M5.25 6.75 8 9.5l2.75-2.75" />
            </svg>
          )}
          {fase === "gerando" && (
            <span className="baixar-anel">
              <span />
            </span>
          )}
          {fase === "baixada" && "✓"}
          {fase === "falhou" && "✕"}
        </span>
        {texto}
      </button>
      <span role="status" className="sr-only">
        {aviso}
      </span>
    </>
  );
}
