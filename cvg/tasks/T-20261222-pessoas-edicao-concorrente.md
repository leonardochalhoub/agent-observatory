---
id: T-20261222-pessoas-edicao-concorrente
title: "Preserva a edição mais recente de Pessoas"
titulo: "Recusa a edição obsoleta sem perder o rascunho"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/app/api/agile/pessoas/route.ts
  - src/components/Pessoas.tsx
creates_paths: []
source_note: "F18a pessoas-edicao-concorrente"
created: 2026-12-26T21:55:12Z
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
accepted: false
accepted_by: (none)
accepted_at: (none)
evidence_refs: []

tests:
  paths:
    - tests/unit/pessoas-e-subtarefas.spec.ts
    - tests/e2e/pessoas-tela.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker Ana | especialista-dados-ts.

## Pedido

Impedir que uma edição aberta antes de outra gravação sobrescreva o cadastro mais recente.

## Contexto

A ação mudar envia todos os campos, mesmo os que ficaram sem edição. A rota relê o cadastro e hoje substitui esses campos sem comparar com os valores da abertura. O teste de unidade usa dois envios com a mesma cópia inicial em um cadastro fictício.

## Comportamento

- **B-1** — Ao abrir a edição, a tela guarda nome, papel e contato daquele cadastro. Envia os três no campo esperado do POST mudar. [pedido: "os defeitos confirmados foram corrigidos"]
- **B-2** — A rota valida esperado quando fornecido e compara com a pessoa relida antes de gravar, sem await entre leitura, comparação e gravação. Em conflito, devolve 409 com motivo conflito-edicao, sem mudar bytes nem publicar aviso. [pedido: "os defeitos confirmados foram corrigidos"]
- **B-3** — Em conflito, o diálogo fica aberto com os campos digitados e o aviso de falha já traduzido. Uma edição com esperado atual e clientes antigos sem esse campo continuam aceitos. [pedido: "os defeitos confirmados foram corrigidos"]

## Bordas

1. Entrada: esperado inválido recebe 400 pelo mesmo validador dos três campos.
2. Legado: POST mudar sem esperado mantém o contrato atual. Consulte B-2 da unidade antiga.
3. Colisão: dois envios com esperado idêntico gravam somente a primeira edição quando ela altera os valores.
4. Limite: nome, papel e contato seguem os limites já aplicados. O formato do arquivo não muda.
5. Falha: após 409 o formulário mantém os três campos e o aviso acessível.
6. Cenário real: PT-1 mantém criação e edição. PT-CONFLITO usa somente o cadastro fictício.

## Avaliações

```bash
eval_1() {
  set -o pipefail
  npx vitest run tests/unit/pessoas-e-subtarefas.spec.ts --maxWorkers=2 2>&1 | tail -40
}
eval_2() {
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/pessoas-tela.spec.ts -g 'PT-1 |PT-CONFLITO' --workers=1 2>&1 | tail -40
}
```

## Do-Not-Touch

Preserve as operações de criação e apagar, o formato do cadastro e os registros do usuário.

## Papéis
- supervisor: Amélia | agentspec:architect:genai-architect
- worker: Ana | especialista-dados-ts
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar qualquer teste existente ou os dois testes da folha
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, os testes

## Open Questions
(none)
