// Gate do supervisor: config/prices.json bate com as tabelas do DESIGN.
import { readFileSync } from "node:fs"
const { rows, multipliers } = JSON.parse(readFileSync("config/prices.json", "utf8"))
// provider, model, tier, min, input, write_short, write_long, read, output
const want = [
  ["anthropic","claude-opus-5-5","standard",0,4,5,8,0.2,20],
  ["anthropic","claude-opus-5-6","standard",0,4,5,8,0.2,20],
  ["anthropic","claude-sonnet-5-6","standard",0,2,2.5,4,0.1,10],
  ["anthropic","claude-opus-5","standard",0,5,6.25,10,0.5,25],
  ["anthropic","claude-sonnet-5-5","standard",0,2,2.5,4,0.1,10],
  ["anthropic","claude-haiku-5-5","standard",0,0.1,0.125,0.2,0.01,0.5],
  ["anthropic","claude-haiku-5-5","standard",100001,0.5,0.625,1,0.05,2.5],
  ["openai","gpt-6.3-astra","standard",0,8,10,20,0.4,40],
  ["openai","gpt-6.3-astra","standard",272001,16,20,40,0.8,60],
]
const errors = []
for (const [provider, model, tier, min, ...v] of want) {
  const r = rows.find((x) => x.provider === provider && x.model === model && x.tier === tier && x.min_prompt_tokens === min)
  if (!r) { errors.push(`falta ${model} ${min}`); continue }
  const got = [r.input, r.cache_write_short, r.cache_write_long, r.cache_read, r.output]
  if (JSON.stringify(got) !== JSON.stringify(v)) errors.push(`${model} ${min}: ${got} != ${v}`)
}
for (const r of rows) if (!r.source_url?.startsWith("https://") || !r.checked_at || !r.valid_from) errors.push(`sem procedência: ${r.model}`)
if (!multipliers.some((m) => m.provider === "anthropic" && m.key === "geo_us" && m.value === 1.1)) errors.push("falta geo_us 1.1")
if (errors.length) { console.error(errors.join("\n")); process.exit(1) }
console.log("prices OK")
