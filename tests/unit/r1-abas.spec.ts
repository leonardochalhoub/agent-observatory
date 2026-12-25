// r1-abas: a aba atual em negrito e o nome da aba sem repetir na lista (a prova na tela está em tests/e2e/r1-abas.spec.ts).
import { readFileSync } from "node:fs"
import { createElement } from "react"
import { renderToStaticMarkup } from "react-dom/server"
import { describe, expect, it } from "vitest"
import { CabecaDaLista } from "@/components/CabecaDaLista"

const css = (arquivo: string) => readFileSync(new URL(`../../src/${arquivo}`, import.meta.url), "utf8")
/** O corpo da primeira regra com exatamente este seletor. */
const regra = (folha: string, seletor: string) => folha.split("\n").find((l) => l.startsWith(`${seletor} {`)) ?? ""

describe("r1-abas", () => {
  it("R1U-1 (B-1): a regra da aba atual da barra pede peso 700 e a cor do texto", () => {
    expect(regra(css("app/globals.css"), 'header.top nav a[aria-current="page"]')).toMatch(/font-weight:\s*700\b/)
    expect(regra(css("app/globals.css"), 'header.top nav a[aria-current="page"]')).toMatch(/[\s;{]color:\s*var\(--color-ink\)/)
  })

  it("R1U-2 (B-3): com o título na faixa, a lista não escreve o nome da aba; sem faixa, segue o h1", () => {
    expect(renderToStaticMarkup(createElement(CabecaDaLista, { titulo: "Tarefas", naFaixa: true }))).not.toContain("Tarefas")
    expect(renderToStaticMarkup(createElement(CabecaDaLista, { titulo: "Tarefas" }))).toContain("<h1")
  })
})
