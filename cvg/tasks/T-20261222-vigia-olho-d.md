---
id: T-20261222-vigia-olho-d
title: "Olho do Vigia em cima do quadro, com custo e dica"
titulo: "Olho clicável, custo ao lado e dica na linha do Quadro Kanban"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on:
  - T-20261222-vigia-no-servidor
supersedes: (none)

touches_paths:
  - src/components/Quadro.tsx
  - src/components/quadro.css
  - src/i18n/principal.json
creates_paths:
  - src/components/Vigia.tsx
  - src/components/vigia.css
  - src/lib/vigia.ts
source_note: "tarefa 297, folha 2 vigia-olho (R-1, R-3, R-5 e o lado da tela de R-2 e R-4)"
created: 2026-12-24T20:00:00Z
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
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-25T03:08:29Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Zélia
signed_off_at: 2026-12-25T02:47:49Z
signed_off_sig: hmac-sha256-v3:705d1b9b:03a513d2775ae4d7f37d87cba3c074af0e0d495f609b81d42efeeee7b8e2dc62
accepted_tier: 1
accepted_attempt_id: 05d87a7a-fac6-4b25-a0b4-2998d1c61a10
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:03a513d2775ae4d7f37d87cba3c074af0e0d495f609b81d42efeeee7b8e2dc62
acceptance_record_digest: sha256:3bbf0bad02e147d5ade912798d33d4339e73c7bd35b309e401724bb1104307ea
---
Papel: worker Mia | especialista-telas. Esforço M, perfil standard. Modelo de partida: o do bind; não começar acima do necessário.

## Success Criteria

```bash
# eval_2 (terminal, o primeiro bloco do contrato): a tela do Vigia no navegador, contra o servidor compilado.
# Compila antes, fora da trava; depois o Playwright de um arquivo só, com a trava compartilhada do e2e.
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -40 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/vigia-olho.spec.ts 2>&1 | tail -40
}
# eval_1: tipos e as regras puras da tela (estado do olho e custo visível). Até 2 min, sem build e sem navegador.
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  timeout 120 npm run typecheck 2>&1 | tail -40 || return 1
  timeout 120 npx vitest run tests/unit/vigia-tela.spec.ts --maxWorkers=2 2>&1 | tail -40
}
```

## Pedido do dono

- **P1** · você, 24/12/2026 19:03, chat do Professor, sobre o Vigia: "Sua atividade pode ficar em cima do kanban, como um Olho Egípcio, indicando se o Vigia está monitorando as tarefas ou não."
- **P2** · você, 24/12/2026 19:09, chat do Professor: "sobre a tarefa do vigia, o olho deve ser clicável, meio transparente. ao seu lado, bonito, transparente também, o custo de rodar o vigia. Se clicar no olho egípcio e ele ficar com uma barra, para o agente e para a cobrança imediatamente."

Fonte: a spec da tarefa 297 (fora do repositório). Esta folha cobre R-1, R-3 e R-5 e o lado da tela de R-2 e R-4; o servidor é a folha 1 (`vigia-no-servidor`), que já está pronta e é a dependência.

## Context

- A folha 1 entregou `GET /api/vigia` (a `Leitura`) e `POST /api/vigia` (`{"ligado": boolean}`), com `leVigia`, `gravaLigado` e `pastaDoVigia` em `src/server/vigia.ts`. Esta folha não muda o servidor: só consome a API.
- Campos da `Leitura`: `ligado`, `situacao` (`olhando`, `agindo`, `desligado`, `sem sinal`), `desde`, `ultimaAcao`, `custoHoje`, `custoHora`. `custoHora` já vem `null` quando a situação não é `olhando` ou `agindo`.
- O olho fica na linha do título "Quadro Kanban" (`src/components/Quadro.tsx`, dentro de `.quadro-cab`, logo depois do `h2`). A linha tem `min-height: 28px` e não pode crescer (D3).
- Rascunho do desenho: `~/.local/state/professor/296/vigia.css` e `vigia.js`. Use o traço e as formas do anexo A da spec; não copie o texto "sem sinal há 4 min" do rascunho (o número seria um palpite).
- Formato de número e de moeda: `dolar` e `NO_DATA` de `src/components/format.ts`. Idioma: `t` de `src/lib/idioma.ts`; o cookie `obs-idioma-escolhido` com o valor `pt`, `es` ou `en` escolhe o idioma nos testes.
- Textos novos entram em `src/i18n/principal.json` como `"Português": ["Espanhol", "Inglês"]`, com a chave em português e sem repetir em outro JSON.
- O servidor e a tela de teste usam o relógio real: `OBS_NOW` não vale para o Vigia.

## Ciclo anterior

- causa: teste mudou depois da base do contrato e o aceite o conta fora do escopo
- correcao: teste comitado antes do contrato novo, com o mesmo codigo verde
- skill: factory-licoes

## Goal

O olho do Vigia aparece em cima do quadro, mostra o estado pela forma e pela palavra, e um clique liga ou desliga o agente e a cobrança pelo servidor. Ao lado, o custo de hoje e por hora. A linha do título não cresce.

## Formato

- `src/lib/vigia.ts` (funções puras, usadas pela tela e pelo teste unitário):
  - `export type Estado = "olhando" | "agindo" | "desligado" | "sem-sinal"`
  - `estadoDoOlho(l: Leitura): Estado`: `desligado` quando `ligado` é falso; senão a `situacao` mapeada (`sem sinal` vira `sem-sinal`).
  - `custoDoVigia(l: Leitura): { hoje: number | null; hora: number | null }`: `hoje` é `custoHoje`; `hora` é `custoHora` só quando a situação é `olhando` ou `agindo`; valor negativo, infinito ou NaN vira `null`.
  - `Leitura` vem de `import type { Leitura } from "@/server/vigia"` (só tipo, sem código de servidor no bundle).
- `src/components/Vigia.tsx` (cliente): lê `GET /api/vigia` ao montar e a cada 15 s; o clique envia `POST /api/vigia` com `{"ligado": !ligado}`.
  - Raiz `data-testid="vigia"` com `data-estado` (`olhando`, `agindo`, `desligado`, `sem-sinal`).
  - Botão `role="switch"`, nome fixo `Vigia` (`aria-label`), `aria-checked` igual a `ligado`, `aria-describedby` apontando para o texto `data-testid="vigia-custo"`.
  - Desenho em SVG com `viewBox="0 0 36 28"`, traço 1,8, íris com a classe `iris`, barra de corte para o desligado (anexo A).
  - Dica `data-testid="vigia-dica"` com o que o clique faz e, se houver, `Última ação: …` (texto puro do agente, sem HTML).
- `src/components/vigia.css`: estilos do olho, do texto, da dica e do movimento. Cores só por token (`var(--...)`), nos dois temas.
- `src/components/Quadro.tsx`: monta `<Vigia />` no `.quadro-cab`, logo depois do `h2` e antes de `.quadro-cab-direita`.
- `src/components/quadro.css`: só o que o olho precisar para a linha continuar com 28 px.
- `src/i18n/principal.json`: chaves novas (o texto em português é a chave): `Vigia`, `Vigia olhando`, `Vigia agindo`, `Vigia desligado`, `Vigia sem sinal`, `olhando`, `agindo`, `desligado`, `sem sinal`, `por hora`, `Clique para ligar.`, `Clique para desligar: o agente e a cobrança param na hora.`, `Última ação: {acao}`, `Não foi possível ligar ou desligar o Vigia. Tente de novo.`. `hoje` e `sem dado` já existem.
- `tests/fixtures/idioma/vigia.arquivos`: lista `src/components/Vigia.tsx`, para o teste de idioma procurar texto solto nele.
- `tests/e2e/app.ts`: já passa `FABRICA_VIGIA_DIR` para uma pasta que não existe em cada rodada, para nenhum teste ler a pasta do dono.

## Behavior

- **B-1** — (quatro estados) O olho muda de forma e de palavra conforme `estadoDoOlho`: olhando e agindo com íris cheia; desligado com barra; sem sinal com íris tracejada. A palavra aparece no texto ao lado (`Vigia olhando`, `Vigia agindo`, `Vigia desligado`, `Vigia sem sinal`). Sem arquivo, o olho nasce desligado e nada é criado. [pedido: "indicando se o Vigia está monitorando as tarefas ou não"]
- **B-2** — (lugar) O olho fica na linha do título "Quadro Kanban", logo depois do `h2`, na mesma faixa vertical, antes dos controles da direita. [pedido: "Sua atividade pode ficar em cima do kanban"]
- **B-3** — (atualiza sozinho) A tela lê o estado ao abrir e a cada 15 s; uma troca de estado aparece em até 60 s, sem recarregar a página. [pedido: "indicando se o Vigia está monitorando as tarefas ou não"]
- **B-4** — (clique desliga) Com o Vigia ligado, o clique põe a barra e o estado `desligado` em até 1 000 ms, antes da resposta do `POST` (otimista), e o `ligado.json` grava `ligado: false`. [pedido: "Se clicar no olho egípcio e ele ficar com uma barra, para o agente e para a cobrança imediatamente."]
- **B-5** — (clique religa) Com o Vigia desligado, o clique envia `{"ligado": true}`. Sem `estado.json` o olho mostra `sem-sinal`, não `desligado`. [pedido: "o olho deve ser clicável"]
- **B-6** — (falha volta) Se o `POST` responde erro, o olho volta ao estado anterior e aparece o texto `Não foi possível ligar ou desligar o Vigia. Tente de novo.` (texto nosso, não o da resposta, que não mostra caminho). [pedido: "Se clicar no olho egípcio e ele ficar com uma barra"]
- **B-7** — (custo ao lado) Ao lado do olho, o texto `Vigia <palavra> · ≈ US$ x hoje · ≈ US$ y por hora`, com `dolar` do idioma (`0,03` em pt e es, `0.03` em en). "por hora" só com `olhando` ou `agindo` e `custoHora` numérico. Falta de dado mostra `sem dado`, nunca zero. No celular (até 900 px) a forma curta: `olhando · ≈ US$ 0,03 hoje`. [pedido: "ao seu lado, bonito, transparente também, o custo de rodar o vigia"]
- **B-8** — (sem sinal sem hora) Com `sem-sinal` ou `desligado`, o custo mostra só o de hoje, sem "por hora", mesmo com `custo_hora` no arquivo. [pedido: "o custo de rodar o vigia"]
- **B-9** — (dica) A dica abre ao passar o mouse sobre o olho, e com o foco do teclado no olho. Continua aberta com o mouse sobre ela; Esc fecha. Conteúdo: `Clique para desligar: o agente e a cobrança param na hora.` ou `Clique para ligar.`. A dica não cobre o título da coluna. [pedido: "o olho deve ser clicável"]
- **B-10** — (teclado e nome) O olho responde a Enter e Espaço; tem foco visível; o nome é `Vigia` e a descrição é o texto do custo. [pedido: "o olho deve ser clicável"]
- **B-11** — (altura) A linha do título segue com 28 px em 1272 × 649, 984 e 390. O botão tem 48 × 28 no computador e 48 × 44 até 900 px, com margem negativa para não empurrar a linha. A página não ganha rolagem por causa do olho. [pedido: "Sua atividade pode ficar em cima do kanban"]
  Medido no protótipo: a 390 px a linha só cabe nos três idiomas se, até 900 px, (1) sai a palavra inicial "Vigia"/"Vigía" (um `span` à parte; o `textContent` continua inteiro) e o "por hora", (2) `.quadro-cab:has(.vigia)` usa `column-gap: 4px`, (3) `.vigia` usa `flex: 1 1 0; gap: 2px; min-width: 0`, (4) o botão usa `margin-inline: -4px; flex: none`, e (5) o texto usa `min-width: 0; overflow: hidden; text-overflow: ellipsis`. O texto de `agindo` não pode sair cortado.
- **B-12** — (movimento e cores) `agindo` anima a íris ±3 px em 1,6 s; com `prefers-reduced-motion: reduce` a íris fica parada. Nenhuma cor fixa em `.ts` ou `.tsx`; cores de CSS só por token. [pedido: "bonito, transparente também"]

## Bordas

- entrada: custo ausente, negativo ou não numérico vira `sem dado`, nunca 0 (B-7). Testes: VT-3 (eval_1, tests/unit/vigia-tela.spec.ts).
- legado: sem a pasta do Vigia, o olho nasce desligado e nada é criado (B-1). Teste: VE-1 (eval_2, tests/e2e/vigia-olho.spec.ts).
- colisao: dois cliques seguidos deixam o último, e o arquivo é JSON inteiro (B-4, B-5). Teste: VE-2 (eval_2).
- tempo: batida de 61 000 ms vira `sem-sinal` na tela; a troca de estado aparece em até 60 s (B-3, B-8). Testes: VE-1 (eval_2), VT-1 (eval_1).
- falha: o `POST` que não grava volta o olho e mostra o erro, sem caminho (B-6). Teste: VE-3 (eval_2).
- real: teclado, dica, dois temas e as três larguras (B-9, B-10, B-11, B-12). Testes: VE-4 (eval_2).

## Testes

- **Unidade, novo** `tests/unit/vigia-tela.spec.ts` (VT-1 a VT-3): as funções de `src/lib/vigia.ts`, com custos inventados 0,031 e 0,047; sem navegador, sem servidor.
- **Tela, novo** `tests/e2e/vigia-olho.spec.ts` (VE-1 a VE-4): quatro casos, um servidor por caso, pasta temporária por caso (`FABRICA_VIGIA_DIR`). Até 3 min de navegador no total. Cada número do teste tem a conta em comentário (ex.: 61 000 ms > 60 000 ms = sem sinal).
- Dados inventados: "Loja Aurora", custos 0,031 hoje e 0,047 por hora. Nenhum dado real, nenhum caminho pessoal.
- Nenhum teste antigo mede a altura da linha do título como 28 px. Os que medem o `h2` e o quadro (`quadro-cabe.spec.ts` CB-6 e `quadro-tela.spec.ts` da altura do quadro em `aria-busy`) só ficam certos se a linha não cresce; não foram rodados nesta folha.
- Cada arquivo roda sozinho: vitest com vários arquivos sai 0 se um existir.

## Não está nesta folha

- O servidor, `src/server/vigia.ts` e a rota `src/app/api/vigia/route.ts`: folha 1.
- O agente Vigia, `estado.json`, `periodos.jsonl` e as ordens: tarefa 296.
- Mudança em `src/middleware.ts`, `painel-arquivo.ts`, `format.ts` ou no banco.

## Perguntas abertas (registrar na entrega; não decidir sozinho)

- **Desenho no celular** (B-11): o botão tem 44 px de altura e a linha segue com 28 px por margem negativa. Se a linha não couber numa faixa de 390 px, o worker para e pergunta; não aumenta a linha.
- **Corte de 900 px** (B-7, B-11): o limite do celular usa o mesmo corte do anexo A. O dono pode trocar.
- **Religar** (B-5): sem estado "ligando"; o olho mostra `sem-sinal` até a próxima batida do agente.
- **Custo negativo** (VT-3): tratado como falta de dado. É decisão nossa.
- **Máscara do corte** (B-12): a máscara SVG precisa de branco e preto para recortar; o valor fica no CSS e não é cor de tema. Confirmar se o guarda de cor aceita.
- **Intervalo de 15 s** (B-3): é escolha nossa, dentro do limite de 1 min.

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos e regras puras da tela do Vigia: estado do olho e custo visível (VT-1 a VT-3)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-7, B-8]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "tela no navegador: estados, lugar, clique, falha, dica, teclado, idiomas e altura (VE-1 a VE-4)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12]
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
  timeout_minutes: 45
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Exit Check

```bash
eval_2 && eval_1
```

## Papéis

- supervisor: Lara | agentspec:architect:genai-architect
- worker: Mia | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Remover os arquivos criados (`src/components/Vigia.tsx`, `src/components/vigia.css`, `src/lib/vigia.ts`, os testes novos) e reverter as linhas de `Quadro.tsx`, `quadro.css`, `principal.json` e `tests/e2e/app.ts`. O servidor da folha 1 fica como está. Nenhum teste lê a pasta do dono.

## Observability Hooks

(none)

## Anti-Patterns

- Ler ou gravar a pasta real nos testes; sempre `FABRICA_VIGIA_DIR` apontado para uma temporária.
- Ter cor fixa em `.ts` ou `.tsx`, ou texto solto fora de `t(...)`.
- Mostrar zero ou um palpite onde falta dado (`sem dado`, nunca 0).
- Editar os testes VT-* ou VE-* depois da assinatura.

## Do-Not-Touch

- `src/middleware.ts`
- `src/server/painel-arquivo.ts`
- `src/server/vigia.ts` (folha 1)
- `src/app/api/vigia/route.ts` (folha 1)
- `src/server/runtime.ts`
- `src/server/db.ts`
- `src/server/ingest.ts`
- `src/server/derive.ts`
- `src/server/metrics.ts`
- `src/components/format.ts` (só reusa `dolar` e `NO_DATA`)
- `src/lib/idioma.ts`
- `src/i18n/agile-epico.json`
- `src/i18n/agile-muda.json`
- `src/i18n/agile.json`
- `src/i18n/ao-vivo.json`
- `src/i18n/arquitetura.json`
- `src/i18n/casca.json`
- `src/i18n/como.json`
- `src/i18n/conversa.json`
- `src/i18n/desempenho.json`
- `src/i18n/detalhe.json`
- `src/i18n/factory-na-aba.json`
- `src/i18n/finops.json`
- `src/i18n/fonte.json`
- `src/i18n/fontes.json`
- `src/i18n/foto.json`
- `src/i18n/listas.json`
- `src/i18n/spec.json`
- `src/i18n/tokenomics.json`
- `src/i18n/traces.json`
- `tests/unit/vigia-servidor.spec.ts` e `tests/unit/vigia-rota.spec.ts` (folha 1)
- `tests/unit/static.spec.ts`
- `package.json`
- `next-env.d.ts`

## Open Questions

Ver "Perguntas abertas" acima.
