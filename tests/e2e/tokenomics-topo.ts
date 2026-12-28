// Tokenomics, seletor do alto: as factories que a faixa do topo lista vêm do arquivo que o servidor de teste lê.
// Dados INVENTADOS: os ids e nomes são os de tokenomics-dados.ts (Padaria Aurora, Horta Vizinha, Oficina do Vale).
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Page } from "@playwright/test";
import type { App } from "./app";

const DECLARADAS = [
  "- id: padaria",
  "  nome: Padaria Aurora",
  "  resumo: Inventada.",
  "  repos: [f-padaria]",
  "- id: horta",
  "  nome: Horta Vizinha",
  "  resumo: Inventada.",
  "  repos: [f-horta]",
  "- id: oficina",
  "  nome: Oficina do Vale",
  "  resumo: Inventada.",
  "  repos: [f-oficina]",
  "",
].join("\n");

/** O servidor de teste com as três factories declaradas (o mesmo `start` que as outras provas usam, com `env` e `prepare`). */
export function comFabricas(start: (o: { env: Record<string, string>; prepare: (dir: string) => void }) => Promise<App>): Promise<App> {
  const env: Record<string, string> = {};
  return start({
    env,
    prepare: (dir: string) => {
      env.OBS_FACTORIES = join(dir, "factories.yaml");
      writeFileSync(env.OBS_FACTORIES, DECLARADAS);
    },
  });
}

/** Escolhe uma factory no seletor do alto, como a pessoa faz: abre a setinha e clica na opção ("todas" volta a tudo). */
export async function escolheNoTopo(page: Page, id: string) {
  await page.getByTestId("faixa-seta").click();
  await page.locator(`[data-testid="faixa-lista"] [data-id="${id}"]`).click();
}
