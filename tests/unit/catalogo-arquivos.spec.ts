// Cada campo dos arquivos que o painel grava tem um texto no catálogo.
// Os arquivos são gravados pelas funções do painel, em pasta temporária, com dados inventados ("Loja Aurora").
import { spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, test, vi } from "vitest";
import type { Horas } from "../../scripts/horas";
import type { Conferido, Divergencia, Relatorio } from "../../scripts/reconcile";
import { diasUteis } from "../../src/lib/rituais";
import { gravaPessoas, type Pessoa, type Pessoas } from "../../src/server/agile/pessoas";
import { acaoDoRitual, estadoDosRituais, type LinhaDeRitual } from "../../src/server/agile/rituais";
import { fechaSprint, iniciaSprint, pertencer, type Feita, type LinhaDeSprint, type NaoTerminada } from "../../src/server/agile/sprints";
import { criaSubtarefa, type Subtarefa } from "../../src/server/agile/subtarefas";
import { CATALOGO, type Campo } from "../../src/server/catalogo";
import { openDb } from "../../src/server/db";
import { gravaComentario, gravaDecisao, gravaEpico, gravaEpicoDaTarefa, gravaOrdem, gravaPontos, gravaRascunho, gravaRevisao, type LinhaDoPainel } from "../../src/server/painel-arquivo";
import { gravaLigado, type Ligado } from "../../src/server/vigia";
import type { Campos } from "../../src/lib/rituais";
import type { LinhaDeEsperas } from "../../src/server/esperas-guardadas";
import type { Intervalo, Motivo } from "../../src/server/esperas";
import { campoBom, textoBom } from "./catalogo-comum";
import { expected, fixtures, ingest, reconcile, REPO, tmp } from "./helpers";

// ---- A trava de compilação (npm run typecheck): campo ou tipo de linha novo sem texto não compila. Nunca é chamada.
type Do<U, T> = U extends { tipo: infer K } ? (T extends K ? U : never) : never;
type Texto<K extends string> = Record<K, Campo>;
type Chave<T> = keyof T & string;
export function presoAosTipos(c: typeof CATALOGO) {
  const painel = c.arquivos["painel.jsonl"].tipos;
  const p0: Record<LinhaDoPainel["tipo"], object> = painel;
  const p1: Texto<Chave<Do<LinhaDoPainel, "ordem">>> = painel.ordem;
  const p2: Texto<Chave<Do<LinhaDoPainel, "tag">>> = painel.tag;
  const p3: Texto<Chave<Do<LinhaDoPainel, "pontos">>> = painel.pontos;
  const p4: Texto<Chave<Do<LinhaDoPainel, "epico-da-tarefa">>> = painel["epico-da-tarefa"];
  const p5: Texto<Chave<Do<LinhaDoPainel, "epico">>> = painel.epico;
  const p6: Texto<Chave<Do<LinhaDoPainel, "comentario">>> = painel.comentario;
  const p7: Texto<Chave<Do<LinhaDoPainel, "rascunho">>> = painel.rascunho;
  const p8: Texto<Chave<Do<LinhaDoPainel, "decisao">>> = painel.decisao;
  const sprints = c.arquivos["sprints.jsonl"].tipos;
  const s0: Record<LinhaDeSprint["tipo"], object> = sprints;
  const s1: Texto<Chave<Do<LinhaDeSprint, "sprint-iniciou">>> = sprints["sprint-iniciou"];
  const s2: Texto<Chave<Do<LinhaDeSprint, "historia-entrou">>> = sprints["historia-entrou"];
  const s3: Texto<Chave<Do<LinhaDeSprint, "historia-saiu">>> = sprints["historia-saiu"];
  const s4: Texto<Chave<Do<LinhaDeSprint, "sprint-fechou">> | `feitas[].${Chave<Feita>}` | `naoTerminadas[].${Chave<NaoTerminada>}`> = sprints["sprint-fechou"];
  const rituais = c.arquivos["rituais.jsonl"].tipos;
  const r0: Record<LinhaDeRitual["tipo"], object> = rituais;
  type Sem = Exclude<Chave<LinhaDeRitual>, "campos">;
  const r1: Texto<Sem> = rituais["ritual-aceito"];
  const r2: Texto<Sem> = rituais["ritual-cancelado"];
  const r3: Texto<Sem> = rituais["ritual-apagado"];
  const r4: Texto<Sem> = rituais["ritual-desfeito"];
  const r5: Texto<Chave<LinhaDeRitual> | `campos.${Chave<Campos>}`> = rituais["ritual-editado"];
  const u: Texto<Chave<Subtarefa>> = c.arquivos["subtarefas.jsonl"].tipos.linha;
  const g: Texto<Chave<Pessoas> | `pessoas[].${Chave<Pessoa>}`> = c.arquivos["pessoas.json"].tipos.linha;
  const v: Texto<Chave<Ligado>> = c.arquivos["ligado.json"].tipos.linha;
  const e: Texto<Chave<Relatorio> | `diffs[].${Chave<Divergencia>}` | `external[].${Chave<Conferido>}` | `checked[].${Chave<Conferido>}`> = c.arquivos["reconcile.json"].tipos.linha;
  const h: Texto<Chave<Horas>> = c.arquivos["horas.json"].tipos.linha;
  const w: Texto<Chave<LinhaDeEsperas> | `porMotivo.${Motivo}` | `intervalos[].${Chave<Intervalo>}`> = c.arquivos["esperas.jsonl"].tipos.linha;
  return [w, p0, p1, p2, p3, p4, p5, p6, p7, p8, s0, s1, s2, s3, s4, r0, r1, r2, r3, r4, r5, u, g, v, e, h];
}

type Arquivo = { porque: string; tipos: Record<string, Record<string, Campo>> };
const arquivos = CATALOGO.arquivos as Record<string, Arquivo>;

const obj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v);
/** Caminhos das chaves: `a`, `a.b`, `lista[].c`. O valor comparado pelo segundo leitor (`app`, `oracle`) não é aberto. */
function caminhos(v: unknown, antes = ""): string[] {
  if (Array.isArray(v)) return v.flatMap((x) => (obj(x) ? caminhos(x, `${antes}[]`) : []));
  if (!obj(v)) return [];
  return Object.entries(v).flatMap(([k, x]) => {
    const c = antes ? `${antes}.${k}` : k;
    return [c, ...(/^diffs\[\]\.(app|oracle)$/.test(c) ? [] : caminhos(x, c))];
  });
}
/** tipo de linha → caminhos, ordenados. Arquivo sem `tipo` usa `linha`. */
function formas(linhas: any[], porTipo: boolean): Record<string, string[]> {
  const juntas = new Map<string, Set<string>>();
  for (const l of linhas) {
    const tipo = porTipo ? String(l.tipo) : "linha";
    const set = juntas.get(tipo) ?? juntas.set(tipo, new Set()).get(tipo)!;
    for (const c of caminhos(l)) set.add(c);
  }
  return Object.fromEntries([...juntas].map(([t, s]) => [t, [...s].sort()]));
}
const catalogado = (nome: string) => Object.fromEntries(Object.entries(arquivos[nome]!.tipos).map(([t, c]) => [t, Object.keys(c).sort()]));
const jsonl = (p: string) => readFileSync(p, "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l));
const json = (p: string) => JSON.parse(readFileSync(p, "utf8"));

afterEach(() => void vi.unstubAllEnvs());

const FACTORY = "loja-aurora";
const AGORA = new Date("2026-12-16T15:00:00.000Z");
function pastaDoRegistro(): string {
  const dir = tmp();
  writeFileSync(join(dir, "factory.jsonl"), `${JSON.stringify({ tipo: "factory", id: FACTORY, sigla: "LAU" })}\n`);
  vi.stubEnv("OBS_AGILE", dir);
  return dir;
}

/** O que o painel calcula em cada arquivo: texto simples não basta. */
const DERIVADOS: Record<string, Record<string, string>> = {
  "painel.jsonl": { ordem: "id em moveu lista", tag: "id em", pontos: "id em antes depois", "epico-da-tarefa": "id em antes depois", epico: "id em chave", comentario: "id em texto", rascunho: "id em quem texto", decisao: "id em rascunho decisao" },
  "sprints.jsonl": { "sprint-iniciou": "ano numero em", "historia-entrou": "ano numero em", "historia-saiu": "ano numero em", "sprint-fechou": "ano numero em feitas naoTerminadas" },
  "rituais.jsonl": Object.fromEntries(["aceito", "cancelado", "apagado", "desfeito", "editado"].map((t) => [`ritual-${t}`, "ano numero chave em"])),
  "subtarefas.jsonl": { linha: "id" },
  "esperas.jsonl": { linha: "conta fechadaEm em totalMs porMotivo causaMaior melhoriaMs intervalos" },
  "pessoas.json": { linha: "proximo pessoas[].id" },
  "ligado.json": { linha: "desde" },
  "reconcile.json": { linha: "ok diffs external checked checked[].diff" },
  "horas.json": { linha: "versao horas data" },
  "planos/<impressao>.jsonl": { linha: "id em origem" },
  "factory-toolkit/": {},
};

describe("catálogo dos arquivos", () => {
  test("CA-1 são os 11 arquivos e diretórios, todos com texto em cada campo; o derivado diz de onde vem e para onde vai", () => {
    expect(Object.keys(arquivos).sort()).toEqual(Object.keys(DERIVADOS).sort());
    for (const [nome, { porque, tipos }] of Object.entries(arquivos)) {
      textoBom(porque, nome);
      for (const [tipo, campos] of Object.entries(tipos)) {
        const derivados = (DERIVADOS[nome]![tipo] ?? "").split(" ");
        for (const c of derivados) expect(campos[c], `${nome}/${tipo}/${c}`).toBeDefined();
        for (const [c, campo] of Object.entries(campos)) campoBom(campo, c.split(/[.]/).pop()!.replace("[]", ""), `${nome}/${tipo}/${c}`, derivados.includes(c));
      }
    }
  });

  test("CA-2 painel.jsonl", () => {
    const dir = pastaDoRegistro();
    gravaOrdem({ topo: [601, 602] });
    gravaOrdem({ automatica: [601, 602] });
    gravaRevisao(601, true);
    gravaPontos(601, 5, "fib", null, 5);
    gravaEpicoDaTarefa(601, "EP-7", null, "EP-7");
    gravaEpico({ factory: FACTORY, nome: "Vitrine", objetivo: "Objetivo inventado", cor: "terracota" }, null);
    gravaComentario(601, "Comentário inventado");
    gravaRascunho(601, "Rascunho inventado");
    gravaDecisao(601, "rascunho-inventado", "publicar");
    expect(catalogado("painel.jsonl")).toEqual(formas(jsonl(join(dir, "painel.jsonl")), true));
  });

  test("CA-3 sprints.jsonl", () => {
    const dir = pastaDoRegistro();
    expect(iniciaSprint(FACTORY, AGORA).ok).toBe(true);
    expect(pertencer(FACTORY, 602, "entrar", AGORA, [601, 602]).ok).toBe(true);
    expect(pertencer(FACTORY, 602, "sair", AGORA, [601, 602]).ok).toBe(true);
    const historias = [
      { numero: 601, titulo: "Vitrine inventada", pontos: 5, coluna: "concluida" },
      { numero: 602, titulo: "Estoque inventado", pontos: null, coluna: "andamento" },
    ];
    expect(fechaSprint(FACTORY, AGORA, { "602": "backlog" }, historias).ok).toBe(true);
    expect(catalogado("sprints.jsonl")).toEqual(formas(jsonl(join(dir, "sprints.jsonl")), true));
  });

  test("CA-4 rituais.jsonl", () => {
    const dir = pastaDoRegistro();
    const faz = (acao: Parameters<typeof acaoDoRitual>[1], campos?: unknown) =>
      expect(acaoDoRitual(FACTORY, acao, "Refinamento", AGORA, 2, campos), acao).toEqual({ ok: true });
    faz("aceitar");
    const { sprint } = estadoDosRituais(FACTORY, AGORA, 2);
    faz("editar", { dia: diasUteis(sprint)[1], inicio: 600, duracao: 30, titulo: "Conversa inventada", pauta: "Pauta inventada" });
    faz("desfazer");
    faz("cancelar");
    faz("desfazer");
    faz("apagar");
    expect(catalogado("rituais.jsonl")).toEqual(formas(jsonl(join(dir, "rituais.jsonl")), true));
  });

  test("CA-5 subtarefas.jsonl, pessoas.json e ligado.json", () => {
    const dir = pastaDoRegistro();
    criaSubtarefa(601, { nome: "Trocar a vitrine", prazo: "2026-12-30", pontos: 1, escala: "fib", situacao: "planejada", pessoa: 1 });
    gravaPessoas({ proximo: 2, pessoas: [{ id: 1, nome: "Marina Invent", papel: "Curadora", contato: null }] });
    const vigia = tmp();
    gravaLigado(true, AGORA, vigia);
    expect(catalogado("subtarefas.jsonl")).toEqual(formas(jsonl(join(dir, "subtarefas.jsonl")), false));
    expect(catalogado("pessoas.json")).toEqual(formas([json(join(dir, "pessoas.json"))], false));
    expect(catalogado("ligado.json")).toEqual(formas([json(join(vigia, "ligado.json"))], false));
  });

  test("CA-6 reconcile.json, com divergência, soma parcial e as duas fontes externas", async () => {
    const fx = fixtures();
    const { db, dbPath } = await ingest(fx.configPath);
    db.raw.exec("UPDATE run SET project = 'projeto-inventado' WHERE id = (SELECT min(id) FROM run WHERE source = 'claude-code')");
    db.raw.exec("UPDATE usage SET model = 'modelo-inventado' WHERE id = (SELECT min(u.id) FROM usage u JOIN run r ON r.id = u.run_id WHERE r.external_id = 'bill-login')");
    db.close();
    const caminho = join(tmp(), "observatory.json");
    writeFileSync(caminho, JSON.stringify({ ...json(fx.configPath), codex_state: join(fx.dir, expected.codexState.path) }));
    const relatorio = reconcile({ OBS_CONFIG: caminho, OBS_DB: dbPath });
    expect(relatorio.diffs.length).toBeGreaterThan(0);
    expect(new Set(relatorio.checked.map((c) => c.source))).toEqual(new Set(["cost-state", "codex-state"]));
    expect(relatorio.external.some((c) => c.missing > 0)).toBe(true);
    expect(catalogado("reconcile.json")).toEqual(formas([relatorio], false));
  });

  test("CA-7 horas.json, gravado pelo comando", () => {
    const dir = tmp();
    writeFileSync(join(dir, "package.json"), JSON.stringify({ version: "1.2.3", type: "module" }));
    mkdirSync(join(dir, "docs"));
    const marcas = "<!-- horas -->0<!-- /horas --> <!-- versao -->0<!-- /versao --> <!-- data -->0<!-- /data -->";
    for (const f of ["README.md", "README.pt-BR.md", "README.es.md"]) writeFileSync(join(dir, f), marcas);
    writeFileSync(join(dir, "factories.yaml"), "- id: agent-observatory\n  nome: Agent Observatory\n  repos: [agent-observatory]\n");
    const db = openDb(join(dir, "obs.db"));
    db.raw.exec("INSERT INTO run (id, external_id, source, project, cwd) VALUES (1, 'r1', 'claude-code', '', '/srv/agent-observatory')");
    const insere = db.raw.prepare(`INSERT INTO usage (source, message_id, run_id, ts, provider, src_path, src_line, read_at, origins)
      VALUES ('claude-code', ?, 1, ?, 'anthropic', 'fake.jsonl', 1, '2026-12-20T10:00:00.000Z', '{}')`);
    // sinais de 10 em 10 min por uma hora: trabalho sem espera
    for (let i = 0; i <= 6; i++) insere.run(`m${i}`, new Date(Date.UTC(2026, 11, 20, 10, 10 * i)).toISOString());
    db.close();
    const r = spawnSync(join(REPO, "node_modules/.bin/tsx"), [join(REPO, "scripts/horas.ts")], {
      cwd: dir, encoding: "utf8", timeout: 60_000,
      env: { ...process.env, OBS_DB: join(dir, "obs.db"), OBS_FACTORIES: join(dir, "factories.yaml") },
    });
    expect(r.status, r.stderr).toBe(0);
    expect(catalogado("horas.json")).toEqual(formas([json(join(dir, "docs/horas.json"))], false));
  });
});
