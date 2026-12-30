// Toda função nomeada ou exportada de src/ e bin/ precisa de JSDoc: a nova ou alterada sempre,
// e a antiga quando o arquivo ou a pasta entra em FECHADOS. Callback anônimo fica fora.
// FUNCOES_BASE troca a base da comparação; FUNCOES_RELATORIO=1 imprime a contagem por arquivo.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join, relative, sep } from "node:path";
import ts from "typescript";
import { describe, expect, test } from "vitest";
import { REPO, walk } from "./helpers";

/** Arquivos, ou pastas terminadas em `/`, em que toda função tem de estar documentada. */
const FECHADOS: string[] = [
  "src/lib/",
  "src/server/derive.ts",
  "src/server/teste-simples.ts",
  "src/server/agentes.ts",
  "src/server/giro.ts",
  "src/server/factories.ts",
  "src/server/tipos.ts",
  "src/server/desempenho.ts",
  "src/server/traces.ts",
  "src/server/painel-arquivo.ts",
  "src/server/estados.ts",
  "src/server/fluxo.ts",
  "src/server/prontas.ts",
  "src/server/trace-passos.ts",
  "src/server/bots.ts",
  "src/server/camadas.ts",
  "src/server/adapters/fabrica.ts",
  "src/server/agile/proposta.ts",
  "src/server/agile/rituais.ts",
  "src/server/composicao.ts",
  "src/server/fontes.ts",
  "src/server/aprendeu.ts",
  "src/server/config.ts",
  "src/server/papel.ts",
  "src/server/registro-passagens.ts",
  "src/server/adapters/claude-code.ts",
  "src/server/adapters/orca-worker-show.ts",
  "src/server/adapters/types.ts",
  "src/server/dashboard.ts",
  "src/server/lista.ts",
  "src/server/vigia-historico.ts",
  "src/server/watch.ts",
  "src/server/adapters/orca.ts",
  "src/server/agile/conversas.ts",
  "src/server/agile/registro.ts",
  "src/server/codigo.ts",
  "src/server/detail.ts",
  "src/server/spec.ts",
  "src/server/adapters/codex.ts",
  "src/server/agile/como.ts",
  "src/server/agile/sprints.ts",
  "src/server/agile/subtarefas.ts",
  "src/server/agora.ts",
  "src/server/redact.ts",
  "src/server/relogio.ts",
  "src/server/vigia.ts",
  "src/server/contas-tarefas.ts",
  "src/server/gastos.ts",
  "src/server/partida.ts",
  "src/server/uso-maquina.ts",
  "src/server/etapas.ts",
  "src/server/pricing.ts",
  "src/server/tempo-coorte.ts",
  "src/server/adapters/tipo-novo.ts",
  "src/server/comentarios.ts",
  "src/server/estado.ts",
  "src/server/horas.ts",
  "src/server/label.ts",
  "src/server/papeis.ts",
  "src/server/quadro.ts",
  "src/server/recorte.ts",
  "src/server/respostas-arquivo.ts",
  "src/server/vagas.ts",
  "src/server/agile/pessoas.ts",
  "src/server/agile/planos.ts",
  "src/server/agile/trabalho.ts",
  "src/server/camadas-tempo.ts",
  "src/server/espera-github.ts",
  "src/server/ingest-worker.ts",
  "src/server/linhagem.ts",
  "src/server/pais.ts",
  "src/server/shell.ts",
  "src/server/volta.ts",
  "src/server/spans.ts",
  "src/app/api/stream/route.ts",
  "src/app/api/agile/pessoas/route.ts",
  "src/app/api/agile/subtarefas/route.ts",
  "src/app/api/teste-simples/giro/route.ts",
  "src/app/api/traces/[id]/json/route.ts",
  "src/app/api/traces/route.ts",
  "src/app/api/agile/planos/route.ts",
  "src/app/api/agile/rituais/route.ts",
  "src/app/api/agile/sprints/route.ts",
  "src/app/api/agentes/route.ts",
  "src/app/api/bots/route.ts",
  "src/app/api/traces/[id]/passos/route.ts",
  "src/app/api/traces/[id]/route.ts",
  "src/app/api/agile/historias/[n]/route.ts",
  "src/app/api/agile/proposta/route.ts",
  "src/app/api/faixa/route.ts",
  "src/app/api/ingest/route.ts",
  "src/app/api/runs/[id]/agentes/[agente]/route.ts",
  "src/app/api/runs/[id]/route.ts",
  "src/app/api/runs/[id]/spans/[passo]/io/route.ts",
  "src/app/api/runs/[id]/spans/[passo]/route.ts",
  "src/app/api/runs/[id]/spans/route.ts",
  "src/app/api/runs/[id]/tree/route.ts",
  "src/app/api/tarefas/[n]/spec/route.ts",
  "src/app/api/tokenomics/camadas/route.ts",
  "src/components/tokenomics/apresentacao.tsx",
  "src/components/tokenomics/cena.tsx",
  "src/components/tokenomics/onde.tsx",
  "src/components/tokenomics/autonomia.tsx",
  "src/components/tokenomics/dia.tsx",
  "src/components/tokenomics/filtro.ts",
  "src/components/tokenomics/horas24-conta.ts",
  "src/components/tokenomics/pdf.tsx",
  "src/components/Desempenho.tsx",
  "src/components/VigiaHistorico.tsx",
  "src/components/Agentes.tsx",
  "src/components/data.ts",
  "src/components/Finops.tsx",
  "src/components/Detail.tsx",
  "src/components/LinhaDoTempo.tsx",
  "src/components/PassoPainel.tsx",
  "src/components/Relatorios.tsx",
  "src/components/AgendaDaSprint.tsx",
  "src/components/Provenance.tsx",
  "src/components/RunTabs.tsx",
  "src/components/DiaADia.tsx",
  "src/components/Fontes.tsx",
  "src/components/Linhagem.tsx",
  "src/components/Backlog.tsx",
  "src/components/FactoryNoTopo.tsx",
  "src/components/MudaHistoria.tsx",
  "src/components/PassoLinha.tsx",
  "src/components/Spans.tsx",
  "src/components/Factories.tsx",
  "src/components/Pessoas.tsx",
  "src/components/UltimasOperacoes.tsx",
  "src/components/Vigia.tsx",
  "src/components/agile-pecas.tsx",
  "src/components/Caminho.tsx",
  "src/components/Dashboard.tsx",
  "src/components/Subtarefas.tsx",
  "src/components/DesempenhoCausas.tsx",
  "src/components/DesempenhoLicoes.tsx",
  "src/components/Idioma.tsx",
  "src/components/NovoEpico.tsx",
  "src/components/PaginaDoEpico.tsx",
  "src/components/DesempenhoPartida.tsx",
  "src/components/PainelPontos.tsx",
  "src/components/foto.ts",
  "src/components/Avisos.tsx",
  "src/components/Tarefas.tsx",
  "src/components/Tentativas.tsx",
  "src/components/Rankings.tsx",
  "src/components/Timeline.tsx",
  "src/components/openable.ts",
  "src/components/AgenteDetalhe.tsx",
  "src/components/Agora.tsx",
  "src/components/BotGaveta.tsx",
  "src/components/RelatorioFinops.tsx",
  "src/components/RitualGaveta.tsx",
  "src/components/avisos.ts",
  "src/components/AgentCard.tsx",
  "src/components/Barras.tsx",
  "src/components/Bots.tsx",
  "src/components/ComentarioDono.tsx",
  "src/components/DesempenhoCiclo.tsx",
  "src/components/Lista.tsx",
  "src/components/Tabela.tsx",
  "src/components/Announcer.tsx",
  "src/components/BaixarCsv.tsx",
  "src/components/BaixarImagem.tsx",
  "src/components/CappedRemoto.tsx",
  "src/components/Marca.tsx",
  "src/components/PercursoPergunta.tsx",
  "src/components/TempoDosAgentes.tsx",
  "src/app/agentes/page.tsx",
  "src/app/agile/epicos/[chave]/page.tsx",
  "src/app/agile/page.tsx",
  "src/app/api/comparacao-tempo/route.ts",
  "src/app/api/factories/route.ts",
  "src/app/api/finops/route.ts",
  "src/app/api/provenance/route.ts",
  "src/app/api/runs/route.ts",
  "src/app/api/teste-simples/route.ts",
  "src/app/api/tokenomics/route.ts",
  "src/app/bots/page.tsx",
  "src/app/desempenho/page.tsx",
  "src/app/execucoes/page.tsx",
  "src/app/factories/[id]/page.tsx",
  "src/app/factories/page.tsx",
  "src/app/finops/page.tsx",
  "src/app/ingestao/page.tsx",
  "src/app/layout.tsx",
  "src/app/linhagem/page.tsx",
  "src/app/page.tsx",
  "src/app/tarefas/[numero]/page.tsx",
  "src/app/tarefas/page.tsx",
  "src/app/teste-simples/page.tsx",
  "src/app/tipos-de-tarefas/page.tsx",
  "src/app/traces/[id]/page.tsx",
  "src/app/traces/page.tsx",
  "src/app/vigia/page.tsx",
  "src/server/descoberta.ts",
  "src/server/tokenomics.ts",
  "src/components/Agile.tsx",
  "src/components/AoVivo.tsx",
  "src/components/ComparacaoDoGrupo.tsx",
  "src/components/Composicao.tsx",
  "src/components/Conversa.tsx",
  "src/components/FiltroColuna.tsx",
  "src/components/Graph.tsx",
  "src/components/MoverCartao.tsx",
  "src/components/QuadroAgile.tsx",
  "src/components/Runs.tsx",
  "src/components/SeletorSupervisor.tsx",
  "src/components/TempoECusto.tsx",
  "src/components/TextoDoItem.tsx",
  "src/components/ThemeButton.tsx",
  "src/components/TiposDeTarefas.tsx",
  "src/components/TirarCartao.tsx",
  "src/components/TraceNaOrdem.tsx",
  "src/components/arrasto.ts",
  "src/components/revisao.ts",
  "src/components/sprint-quadro.tsx",
  "src/components/tokenomics/beaba.tsx",
  "src/components/tokenomics/camadas-grafico.tsx",
  "src/components/tokenomics/camadas.tsx",
  "src/components/tokenomics/centavo.tsx",
  "src/components/tokenomics/chamadas.tsx",
  "src/components/tokenomics/corrida.tsx",
  "src/components/tokenomics/equipe.tsx",
  "src/components/tokenomics/horas24.tsx",
  "src/components/tokenomics/prazo.tsx",
  "src/components/tokenomics/topo.tsx",
];
/** Arquivos de FECHADOS que ainda não precisam; sai daqui quando fica todo documentado. */
const EXCECOES: string[] = [];

type Funcao = { arquivo: string; linha: number; nome: string; chave: string; documentada: boolean; texto: string };

/** Os símbolos do nó, em ordem: comentário e quebra de linha ficam fora, o conteúdo de texto fica inteiro. */
function simbolos(no: ts.Node): string {
  if (ts.isJSDoc(no)) return "";
  const filhos = no.getChildren();
  return filhos.length ? filhos.map(simbolos).filter(Boolean).join(" ") : no.getText();
}

/** Diz se o nó tem um bloco JSDoc com texto. Bloco vazio e comentário comum não contam. */
function temTexto(no: ts.Node): boolean {
  const docs: ts.JSDoc[] = (no as { jsDoc?: ts.JSDoc[] }).jsDoc ?? [];
  const cheio = (c: ts.JSDoc["comment"]) => Boolean(ts.getTextOfJSDocComment(c)?.trim());
  return docs.some((d) => cheio(d.comment) || Boolean(d.tags?.some((t) => cheio(t.comment))));
}

/** Envoltórios do React cujo resultado é a própria função recebida. */
const ENVOLVE = /^(React\.)?(memo|forwardRef|useCallback)$/;

/** Diz se o pai só repassa a expressão: parênteses, tipo, escolha entre valores ou envoltório do React. */
function repassa(pai: ts.Node, filho: ts.Node): boolean {
  if (ts.isParenthesizedExpression(pai) || ts.isAsExpression(pai) || ts.isSatisfiesExpression(pai)) return true;
  if (ts.isTypeAssertionExpression(pai) || ts.isNonNullExpression(pai)) return true;
  if (ts.isConditionalExpression(pai)) return pai.condition !== filho;
  if (ts.isBinaryExpression(pai)) return [ts.SyntaxKind.BarBarToken, ts.SyntaxKind.QuestionQuestionToken].includes(pai.operatorToken.kind);
  return ts.isCallExpression(pai) && pai.arguments[0] === filho && ENVOLVE.test(pai.expression.getText());
}

/** O nó que dá nome à função: a variável, a propriedade ou a atribuição que a recebe; senão, ela mesma. */
function dono(no: ts.Node): ts.Node {
  let atual = no;
  while (repassa(atual.parent, atual)) atual = atual.parent;
  const pai = atual.parent;
  if (ts.isVariableDeclaration(pai) || ts.isPropertyDeclaration(pai) || ts.isPropertyAssignment(pai) || ts.isExportAssignment(pai)) return pai;
  if (ts.isBinaryExpression(pai) && pai.operatorToken.kind === ts.SyntaxKind.EqualsToken && pai.right === atual) return pai;
  return no;
}

/** Nome próprio de um nó (função, classe, variável ou propriedade), ou vazio. */
function nomeDe(no: ts.Node): string {
  if (ts.isConstructorDeclaration(no)) return "constructor";
  if (ts.isExportAssignment(no)) return "default";
  if (ts.isBinaryExpression(no)) return no.left.getText();
  const nome = (no as { name?: ts.Node }).name;
  if (nome) return nome.getText();
  const padrao = ts.canHaveModifiers(no) && ts.getModifiers(no)?.some((m) => m.kind === ts.SyntaxKind.DefaultKeyword);
  return padrao ? "default" : "";
}

/** As assinaturas de sobrecarga da função ou do método: as irmãs sem corpo, seguidas, logo antes da implementação. */
function sobrecargas(no: ts.Node): ts.Node[] {
  if (!ts.isFunctionDeclaration(no) && !ts.isMethodDeclaration(no) && !ts.isConstructorDeclaration(no)) return [];
  const pai = no.parent;
  const irmaos: readonly ts.Node[] = ts.isClassLike(pai) ? pai.members : ((pai as ts.SourceFile).statements ?? []);
  const estatico = (n: ts.Node) => ts.canHaveModifiers(n) && Boolean(ts.getModifiers(n)?.some((m) => m.kind === ts.SyntaxKind.StaticKeyword));
  const saida: ts.Node[] = [];
  for (let i = irmaos.indexOf(no) - 1; i >= 0; i--) {
    const s = irmaos[i];
    if (s.kind !== no.kind || (s as ts.FunctionDeclaration).body || nomeDe(s) !== nomeDe(no) || estatico(s) !== estatico(no)) break;
    saida.push(s);
  }
  return saida;
}

/** Enumera as funções nomeadas ou exportadas de um fonte. Erro de sintaxe lança. */
function funcoes(arquivo: string, fonte: string): Funcao[] {
  const sf = ts.createSourceFile(arquivo, fonte, ts.ScriptTarget.Latest, true);
  const erros = (sf as unknown as { parseDiagnostics: unknown[] }).parseDiagnostics;
  if (erros.length) throw new Error(`${arquivo}: erro de sintaxe`);
  const saida: Funcao[] = [];
  const vistas = new Map<string, number>();
  const anda = (no: ts.Node, donos: string[]) => {
    let caminho = donos;
    if (ts.isFunctionLike(no) && "body" in no && no.body) {
      const quem = dono(no);
      const nome = nomeDe(quem) || nomeDe(no);
      if (nome) {
        const base = [...donos, nome].join(".");
        const vez = (vistas.get(base) ?? 0) + 1;
        vistas.set(base, vez);
        const docs = [no, quem, ...sobrecargas(no)];
        if (ts.isVariableDeclaration(quem) && ts.isVariableDeclarationList(quem.parent) && quem.parent.declarations.length === 1) docs.push(quem.parent.parent);
        if (ts.isBinaryExpression(quem)) docs.push(quem.parent);
        saida.push({
          arquivo,
          linha: sf.getLineAndCharacterOfPosition(no.getStart(sf)).line + 1,
          nome,
          chave: `${arquivo}#${base}#${vez}`,
          documentada: docs.some(temTexto),
          texto: simbolos(no),
        });
        caminho = [...donos, nome];
      }
    } else if (ts.isClassLike(no) || ts.isVariableDeclaration(no) || ts.isPropertyAssignment(no)) {
      const nome = nomeDe(no);
      // a função atribuída direto já leva este nome; só entra no caminho quem a envolve
      const direto = !ts.isClassLike(no) && no.initializer && ts.isFunctionLike(no.initializer);
      if (nome && !direto) caminho = [...donos, nome];
    }
    ts.forEachChild(no, (filho) => anda(filho, caminho));
  };
  anda(sf, []);
  return saida;
}

/** Diz se o arquivo é o próprio item da lista ou está dentro da pasta dele. */
const coberto = (arquivo: string, itens: string[]) => itens.some((i) => (i.endsWith("/") ? arquivo.startsWith(i) : arquivo === i));

/** Itens da lista que não cobrem fonte nenhum: caminho errado ou pasta sem a barra final. */
const semAlvo = (itens: string[], arquivos: string[]) => itens.filter((i) => !arquivos.some((a) => coberto(a, [i])));

/** Devolve um motivo por função (ou item de lista) que reprova. */
function avaliar(atuais: Funcao[], anteriores: Funcao[], fechados: string[], excecoes: string[]): string[] {
  const antes = new Map(anteriores.map((f) => [f.chave, f.texto]));
  const motivos: string[] = [];
  for (const f of atuais) {
    if (f.documentada) continue;
    const onde = `${f.arquivo}:${f.linha} ${f.nome}`;
    if (antes.get(f.chave) !== f.texto) motivos.push(`${onde}: nova ou alterada sem JSDoc`);
    else if (coberto(f.arquivo, fechados) && !excecoes.includes(f.arquivo)) motivos.push(`${onde}: lote fechado sem JSDoc`);
  }
  for (const e of excecoes)
    if (!atuais.some((f) => f.arquivo === e && !f.documentada)) motivos.push(`${e}: exceção sem função por documentar, tire de EXCECOES`);
  return motivos;
}

/** Roda o git na raiz do repositório; falha do git lança. */
const git = (...args: string[]) => execFileSync("git", args, { cwd: REPO, encoding: "utf8", maxBuffer: 1 << 26, stdio: ["ignore", "pipe", "pipe"] });

/** Commit comum entre HEAD e a referência. Referência que o git não resolve lança. */
const baseDe = (ref: string) => git("merge-base", "HEAD", ref).trim();

/** Fontes de src/ e bin/ na árvore de trabalho, com caminho relativo e barra normal. */
const fontes = () =>
  ["src", "bin"]
    .flatMap((p) => walk(join(REPO, p)))
    .map((f) => relative(REPO, f).split(sep).join("/"))
    .filter((f) => /\.tsx?$/.test(f))
    .sort();

/** Arquivos que a enumeração acha em um texto inventado, sem documentação. */
const semDoc = (fonte: string) => funcoes("src/x.ts", fonte).filter((f) => !f.documentada).map((f) => f.nome);

describe("funções documentadas", () => {
  test("controle: sem JSDoc, comentário comum e JSDoc vazio reprovam", () => {
    const fonte = [
      "/** Soma um. */ export const mais = (x: number) => x + 1;",
      "function nada() {}",
      "// comentário comum",
      "function comum() {}",
      "/** */ const vazia = () => 0;",
      "class C {\n /** Dois. */\n dois() { return 2; }\n tres() { return 3; } }",
      "const o = { a: () => 1 };",
      "declare function soTipo(): void;",
    ].join("\n");
    expect(semDoc(fonte)).toEqual(["nada", "comum", "vazia", "tres", "a"]);
    expect(funcoes("src/x.ts", fonte)).toHaveLength(7);
  });

  test("controle: export default anônimo conta e callback anônimo fica fora", () => {
    expect(semDoc("export default () => 1;")).toEqual(["default"]);
    expect(semDoc("export default function () {}")).toEqual(["default"]);
    expect(semDoc("/** Um. */ export default () => 1;")).toEqual([]);
    expect(semDoc("export const l = [1].map((x) => x);")).toEqual([]);
  });

  test("controle: função nomeada ou exportada por envoltório, tipo ou escolha conta", () => {
    expect(semDoc("export const C = memo(() => null);")).toEqual(["C"]);
    expect(semDoc("const C = React.memo(forwardRef((p, r) => null));")).toEqual(["C"]);
    expect(semDoc("export default memo(() => null);")).toEqual(["default"]);
    expect(semDoc("/** H. */ function H() { const h = useCallback(() => 1, []); }")).toEqual(["h"]);
    expect(semDoc("const c = <T>(() => 1);\nconst d = (() => 1)!;")).toEqual(["c", "d"]);
    expect(semDoc("export const t = x ? () => 1 : () => 2, u = y || (() => 3), v = z ?? (() => 4);")).toEqual(["t", "t", "u", "v"]);
    expect(semDoc("/** C. */ export const C = memo(() => null);")).toEqual([]);
    expect(semDoc("const v = useMemo(() => 1, []); useEffect(() => {}); const l = y && z.map((x) => x);")).toEqual([]);
  });

  test("controle: JSDoc em assinatura de sobrecarga vale para a implementação", () => {
    const de = (doc: string) =>
      [
        `${doc}export function f(a: string): void;`,
        "export function f(a: number): void;",
        "export function f(a: unknown) {}",
        `class C {\n ${doc}constructor(a: string);\n constructor(a: unknown) {}\n ${doc}m(a: string): void;\n m(a: unknown) {} }`,
      ].join("\n");
    expect(semDoc(de("/** Doc. */ "))).toEqual([]);
    expect(semDoc(de(""))).toEqual(["f", "constructor", "m"]);
    expect(semDoc("/** A. */ function a(): void;\nfunction b() {}")).toEqual(["b"]);
    expect(semDoc("class C {\n /** S. */ static m(a: string): void;\n m() {} }")).toEqual(["m"]);
  });

  test("controle: erro de sintaxe falha", () => {
    expect(() => funcoes("src/x.ts", "function (")).toThrow(/erro de sintaxe/);
  });

  test("controle: antiga intocada passa; nova ou alterada reprova", () => {
    const antes = funcoes("src/x.ts", "function velha() { return 1; }");
    const olha = (fonte: string) => avaliar(funcoes("src/x.ts", fonte), antes, [], []);
    expect(olha("// só comentário\nfunction velha() {\n  return 1; // aqui\n}")).toEqual([]);
    expect(olha("function velha() { return 2; }")).toEqual(["src/x.ts:1 velha: nova ou alterada sem JSDoc"]);
    expect(olha("function velha() { return 1; }\nfunction nova() {}")).toEqual(["src/x.ts:2 nova: nova ou alterada sem JSDoc"]);
  });

  test("controle: mesmo nome em donos diferentes tem chaves diferentes", () => {
    const chaves = funcoes("src/x.ts", "class A { f() {} }\nclass B { f() {} }\nfunction g() { const f = () => 1; return f; }").map((f) => f.chave);
    expect(new Set(chaves).size).toBe(chaves.length);
  });

  test("controle: arquivo ou pasta fechada reprova, e exceção já documentada também", () => {
    const f = funcoes("src/lib/x.ts", "function a() {}");
    const motivo = ["src/lib/x.ts:1 a: lote fechado sem JSDoc"];
    expect(avaliar(f, f, ["src/lib/x.ts"], [])).toEqual(motivo);
    expect(avaliar(f, f, ["src/lib/"], [])).toEqual(motivo);
    expect(avaliar(f, f, ["src/lib/"], ["src/lib/x.ts"])).toEqual([]);
    const ok = funcoes("src/lib/x.ts", "/** A. */ function a() {}");
    expect(avaliar(ok, ok, ["src/lib/"], ["src/lib/x.ts"])).toEqual(["src/lib/x.ts: exceção sem função por documentar, tire de EXCECOES"]);
  });

  test("controle: item de lista que não cobre fonte nenhum é apontado", () => {
    const arquivos = ["src/lib/x.ts"];
    expect(semAlvo(["src/lib/x.ts", "src/lib/", "src/"], arquivos)).toEqual([]);
    expect(semAlvo(["src/lib", "./src/lib/", "src/lib/y.ts"], arquivos)).toEqual(["src/lib", "./src/lib/", "src/lib/y.ts"]);
  });

  test("controle: base que o git não resolve falha", () => {
    expect(() => baseDe("ref-que-nao-existe")).toThrow();
  });

  test("repositorio: nenhuma função nova, alterada ou de lote fechado sem JSDoc", () => {
    const base = baseDe(process.env.FUNCOES_BASE || "origin/main");
    const naBase = new Set(git("ls-tree", "-r", "--name-only", base, "--", "src", "bin").split("\n"));
    const atuais: Funcao[] = [];
    const anteriores: Funcao[] = [];
    const arquivos = fontes();
    expect(arquivos.length).toBeGreaterThan(0);
    for (const arquivo of arquivos) {
      const agora = readFileSync(join(REPO, arquivo), "utf8");
      const lidas = funcoes(arquivo, agora);
      atuais.push(...lidas);
      if (!naBase.has(arquivo)) continue;
      const antes = git("show", `${base}:${arquivo}`);
      anteriores.push(...(antes === agora ? lidas : funcoes(arquivo, antes)));
    }
    expect(semAlvo(FECHADOS, arquivos), "FECHADOS sem alvo").toEqual([]);
    if (process.env.FUNCOES_RELATORIO === "1")
      for (const arquivo of arquivos) {
        const doArquivo = atuais.filter((f) => f.arquivo === arquivo);
        const com = doArquivo.filter((f) => f.documentada).length;
        process.stdout.write(`${arquivo}\tcom ${com}\tsem ${doArquivo.length - com}\n`);
      }
    expect(avaliar(atuais, anteriores, FECHADOS, EXCECOES)).toEqual([]);
  });
});
