// Gate do supervisor: todo eval do plano aparece no título de um teste.
import { readFileSync, readdirSync, statSync } from "node:fs"
const SERVER = "ING-1 ING-2 ING-3 ING-4 HIST TOK PRICE-1 PRICE-2 PRICE-3 PRICE-4 BILL RO SEC-1 SEC-2 ALLOW CSP NOHTML BIND HOST PATH ORCA FAB ADAPT DOC TIME REL MODEL DEC SAME ORACLE COSTSTATE MUT CX-TOK CX-CUM CX-PRICE CX-BAD CX-SEC CX-REL CX-ORACLE FIN-PER FIN-SUM FIN-PERF".split(" ")
const E2E = "BILL LABEL ARCH HISTUI LIVE SEC-3 XSS NET PT TEMA UI TIME PROV NODATA CARD-1 CARD-2 CARD-3 CARD-4 FIN-UI".split(" ")
const group = process.argv[2]
const dirs = group === "e2e" ? ["tests/e2e"] : ["tests/unit", "tests/integration"]
const walk = (d) => readdirSync(d).flatMap((f) => (statSync(`${d}/${f}`).isDirectory() ? walk(`${d}/${f}`) : [`${d}/${f}`]))
const titles = dirs.flatMap(walk).filter((f) => f.endsWith(".ts")).flatMap((f) =>
  [...readFileSync(f, "utf8").matchAll(/\b(?:test|it)(?:\.\w+)*\(\s*([`"'])((?:(?!\1).)*)\1/g)].map((m) => m[2]))
const missing = (group === "e2e" ? E2E : SERVER).filter((id) => !titles.some((t) => new RegExp(`E-${id}(?![\\w-])`).test(t)))
const skipped = dirs.flatMap(walk).filter((f) => /\.(skip|todo|fixme|only)\(/.test(readFileSync(f, "utf8")))
if (missing.length || skipped.length) { console.error("faltam:", missing.join(" "), "| com skip/todo/only:", skipped.join(" ")); process.exit(1) }
console.log(`cobertura OK: ${titles.length} testes`)
