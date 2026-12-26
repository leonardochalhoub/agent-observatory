---
id: T-20261222-pessoas-como-na-amostra
title: "Convite, lista de pessoas e subtarefas como na amostra aprovada"
titulo: "Deixar o convite, as pessoas e as subtarefas como na amostra"
status: ready
format_version: 3
profile: standard
effort: S
budget_iterations: 3
agent: any
parent: (none)
depends_on: [T-20261222-pessoas-e-subtarefas-tela-d]
supersedes: (none)

touches_paths:
  - tests/e2e/pessoas-tela.spec.ts
  - tests/e2e/convite.spec.ts
  - tests/unit/pessoas-tela.spec.ts
  - src/components/RitualGaveta.tsx
  - src/components/agenda.css
  - src/components/Pessoas.tsx
  - src/components/Subtarefas.tsx
  - src/components/pessoas.css
  - src/i18n/agile.json
creates_paths: []
source_note: "SPEC_335 v2 (tarefa 335), A-5; amostra aprovada pelo Designer (9,1)"
created: 2026-12-26T10:10:59Z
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
signed_off_by: dono:item-335:e4809
signed_off_at: 2026-12-26T11:57:05Z
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T12:10:54Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/pessoas-tela.spec.ts
    - tests/e2e/convite.spec.ts
    - tests/unit/pessoas-tela.spec.ts
signed_off_sig: hmac-sha256-v3:705d1b9b:2d840ee4ee1c9c73e961c6eb11cb138aee27410377a94cee34a8a37f12eb3ca7
accepted_tier: 1
accepted_attempt_id: 04925d81-8175-42df-a342-b2ba9e083b88
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:2d840ee4ee1c9c73e961c6eb11cb138aee27410377a94cee34a8a37f12eb3ca7
acceptance_record_digest: sha256:a87c52ead55aaaa2c74f19c5cf326ff9307879eda08591f6b16515d3b10773a2
---

# Convite, lista de pessoas e subtarefas como na amostra aprovada

## Pedido do dono
"Adicionar stakeholders [...], atribuir tarefas e subtarefas com prazo e story points e, se quiser, convidá-los para reuniões."
"Professor, implemente a Revisão 1"

Da SPEC_335 v2:
- R-6. O convite DEVE ser um arquivo de agenda, com título, dia, hora e pauta do ritual. O painel NÃO DEVE enviar nada.
- R-7. Tudo DEVE funcionar nos três idiomas, nos dois temas e a 1272 × 649, 984 e 390 px.
- A-5. Nota 9 ou mais do Designer, com fotos nos três tamanhos.

## Amostra
`~/.local/state/obs-f335/amostra/index.html` é o desenho; fotos amostra × tela em `~/.local/state/obs-agile/335/olhada/fotos/am-A.png` a `am-D.png`. Esta folha leva só os três pontos abaixo. Onde a amostra e o produto divergem em outra coisa (tamanho das iniciais, três situações em vez de cinco, textos já traduzidos), fica o produto.

CSS da amostra (nomes da amostra):

```css
.privado { display:flex; gap:6px; align-items:center; font-size:12px; color:var(--fraco); }
.pessoa { display:grid; grid-template-columns:36px minmax(140px,1.1fr) minmax(0,1.3fr) 128px auto; gap:4px 12px; align-items:center; padding:10px 16px; }
.pessoa .conta { font-size:12px; color:var(--fraco); }
.pessoa .contato { font-size:13px; min-width:0; }   /* "sem contato" na cor --fraco */
.sub .nome { font-weight:600; color:var(--color-ink); line-height:18px; }
[data-sit="planejada"] { color:var(--criado-t); } [data-sit="andamento"] { color:var(--run-t); } [data-sit="concluida"] { color:var(--ok-t); }
.convite { display:grid; gap:6px; padding:12px; border:1px solid var(--contorno); border-radius:8px; }
.convite button { justify-self:start; display:inline-flex; gap:8px; align-items:center; }
.convite p { font-size:12px; color:var(--fraco); }
.convite [role="status"]:not(:empty) { display:flex; gap:6px; align-items:flex-start; padding:8px 10px; border:1px solid var(--ok-t); border-radius:8px; color:var(--color-ink); font-size:13px; }
.convite [role="status"] svg { color:var(--ok-t); margin-top:1px; }
@media (max-width:700px) {
  .pessoa { grid-template-columns:36px minmax(0,1fr); padding:12px; }
  .pessoa .contato, .pessoa .conta { grid-column:2; }
  .pessoa .acoes { grid-column:2; justify-self:start; margin-top:4px; }
  .cab .principal { margin-left:0; width:100%; }
}
```

Ícones (`viewBox="0 0 16 16"`, traço 1.5, `currentColor`, `aria-hidden="true"`): cadeado 14 px `M4 7.5h8v6H4z M5.5 7.5V5.2a2.5 2.5 0 0 1 5 0v2.3`; baixar 16 px `M8 2.5v8 M4.5 7.5 8 11l3.5-3.5 M3 13.5h10`; visto 16 px `M3 8.5 6.5 12 13 4.5`.

| Peça | Na amostra | No produto |
|---|---|---|
| caixa do convite | `.convite` | `div.gaveta-convite` entre os campos (e o erro de campos) e `.agenda-acoes` |
| botão | `[data-baixa]`, ícone de baixar | `type="button"` na caixa; sai o "Baixar convite" das ações |
| explicação | `#conv-d` | `p` ligado por `aria-describedby` |
| aviso | `[role="status"]`, ícone de visto | `div role="status"` sempre presente, vazio até baixar |
| "Fica só neste computador" | `.privado` | `.gente-topo p` com o cadeado dentro |
| contato e conta | `.contato`, `.conta` | dois `span` próprios, fora de `.gente-quem` |
| nome da subtarefa | `.sub .nome` | `.sub-nome` |
| situação | `.meta [data-sit]` | o `span` da situação em `.sub-dados`, com `data-situacao` |

## Behavior
- **B-1** — GIVEN a gaveta do ritual WHEN abre THEN há uma caixa própria com o botão "Baixar convite (.ics)" com ícone e, embaixo, "Baixa um arquivo de agenda. Nada é enviado." (descrição acessível do botão). O arquivo baixado é o mesmo de hoje: nada novo sai para a rede nem é gravado [pedido: "O painel NÃO DEVE enviar nada."]
- **B-2** — GIVEN dia e hora escolhidos na gaveta WHEN se baixa THEN o `role="status"` diz "Convite baixado: seg, 28/12/2026, 10:00 (horário de São Paulo)." com o dia e a hora daquele arquivo (`diaDaSemana`, `datas("dd/mm/aaaa")` e `horaDoDia`, de `format.ts` e `idioma.ts`), à vista na janela; mudar um campo depois não reescreve o aviso; fechar e abrir um cartão começa sem aviso [pedido: "O convite DEVE ser um arquivo de agenda, com título, dia, hora e pauta do ritual."]
- **B-3** — GIVEN a visão Pessoas a partir de 984 px WHEN há várias pessoas THEN contato (ou "sem contato") e número de subtarefas ficam cada um na sua coluna, com o mesmo x em todas as linhas, na mesma linha do nome; contato longo quebra dentro da coluna. "Fica só neste computador" tem o cadeado; a 390 "Adicionar pessoa" ocupa a largura toda da lista e as ações ficam embaixo, à esquerda [pedido: "Nota 9 ou mais do Designer, com fotos nos três tamanhos."]
- **B-4** — GIVEN a gaveta da história WHEN há subtarefas THEN o nome é em negrito (peso 600) e a palavra da situação tem a cor dela (`var(--tom)` de `data-situacao`, como no Quadro), nos dois temas; o resto da linha de dados segue apagado [pedido: "Nota 9 ou mais do Designer, com fotos nos três tamanhos."]
- **B-5** — Os três textos novos ficam em `src/i18n/agile.json`, com es e en, sem repetir chave, e a chave "Baixar convite" sai. Tudo cabe a 1272 × 649, 984 e 390, nos três idiomas e dois temas, sem rolar para o lado [pedido: "Tudo DEVE funcionar nos três idiomas, nos dois temas e a 1272 × 649, 984 e 390 px."]

Textos (es | en):
- "Baixar convite (.ics)": "Descargar invitación (.ics)" | "Download invite (.ics)"
- "Baixa um arquivo de agenda. Nada é enviado.": "Descarga un archivo de calendario. No se envía nada." | "Downloads a calendar file. Nothing is sent."
- "Convite baixado: {d}, {h} (horário de São Paulo).": "Invitación descargada: {d}, {h} (hora de São Paulo)." | "Invite downloaded: {d}, {h} (São Paulo time)."

## Onde mexer
- `src/components/RitualGaveta.tsx`: a caixa; o estado do aviso é `{dia, inicio}` do arquivo baixado (o texto sai de `t` a cada desenho) e zera quando o cartão muda ou a gaveta fecha; depois do clique, `scrollIntoView({ block: "nearest" })` no aviso.
- `src/components/agenda.css`: `.gaveta-convite`. `--contorno` e `--fraco` são de `agile.css`; a gaveta está dentro de `.agile`, conferir e usar os tokens que ela enxerga.
- `src/components/Pessoas.tsx` e `pessoas.css`: grade da linha como a da amostra (iniciais, nome e papel, contato, conta, ações); abaixo de 984 px, contato e conta embaixo do nome, na coluna 2. A largura toda do botão vale até 700 px.
- `src/components/Subtarefas.tsx` e `pessoas.css`: `data-situacao` no `span` da situação e o peso do nome.
- `src/i18n/agile.json`: troca a linha de "Baixar convite" pelas três chaves.

## Context
- Não tocar em `src/components/FactoryNoTopo.tsx`: o conserto da barra vem em outro PR e é trazido antes do laço; sem ele o CV de 390 px fica vermelho.
- Textos medidos a 13 px (es o maior): botão 170 px, aviso cerca de 440 px (quebra em duas linhas na gaveta de 460: não exigir uma linha), "nenhuma subtarefa" 128 px a 13 px (a 12 px cabe na coluna de 128).
- O worker não mexe em `tests/`: já estão escritos.
- Repositório público: só gente inventada; nunca ler a pasta real da aba.

## Rótulos
- Baixar convite
- Adicionar pessoa

## Vermelho na base

- `tests/e2e/agenda.spec.ts` AG-13: já falha no `painel-v1` sem esta tarefa (984 × 662, a página rola 46 px; medido em 26/12); fica fora do `eval_2`.
- `tests/e2e/pessoas-tela.spec.ts`: PT-6 (colunas, cadeado, largura a 390) e PT-7 (negrito e cor).
- `tests/e2e/convite.spec.ts`: CV-1 a CV-4 (rótulo novo, caixa e aviso).
- `tests/unit/pessoas-tela.spec.ts`: PT-U3 (textos).

## Goal
O convite, a lista de pessoas e as subtarefas ficam como na amostra aprovada, nos três pontos, sem mudar o que se grava nem o arquivo de agenda.

## Bordas
- entrada: dia e hora mudados antes de baixar; contato de 80 letras sem espaço; sem contato (tests/e2e/convite.spec.ts, CV-4; tests/e2e/pessoas-tela.spec.ts, PT-6)
- legado: o arquivo .ics e os arquivos da pasta da aba não mudam de forma (tests/e2e/convite.spec.ts, CV-1 e CV-2)
- colisao: fechar a gaveta e abrir outro cartão não traz o aviso anterior (tests/e2e/convite.spec.ts, CV-4)
- tempo: o aviso usa o dia e a hora do arquivo, não o relógio; campo mudado depois não o reescreve (tests/e2e/convite.spec.ts, CV-4)
- falha: n/a — o arquivo é montado no navegador, sem pedido; nada de rede ou gravação novo que falhe
- real: n/a — sem serviço externo; a pasta real nunca é lida nos testes

## Success Criteria

```bash
# eval_1: tipos e unidade (até 6 min com a máquina cheia)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && timeout 150 npx vitest run tests/unit/pessoas-tela.spec.ts tests/unit/convite.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-cobertura.spec.ts tests/unit/idioma-principal.spec.ts tests/unit/static.spec.ts --maxWorkers=2 --testTimeout=20000 2>&1 | tail -40 && timeout 240 npm run typecheck 2>&1 | tail -30
}

# eval_2: PT, CV e as duas telas da agenda (a gaveta muda). Build fora da trava.
eval_2() {
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  cd "$(git rev-parse --show-toplevel)" && set -o pipefail && timeout 300 npm run build 2>&1 | tail -15 && flock /tmp/agent-observatory-e2e.lock timeout 1200 npx playwright test tests/e2e/pessoas-tela.spec.ts tests/e2e/convite.spec.ts tests/e2e/agenda.spec.ts tests/e2e/agenda-edicao.spec.ts -g '^(?!.*AG-13 )' --workers=2 --reporter=line 2>&1 | tail -60
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "textos nos três idiomas, convite puro, varreduras e tipos"
    runnable: bash
    check_type: deterministic
    verifies: [B-5]
    terminal: true
    expected_duration_sec: 360
  - id: eval_2
    description: "PT-1 a PT-7, CV-1 a CV-4 e a agenda"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 900
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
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
eval_1 && eval_2
```

## Rollback Plan
Reverter os arquivos da folha. Nada é gravado em formato novo.

## Papéis
- supervisor: Lúcia | agentspec:architect:genai-architect
- worker: Nico | especialista-jira
- juiz: Vera | agentspec:python:code-reviewer

## Observability Hooks
(none)

## Anti-Patterns
- editar teste para passar (estão em `touches_paths` só porque são commitados com a folha)
- mudar o conteúdo do .ics ou enviar qualquer coisa
- cor fixa em `.tsx`; `dangerouslySetInnerHTML`
- repetir chave de texto que já existe em outro JSON

## Do-Not-Touch
- `src/components/FactoryNoTopo.tsx`
- `src/lib/convite.ts`
- `src/server/`
- `src/app/api/`

## Open Questions
(none)
