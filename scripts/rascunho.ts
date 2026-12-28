// `npm run rascunho -- <numero> <arquivo | ->`: guarda um rascunho do supervisor na tarefa, como linha do painel. Não publica nada: publicar é o seu ok, na tela.
// O texto vem de arquivo ou da entrada padrão, nunca de argumento nem de shell. Recusa com `recusado: <motivo>`, sem gravar e sem repetir o texto.
import { readFileSync } from "node:fs";
import { validaRascunho } from "../src/lib/rascunho";
import { gravaRascunho } from "../src/server/painel-arquivo";
import { redact } from "../src/server/redact";

const [numeroBruto, origem] = process.argv.slice(2);
const numero = Number(numeroBruto);
if (!/^\d+$/.test(numeroBruto ?? "") || !Number.isSafeInteger(numero) || numero <= 0 || origem === undefined) {
  console.error("uso: npm run rascunho -- <numero da tarefa> <arquivo | ->");
  process.exit(2);
}

let texto: string;
try {
  texto = readFileSync(origem === "-" ? 0 : origem, "utf8");
} catch {
  console.error("não foi possível ler o texto do rascunho");
  process.exit(2);
}

const valido = validaRascunho(texto);
if (!valido.ok) {
  console.error(`recusado: ${valido.motivo}`);
  process.exit(1);
}

try {
  // a redação vem depois da validação: o limite conta o que o supervisor escreveu
  const versao = gravaRascunho(numero, redact(texto.trim()));
  console.log(JSON.stringify({ versao }));
} catch (e) {
  // só o código do erro: a mensagem pode citar caminho
  console.error(`não gravado: ${(e as NodeJS.ErrnoException).code ?? "erro"}`);
  process.exit(1);
}
