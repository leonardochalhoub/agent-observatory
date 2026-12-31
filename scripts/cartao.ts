// `npx tsx scripts/cartao.ts <comando> ...`: cria épico, história e subtarefa, liga uma história que já existe a um épico (`vincular`), e move a história no Orca. Valida antes de gravar ou mudar.
// Saída: 0 feito (imprime a chave, o número, o id ou a situação); 2 recusado (nada gravado, nada mudado no Orca); 1 falhou.
// O Orca roda sem shell e com prazo. Só o código de saída e a resposta JSON dele decidem; o texto de erro não sai, porque pode citar caminho.
// Pontos a confirmar no Orca real (nenhum outro lugar do repositório os prova):
// - `--descricao` vai como `--description`; o repositório só lê o campo `description`.
// - história inexistente é a resposta `ok: false` do `show`; falha sem resposta JSON sai 1.
// - `--recommended` vai como texto; `--option` pode repetir.
import { execFileSync } from "node:child_process";
import { parseArgs } from "node:util";
import { lerCatalogo } from "../src/server/agentes";
import { CHAVE, CORES, lerRegistro, objeto } from "../src/server/agile/registro";
import { criaSubtarefa, dadosDeSubtarefa } from "../src/server/agile/subtarefas";
import { lerDeclaracao, SEM_FACTORY } from "../src/server/factories";
import { corDeEpico, gravaEpico, gravaEpicoDaTarefa, lePainel, nomeDeEpico, numeroDeTarefa, objetivoDeEpico, type Painel } from "../src/server/painel-arquivo";
import { fichaDaSpec } from "../src/server/spec";

// O mesmo prazo do aviso ao bot (`src/server/comentarios.ts`) e o mesmo teto de saída do adaptador (`src/server/adapters/orca.ts`).
const TEMPO_DO_ORCA_MS = 15_000;
const TETO_DA_SAIDA = 16 * 1024 * 1024;

/** Situação de quem digita → situação do Orca. */
const SITUACOES: Record<string, string> = { planned: "planned", "in-progress": "in_progress", waiting: "waiting", "needs-you": "needs_you", done: "done", canceled: "canceled" };

const USO = [
  "uso: npx tsx scripts/cartao.ts <comando> ...",
  "  epico --factory <id> --nome <nome> --objetivo <texto> --cor <cor> [--historia <número>]",
  "  historia --titulo <texto> --pronto-quando <texto> --epico <EP-n> [--descricao <texto>]",
  "  tarefa --historia <número> --nome <texto> [--prazo <aaaa-mm-dd>] [--pontos <n> --escala <escala>]",
  `  mover <número> <${Object.keys(SITUACOES).join("|")}> [--note <texto>] [--reason <texto>] [--comment <texto>] [--ask <texto>] [--option <texto>]... [--recommended <texto>]`,
  "  vincular --historia <número> --epico <EP-n> --factory <id> --bot <nome> --autor <especialista>",
].join("\n");

type Valores = Record<string, unknown>;
type Opcoes = Record<string, { type: "string"; multiple?: boolean }>;
type Comando = "epico" | "historia" | "tarefa" | "mover" | "vincular";

const OPCOES: Record<Comando, Opcoes> = {
  epico: { factory: { type: "string" }, nome: { type: "string" }, objetivo: { type: "string" }, cor: { type: "string" }, historia: { type: "string" } },
  historia: { titulo: { type: "string" }, "pronto-quando": { type: "string" }, epico: { type: "string" }, descricao: { type: "string" } },
  tarefa: { historia: { type: "string" }, nome: { type: "string" }, prazo: { type: "string" }, pontos: { type: "string" }, escala: { type: "string" } },
  mover: { note: { type: "string" }, reason: { type: "string" }, comment: { type: "string" }, ask: { type: "string" }, option: { type: "string", multiple: true }, recommended: { type: "string" } },
  vincular: { historia: { type: "string" }, epico: { type: "string" }, factory: { type: "string" }, bot: { type: "string" }, autor: { type: "string" } },
};

/** Resposta de um comando do Orca: `certo` com a saída; `recusou`, se ele respondeu `ok: false`; `falhou`, se não respondeu. */
type Chamada = { tipo: "certo"; saida: string } | { tipo: "recusou" } | { tipo: "falhou" };
/** O que o Orca diz de uma história: a situação e a versão, que vai junto na mudança (`--expected-version`). */
type Leitura = { tipo: "ok"; situacao: string; versao: number } | { tipo: "recusou" } | { tipo: "falhou" };

const texto = (v: unknown): string | undefined => (typeof v === "string" ? v : undefined);
const preenchido = (v: unknown): boolean => typeof v === "string" && v.trim() !== "";
const lista = (v: unknown): string[] => (Array.isArray(v) ? v.filter((x): x is string => typeof x === "string") : []);
const inteiro = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v);
/** Número de história ou tarefa: só dígitos, maior que zero. */
const numeroInteiro = (s: string): number | null => (/^\d+$/.test(s) && numeroDeTarefa(Number(s)) ? Number(s) : null);
/** Só o código do erro: a mensagem e a pilha podem citar caminho. */
const codigo = (e: unknown): string => (e as NodeJS.ErrnoException).code ?? "erro";
/** Nome igual sem acento nem maiúscula: a mesma regra de `src/app/api/agile/epicos/route.ts`. */
const igual = (nome: string): string => nome.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

function recusa(motivo: string): number {
  console.error(`recusado: ${motivo}`);
  return 2;
}

function falha(motivo: string): number {
  console.error(`falhou: ${motivo}`);
  return 1;
}

function uso(): number {
  console.error(USO);
  return 2;
}

/** Diz se a resposta do Orca é JSON com `ok: false`. Texto que não é JSON não conta como recusa. */
function respondeNao(saida: string): boolean {
  try {
    const r: unknown = JSON.parse(saida);
    return objeto(r) && r.ok === false;
  } catch {
    return false;
  }
}

/** O `item` de uma resposta `ok` do Orca, ou `null` se a resposta não serve. */
function itemDe(saida: string): Valores | null {
  try {
    const r: unknown = JSON.parse(saida);
    if (!objeto(r) || r.ok !== true) return null;
    const resultado = r.result;
    if (!objeto(resultado)) return null;
    const item = resultado.item;
    return objeto(item) ? item : null;
  } catch {
    return null;
  }
}

/** O nome do dono da história no `show` do Orca (`result.item.owner.name`), ou `null` se a resposta não o traz. */
function donoDo(saida: string): string | null {
  const dono = itemDe(saida)?.owner;
  if (!objeto(dono)) return null;
  const nome = dono.name;
  return typeof nome === "string" && nome.trim() !== "" ? nome : null;
}

/** Chama o Orca sem shell e com prazo. */
function orca(args: string[]): Chamada {
  try {
    const saida = execFileSync("orca", args, { encoding: "utf8", timeout: TEMPO_DO_ORCA_MS, maxBuffer: TETO_DA_SAIDA, stdio: ["ignore", "pipe", "ignore"] });
    return respondeNao(saida) ? { tipo: "recusou" } : { tipo: "certo", saida };
  } catch (e) {
    // o erro do Orca pode citar caminho: só a resposta JSON dele entra na decisão
    return respondeNao((e as { stdout?: string }).stdout ?? "") ? { tipo: "recusou" } : { tipo: "falhou" };
  }
}

/** Lê a história com `show`: situação e versão, ou o que o Orca respondeu. Resposta sem situação ou versão conta como falha. */
function leHistoria(numero: number): Leitura {
  const r = orca(["bot", "item", "show", String(numero), "--json"]);
  if (r.tipo !== "certo") return r;
  const item = itemDe(r.saida);
  const situacao = item?.status;
  const versao = item?.version;
  if (typeof situacao !== "string" || !inteiro(versao)) return { tipo: "falhou" };
  return { tipo: "ok", situacao, versao };
}

/** O número da história que o `add` acabou de criar, ou `null` se a resposta não o traz. */
function numeroDoItem(saida: string): number | null {
  const numero = itemDe(saida)?.number;
  return numeroDeTarefa(numero) ? numero : null;
}

/** Os épicos do registro e os do painel; o painel vale por cima, como na rota de épicos. */
const epicosConhecidos = (painel: Painel) => new Map([...lerRegistro().epicos, ...painel.epicos]);

/** Os campos de texto que a mudança leva ao Orca. */
function extrasDaMudanca(v: Valores): string[] {
  const campos = ["note", "reason", "comment", "ask", "recommended"].flatMap((campo) => {
    const valor = texto(v[campo]);
    return valor === undefined ? [] : [`--${campo}`, valor];
  });
  return [...campos, ...lista(v.option).flatMap((o) => ["--option", o])];
}

/** O comando de cada situação: `done` e `cancel` têm o seu; as outras passam por `set --status`. A versão lida vai junto. */
function comandoDaMudanca(destino: string, numero: number, versao: number, extras: string[]): string[] {
  const n = String(numero);
  const versaoLida = ["--expected-version", String(versao)];
  if (destino === "done") return ["bot", "item", "done", n, ...versaoLida, ...extras];
  if (destino === "canceled") return ["bot", "item", "cancel", n, ...versaoLida, ...extras];
  return ["bot", "item", "set", n, "--status", destino, ...versaoLida, ...extras];
}

function comandoEpico(v: Valores): number {
  const factory = texto(v.factory);
  const nome = texto(v.nome);
  const objetivo = texto(v.objetivo);
  const cor = texto(v.cor);
  if (factory === undefined || nome === undefined || objetivo === undefined || cor === undefined) return recusa("faltam --factory, --nome, --objetivo e --cor");
  const historiaTexto = texto(v.historia);
  const historiaNumero = historiaTexto === undefined ? null : numeroInteiro(historiaTexto);
  if (historiaTexto !== undefined && historiaNumero === null) return recusa("--historia precisa ser o número da história");
  if (factory !== SEM_FACTORY && !lerDeclaracao().declaradas.some((d) => d.id === factory)) return recusa(`a factory ${factory} não está declarada`);
  if (!nomeDeEpico(nome)) return recusa("nome de 1 a 70 letras, sem espaço nas pontas");
  if (!objetivoDeEpico(objetivo)) return recusa("objetivo de até 300 letras");
  if (!corDeEpico(cor)) return recusa(`cor inválida; use uma de: ${CORES.join(", ")}`);
  const painel = lePainel();
  if ([...epicosConhecidos(painel).values()].some((e) => e.factory === factory && igual(e.nome) === igual(nome))) return recusa("já existe épico com esse nome nesta factory");
  const naTarefa = historiaNumero === null ? null : { tarefa: historiaNumero, antes: painel.epicoDaTarefa.get(historiaNumero)?.valor ?? null };
  try {
    gravaEpico({ factory, nome, objetivo, cor }, naTarefa, "agente");
  } catch (e) {
    return falha(`não gravado: ${codigo(e)}`);
  }
  // `gravaEpico` devolve a versão, não a chave: a chave é a do épico que acabou de entrar no painel
  const criado = [...lePainel().epicos.values()].find((e) => e.factory === factory && e.nome === nome);
  if (!criado) return falha("gravado, mas a chave não apareceu ao reler o painel; confira antes de repetir");
  console.log(criado.chave);
  return 0;
}

function comandoHistoria(v: Valores): number {
  const titulo = texto(v.titulo)?.trim() ?? "";
  const prontoQuando = texto(v["pronto-quando"])?.trim() ?? "";
  const chave = texto(v.epico)?.trim() ?? "";
  if (titulo === "" || prontoQuando === "" || chave === "") return recusa("faltam --titulo, --pronto-quando e --epico, sem ficar vazios");
  if (!CHAVE.test(chave)) return recusa("--epico precisa ser uma chave EP-n");
  if (!epicosConhecidos(lePainel()).has(chave)) return recusa(`o épico ${chave} não existe`);
  const descricao = texto(v.descricao) ?? "";
  const extra = descricao.trim() === "" ? [] : ["--description", descricao];
  const r = orca(["bot", "item", "add", "--title", titulo, "--done-means", prontoQuando, "--status", "planned", ...extra, "--json"]);
  if (r.tipo === "recusou") return falha("o orca recusou criar a história");
  if (r.tipo === "falhou") return falha("o orca não confirmou a criação; confira no orca antes de repetir, para não duplicar");
  const numero = numeroDoItem(r.saida);
  if (numero === null) return falha("o orca criou a história, mas não devolveu o número; confira no orca antes de repetir");
  try {
    gravaEpicoDaTarefa(numero, chave, null, chave, "agente");
  } catch (e) {
    return falha(`história ${numero} criada no orca, mas o vínculo com ${chave} não foi gravado (${codigo(e)}); confira antes de criar outra`);
  }
  console.log(String(numero));
  return 0;
}

function comandoTarefa(v: Valores): number {
  const historiaNumero = numeroInteiro(texto(v.historia) ?? "");
  if (historiaNumero === null) return recusa("--historia precisa ser o número da história");
  const pontos = texto(v.pontos);
  const escala = texto(v.escala);
  if ((pontos === undefined) !== (escala === undefined)) return recusa("--pontos e --escala vão juntos");
  const dados = dadosDeSubtarefa({
    nome: texto(v.nome) ?? "",
    prazo: texto(v.prazo) ?? null,
    pontos: pontos === undefined ? null : Number(pontos),
    escala: escala ?? null,
    situacao: "planejada",
    pessoa: null,
  });
  if (dados === null) return recusa("subtarefa não serve: nome de até 120 letras, prazo aaaa-mm-dd, e pontos numa escala válida");
  const historia = leHistoria(historiaNumero);
  if (historia.tipo === "recusou") return recusa(`história ${historiaNumero} não encontrada no orca`);
  if (historia.tipo === "falhou") return falha(`o orca não respondeu sobre a história ${historiaNumero}; nada foi gravado`);
  if (historia.situacao === "done" || historia.situacao === "canceled") return recusa(`a história ${historiaNumero} está ${historia.situacao}; não cabe subtarefa nela`);
  let criada: number;
  try {
    criada = criaSubtarefa(historiaNumero, dados).id;
  } catch (e) {
    return falha(`não gravado: ${codigo(e)}`);
  }
  console.log(String(criada));
  return 0;
}

function comandoMover(v: Valores, posicionais: string[]): number {
  if (posicionais.length !== 2) return recusa("uso: mover <número> <situação>");
  const [numeroTexto, situacaoCli] = posicionais;
  const numero = numeroInteiro(numeroTexto);
  if (numero === null) return recusa("o número da história não serve");
  const destino = Object.hasOwn(SITUACOES, situacaoCli) ? SITUACOES[situacaoCli] : null;
  if (destino === null) return recusa(`situação desconhecida; use ${Object.keys(SITUACOES).join(", ")}`);
  if ((destino === "waiting" || destino === "done") && !preenchido(v.note)) return recusa(`${situacaoCli} pede --note`);
  if (destino === "canceled" && !preenchido(v.reason)) return recusa("canceled pede --reason");
  const leitura = leHistoria(numero);
  if (leitura.tipo === "recusou") return recusa(`história ${numero} não encontrada no orca`);
  if (leitura.tipo === "falhou") return falha(`o orca não respondeu sobre a história ${numero}; nada foi mudado`);
  if (leitura.situacao === destino) return recusa(`a história ${numero} já está em ${situacaoCli}`);
  const fechada = leitura.situacao === "done" || leitura.situacao === "canceled";
  if (fechada && destino !== "planned" && destino !== "in_progress") return recusa(`a história ${numero} está ${leitura.situacao}; só volta para planned ou in-progress`);
  const chamada = orca(comandoDaMudanca(destino, numero, leitura.versao, extrasDaMudanca(v)));
  if (chamada.tipo === "recusou") return falha("o orca recusou a mudança; a história pode ter mudado, leia de novo");
  if (chamada.tipo === "falhou") return falha("o orca não confirmou a mudança; confira a situação antes de repetir");
  console.log(`${numero} ${situacaoCli}`);
  return 0;
}

/**
 * `vincular`: liga uma história que já existe a um épico que já existe, com prova de quem fez. Só lê o Orca (`show`).
 * As checagens vêm nesta ordem; em recusa, nada é gravado. Saída 0 com `<n> <chave>`; 2 recusado; 1 falhou.
 */
function comandoVincular(v: Valores): number {
  const numero = numeroInteiro(texto(v.historia) ?? "");
  const epico = texto(v.epico) ?? "";
  const factory = texto(v.factory) ?? "";
  const bot = texto(v.bot) ?? "";
  const autor = texto(v.autor) ?? "";
  if (numero === null) return recusa("--historia precisa ser o número da história");
  if (!CHAVE.test(epico)) return recusa("--epico precisa ser uma chave EP-n");
  if (factory.trim() === "" || bot.trim() === "" || autor.trim() === "") return recusa("--factory, --bot e --autor não podem ficar vazios");
  const alvo = lerDeclaracao().declaradas.find((d) => d.id === factory);
  if (factory === SEM_FACTORY || alvo === undefined) return recusa(`a factory ${factory} não está declarada`);
  const painel = lePainel();
  const info = epicosConhecidos(painel).get(epico);
  if (info === undefined) return recusa(`o épico ${epico} não existe`);
  if (info.factory !== factory) return recusa(`o épico ${epico} não é da factory ${factory}`);
  if (autor === "dono") return recusa("o autor tem de ser um especialista do catálogo, não a pessoa responsável");
  const catalogo = lerCatalogo();
  if (catalogo === null) return falha("o catálogo de especialistas não pôde ser lido; nada foi gravado");
  if (!catalogo.some((e) => e.nome === autor)) return recusa(`o autor ${autor} não está no catálogo`);
  const r = orca(["bot", "item", "show", String(numero), "--json"]);
  if (r.tipo === "recusou") return recusa(`história ${numero} não encontrada no orca`);
  if (r.tipo === "falhou") return falha(`o orca não respondeu sobre a história ${numero}; nada foi gravado`);
  const dono = donoDo(r.saida);
  if (dono === null) return falha(`o orca não disse o dono da história ${numero}; nada foi gravado`);
  if (dono !== bot) return recusa(`o dono da história ${numero} no orca não é o bot informado`);
  const ficha = fichaDaSpec(numero);
  if (ficha === null) return recusa(`a história ${numero} não tem ficha de spec; sem ela o vínculo ficaria escondido na árvore`);
  if (ficha.factory !== alvo.id && ficha.factory !== alvo.nome) return recusa(`a ficha da história ${numero} é de outra factory`);
  const noPainel = painel.epicoDaTarefa.get(numero)?.valor;
  const noRegistro = lerRegistro().historias.get(numero)?.epico;
  const ligados = [noPainel, noRegistro].filter((c): c is string => typeof c === "string");
  if (ligados.some((c) => c !== epico)) return recusa(`a história ${numero} já está ligada a outro épico`);
  if (ligados.length > 0) {
    console.error(`aviso: a história ${numero} já está em ${epico}; nada foi gravado`);
    console.log(`${numero} ${epico}`);
    return 0;
  }
  try {
    // o painel não tinha vínculo (conferido acima), então o antes é nulo
    gravaEpicoDaTarefa(numero, epico, null, epico, "agente");
  } catch (e) {
    return falha(`não gravado: ${codigo(e)}`);
  }
  if (lePainel().epicoDaTarefa.get(numero)?.valor !== epico) return falha("gravado, mas o vínculo não apareceu ao reler o painel; confira antes de repetir");
  console.log(`${numero} ${epico}`);
  return 0;
}

const ehComando = (c: string): c is Comando => Object.hasOwn(OPCOES, c);

function main(argv: string[]): number {
  const [comando = "", ...resto] = argv;
  if (!ehComando(comando)) return uso();
  let lido: { valores: Valores; posicionais: string[] };
  try {
    const { values, positionals } = parseArgs({ args: resto, options: OPCOES[comando], strict: true, allowPositionals: true });
    lido = { valores: values, posicionais: positionals };
  } catch {
    return uso();
  }
  if (comando === "mover") return comandoMover(lido.valores, lido.posicionais);
  if (lido.posicionais.length > 0) return recusa(`${comando} não recebe argumentos soltos`);
  if (comando === "epico") return comandoEpico(lido.valores);
  if (comando === "historia") return comandoHistoria(lido.valores);
  if (comando === "vincular") return comandoVincular(lido.valores);
  return comandoTarefa(lido.valores);
}

try {
  process.exitCode = main(process.argv.slice(2));
} catch (e) {
  console.error(`falhou: ${codigo(e)}`);
  process.exitCode = 1;
}
