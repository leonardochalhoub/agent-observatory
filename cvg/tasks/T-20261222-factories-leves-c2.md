---
id: T-20261222-factories-leves-c2
title: "Deixar os cartões das Factories leves, com o exemplo de execução em destaque"
titulo: "Cartões das Factories mais leves e claros"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/Factories.tsx
  - src/components/factories.css
  - src/components/format.ts
  - src/lib/factories.ts
  - src/i18n/principal.json
creates_paths: []
source_note: "tarefa 324, Revisão 1, itens 2 e 4; desenho do Designer"
created: 2026-12-25T23:30:00Z
tags: []
owner: (none)
priority: P1
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
signed_off: true
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off_by: supervisor:Marta
signed_off_at: 2026-12-26T00:13:38Z
signed_off_sig: hmac-sha256-v3:705d1b9b:6d452055b36db80cd3b58b9279417870158889b8f8316405586f25f2756b39a5
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T01:09:10Z
accepted_tier: 1
accepted_attempt_id: 99823e0b-3346-4939-ba38-5414eff4afb5
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:6d452055b36db80cd3b58b9279417870158889b8f8316405586f25f2756b39a5
acceptance_record_digest: sha256:ab7eb014041b17b89f70045c5a3f6a0b32280c210bc7a1b3249b2f4cdc083a53
---

# Cartões das Factories mais leves e claros

Papel: worker Nina | especialista-telas.

## Pedido do dono
- "Hoje estão totalmente com a cor da tarefa, e está feio. Deixar a tarefa com o exemplo de execução com aquela borda brilhante em volta."
- "um tempo diferente em cada uma"
- "Trocar seis factories por N factories"
- "para ficar mais dinâmico"
- "os cards das factories, que inclusive estão feios"
- "deixar mais leve, transparente e bonito"

## Context
Tela `/factories` (`ListaDeFactories`). Causas: `.factory-cartao` é um bloco preenchido (`--color-subtle`) com barra de 4 px na cor do estado; `.factory-resumo` usa `nowrap` com reticências; "Sem factory" entra na mesma grade e na contagem (`todas.length`); os vazios vêm de `.factory-cartao .factory-agora { min-height: 36px }` e da grade que estica todos até o mais alto. "Exemplo de execução" (definição do Designer) é a linha do que está em andamento dentro do cartão. A página `/factories/[id]` não muda.

## Behavior
- **B-1** — GIVEN qualquer cartão THEN é transparente (tinta a 3%), com borda de 1 px igual nos quatro lados, sem barra de cor [pedido: "totalmente com a cor da tarefa, e está feio"]
- **B-2** — GIVEN uma factory trabalhando ou esperando o dono THEN o que acontece agora vai num bloco `.fac-exec` com borda e brilho na cor do estado; parada ou sem registro não tem o bloco [pedido: "o exemplo de execução com aquela borda brilhante em volta"]
- **B-3** — GIVEN duas ou mais trabalhando THEN cada brilho tem uma duração própria, de 5 a 9 s, estável pelo id [pedido: "um tempo diferente em cada uma"]
- **B-4** — GIVEN movimento reduzido ou o painel pausado THEN nada anima e o brilho fica em 0,7 [pedido: "para ficar mais dinâmico"]
- **B-5** — GIVEN n factories declaradas THEN o topo diz "{t} de {n} factory/factories", sem contar "Sem factory", nos três idiomas [pedido: "Trocar seis factories por N factories"]
- **B-6** — GIVEN "Sem factory" THEN sai da grade e vira o rodapé "Fora de factories", sem cartão nem cor, com custo, números e atalhos; as somas do topo continuam a contá-la [pedido: "mais leve, transparente e bonito"]
- **B-7** — GIVEN uma descrição longa THEN aparece até 3 linhas, sem reticências, com o botão "Mostrar tudo" / "Mostrar menos" (`aria-expanded`); se cabe, não há botão [pedido: "mais leve, transparente e bonito"]
- **B-8** — GIVEN a grade THEN cada cartão tem a altura do que tem dentro, o parado mostra "Última atividade em dd/mm/aaaa hh:mm", só o nome e os links abrem algo, e nada rola para o lado [pedido: "os cards das factories, que inclusive estão feios"]

## Contrato

### Dados e DOM
- `src/lib/factories.ts`: `temposDoBrilho(ids: string[]): Record<string, number>` (segundos). Ordena os ids, parte de um hash do id num dos 41 passos de 0,1 s entre 5,0 e 9,0 e avança até um passo livre. Puro, igual em qualquer ordem de entrada. Chamado com os ids de `data.factories`.
- `src/components/format.ts`: data com ano e sem segundos ("dd/mm/aaaa hh:mm"), no fuso e no idioma de `dataCurta`; usada só no cartão. A página da factory segue com `dataCurta`.
- Grade (`ul data-testid="factory-lista"`): só `data.factories`.
- `.fac-exec`: o próprio elemento `data-testid="factory-agora"`, com `data-estado="andamento"` (estado `trabalhando`) ou `"esperando"` (`esperando-voce`); ícone `aria-hidden` (● ou ◐), rótulo "Em andamento" ou "Esperando você" e a frase de hoje com o link da tarefa. Só o de andamento anima, com `--brilho-t: <s>s` no `style`.
- Descrição: `data-testid="factory-resumo"`; o botão é irmão dela e só existe quando o texto passa de 3 linhas.
- Rodapé: `data-testid="factory-fora"`, depois da grade: "Fora de factories: " + `factory-link` "Sem factory" para `/factories/sem-factory`, `factory-custo`, `dl.factory-numeros` e `factory-atalhos`. Sem selo de estado.
- Topo: `<dd>` = "{t} de {n} factory" (n = 1) ou "factories".
- O nome é o único link para a factory (sai o `::after` que cobre o cartão).

- A 390 px e com 1.234 concluídas, nada passa da caixa dos números (`.factory-numeros`: `scrollWidth <= clientWidth`): as colunas encolhem pelos rótulos, que quebram, e nunca abaixo do maior número (tirar o `min-width: 0` que deixa a coluna do número transbordar).

### Textos (`src/i18n/principal.json`)
| Português | Espanhol | Inglês |
|---|---|---|
| factory | factory | factory |
| factories | factories | factories |
| Mostrar tudo | Mostrar todo | Show all |
| Fora de factories | Fuera de factories | Outside factories |

"Mostrar menos", "Em andamento" e "Esperando você" já existem.

### Desenho (Designer)
- Grade: `repeat(auto-fill, minmax(min(100%, 340px), 1fr))`, `align-items: start`.
- Cartão: fundo `color-mix(in srgb, var(--color-ink) 3%, transparent)`, borda 1 px `color-mix(in srgb, var(--color-ink) 14%, transparent)`, raio 14, padding 20, gap 14.
- Nome 600/16; selo 500/12 com ●/○; descrição 400/14 `--color-muted`; rótulos 400/12 muted; números 600/20 (linha 26) tabular, em 3 colunas na mesma linha, também a 390; custo, agentes e tokens numa linha muted. Texto muted com 4,5:1.
- Links: altura mínima 24; abaixo de 1200 px, 44. Atalhos seguem com 32 a partir de 1200.
- `.fac-exec`: borda 1,5 px `color-mix(in srgb, var(--run-t) 75%, transparent)`; `::after` com `box-shadow: 0 0 14px 1px` de `--run-t` a 55%; só `opacity` de .35 a 1 anima. Esperando: o mesmo com `--espera-t`, parado.
- Parar: `@media (prefers-reduced-motion: reduce)` e `:root[data-pausado]` (é o que "Pausar movimento" e a pílula põem): `.fac-exec::after { animation: none; opacity: .7 }`.
- Claro: os `-t` já são escuros. Brilho menor: `box-shadow: 0 0 10px 0` a 35% em `[data-theme]` claro (siga o seletor de tema que o projeto já usa).
- Rodapé: margem 8px acima, sem cartão nem borda, texto 13px `--color-muted`, partes separadas por " · ", custo em 500.
- Botão "Mostrar tudo": sem fundo nem borda, 12px 500 na cor dos links, altura mínima 24 (44 abaixo de 1200px), `:focus-visible` como o dos links.

## Ciclo anterior

- causa: teste antigo FT-2 AL-1 FPE-1 desatualizado, AV vermelhos na base e coluna de número transbordando a 390 px
- correcao: testes corrigidos, AV fora do eval e regra das colunas no contrato
- skill: rodar os testes antigos da tela na base antes de assinar

## Goal
A aba Factories fica leve: cartões sem preenchimento, o exemplo de execução com borda que pulsa em tempos diferentes, o número certo de factories e "Sem factory" fora da grade.

## Bordas
- entrada: 1, 6 e 7 factories (eval_1, CL-1); 0 factories mantém o aviso de hoje e o rodapé (eval_2, FT-8)
- legado: a página `/factories/[id]` não muda (eval_2, FT-6, FT-7)
- colisao: 41 ids sem repetir duração (eval_1, CL-2)
- tempo: 15:30Z aparece 12:30 de São Paulo, com o ano (eval_1, CL-3)
- falha: carregando e erro seguem como hoje (eval_2, FT-8)
- real: n/a — sem serviço externo; a tela com dado real é olhada na prévia

## Success Criteria

```bash
# eval_1: tipos, regra pura, DOM sem navegador e tabelas de idioma; até 2 min
eval_1() {
  set -o pipefail
  timeout 90 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 90 npx vitest run tests/unit/factories-cartoes-leves.spec.ts tests/unit/factories-selos.spec.ts tests/unit/factories-periodo.spec.ts tests/unit/factories-tela.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts 2>&1 | tail -40
}

# eval_2: a tela; o build vem antes e fora da trava; a trava só em volta do playwright
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return 1
  export PATH="$HOME/.local/state/obs-f18a/bin:$PATH"
  flock /tmp/agent-observatory-e2e.lock npx playwright test --grep-invert 'AV-2 |AV-4 |AV-5 |AV-8 ' tests/e2e/factories-cartoes-leves.spec.ts tests/e2e/factories.spec.ts tests/e2e/atalhos.spec.ts tests/e2e/factories-periodo.spec.ts tests/e2e/factories-idioma.spec.ts tests/e2e/periodo-factories.spec.ts tests/e2e/factories-e-numeros.spec.ts tests/e2e/ao-vivo-base.spec.ts 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, tempos do brilho, contagem de factories em três idiomas e CSS de movimento"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-4, B-5, B-6]
    terminal: true
    expected_duration_sec: 90
  - id: eval_2
    description: "cartão transparente, brilho, pausa, descrição, rodapé, larguras e testes antigos da aba"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 30
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_1 && eval_2
```

## Rollback Plan

Reverter o merge da folha; não há dado nem esquema.

## Papéis
- supervisor: Marta | agentspec:architect:genai-architect
- worker: Nina | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- cor fixa em `.tsx`; reticências ou `line-clamp`; animar outra coisa que não `opacity`
- esconder "Sem factory" ou tirá-la das somas
- editar teste para passar

## Do-Not-Touch
- `cvg/`
- `src/server/`
- `src/app/`
- `src/components/data.ts`
- `config/`

## Open Questions
(none)
