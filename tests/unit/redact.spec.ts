import { describe, expect, test } from "vitest";
import { redact, truncate } from "../../src/server/redact";
import { fakeSecrets, notSecrets } from "../fixtures/make";
import { dbBytes, fixtures, ingest } from "./helpers";

describe("redação", () => {
  test("E-SEC-1 cada padrão de segredo é removido e os controles ficam intactos", () => {
    const s = fakeSecrets();
    const j = (...p: string[]) => p.join("");
    const cases: Record<string, [string, string]> = {
      openai: [`chave ${s.openai} fim`, s.openai],
      anthropic: [`chave ${s.anthropic} fim`, s.anthropic],
      supabase: [`supabase ${s.supabase}`, s.supabase],
      github: [`github ${s.github}`, s.github],
      githubPat: [`github ${s.githubPat}`, s.githubPat],
      aws: [`aws ${s.aws}`, s.aws],
      google: [`google ${s.google}`, s.google],
      jwt: [`jwt ${s.jwt}`, s.jwt],
      bearer: [`Authorization: ${j("Bea", "rer ")}${s.bearer}`, s.bearer],
      pem: [s.pem, s.pem.split("\n")[1]],
      url: [j("postgres://app:", s.urlPassword, "@db.invalid:5432/x"), s.urlPassword],
      apiKey: [j("MY_API", "_KEY=", s.apiKeyVar), s.apiKeyVar],
      token: [j("BOT", "_TOKEN=", s.tokenVar), s.tokenVar],
      secret: [j("APP", "_SECRET=", s.secretVar), s.secretVar],
      password: [j("PASS", "WORD=", s.passwordVar), s.passwordVar],
      telegram: [`telegram ${s.telegram}`, s.telegram],
      cpf: [`cpf ${s.cpf}`, s.cpf],
      card: [`cartão ${s.card}`, s.card],
    };
    for (const [name, [text, secret]] of Object.entries(cases)) {
      const out = redact(text);
      expect(out, name).not.toContain(secret);
      expect(out, name).toContain("[REDIGIDO:");
    }
    const all = redact(Object.values(cases).map(([t]) => t).join("\n"));
    for (const [name, [, secret]] of Object.entries(cases)) expect(all, name).not.toContain(secret);
    // 16 dígitos que não passam no Luhn não são cartão
    for (const c of [...notSecrets, "1234567890123456"]) expect(redact(`valor ${c} fim`)).toBe(`valor ${c} fim`);
  });

  test("E-ALLOW campo não listado e imagem em base64 não são gravados", async () => {
    const { db, dbPath } = await ingest(fixtures().configPath);
    const bytes = dbBytes(dbPath);
    expect(bytes).toContain("resultado:"); // o registro em si entrou
    expect(bytes).not.toContain("FAKE-campo-nao-listado");
    expect(bytes).not.toContain("mundo sintético"); // world_state do Codex é ignorado (allowlist)
    expect(bytes).not.toContain(Buffer.from("FAKEIMAGEM").toString("base64"));
    db.close();
  });

  test("corpo longo é truncado no limite de bytes", () => {
    const big = truncate("á".repeat(1000), 101);
    expect(big.truncated).toBe(true);
    expect(Buffer.byteLength(big.body.replace(/�/g, ""))).toBeLessThanOrEqual(101);
    expect(truncate("curto", 101)).toEqual({ body: "curto", truncated: false });
  });
});
