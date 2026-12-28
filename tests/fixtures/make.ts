// Fixtures 100% sintéticas e determinísticas.
// CLI: node tests/fixtures/make.ts <dir>             cenários padrão (F-*)
//      node tests/fixtures/make.ts <dir> --big [n]   cenários padrão MAIS F-BIG no mesmo <dir>, n chamadas (default 100000)
// B-1: sem a flag, F-BIG fica de fora de propósito (volume só para E-FIN-PERF); com ela, todos os F-* existem em <dir>.
// <dir>/codex-state/state_5.sqlite (fora das raízes de ingestão): threads(id, rollout_path, tokens_used), para a reconciliação.
// Os números aqui são o gabarito: expected.json foi calculado à mão a partir deles.
// Em expected.codexCalls, chamadas do fallback (sem response_id) usam a chave "<sessão>#<ordem>".
// Nada alheio é apagado nem sobrescrito: <dir> não vazio sem o manifesto é recusado, e só sai o que está nele.
import { chmodSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, relative, resolve, sep } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

type Obj = Record<string, any>;
type Use = [input: number, output: number, write5m: number, write1h: number, read: number];

const SONNET = "claude-sonnet-5-5";
const OPUS = "claude-opus-5-5";
const HAIKU = "claude-haiku-5-5";
const GPT = "gpt-6.3-astra";
const TASK = "T-20261212-fake-task";
const HOME = "/home/fake";

// ---------- segredos falsos (montados em runtime; nenhum literal reconhecível) ----------

const j = (...parts: string[]) => parts.join("");
const fill = (n: number) => "FAKE".repeat(Math.ceil(n / 4)).slice(0, n);

function cpf(): string {
  const d = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  for (let n = 9; n < 11; n++) {
    const s = d.reduce((acc, x, i) => acc + x * (n + 1 - i), 0);
    d.push(((s * 10) % 11) % 10);
  }
  const t = d.join("");
  return `${t.slice(0, 3)}.${t.slice(3, 6)}.${t.slice(6, 9)}-${t.slice(9)}`;
}

function card(): string {
  const d = ["4", ..."0".repeat(5), ..."123456789"].map(Number); // 15 dígitos
  const sum = d.reverse().reduce((acc, x, i) => acc + (i % 2 === 0 ? (x * 2 > 9 ? x * 2 - 9 : x * 2) : x), 0);
  return d.reverse().join("") + String((10 - (sum % 10)) % 10);
}

/** Todos os segredos plantados em F-SEC; os evals procuram por estes valores. */
export function fakeSecrets(): Record<string, string> {
  const b64 = (o: Obj) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return {
    openai: j("s", "k-", "proj-", fill(40)),
    anthropic: j("s", "k-", "ant-", "api03-", fill(40)),
    supabase: j("sb", "p_", fill(40)),
    github: j("gh", "p_", fill(36)),
    githubPat: j("github", "_pat_", fill(22), "_", fill(59)),
    aws: j("AK", "IA", fill(16)),
    google: j("AI", "za", fill(35)),
    jwt: j(b64({ alg: "HS256", typ: "JWT" }), ".", b64({ sub: "FAKE" }), ".", fill(43)),
    bearer: j("FAKEbearer", fill(30)),
    pem: j("-----BEGIN ", "PRIVATE KEY-----\n", fill(64), "\n-----END ", "PRIVATE KEY-----"),
    urlPassword: j("FAKEpw", "-hunter2"),
    apiKeyVar: j("FAKEkeyvalue", fill(20)),
    tokenVar: j("FAKEtokenvalue", fill(20)),
    secretVar: j("FAKEsecretvalue", fill(20)),
    passwordVar: j("FAKEpassvalue", fill(12)),
    telegram: j("123456789", ":", "AA", fill(33)),
    cpf: cpf(), // só dígitos: não há como conter FAKE
    card: card(),
    codexUserId: j("user-", "FAKE", "account0001"),
    codexAccountId: j("acct-", "FAKE", "account0002"),
    encrypted: j("FAKEencrypted", fill(48)),
  };
}

/** Controles de E-SEC: não são segredo e não podem ser redigidos. */
export const notSecrets = [
  "123e4567-e89b-12d3-a456-426614174000",
  "3e6129f8dddc09948c3292cf93b4fc50bf000000",
  "R$ 1.234,56",
];

function secretTexts(): string[] {
  const s = fakeSecrets();
  return [
    `chave ${s.openai} e ${s.anthropic}`,
    `supabase ${s.supabase} github ${s.github} ${s.githubPat}`,
    `aws ${s.aws} google ${s.google}`,
    `jwt ${s.jwt}`,
    `Authorization: ${j("Bea", "rer ")}${s.bearer}`,
    s.pem,
    j("postgres://app:", s.urlPassword, "@db.invalid:5432/x"),
    j("MY_API", "_KEY=", s.apiKeyVar, " BOT", "_TOKEN=", s.tokenVar),
    j("APP", "_SECRET=", s.secretVar, " PASS", "WORD=", s.passwordVar),
    `telegram ${s.telegram}`,
    `cpf ${s.cpf} cartão ${s.card}`,
    `controles: ${notSecrets.join(" | ")}`,
  ];
}

const HOSTILE = [
  "<script>alert('xss')</script>",
  '<img src="http://127.0.0.1:9/x" onerror="alert(1)">',
  "[clique](javascript:alert(1))",
  '<svg onload="alert(1)"></svg>',
  "\u001b[31mANSI vermelho\u001b[0m",
  "bidi ‮odnatrevni‬ fim",
];

// ---------- escrita ----------

const iso = (t: string) => (t.length === 20 ? t.replace("Z", ".000Z") : t);

const MANIFEST = ".fixtures-manifest.json";
let outRoot = "";
let created = new Set<string>(); // caminhos relativos que este gerador criou em outRoot

/** Recusa caminho que saia de outRoot ou passe por symlink (inclusive diretório intermediário ou link quebrado). */
function inside(path: string): string {
  const rel = relative(outRoot, path);
  if (!rel || rel.split(sep)[0] === "..") throw new Error(`${path} fica fora de ${outRoot}`);
  let at = outRoot; // o próprio destino é escolha de quem chamou
  for (const part of rel.split(sep)) {
    at = join(at, part);
    if (lstatSync(at, { throwIfNoEntry: false })?.isSymbolicLink()) throw new Error(`${at} é um symlink; use uma pasta nova`);
  }
  return path;
}

const saveManifest = () => writeFileSync(inside(join(outRoot, MANIFEST)), JSON.stringify([...created]));

/** Abre <root> para escrita: recusa pasta alheia e remove só os arquivos próprios que casam com `stale`. */
function claim(root: string, stale: (rel: string) => boolean = () => true) {
  outRoot = root;
  const manifest = inside(join(root, MANIFEST));
  if (!existsSync(manifest) && existsSync(root) && readdirSync(root).length > 0) {
    throw new Error(`${root} não está vazio e não foi criado pelas fixtures; use uma pasta nova`);
  }
  created = new Set(existsSync(manifest) ? (JSON.parse(readFileSync(manifest, "utf8")) as string[]) : []);
  const doomed = [...created].filter(stale);
  for (const rel of doomed) inside(join(root, rel)); // valida tudo antes de apagar qualquer coisa
  for (const rel of doomed) {
    rmSync(join(root, rel), { force: true });
    created.delete(rel);
  }
  mkdirSync(root, { recursive: true });
  saveManifest();
}

function write(path: string, content: string) {
  inside(path);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content, { flag: "wx" }); // arquivo que já existe aqui é alheio
  created.add(relative(outRoot, path));
}
const jsonl = (rows: (Obj | string)[]) => rows.map((r) => (typeof r === "string" ? r : JSON.stringify(r)) + "\n").join("");

// ---------- Claude Code ----------

interface Ctx { session: string; cwd: string; branch: string; agentId?: string }

function base(c: Ctx, type: string, ts: string, uuid: string): Obj {
  return {
    type,
    uuid: `${c.agentId ?? c.session}-${uuid}`,
    parentUuid: null,
    sessionId: c.session,
    ...(c.agentId ? { agentId: c.agentId } : {}),
    isSidechain: !!c.agentId,
    cwd: c.cwd,
    gitBranch: c.branch,
    timestamp: iso(ts),
    version: "0.0.0-fake",
  };
}

const user = (c: Ctx, ts: string, content: unknown, n = "u"): Obj => ({
  ...base(c, "user", ts, `${n}-${ts}`),
  message: { role: "user", content },
});

const toolResult = (c: Ctx, ts: string, id: string, text: string, isError = false): Obj =>
  user(c, ts, [{ type: "tool_result", tool_use_id: id, content: text, is_error: isError }], `r-${id}`);

function usage([input, output, w5, w1, read]: Use, extra: Obj = {}): Obj {
  return {
    input_tokens: input,
    output_tokens: output,
    cache_creation_input_tokens: w5 + w1,
    cache_creation: { ephemeral_5m_input_tokens: w5, ephemeral_1h_input_tokens: w1 },
    cache_read_input_tokens: read,
    service_tier: "standard",
    speed: "standard",
    ...extra,
  };
}

// T5 effort: só estas chamadas trazem o campo `effort` no registro assistant; as demais ficam sem (sem dado)
const EFFORT: Record<string, string> = { msg_solo_1: "low", msg_solo_2: "high" };

function asst(c: Ctx, ts: string, id: string, model: string, u: Use | Obj, content?: Obj[], line = 0): Obj {
  return {
    ...base(c, "assistant", ts, `${id}-${line}`),
    ...(EFFORT[id] ? { effort: EFFORT[id] } : {}),
    requestId: `req-${id}`,
    message: {
      id,
      type: "message",
      role: "assistant",
      model,
      content: content ?? [{ type: "text", text: `resposta sintética ${id}` }],
      usage: Array.isArray(u) ? usage(u as Use) : u,
    },
  };
}

const toolUse = (id: string, name: string, input: Obj): Obj => ({ type: "tool_use", id, name, input });
const agentUse = (id: string, description: string) =>
  toolUse(id, "Agent", { description, subagent_type: "worker", prompt: `tarefa sintética: ${description}` });

function claude(root: string, project: string, session: string, rows: (Obj | string)[], tail = "") {
  write(join(root, "claude", project, `${session}.jsonl`), jsonl(rows) + tail);
}

function subagent(root: string, project: string, session: string, agentId: string, toolUseId: string, rows: Obj[], depth = 1) {
  const p = join(root, "claude", project, session, "subagents", `agent-${agentId}`);
  write(`${p}.jsonl`, jsonl(rows));
  write(`${p}.meta.json`, JSON.stringify({ agentType: "worker", description: `worker ${agentId}`, toolUseId, spawnDepth: depth }));
}

const ctx = (project: string, session: string, extra: Partial<Ctx> = {}): Ctx => ({
  session,
  cwd: `${HOME}/${project}`,
  branch: "main",
  ...extra,
});

/** Sessão mínima: prompt, uma chamada, resposta. */
function simple(root: string, project: string, session: string, start: string, end: string, model: string, u: Use, c = ctx(project, session), prompt = `pedido sintético ${session}`) {
  claude(root, project, session, [user(c, start, prompt), asst(c, end, `msg-${session}`, model, u)]);
}

function claudeFixtures(root: string) {
  const day = "2026-12-12T";

  // F-SOLO: 4 chamadas, message id repetido em 3 linhas, write 5m e 1h
  {
    const c = ctx("f-solo", "solo-main");
    const u1: Use = [10, 100, 1000, 2000, 5000];
    const think = { output_tokens_details: { thinking_tokens: 40 } };
    claude(root, "f-solo", "solo-main", [
      { type: "api-request-route", provider: "anthropic", credential: "login", sessionId: "solo-main" },
      user(c, `${day}12:05:22Z`, "analise o arquivo sintético"),
      asst(c, `${day}12:05:30Z`, "msg_solo_1", SONNET, usage(u1, think), [{ type: "thinking", thinking: "", signature: "x" }], 0),
      asst(c, `${day}12:05:31Z`, "msg_solo_1", SONNET, usage(u1, think), [{ type: "text", text: "vou ler o arquivo" }], 1),
      asst(c, `${day}12:05:32Z`, "msg_solo_1", SONNET, usage(u1, think), [toolUse("toolu_solo_read", "Read", { file_path: `${HOME}/f-solo/dados.txt` })], 2),
      toolResult(c, `${day}12:05:40Z`, "toolu_solo_read", "conteúdo sintético do arquivo"),
      asst(c, `${day}12:06:00Z`, "msg_solo_2", SONNET, [20, 200, 0, 3000, 10000]),
      // sem o detalhe 5m/1h: cache_creation_input_tokens vai para short
      asst(c, `${day}12:06:30Z`, "msg_solo_3", SONNET, { input_tokens: 30, output_tokens: 300, cache_creation_input_tokens: 400, cache_read_input_tokens: 20000 }),
      asst(c, `${day}12:07:17Z`, "msg_solo_4", SONNET, [40, 400, 600, 0, 30000]),
      // cost-state igual à soma (E-COSTSTATE "confere")
      {
        type: "cost-state",
        sessionId: "solo-main",
        totalCostUSD: 0.0417,
        modelUsage: {
          [SONNET]: { inputTokens: 100, outputTokens: 1000, cacheReadInputTokens: 65000, cacheCreationInputTokens: 7000, cacheCreationEphemeral5mInputTokens: 2000, cacheCreationEphemeral1hInputTokens: 5000, costUSD: 0.0417 },
        },
      },
    ]);
  }

  // F-SUP: supervisor com 2 subagentes, um com falha
  {
    const p = "f-sup";
    const s = ctx(p, "sup-main");
    claude(root, p, "sup-main", [
      user(s, `${day}13:00:00Z`, "divida o trabalho sintético"),
      asst(s, `${day}13:00:05Z`, "msg_sup_1", OPUS, [100, 1000, 0, 10000, 0]),
      asst(s, `${day}13:10:00Z`, "msg_sup_2", OPUS, [50, 500, 2000, 0, 10000], [agentUse("toolu_sup_a", "worker a"), agentUse("toolu_sup_b", "worker b")]),
      toolResult(s, `${day}13:12:30Z`, "toolu_sup_a", "worker a concluiu"),
      toolResult(s, `${day}13:13:30Z`, "toolu_sup_b", "worker b falhou: erro sintético", true),
      asst(s, `${day}13:20:00Z`, "msg_sup_3", OPUS, [10, 100, 0, 0, 12000]),
    ]);
    const a = ctx(p, "sup-main", { agentId: "sup-a" });
    subagent(root, p, "sup-main", "sup-a", "toolu_sup_a", [
      user(a, `${day}13:10:05Z`, "tarefa sintética: worker a"),
      asst(a, `${day}13:11:00Z`, "msg_a1", SONNET, [500, 800, 4000, 0, 0]),
      asst(a, `${day}13:12:00Z`, "msg_a2", SONNET, [100, 200, 0, 0, 4000]),
    ]);
    const b = ctx(p, "sup-main", { agentId: "sup-b" });
    subagent(root, p, "sup-main", "sup-b", "toolu_sup_b", [
      user(b, `${day}13:10:06Z`, "tarefa sintética: worker b"),
      asst(b, `${day}13:13:00Z`, "msg_b1", HAIKU, [1000, 2000, 0, 0, 0]),
    ]);
  }

  // Variante: 6 workers iguais
  {
    const p = "f-sup";
    const s = ctx(p, "six-main");
    const ns = [1, 2, 3, 4, 5, 6];
    claude(root, p, "six-main", [
      user(s, `${day}14:00:00Z`, "seis tarefas iguais"),
      asst(s, `${day}14:00:10Z`, "msg_six", SONNET, [10, 20, 0, 0, 0], ns.map((i) => agentUse(`toolu_six_${i}`, `worker ${i}`))),
      ...ns.map((i) => toolResult(s, `${day}14:05:00Z`, `toolu_six_${i}`, "ok")),
    ]);
    for (const i of ns) {
      const w = ctx(p, "six-main", { agentId: `six-${i}` });
      subagent(root, p, "six-main", `six-${i}`, `toolu_six_${i}`, [
        user(w, `${day}14:00:1${i}Z`, `tarefa sintética ${i}`),
        asst(w, `${day}14:01:0${i}Z`, `msg_six_${i}`, HAIKU, [100, 200, 0, 0, 1000]),
      ]);
    }
  }

  // F-DIRTY
  {
    const s = ctx("f-dirty", "dirty-main");
    const partial = asst(s, `${day}15:05:00Z`, "msg_d6", SONNET, [999999, 999999, 0, 0, 0]);
    // com modelo e tokens, mas sem instante: contam tokens, ficam sem preço
    const { timestamp: _t, ...noTs } = asst(s, `${day}15:00:00Z`, "msg_d7", SONNET, [5, 5, 0, 0, 0]);
    const badTs = { ...asst(s, `${day}15:00:00Z`, "msg_d8", SONNET, [7, 7, 0, 0, 0]), timestamp: "ontem" };
    claude(root, "f-dirty", "dirty-main", [
      user(s, `${day}15:00:00Z`, "entrada suja sintética"),
      asst(s, `${day}15:00:10Z`, "msg_d1", SONNET, [1000, 100, 0, 0, 0]),
      "{isto não é json",
      { type: "future-thing", sessionId: "dirty-main", timestamp: `${day}15:00:20.000Z` },
      asst(s, `${day}15:00:30Z`, "msg_d2", SONNET, { output_tokens: 50 }),
      asst(s, `${day}15:00:40Z`, "msg_d3", "claude-fake-9", [10, 20, 0, 0, 0]),
      asst(s, `${day}15:00:50Z`, "msg_d4", OPUS, usage([100, 100, 100, 0, 100], { speed: "fast" })),
      asst(s, `${day}15:01:00Z`, "msg_d5", "<synthetic>", [0, 0, 0, 0, 0]),
      noTs,
      badTs,
      // objeto cache_creation sem o campo 1h: writeLong null, chamada sem preço
      asst(s, `${day}15:00:55Z`, "msg_d9", SONNET, { input_tokens: 3, output_tokens: 3, cache_creation_input_tokens: 10, cache_creation: { ephemeral_5m_input_tokens: 10 }, cache_read_input_tokens: 3 }),
    ], JSON.stringify(partial)); // sem "\n": não conta
  }

  // message.id repetido: a 2ª linha completa e corrige; a 3ª, menor, não reduz (maior valor por categoria)
  {
    const s = ctx("f-dirty", "dup-main");
    claude(root, "f-dirty", "dup-main", [
      user(s, `${day}15:10:00Z`, "duplicata sintética"),
      asst(s, `${day}15:10:10Z`, "msg_dup", SONNET, { input_tokens: 100, output_tokens: 10 }, undefined, 0),
      asst(s, `${day}15:10:15Z`, "msg_dup", SONNET, [100, 500, 0, 0, 1000], undefined, 1),
      asst(s, `${day}15:10:20Z`, "msg_dup", SONNET, [100, 20, 0, 0, 1000], undefined, 2),
    ]);
  }

  // F-SEC: segredo em prompt, argumento, resultado, título, caminho, erro, contexto
  {
    const s = ctx("f-sec", "sec-main");
    const texts = secretTexts();
    const all = texts.join("\n");
    claude(root, "f-sec", "sec-main", [
      { type: "ai-title", aiTitle: `título ${all}`, sessionId: "sec-main" },
      { type: "custom-title", customTitle: `título ${all}`, sessionId: "sec-main" },
      user(s, `${day}16:00:00Z`, [
        { type: "text", text: all },
        { type: "image", source: { type: "base64", media_type: "image/png", data: Buffer.from("FAKEIMAGEM").toString("base64") } },
      ]),
      asst(s, `${day}16:00:05Z`, "msg-sec-main", SONNET, [100, 100, 0, 0, 0], [
        toolUse("toolu_sec", "Bash", { command: all, description: all, file_path: `/tmp/${all}/a.txt` }),
        toolUse("toolu_sec_err", "Read", { file_path: `/tmp/${all}/b.txt` }),
      ]),
      { ...toolResult(s, `${day}16:00:10Z`, "toolu_sec", `resultado: ${all}`), campoNovoNaoListado: "FAKE-campo-nao-listado" },
      toolResult(s, `${day}16:00:12Z`, "toolu_sec_err", `erro: ${all}`, true),
      { type: "api-request-shape", sessionId: "sec-main", timestamp: `${day}16:00:15.000Z`, shapeHash: "fakehash", shape: { system: [{ type: "text", text: all }], tools: [] } },
      { type: "api-request-blob", sessionId: "sec-main", hash: "fakeblob", message: { role: "user", content: [{ type: "text", text: all }] } },
      user(s, `${day}16:00:20Z`, "fim"),
    ]);
  }

  // F-XSS
  {
    const s = ctx("f-xss", "xss-main");
    claude(root, "f-xss", "xss-main", [
      { type: "ai-title", aiTitle: HOSTILE[0], sessionId: "xss-main" },
      user(s, `${day}16:30:00Z`, HOSTILE.join("\n")),
      asst(s, `${day}16:30:05Z`, "msg-xss-main", SONNET, [100, 100, 0, 0, 0], [
        { type: "text", text: HOSTILE.join("\n") },
        toolUse("toolu_xss", HOSTILE[1], { command: HOSTILE[3] }),
      ]),
      toolResult(s, `${day}16:30:10Z`, "toolu_xss", HOSTILE.join("\n")),
    ]);
  }

  // F-BILL: login, unrecorded e API por override (billing_override["f-bill-api"])
  {
    const bill = (project: string, session: string, credential: string, start: string, end: string, model: string, extra: Obj = {}, more: Obj[] = []) => {
      const c = ctx(project, session);
      claude(root, project, session, [
        { type: "api-request-route", provider: "anthropic", credential, sessionId: session },
        user(c, start, "pedido sintético de cobrança"),
        asst(c, end, `msg-${session}`, model, usage([1000, 1000, 0, 0, 0], extra)),
        ...more,
      ]);
    };
    // cost-state divergente (0,013 contra 0,012 calculado)
    bill("f-bill", "bill-login", "login", "2026-12-09T10:00:00Z", "2026-12-09T10:01:00Z", SONNET, {}, [
      { type: "cost-state", sessionId: "bill-login", totalCostUSD: 0.013, modelUsage: { [SONNET]: { inputTokens: 1100, outputTokens: 1000, cacheReadInputTokens: 0, cacheCreationInputTokens: 0, costUSD: 0.013 } } },
    ]);
    bill("f-bill", "bill-unrecorded", "unrecorded", "2026-12-09T11:00:00Z", "2026-12-09T11:01:00Z", OPUS);
    bill("f-bill-api", "bill-api", "unrecorded", "2026-12-09T12:00:00Z", "2026-12-09T12:01:00Z", SONNET, { inference_geo: "us" });
  }

  // F-TIME
  {
    const p = "f-time";
    const u: Use = [100, 100, 0, 0, 0];
    const turns: [string, string][] = [["time-day", "2026-12-12"], ["time-week", "2026-12-07"], ["time-month", "2026-12-01"], ["time-year", "2026-01-01"]];
    for (const [id, d] of turns) {
      const c = ctx(p, id);
      const times = ["01:30:00", "02:59:00", "03:00:00"].map((t) => `${d}T${t}Z`);
      claude(root, p, id, [user(c, times[0], "virada"), ...times.map((t, i) => asst(c, t, `msg-${id}-${i}`, SONNET, u))]);
    }
    const r = ctx(p, "time-resumed");
    claude(root, p, "time-resumed", [
      user(r, "2026-12-10T10:00:00Z", "começo"),
      asst(r, "2026-12-10T10:00:00Z", "msg-res-1", SONNET, u),
      user(r, "2026-12-10T18:00:00Z", "retomada horas depois"),
      asst(r, "2026-12-10T18:00:00Z", "msg-res-2", SONNET, u),
    ]);
    const s = ctx(p, "time-parent");
    claude(root, p, "time-parent", [
      user(s, "2026-12-08T12:00:00Z", "pai"),
      asst(s, "2026-12-08T12:00:00Z", "msg-tp-1", SONNET, u, [agentUse("toolu_time", "filho longo")]),
      asst(s, "2026-12-08T12:01:00Z", "msg-tp-2", SONNET, u),
    ]);
    const c = ctx(p, "time-parent", { agentId: "time-child" });
    subagent(root, p, "time-parent", "time-child", "toolu_time", [
      user(c, "2026-12-08T12:00:30Z", "filho"),
      asst(c, "2026-12-08T12:02:00Z", "msg-tc-1", SONNET, u),
      asst(c, "2026-12-08T12:10:00Z", "msg-tc-2", SONNET, u),
    ]);
  }

  // F-TREE: supervisor, 2 workers, 1 neto; w2 sem contagem
  {
    const p = "f-tree";
    const d = "2026-12-11T";
    const s = ctx(p, "tree-main");
    claude(root, p, "tree-main", [
      user(s, `${d}12:00:00Z`, "supervisione"),
      asst(s, `${d}12:00:50Z`, "msg-tree-1", "claude-opus-5", [1000, 1000, 0, 0, 0], [agentUse("toolu_w1", "w1"), agentUse("toolu_w2", "w2")]),
      user(s, `${d}12:30:00Z`, "fim"),
    ]);
    const w1 = ctx(p, "tree-main", { agentId: "tree-w1" });
    subagent(root, p, "tree-main", "tree-w1", "toolu_w1", [
      user(w1, `${d}12:01:00Z`, "w1"),
      asst(w1, `${d}12:01:50Z`, "msg-w1", SONNET, [1000, 1000, 0, 0, 0], [agentUse("toolu_neto", "neto")]),
      toolResult(w1, `${d}12:10:00Z`, "toolu_neto", "ok"),
    ]);
    const neto = ctx(p, "tree-main", { agentId: "tree-neto" });
    subagent(root, p, "tree-main", "tree-neto", "toolu_neto", [
      user(neto, `${d}12:02:00Z`, "neto"),
      asst(neto, `${d}12:03:00Z`, "msg-neto-1", HAIKU, [100000, 100, 0, 0, 0]), // faixa baixa
      asst(neto, `${d}12:08:00Z`, "msg-neto-2", HAIKU, [100001, 100, 0, 0, 0]), // faixa alta
    ], 2);
    const w2 = ctx(p, "tree-main", { agentId: "tree-w2" });
    subagent(root, p, "tree-main", "tree-w2", "toolu_w2", [
      user(w2, `${d}12:01:30Z`, "w2"),
      asst(w2, `${d}12:09:00Z`, "msg-w2", SONNET, { service_tier: "standard" }), // sem contagem
    ]);

    // F-ORCA: bot-a -> worker (worktree), bot-a -> bot-b (handoff), ciclo forjado x <-> y
    const botA = ctx("f-tree-bot-a", "tree-bot-a", { cwd: `${HOME}/.orca/bots/bot-a` });
    simple(root, "f-tree-bot-a", "tree-bot-a", `${d}12:35:00Z`, `${d}12:35:10Z`, SONNET, [10, 10, 0, 0, 0], botA);
    const botB = ctx("f-tree-bot-b", "tree-bot-b", { cwd: `${HOME}/.orca/bots/bot-b` });
    simple(root, "f-tree-bot-b", "tree-bot-b", `${d}12:36:00Z`, `${d}12:36:10Z`, SONNET, [20, 20, 0, 0, 0], botB, "From: ORCA_SESSION_ID:orca-sess-a\nrevise o resultado sintético");
    simple(root, "f-tree-worker", "tree-worker-wt", `${d}12:35:30Z`, `${d}12:35:50Z`, SONNET, [30, 30, 0, 0, 0]);
    simple(root, "f-tree-cycle-x", "tree-cycle-x", `${d}12:40:00Z`, `${d}12:40:10Z`, SONNET, [1, 1, 0, 0, 0]);
    simple(root, "f-tree-cycle-y", "tree-cycle-y", `${d}12:41:00Z`, `${d}12:41:10Z`, SONNET, [1, 1, 0, 0, 0]);
  }

  // F-CODEX (lado Claude)
  {
    const p = "f-codex";
    const c = ctx(p, "codex-caller");
    claude(root, p, "codex-caller", [
      user(c, `${day}17:40:00Z`, "peça um juiz"),
      asst(c, `${day}17:40:30Z`, "msg-codex-caller", SONNET, [100, 100, 0, 0, 0], [toolUse("toolu_cx", "Bash", { command: "codex exec 'julgue'" })]),
      toolResult(c, `${day}17:43:00Z`, "toolu_cx", "session id: codex-child\nveredito sintético"),
    ]);
    const e = ctx(p, "codex-exec", { branch: TASK });
    claude(root, p, "codex-exec", [
      user(e, `${day}18:00:00Z`, `execute ${TASK}`),
      asst(e, `${day}18:01:00Z`, "msg-codex-exec", SONNET, [100, 100, 0, 0, 0]),
      user(e, `${day}18:10:00Z`, "fim"),
    ]);
  }
}

// ---------- Codex ----------

interface Cx { input_tokens: number; cached_input_tokens?: number; cache_write_input_tokens: number; output_tokens: number; reasoning_output_tokens: number; total_tokens: number }

const cx = (input: number, cached: number, write: number, output: number, reasoning = 0, total = input + output): Cx => ({
  input_tokens: input,
  cached_input_tokens: cached,
  cache_write_input_tokens: write,
  output_tokens: output,
  reasoning_output_tokens: reasoning,
  total_tokens: total,
});

const addCx = (a: Cx, b: Cx): Cx =>
  cx(a.input_tokens + b.input_tokens, (a.cached_input_tokens ?? 0) + (b.cached_input_tokens ?? 0), a.cache_write_input_tokens + b.cache_write_input_tokens, a.output_tokens + b.output_tokens, a.reasoning_output_tokens + b.reasoning_output_tokens, a.total_tokens + b.total_tokens);

function rollout(root: string, sub: string, id: string, start: string, events: [string, string, Obj][], opts: { branch?: string; model?: string } = {}) {
  const sec = fakeSecrets();
  const model = opts.model ?? GPT;
  const rows: Obj[] = [
    {
      timestamp: iso(start),
      type: "session_meta",
      payload: {
        session_id: id,
        id,
        timestamp: iso(start),
        cwd: `${HOME}/f-codex`,
        originator: "codex_fake",
        cli_version: "0.0.0-fake",
        creator_user_id: sec.codexUserId,
        creator_account_id: sec.codexAccountId,
        base_instructions: { text: "instruções sintéticas" },
        git: { branch: opts.branch ?? "main", commit_hash: "0".repeat(40) },
      },
    },
    { timestamp: iso(start), type: "turn_context", payload: { turn_id: "t1", cwd: `${HOME}/f-codex`, model } },
    ...events.map(([ts, type, payload]) => ({ timestamp: iso(ts), type, payload })),
  ];
  write(join(root, "codex", sub, `rollout-${start.replace(/:/g, "-").replace("Z", "")}-${id}.jsonl`), jsonl(rows));
}

const record = (ts: string, session: string, id: string, u: Cx, cumulative = u, model = GPT): [string, string, Obj] => [
  ts,
  "token_usage_record",
  { session_id: session, thread_id: session, turn_id: "t1", response_id: id, model, usage: u, turn_token_usage: cumulative, thread_token_usage: cumulative },
];

const count = (ts: string, total: Cx | null, last: Cx | null = total, plan?: string): [string, string, Obj] => [
  ts,
  "event_msg",
  {
    type: "token_count",
    info: total && { total_token_usage: total, last_token_usage: last },
    rate_limits: plan ? { plan_type: plan } : {},
  },
];

function codexFixtures(root: string) {
  const d = "2026-12-12T";
  const s = "sessions/2026/12/12";
  const sec = fakeSecrets();

  // codex-main: 3 chamadas com acumulados, token_count duplicado, um registro repetido
  const [a, b, c] = [cx(1000, 400, 100, 50, 20), cx(2000, 1000, 200, 100, 30), cx(3000, 2500, 0, 200, 50)];
  const ab = addCx(a, b);
  const abc = addCx(ab, c);
  rollout(root, s, "codex-main", `${d}17:00:00Z`, [
    [`${d}17:00:01Z`, "response_item", { type: "message", role: "user", content: [{ type: "input_text", text: "pedido sintético ao codex" }] }],
    [`${d}17:00:02Z`, "response_item", { type: "reasoning", summary: [], encrypted_content: sec.encrypted }],
    [`${d}17:00:03Z`, "world_state", { full: true, state: { agents_md: { text: "mundo sintético" } } }],
    record(`${d}17:01:00Z`, "codex-main", "resp_1", a),
    count(`${d}17:01:00Z`, a, a, "plus"),
    count(`${d}17:01:01Z`, a, a, "plus"),
    record(`${d}17:02:00Z`, "codex-main", "resp_2", b, ab),
    record(`${d}17:02:00Z`, "codex-main", "resp_2", b, ab),
    count(`${d}17:02:00Z`, ab, b, "plus"),
    record(`${d}17:03:00Z`, "codex-main", "resp_3", c, abc),
    count(`${d}17:03:00Z`, abc, c, "plus"),
  ]);

  // codex-dup: response_id repetido (incompleto, depois corrigido, depois menor)
  const { cached_input_tokens: _gone, ...partial } = cx(1000, 400, 100, 50);
  rollout(root, s, "codex-dup", `${d}17:50:00Z`, [
    record(`${d}17:51:00Z`, "codex-dup", "resp_dup", partial),
    record(`${d}17:52:00Z`, "codex-dup", "resp_dup", cx(1000, 400, 100, 90)),
    record(`${d}17:53:00Z`, "codex-dup", "resp_dup", cx(1000, 400, 100, 50)),
  ]);

  // codex-edge: fronteira da faixa longa
  const low = cx(272000, 0, 0, 1000);
  const high = cx(272001, 0, 0, 1000);
  rollout(root, s, "codex-edge", `${d}17:10:00Z`, [
    record(`${d}17:11:00Z`, "codex-edge", "resp_low", low),
    record(`${d}17:12:00Z`, "codex-edge", "resp_high", high, addCx(low, high)),
  ]);

  // codex-bad: boa, total incoerente, campo ausente, input negativo, modelo sem preço
  const { cached_input_tokens: _omit, ...noCached } = cx(100, 0, 0, 10);
  rollout(root, s, "codex-bad", `${d}17:20:00Z`, [
    record(`${d}17:21:00Z`, "codex-bad", "resp_ok", cx(100, 0, 0, 10)),
    record(`${d}17:22:00Z`, "codex-bad", "resp_total", cx(500, 100, 0, 50, 0, 999)),
    record(`${d}17:23:00Z`, "codex-bad", "resp_absent", noCached),
    record(`${d}17:24:00Z`, "codex-bad", "resp_negative", cx(100, 200, 0, 10)),
    record(`${d}17:25:00Z`, "codex-bad", "resp_model", cx(10, 0, 0, 10), undefined, "gpt-fake-1"),
  ]);

  // codex-legacy: só token_count (fallback); acumulado repetido e info nulo
  const l1 = cx(1000, 0, 0, 100);
  const l2 = cx(2000, 1500, 0, 100);
  rollout(root, "archived_sessions", "codex-legacy", `${d}17:30:00Z`, [
    count(`${d}17:30:30Z`, null),
    count(`${d}17:31:00Z`, l1, l1),
    count(`${d}17:32:00Z`, l1, l1),
    count(`${d}17:33:00Z`, addCx(l1, l2), l2),
  ]);

  const one = cx(100, 0, 0, 100);
  rollout(root, s, "codex-child", `${d}17:41:00Z`, [record(`${d}17:42:00Z`, "codex-child", "resp_child", one)]);
  rollout(root, s, "codex-judge", `${d}18:05:00Z`, [record(`${d}18:06:00Z`, "codex-judge", "resp_judge", one)], { branch: TASK });
}

/** Gabarito do próprio Codex; codex-child diverge de propósito (250 contra 200 do rollout). */
function codexState(root: string) {
  const path = join(root, "codex-state", "state_5.sqlite");
  write(path, ""); // falha se já existir; o SQLite aceita arquivo vazio
  // o SQLite apagaria ou seguiria um journal/wal que já estivesse ali
  for (const s of ["-journal", "-wal"]) if (lstatSync(path + s, { throwIfNoEntry: false })) throw new Error(`${path + s} não é das fixtures`);
  const db = new DatabaseSync(path);
  db.exec("CREATE TABLE threads (id TEXT PRIMARY KEY, rollout_path TEXT NOT NULL, tokens_used INTEGER NOT NULL)");
  const insert = db.prepare("INSERT INTO threads VALUES (?, ?, ?)");
  const used: [string, number][] = [["codex-main", 6350], ["codex-edge", 546001], ["codex-bad", 130], ["codex-legacy", 3200], ["codex-child", 250], ["codex-judge", 200], ["codex-dup", 1090]];
  const files = ["sessions", "archived_sessions"].flatMap((sub) =>
    (readdirSync(join(root, "codex", sub), { recursive: true }) as string[]).map((f) => join(root, "codex", sub, f)));
  for (const [id, tokens] of used) insert.run(id, files.find((f) => f.endsWith(`-${id}.jsonl`))!, tokens);
  db.close();
}

// ---------- Fábrica ----------

function fabricaFixtures(root: string) {
  const f = (p: string, content: string) => write(join(root, "fabrica", p), content);
  const d = "2026-12-12T";
  f("factory/runs.jsonl", jsonl([
    { ts: `${d}18:10:00Z`, wo: "wo-fake-1", task_id: TASK, lane: "solo", executor: "claude", judge: "codex", state: "accepted", verify: "pass", accepted: true, passes: 1, wall_s: 600, tokens: null, human_interventions: 0, eval_score: "3/3", pr: null, notes: "juiz manteve: evidência sintética" },
  ]));
  f(`cvg/tasks/${TASK}.md`, `---\nid: ${TASK}\ntitle: "Tarefa sintética"\nstatus: done\nagent: claude\nsigned_off_by: dono-fake\nsigned_off_at: ${d}17:50:00Z\naccepted: true\naccepted_by: supervisor-fake\naccepted_at: ${d}18:11:00Z\nevidence_refs: [cvg/receipts/${TASK}.json]\n---\n\n# Tarefa sintética\n`);
  f("cvg/tasks/_state.yaml", `schema_version: 1\ntasks:\n  - path: cvg/tasks/${TASK}.md\n    status: done\n    effort: S\n`);
  f("cvg/tasks/_metrics.jsonl", jsonl([{ schema_version: 1, ts: `${d}18:10:00Z`, task: TASK, event: "accepted", author: "supervisor-fake", source: "gate", effort: "S", agent: "claude" }]));
  const receipt = { schema: "fake/v1", task_id: TASK, result: "pass", recorded_at: `${d}18:10:00Z`, evaluation: { gate: "eval_1", exit_code: 0 }, generated_by: "fixtures" };
  f(`cvg/receipts/${TASK}.json`, JSON.stringify(receipt, null, 2));
  f(`cvg/.taskspec/acceptance/${TASK}/att-fake-1.json`, JSON.stringify({ task_id: TASK, accepted: true, accepted_by: "supervisor-fake", accepted_at: `${d}18:11:00Z` }, null, 2));
  f("cvg/docs/lessons/2026-12-12-licao-fake.md", `# Lição sintética\n\nO que: validar antes. Por quê: o juiz refutou na primeira passada. Tarefa: ${TASK}.\n`);
  f("docs/adr/0001-decisao-fake.md", `# 0001. Decisão sintética\n\n**Status**: Aceito\n\n## Contexto\nContexto inventado.\n\n## Decisão\nUsar a opção A.\n\n## Consequências\nNenhuma real.\n`);
}

// ---------- Orca (estrutura real de `--json`, valores inventados) ----------

function orcaStub(root: string): string {
  const at = Date.parse("2026-12-11T12:40:00Z");
  const names = ["bot-a", "bot-b"];
  const bots = names.map((name) => ({ id: `id-${name}`, name, agent: "claude", paused: false, linked: [], specialty: "sintético", chats: { count: 1, home: true } }));
  // o id do chat é o id de sessão do Orca: não é o nome do transcript e não há cwd
  const orcaId: Obj = { "bot-a": "orca-sess-a", "bot-b": "orca-sess-b" };
  const chats: Obj = Object.fromEntries(names.map((n) => [n, [{ id: orcaId[n], title: `chat sintético ${n}`, lastActivityAt: at, lastAsked: "pergunta sintética", lastSaid: "resposta sintética", home: true }]]));

  // bot↔execução: cwd do transcript = path; bot→worker: parentWorktreeId
  const id = (path: string) => `repo-fake::${path}`;
  const wt = (path: string, parent: string | null, children: string[] = [], bot?: string) => ({
    worktreeId: bot ? `folder-fake-${bot}` : id(path),
    workspaceKind: bot ? "folder-workspace" : "git",
    path,
    ...(bot ? { bot } : {}),
    parentWorktreeId: parent,
    childWorktreeIds: children,
    displayName: bot ?? path.split("/").pop(),
    agents: bot ? [{ orcaSessionId: orcaId[bot], state: "done", agentType: "claude" }] : [],
  });
  const x = `${HOME}/f-tree-cycle-x`;
  const y = `${HOME}/f-tree-cycle-y`;
  const worker = `${HOME}/f-tree-worker`;
  const worktrees = [
    wt(`${HOME}/.orca/bots/bot-a`, null, [id(worker)], "bot-a"),
    wt(`${HOME}/.orca/bots/bot-b`, null, [], "bot-b"),
    wt(worker, "folder-fake-bot-a"),
    wt(x, id(y), [id(y)]), // ciclo forjado
    wt(y, id(x), [id(x)]),
  ];
  const path = join(root, "bin", "orca");
  write(path, `#!/usr/bin/env node
// stub sintético: ORCA_STUB_FAIL=1 simula falha; cada chamada vai para orca.log
const fs = process.getBuiltinModule("node:fs");
const args = process.argv.slice(2);
fs.appendFileSync(process.argv[1] + ".log", JSON.stringify(args) + "\\n");
const out = (result) => process.stdout.write(JSON.stringify({ id: "fake", ok: true, result, _meta: { runtimeId: "fake" } }) + "\\n");
const cmd = args.join(" ");
const chats = ${JSON.stringify(chats)};
if (process.env.ORCA_STUB_FAIL === "1") { process.stderr.write("orca indisponivel (stub)\\n"); process.exitCode = 1; }
else if (cmd === "bot list --json") out({ bots: ${JSON.stringify(bots)}, unreachable: [] });
else if (args.length === 5 && args[0] === "bot" && args[1] === "chats" && args[2] === "--bot" && chats[args[3]] && args[4] === "--json") out({ bot: args[3], chats: chats[args[3]] });
else if (cmd === "worktree ps --json") out({ worktrees: ${JSON.stringify(worktrees)}, totalCount: ${worktrees.length}, truncated: false });
else { process.stderr.write("comando nao suportado\\n"); process.exitCode = 2; }
`);
  chmodSync(path, 0o755);
  write(`${path}.log`, ""); // criado por nós: só assim pode ir ao manifesto e ser apagado
  return path;
}

// ---------- entrada ----------

function writeConfig(root: string, orcaBin: string | null): string {
  const configPath = join(root, "observatory.json");
  write(configPath, JSON.stringify({
    port: 4317,
    claude_projects: join(root, "claude"),
    codex_roots: [join(root, "codex", "sessions"), join(root, "codex", "archived_sessions")],
    factory_repos: [join(root, "fabrica")],
    orca_bin: orcaBin,
    orca_dados: null, // os testes não olham o Orca de verdade
    nascimentos: null,
    default_project_filter: ["*"],
    timezone: "America/Sao_Paulo",
    max_body_bytes: 32768,
    billing_override: { "f-bill-api": "api" },
  }, null, 2));
  return configPath;
}

export function makeFixtures(dir: string): { configPath: string; dir: string } {
  const root = resolve(dir);
  claim(root);
  try {
    claudeFixtures(root);
    codexFixtures(root);
    codexState(root);
    fabricaFixtures(root);
    return { configPath: writeConfig(root, orcaStub(root)), dir: root };
  } finally {
    saveManifest();
  }
}

/** F-BIG: acrescenta n chamadas em 7 meses (projeto f-big), com seed fixa. Devolve as somas só do F-BIG. */
export function makeBig(dir: string, n = 100_000) {
  const root = resolve(dir);
  claim(root, (rel) => rel.startsWith(join("claude", "f-big") + sep));
  let seed = 42;
  const rand = (max: number) => (seed = (seed * 48271) % 2147483647) % max;
  const start = Date.parse("2026-05-13T12:00:00Z");
  const span = Date.parse("2026-12-12T12:00:00Z") - start;
  const totals = { calls: n, input: 0, output: 0, cacheWriteShort: 0, cacheWriteLong: 0, cacheRead: 0, nanoUsd: 0 };
  const perSession = 500;
  for (let first = 0; first < n; first += perSession) {
    const id = `big-${first / perSession}`;
    const c = ctx("f-big", id);
    const rows: Obj[] = [];
    for (let i = first; i < Math.min(n, first + perSession); i++) {
      const u: Use = [rand(1000), rand(2000), rand(500), rand(500), rand(20000)];
      totals.input += u[0];
      totals.output += u[1];
      totals.cacheWriteShort += u[2];
      totals.cacheWriteLong += u[3];
      totals.cacheRead += u[4];
      totals.nanoUsd += u[0] * 2000 + u[1] * 10000 + u[2] * 2500 + u[3] * 4000 + u[4] * 100; // sonnet-5-5
      const ts = new Date(start + Math.floor((span * i) / n)).toISOString();
      rows.push(asst(c, ts, `msg-big-${i}`, SONNET, u));
    }
    claude(root, "f-big", id, rows);
  }
  const configPath = join(root, "observatory.json");
  if (!existsSync(configPath)) writeConfig(root, null); // usado sozinho, sem os cenários
  saveManifest();
  return { configPath, dir: root, totals };
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [dir, flag, count] = process.argv.slice(2);
  const n = count === undefined ? 100_000 : Number(count);
  if (!dir || (flag !== undefined && flag !== "--big") || !Number.isInteger(n) || n < 1) {
    process.stderr.write("uso: node tests/fixtures/make.ts <dir> [--big [n]]\n");
    process.exit(1);
  }
  const { configPath } = makeFixtures(dir);
  if (flag) makeBig(dir, n);
  process.stdout.write(configPath + "\n");
}
