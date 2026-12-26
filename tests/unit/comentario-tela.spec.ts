// Tela e documentação do comentário na tarefa: o componente existe e é montado, os textos novos estão nos três idiomas com os mesmos {lugares},
// a lista de arquivos do idioma o inclui, e os README e as regras dizem a exceção do aviso ao bot. Sem dado real: só o texto do produto.
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const REPO = new URL("../../", import.meta.url).pathname;
const ler = (rel: string) => readFileSync(join(REPO, rel), "utf8");

const COMPONENTE = "src/components/ComentarioDono.tsx";
const TEXTOS = [
  "Seu comentário",
  "Comentar",
  "Avisar o bot",
  "Guardado e avisado ao bot.",
  "Guardado.",
  "Guardado, não avisado: {motivo}.",
  "o Orca não aceitou o aviso",
  "o item não está no Orca",
  "o bot dono não está no Orca",
  "o Orca não está configurado",
  "o aviso está desligado na configuração",
  "passou de 10 avisos nesta hora",
  "Não guardado: o texto vai de 1 a 2.000 letras.",
  "Não guardado: passou de 16 KB.",
  "Não guardado: o painel recusou o pedido.",
  "Não guardado: não foi possível gravar.",
];

test("B-2: o componente do campo existe, é montado na aba Conversa e não usa HTML cru", () => {
  expect(existsSync(join(REPO, COMPONENTE)), `${COMPONENTE} existe`).toBe(true);
  expect(ler("src/components/Conversa.tsx"), "Conversa.tsx monta o ComentarioDono").toMatch(/import \{ ComentarioDono \} from "\.\/ComentarioDono"/);
  expect(ler("src/components/Conversa.tsx")).toMatch(/<ComentarioDono\b/);
  expect(ler(COMPONENTE)).not.toMatch(/dangerouslySetInnerHTML|innerHTML/);
  expect(ler(COMPONENTE), "o envio vai à rota nova, em JSON").toMatch(/\/api\/tarefas\/.*\/comentarios/);
});

test("B-4: os textos novos estão em src/i18n/comentario.json com espanhol e inglês e os mesmos {lugares}", () => {
  const tabela = JSON.parse(ler("src/i18n/comentario.json")) as Record<string, string[]>;
  for (const texto of TEXTOS) {
    const par = tabela[texto];
    expect(par, `"${texto}" na tabela de conversa`).toBeDefined();
    expect(par, `"${texto}": espanhol e inglês`).toHaveLength(2);
    const lugares = (s: string) => [...s.matchAll(/\{[a-z]+\}/g)].map((m) => m[0]).sort();
    expect(lugares(par![0]!), `"${texto}" em espanhol`).toEqual(lugares(texto));
    expect(lugares(par![1]!), `"${texto}" em inglês`).toEqual(lugares(texto));
  }
});

test("B-4: o componente novo está listado nos arquivos de idioma da Conversa", () => {
  expect(ler("tests/fixtures/idioma/conversa-na-tarefa.arquivos")).toContain(COMPONENTE);
});

test("B-5: os três README descrevem o campo, o avisar_bot e o limite de 10 avisos por hora, com o mesmo rótulo da tabela", () => {
  const rotulo = { "README.md": "Notify the bot", "README.pt-BR.md": "Avisar o bot", "README.es.md": "Avisar al bot" } as const;
  for (const [arq, r] of Object.entries(rotulo)) {
    const texto = ler(arq);
    expect(texto, `${arq}: rótulo do campo`).toContain(r);
    expect(texto, `${arq}: chave da configuração`).toContain("avisar_bot");
    expect(texto, `${arq}: limite por hora`).toMatch(/10/);
  }
});

test("B-5: CLAUDE.md e .claude/rules/limites.md dizem a exceção (mandar mensagem ao bot pelo Orca), e a tabela de rotas lista comentarios", () => {
  for (const arq of ["CLAUDE.md", ".claude/rules/limites.md"]) {
    expect(ler(arq), `${arq} cita o comando da exceção`).toContain("orchestration send");
  }
  expect(ler("CLAUDE.md"), "a linha de tarefas/[n] lista comentarios").toMatch(/tarefas\/\[n\][^\n]*comentarios/);
});
