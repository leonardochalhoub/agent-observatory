"use client";
// FinOps em PDF (tarefa 346): o navegador imprime a própria tela; nada é recalculado.
import { useEffect, useState } from "react";
import { flushSync } from "react-dom";
import { t } from "@/lib/idioma";
import { dateTime } from "./format";
import { PdfBotao } from "./tokenomics/pdf";
import "./relatorio.css";

/** Ligado entre o `beforeprint` e o `afterprint`; `quando` é a hora do pedido de impressão. */
export function useImpressao(): { imprimindo: boolean; quando: string } {
  const [estado, setEstado] = useState({ imprimindo: false, quando: "" });
  useEffect(() => {
    // o navegador fotografa a página logo depois do evento: o estado tem que entrar na hora
    /** Marca que a impressão começou e guarda a hora do pedido, atualizando a tela na hora. */
    const liga = () => flushSync(() => setEstado({ imprimindo: true, quando: dateTime(new Date().toISOString()) }));
    /** Volta a tela ao estado normal depois da impressão. */
    const desliga = () => setEstado({ imprimindo: false, quando: "" });
    window.addEventListener("beforeprint", liga);
    // o botão avisa antes: os gráficos se redesenham mais baixos enquanto ainda há tempo
    window.addEventListener("rel-preparar", liga);
    window.addEventListener("afterprint", desliga);
    return () => {
      window.removeEventListener("beforeprint", liga);
      window.removeEventListener("rel-preparar", liga);
      window.removeEventListener("afterprint", desliga);
    };
  }, []);
  return estado;
}

/** A tela toma a largura do papel antes de imprimir, para os gráficos se redesenharem nela. */
async function prepara(folha: "portrait" | "landscape") {
  const main = document.querySelector<HTMLElement>("main.finops");
  if (!main) return;
  main.style.maxWidth = folha === "portrait" ? "688px" : "1017px";
  main.setAttribute("data-impressao", "");
  window.addEventListener(
    "afterprint",
    () => {
      main.style.maxWidth = "";
      main.removeAttribute("data-impressao");
    },
    { once: true },
  );
  window.dispatchEvent(new Event("rel-preparar"));
  // dois quadros e 100 ms: o ResponsiveContainer mede e redesenha, sem evento que avise o fim
  await new Promise<void>((pronto) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(pronto, 100))));
}

/** Barra do relatório com o botão de PDF; sem filtro, avisa que o relatório leva os nomes de todos os projetos e factories. */
export function RelatorioBarra({ semFiltro }: { semFiltro: boolean }) {
  return (
    <div className="rel-barra">
      <PdfBotao prepara={prepara} />
      {semFiltro && (
        <p className="rel-sem-filtro" data-testid="rel-sem-filtro">
          {t("Sem filtro: o relatório leva os nomes de todos os projetos e factories.")}
        </p>
      )}
    </div>
  );
}

/** Só no papel. Sem `factory` ou `projeto`, o relatório é de todos. */
export function RelatorioCabecalho({ periodo, factory, projeto, quando }: { periodo: string; factory?: string; projeto?: string; quando: string }) {
  return (
    <>
      <div className="rel-cabecalho" data-testid="rel-cabecalho">
        <h1>{t("Relatório de FinOps")}</h1>
        <p className="rel-quando">{t("Gerado em {quando}", { quando })}</p>
        <dl>
          <div>
            <dt>{t("Período")}</dt>
            <dd>{periodo}</dd>
          </div>
          <div>
            <dt>{t("Factory")}</dt>
            <dd>{factory ?? t("Todas")}</dd>
          </div>
          <div>
            <dt>{t("Projeto")}</dt>
            <dd>{projeto ?? t("Todos")}</dd>
          </div>
        </dl>
      </div>
      {/* o desenho da hachura da Saída, usado só no papel (relatorio.css) */}
      <svg aria-hidden="true" width="0" height="0" style={{ position: "absolute" }}>
        <defs>
          <pattern id="rel-hachura-saida" width="5" height="5" patternUnits="userSpaceOnUse">
            <rect width="5" height="5" fill="var(--serie-saida)" />
            <rect width="5" height="2" fill="var(--color-canvas)" />
          </pattern>
        </defs>
      </svg>
    </>
  );
}
