// Specs INVENTADAS para os testes da leitura (folha spec-lida). Nenhuma é real. Formato: anexo A da SPEC_F64.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

export interface OpcoesSpec {
  tarefa?: number;
  versao?: number;
  pontos?: number;
  factory?: string;
  titulo?: string;
}

/** Uma spec completa, no formato: ficha, nove seções na ordem, um requisito com citações e prova, e anexo. */
export function specTexto(o: OpcoesSpec = {}): string {
  const { tarefa = 9101, versao = 1, pontos = 2, factory = "Loja Aurora", titulo = "Pedido inventado para o teste" } = o;
  return [
    `# ${titulo}`,
    "",
    `- **Tarefa:** ${tarefa}`,
    `- **Versão:** ${versao}`,
    "- **Data:** 23/12/2026 23:27",
    "- **Autor:** Autor inventado",
    `- **Factory:** ${factory}`,
    `- **Pontos:** ${pontos}`,
    "- **Prazo:** 1 h previstas, teto de 2 h",
    "- **Risco:** nenhum",
    "",
    'Como ler: **P** é palavra sua, **D** é decisão nossa, **F** é fonte. "DEVE" é obrigação.',
    "",
    "## 1. Pedido",
    '- **P1** · você, 23/12/2026 22:27, chat de teste: "Quero ver a spec desta tarefa inventada."',
    "",
    "## 2. Objetivo",
    "Mostrar uma spec inventada, de ponta a ponta.",
    "",
    "## 3. Escopo",
    "Dentro: a leitura do registro. Fora: a tela.",
    "",
    "## 4. Requisitos",
    "**Grupo de teste**",
    "- **R-1.** O sistema **DEVE** mostrar a spec inventada. [P1, D1] Prova: A-1.",
    "- **R-2.** Os números **DEVEM** aparecer inteiros. [P1] Prova: A-1.",
    "",
    "## 5. Critérios de aceite",
    "- **A-1.** A leitura devolve as nove seções na ordem.",
    "",
    "## 6. Partes e prazo",
    "Uma parte só, inventada.",
    "",
    "## 7. Decisões",
    "- **D1** · 23/12/2026: decisão inventada para o teste.",
    "",
    "## 8. Referências",
    "- **F1** · medida, 23/12/2026 22:59: medida inventada.",
    "",
    "## 9. Versões",
    `- **v${versao}** · 23/12/2026 23:27: primeira.`,
    "",
    "## Anexo técnico, para os agentes",
    "Texto do anexo, para os agentes.",
    "```",
    "## 4. Requisitos",
    "```",
    "",
  ].join("\n");
}

/** Grava `<raiz>/<tarefa>/v<versao>.md` (a pasta do registro, como em FACTORY_SPECS_DIR) e devolve o caminho. */
export function gravaSpec(raiz: string, tarefa: number, versao: number, texto: string | Buffer): string {
  const pasta = join(raiz, String(tarefa));
  mkdirSync(pasta, { recursive: true });
  const arquivo = join(pasta, `v${versao}.md`);
  writeFileSync(arquivo, texto);
  return arquivo;
}
