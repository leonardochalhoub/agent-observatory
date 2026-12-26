---
id: T-20261222-convite-em-arquivo-c2
title: "baixar o convite de um ritual como arquivo de agenda"
titulo: "Baixar o convite de um ritual num arquivo de agenda"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: especialista-telas
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - tests/unit/convite.spec.ts
  - tests/e2e/convite.spec.ts
  - src/components/RitualGaveta.tsx
  - src/components/AgendaDaSprint.tsx
  - src/i18n/agile.json
creates_paths:
  - src/lib/convite.ts
source_note: "Tarefa 335, folha 3 (R-6, A-4, R-7)"
created: 2026-12-26T05:52:23Z
tags: []
owner: (none)
priority: P2
severity: feature
due_date: (none)
precondition: (none)
blocked_reason: (none)
security_class: (none)
source_action_item: (none)
tracker_ref: (none)
execution_backend: any
signed_off: true
signed_off_by: dono:item-335:e4809
signed_off_at: 2026-12-26T06:25:39Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T06:57:26Z
evidence_refs: []

tests:
  paths:
    - tests/unit/convite.spec.ts
    - tests/e2e/convite.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:dbfb9d81465cb0aa667c9d8e39049142d9aadc34c69e42e1a004ef37a48c5205
accepted_tier: 1
accepted_attempt_id: 08bae8b2-9238-426a-9e4e-64b6490832d7
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:dbfb9d81465cb0aa667c9d8e39049142d9aadc34c69e42e1a004ef37a48c5205
acceptance_record_digest: sha256:79266d8c3de7c2747259e78e9c92ce1139f16250ed8d2256b20c9625d5730bc6
---

Papel: worker Caio | especialista-telas.

# Baixar o convite de um ritual num arquivo de agenda

## Pedido do dono

> "Convite para um ritual da agenda, num arquivo que você mesmo manda."

> "O painel **NÃO DEVE** enviar nada."

> "O arquivo do convite abre num programa de agenda com o dia, a hora e a pauta certos, e nenhum pedido sai para a internet."

> "nos três idiomas, nos dois temas e a 1272 × 649, 984 e 390 px"

## Behavior

- **B-1** — GIVEN um ritual (título, dia, início, duração, pauta) WHEN `montaConvite` monta o texto THEN sai um `VCALENDAR` 2.0 com um `VTIMEZONE` de `America/Sao_Paulo` (sempre -03:00) e um `VEVENT` com `UID`, `DTSTAMP` em UTC, `DTSTART` e `DTEND` com `TZID`, `SUMMARY` e `DESCRIPTION`, linhas em CRLF, sem `METHOD`, `ORGANIZER`, `ATTENDEE` nem contato (C-1, C-4). [pedido: "com o dia, a hora e a pauta certos"]
- **B-2** — GIVEN título ou pauta com barra invertida, `;`, `,`, quebra de linha ou caractere de controle WHEN o texto é montado THEN barra, `;` e `,` saem escapados, toda quebra vira `\n` e os controles (menos tab) saem (C-2). [pedido: "abre num programa de agenda"]
- **B-3** — GIVEN uma pauta longa com acento e emoji WHEN o texto é montado THEN nenhuma linha passa de 75 octetos em UTF-8, a continuação começa por espaço e nenhum caractere é partido (C-3). [pedido: "abre num programa de agenda"]
- **B-4** — GIVEN a gaveta de um ritual aberta WHEN se clica em Baixar convite THEN o navegador baixa `<tipo em minúsculas>-<dia>.ics`, a gaveta segue aberta e nada é gravado (C-5, CV-1). [pedido: "num arquivo que você mesmo manda"]
- **B-5** — GIVEN o mesmo clique WHEN o arquivo é gerado THEN nenhum pedido vai para outra origem e nenhum pedido de escrita sai da página (CV-1). [pedido: "nenhum pedido sai para a internet"]
- **B-6** — GIVEN campos mudados na gaveta e não salvos WHEN se baixa THEN o arquivo leva o que está na tela; título vazio vale o nome do tipo; o `UID` é o mesmo para o mesmo cartão e muda de um cartão para outro (CV-2). [pedido: "a hora e a pauta certos"]
- **B-7** — GIVEN inglês ou espanhol, claro ou escuro, em 390, 984 ou 1272 de largura WHEN a gaveta abre THEN o botão está traduzido, cabe na janela sem rolagem lateral e o arquivo sai com o título no idioma (CV-3). [pedido: "nos três idiomas, nos dois temas"]

## Context

- A gaveta é `src/components/RitualGaveta.tsx`; os campos são refs não controlados, e `salvar` já mostra como lê-los. O botão fica em `.agenda-acoes`, `type="button"`; o estilo atual serve.
- `src/lib/convite.ts` é puro (sem DOM, sem relógio, sem idioma):
  - `montaConvite(d: { uid: string; titulo: string; dia: string; inicio: number; duracao: number; pauta: string; agora: Date }): string` (`dia` AAAA-MM-DD; `inicio` e `duracao` em minutos; texto termina em CRLF).
  - `nomeDoConvite(tipo: Tipo, dia: string): string`.
  - A ordem das linhas e o `PRODID` são os do caso C-1.
- `VTIMEZONE` fixo: um bloco `STANDARD` de `19700101T000000`, `-0300` para `-0300` (o Brasil não tem horário de verão desde 2019; `instanteDe` em `src/lib/rituais.ts` já assume isso).
- `UID`: `<chave com @ trocado por ->.<primeiro dia útil da sprint>.<factory>@agent-observatory`. A gaveta ganha a prop `factory` (`estado.factory`, passada por `AgendaDaSprint.tsx`).
- `titulo` é o do campo (aparado; vazio vale `t(NOME[tipo])`); `pauta` é a do campo, que já traz o modelo do tipo.
- Baixar: `Blob` `text/calendar;charset=utf-8`, `URL.createObjectURL`, `<a download>` e `revokeObjectURL`, como em `src/components/tokenomics/apresentacao.tsx`.
- Texto novo em `src/i18n/agile.json`: `"Baixar convite": ["Descargar invitación", "Download invite"]`.

## Ciclo anterior

- causa: o eval_2 incluía o ED-7, que já falha na base (3 px a 390)
- correcao: eval_2 sem o ED-7; o conserto dos 3 px vai na folha da tela
- skill: skills/factory-licoes

## Goal

Na gaveta de um ritual, um botão baixa um `.ics` com título, dia, hora e pauta, montado no navegador, sem enviar nada.

## Bordas

- entrada: título vazio ou só espaços vale o nome do tipo (tests/e2e/convite.spec.ts, CV-2); `;`, `,`, barra, quebra e controle no texto saem escapados ou removidos (eval_1)
- legado: n/a — nenhum dado gravado muda nem é lido de outro jeito
- colisao: cartões diferentes têm `UID` diferente e o mesmo cartão repete o seu (tests/e2e/convite.spec.ts, CV-2)
- tempo: horário de São Paulo com `TZID`, `DTSTAMP` em UTC, seja qual for o fuso do computador (eval_1)
- falha: n/a — sem pedido ao servidor; baixar não grava
- real: n/a — abrir num programa de agenda de verdade não é conferido por teste; o teste confere a forma da RFC 5545

## Vermelho na base

- `tests/unit/convite.spec.ts`: `src/lib/convite.ts` não existe.
- `tests/e2e/convite.spec.ts`: a gaveta não tem o botão Baixar convite.

## Rótulos

- Baixar convite

## Success Criteria

```bash
# eval_1: tipos e unidade (convite e varreduras do repositório)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  timeout 120 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 npx vitest run tests/unit/convite.spec.ts tests/unit/static.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-cobertura.spec.ts --maxWorkers=2 2>&1 | tail -40
}

# eval_2: a gaveta no navegador (convite e edição da agenda); build antes e fora da trava
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  set -o pipefail
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  test -f tests/e2e/convite.spec.ts || return 1
  npm run build 2>&1 | tail -40 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/convite.spec.ts tests/e2e/agenda-edicao.spec.ts -g "CV-|ED-[1-6] " 2>&1 | tail -40
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, texto do convite (RFC 5545) e varreduras"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "baixar na gaveta, sem pedido para fora, três idiomas e tamanhos"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5, B-6, B-7]
    terminal: true
    expected_duration_sec: 300
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 40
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

## Papéis

- supervisor: Lúcia | agentspec:architect:genai-architect
- worker: Caio | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Rollback Plan

Reverter os três arquivos tocados e apagar `src/lib/convite.ts`. Nenhum dado a desfazer.

## Observability Hooks

(none)

## Anti-Patterns

- **Don't mandar nada** — sem rota nova, sem `mailto:`, sem link para agenda de fora.
- **Don't pôr pessoa no arquivo** — sem `ATTENDEE`, `ORGANIZER` ou contato do cadastro.
- **Don't instalar biblioteca de calendário** — a função pura basta.
- **Don't editar os testes** para passar sem o comportamento.

## Do-Not-Touch

- src/server/
- src/app/
- src/lib/rituais.ts
- tests/e2e/agenda-edicao.spec.ts

## Open Questions

(nenhuma)
