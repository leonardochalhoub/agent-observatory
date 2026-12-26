---
id: T-20261222-quadro-cabeca-c2
title: "Quadros Kanban: filtro no lugar de 'Ordem sua', ícone de pessoa para a ordem e seta em pílula"
titulo: "Quadro: filtro e ícone de pessoa no alto, seta em pílula"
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
  - src/components/Quadro.tsx
  - src/components/MoverCartao.tsx
  - src/components/FiltroColuna.tsx
  - src/components/quadro.css
  - src/components/QuadroAgile.tsx
  - src/components/agile.css
  - src/i18n/principal.json
  - src/components/vigia.css
  - tests/e2e/cartao-arrasta.spec.ts
  - tests/e2e/filtro-na-coluna.spec.ts
  - tests/e2e/dashboard-acabamento.spec.ts
  - tests/e2e/quadro-aberto.spec.ts
  - tests/e2e/agile-quadro.spec.ts
creates_paths:
  - tests/e2e/quadro-cabeca.spec.ts
  - tests/unit/quadro-cabeca.spec.ts
source_note: "spec 341 v1 (registrada); Revisão 1, item 3"
created: 2026-12-26T06:10:00Z
tags: [quadro, ui]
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
evidence_refs: []

tests:
  paths:
    - tests/unit/quadro-cabeca.spec.ts
    - tests/e2e/quadro-cabeca.spec.ts
    - tests/e2e/cartao-arrasta.spec.ts
    - tests/e2e/filtro-na-coluna.spec.ts
    - tests/e2e/dashboard-acabamento.spec.ts
    - tests/e2e/quadro-aberto.spec.ts
    - tests/e2e/agile-quadro.spec.ts
signed_off_by: supervisor:Rui
signed_off_at: 2026-12-26T09:15:12Z
signed_off_sig: hmac-sha256-v3:705d1b9b:95f5728ab2f0b435fda4d247819279d2a1fd17d82d30eaa7f53ea7cdbf0c985d
accepted: true
accepted_by: leochalhoub
accepted_at: 2026-12-26T10:22:34Z
accepted_tier: 1
accepted_attempt_id: 7ebce7a2-192a-4455-b55e-8f8e216cf5bc
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:95f5728ab2f0b435fda4d247819279d2a1fd17d82d30eaa7f53ea7cdbf0c985d
acceptance_record_digest: sha256:0577665ce9dda6407a9b4db0b110485f1df7da1af300d3079a75434f8828973a
---

# Quadros Kanban: filtro no lugar de "Ordem sua" (tarefa 341)

## Papéis
- supervisor: Rui | agentspec:architect:genai-architect
- worker: Bia | especialista-telas
- juiz: Vera | agentspec:python:code-reviewer

## Pedido do dono
"Onde está "ordem sua", colocar o filtrar."; ""Ordem sua" pode virar só um ícone de ser humano, no sentido de ordem customizada."; "A setinha de "ver todas" / "recolher" está feia." Origem: Revisão 1, item 3, ditado em 25/12/2026. Decisões do dono em 26/12/2026: manter a tradução existente "Orden manual" e "Your order"; no Agile a linha 3 é só filtro e ordem; a seta do Agile usa o mesmo estilo de pílula. Spec 341 v1, com as perguntas abertas.

Ajustes do Designer (nota 8,6, 26/12/2026, para chegar a 9): o ícone de ordem sem caixa nem borda; a lupa com 12 px em repouso e alvo de 44 px no celular, com 16 px só com o campo em uso.

Prévia a 390 px (26/12/2026, pedido do coordenador): a linha do Vigia não pode invadir os botões do quadro.

- "Recolher a 44 px"
- "defeito vai no código"

## Behavior
- **B-1** — Na cabeça de cada coluna do Dashboard, o campo de filtro fica na linha do resumo, à direita, no lugar onde estava o selo "Ordem sua" [pedido: "colocar o filtrar."]
- **B-2** — O filtro mantém o comportamento de hoje: dica "Filtrar" parada; com foco ou texto ocupa a linha; digitar ou limpar não muda a altura do cabeçalho [pedido: "colocar o filtrar."]
- **B-3** — Com ordem própria, "Ordem sua" aparece só como botão com ícone de pessoa, sem texto visível, com o nome acessível "Ordem sua. Voltar à ordem automática" nos três idiomas [pedido: "pode virar só um ícone de ser humano"]
- **B-4** — O menu "Voltar à ordem automática" segue abrindo ao clicar no ícone; "Ordem automática · Desfazer" continua como texto na linha 2 [pedido: "pode virar só um ícone de ser humano"]
- **B-5** — A seta de "ver todas" e "recolher" é pílula de 28 px com raio de 999 px e alvo de toque de 44 px pelo `::after`; o ícone gira 180 graus ao abrir, com transição de 0,15 s, e sem movimento para quem pede menos [pedido: "está feia."]
- **B-6** — Abaixo de 198 px de coluna, o texto da seta some e o nome acessível continua "Ver todas (n)" ou "Recolher" [pedido: "está feia."]
- **B-7** — Com 240 px de coluna ou menos, o resumo ocupa a linha inteira e o filtro vira lupa na célula do selo, sem sobrepor o ícone; com foco ou texto, o campo cobre o resumo [pedido: "colocar o filtrar."]
- **B-8** — Até 900 px de largura, a seta e o ícone de ordem têm alvo de toque de 44 px [pedido: "está feia."]
- **B-9** — O quadro do Agile tem a mesma cabeça: sem linha de resumo, o filtro fica na linha 3 e a ordem é ícone; a seta é pílula de 28 px [pedido: "colocar o filtrar."]
- **B-10** — A ordem dos cartões e a gravação da ordem não mudam: arrastar, "Voltar à ordem automática", "Desfazer" e a falha com "Tentar de novo" dão o mesmo resultado de hoje [pedido: "pode virar só um ícone de ser humano"]
- **B-11** — A 390 px, em repouso, nenhum elemento do Vigia (olho e linha de custo e modelo) se sobrepõe a botões nem a campos do quadro; a linha desce o que precisar, sem margem negativa [pedido: "a linha do Vigia não pode invadir os botões do quadro."]
- **B-12** — As peças do Designer: o ícone de ordem (`.quadro-ordem`) sem caixa nem borda, com fundo de 8% de tinta só ao apontar ou focar e anel de 2 px no foco por teclado; até 900 px, alvo de 44 px com margem de -8 px; a lupa com 12 px em repouso e alvo de 44 px no celular, com 16 px só com o campo em uso [pedido: "o ícone de ordem sem caixa nem borda"]
- **B-13** — No Agile, até 1200 px, o botão "Recolher" do alto da coluna tem caixa de 44 px de altura (acima disso, a pílula de 28 px) [pedido: "Recolher a 44 px"]
- **B-14** — No celular, com a coluna aberta, o cabeçalho continua à vista quando a altura da página muda sem rolagem [pedido: "defeito vai no código"]

## Onde mexer (arquivo e função)
- `src/components/Quadro.tsx`, `CabecaColuna` (782 a 805): grade de três linhas por duas colunas (nome e seta; total e ordem; resumo e filtro); a seta vira pílula.
- `src/components/MoverCartao.tsx`, `SeloOrdem` (184 a 244): com ordem própria, mostra o ícone de pessoa (SVG 16 px, traço 1,5) e o `aria-label`; sem `margin` negativo; "Ordem automática · Desfazer" fica igual.
- `src/components/FiltroColuna.tsx` (5 a 48): sem mudança de lógica; a lupa abaixo de 240 px é CSS.
- `src/components/quadro.css` (83 a 134, 211 a 214 e o bloco de telas estreitas): grade, pílula, lupa, alvos de 44 px.
- `src/components/QuadroAgile.tsx` (648 a 683): o selo passa para dentro de `.quadro-coluna-cab`; a seta perde o `minHeight` inline de 44 px e segue o texto "Recolher {coluna}" como hoje.
- `src/components/agile.css` (127 a 128): alvos de 44 px da cabeça do Agile.
- `src/components/vigia.css` (68 e 71, só até 900 px): trocar `margin-block: -13px` do `.vigia-olho` e `margin-block: -10px` da `.vg-dados` por `margin-block: 0`. A causa: a margem negativa reserva menos espaço do que a caixa visual de 44 px, e a linha de abas ("Em andamento", "Esperando") começa por baixo do olho e da linha de custo. Medido a 390 px: 6 px de sobreposição; sem a margem, nenhuma.
- `src/components/MoverCartao.tsx`, `SeloOrdem`: o botão de ordem ganha a classe `quadro-ordem` (o mesmo componente serve ao Dashboard e ao Agile).
- `src/i18n/principal.json`: chave nova "Ordem sua. Voltar à ordem automática" = ["Orden manual. Volver al orden automático", "Your order. Back to automatic order"]. Reusa as traduções que já existem.

- `src/components/agile.css`: até 1200 px, `.agile .quadro .quadro-coluna-cab .quadro-mais { min-height: 44px; }` (B-13; prova: A-13 de agile-quadro).
- `src/components/Quadro.tsx`, no efeito do cabeçalho da coluna aberta: além de `scroll` e `resize`, um `ResizeObserver` em `document.body` e na coluna chama `acompanha`; desligar no retorno (B-14; prova: QA-4).

## Ciclo anterior
- causa: o aceite da folha anterior não entrou no painel-v1; no código junto, o Recolher do Agile ficou com 28 px e o cabeçalho no celular depende só de rolagem
- correcao: 44 px até 1200 px e ResizeObserver; o código da folha anterior é reaproveitado
- skill: factory-licoes

## Context
- Os testes novos e os ajustados já estão no repositório. Eles falham na base de propósito: o desenho ainda não existe.
- Eval unitário: `tests/unit/quadro-cabeca.spec.ts` (U1 rótulo, U2 ícone sem texto, U3 guarda do automático).
- Eval de telas: `tests/e2e/quadro-cabeca.spec.ts` (T341-1 a T341-6). Na base, T341-1 a T341-4 falham; T341-5 e T341-6 passam (guardas).
- Ajustes de testes antigos, para o novo desenho (sem afrouxar):
  - `tests/e2e/cartao-arrasta.spec.ts`: o nome acessível substitui o texto "Ordem sua" (CA-4 e CA-5).
  - `tests/e2e/filtro-na-coluna.spec.ts`: o campo fica na linha do resumo, não do total.
  - `tests/e2e/dashboard-acabamento.spec.ts` (DA-4): sem o 63 px fixo. A folha mede a grade nova e a altura não muda antes, durante e depois do filtro.
  - `tests/e2e/quadro-aberto.spec.ts`: o alvo de 44 px é medido pelo `::after` (28 px visíveis mais 8 px de cada lado).
  - `tests/e2e/agile-quadro.spec.ts`: `prepara` aceita `lista` inicial; AQ-14 prova a cabeça do Agile (B-9).
- Amostra só no navegador de teste (dados inventados), em `/tmp/obs-341/fotos/`: 28 fotos antes e depois, nos temas claro e escuro. Conferido: a 1272 e a 984 px, com 198, 240 e 300 px, não há sobreposição entre ícone e lupa.
- Testes que não mudam: `tests/e2e/quadro-cabe.spec.ts` (nome "Recolher"), `tests/e2e/idioma-principal.spec.ts` (nome "Ver todas (n)"), `tests/unit/pecas-do-quadro.spec.ts` (exportações).
- Vigia a 390 px (B-11): T341-7 mede a sobreposição entre o olho e a linha de custo do Vigia e os botões de abas e de colunas; na base falha com "Em andamento 3" e "Esperando 17". B-12: T341-8 mede borda, fundo, cor, anel, alvo de 44 px no celular, margem e tamanho da lupa; na base falha na borda de 1 px.
- Idioma: a tabela `src/i18n/principal.json` é a fonte. Texto novo com os mesmos lugares; nenhuma chave repetida em outro arquivo.

## CSS colado

Colar em `src/components/quadro.css` (e a regra de 44 px, se o Agile precisar, em `agile.css`). Nada além disto muda a cor ou o tamanho do resto:

```css
/* tarefa 341, ajustes do Designer (8,6 → 9): B-12 */
.quadro-ordem { border: 0; background: transparent; color: var(--color-ink); border-radius: 8px; padding: 0 6px; }
.quadro-ordem:is(:hover, :focus) { background: color-mix(in srgb, var(--color-ink) 8%, transparent); }
.quadro-ordem:focus-visible { outline: 2px solid var(--color-ink); outline-offset: 0; }
.quadro-ordem svg { color: var(--color-ink); }
.quadro-filtro:not(:focus-within):not([data-texto]) input { font-size: 12px; }
@media (max-width: 900px) {
  .quadro-ordem { min-width: 44px; min-height: 44px; margin: -8px -8px -8px 0; }
  .quadro-filtro:not(:focus-within):not([data-texto]) { min-width: 44px; min-height: 44px; }
  .quadro-filtro:not(:focus-within):not([data-texto]) input { height: 44px; margin: -10px 0; }
  .quadro-filtro:is(:focus-within, [data-texto]) input { font-size: 16px; }
}
```

Em `src/components/vigia.css`, só até 900 px (B-11): `.vigia-olho { height: 44px; margin-block: 0; margin-inline: -4px; }` e, em `.vg-dados`, `margin-block: 0` no lugar de `-10px`.

Essas peças foram vistas na amostra (fotos em `/tmp/obs-341/fotos/`, depois-*): a 1272 e a 984 px, a 198, 240 e 300 px, e a 390 px, nos dois temas, sem sobreposição entre ícone, lupa e pílula.

## Goal
A coluna do quadro mostra o filtro no lugar do selo de ordem; a ordem customizada aparece como ícone de pessoa com nome acessível; a seta de ver todas e recolher é uma pílula discreta. Nada da ordem dos cartões muda.

## Bordas
- entrada: sem ordem própria, nenhum selo aparece; coluna sem cartão, nenhum filtro (como hoje) (tests/e2e/quadro-cabeca.spec.ts).
- legado: a ordem automática, o menu "Voltar à ordem automática" e "Desfazer" seguem como estão (B-4, B-10) (tests/e2e/cartao-arrasta.spec.ts).
- colisao: o nome acessível "Ordem sua. Voltar à ordem automática" não repete outro rótulo na tela (tests/unit/quadro-cabeca.spec.ts).
- tempo: n/a — sem datas.
- falha: se a gravação falha, a faixa "Tentar de novo" segue como está (CA-5, B-10) (tests/e2e/cartao-arrasta.spec.ts).
- real: n/a — sem serviço externo. Os dados vêm de `tests/e2e/dashboard-cena.ts` e do Agile de `tests/e2e/agile-quadro.spec.ts`, inventados.

## Success Criteria

```bash
export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
# eval_1: tipos e unidade (rótulo nos três idiomas, ícone sem texto, automático intacto)
eval_1() {
  ( set -o pipefail; cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/quadro-cabeca.spec.ts && npm run typecheck 2>&1 | tail -40 && npx vitest run tests/unit/quadro-cabeca.spec.ts 2>&1 | tail -40 )
}
# eval_2: só os dois arquivos de tela pedidos
eval_2() {
  ( set -o pipefail; cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/quadro-aberto.spec.ts && npm run build 2>&1 | tail -20 && flock /tmp/agent-observatory-e2e.lock npx playwright test --reporter=line tests/e2e/agile-quadro.spec.ts tests/e2e/quadro-aberto.spec.ts 2>&1 | tail -60; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; exit $rc )
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "rótulo nos três idiomas, selo com ícone e sem texto visível, automático com Desfazer (typecheck e vitest)"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-4]
    terminal: false
    expected_duration_sec: 90
  - id: eval_2
    description: "cabeça do Dashboard e do Agile, pílula, lupa abaixo de 240 px, alvos de 44 px, Vigia sem sobrepor o quadro a 390 px, peças do Designer e os testes antigos ajustados (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11, B-12, B-13, B-14]
    terminal: true
    expected_duration_sec: 600
retry_policy:
  max_iterations: 5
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
eval_1
eval_2
```

## Rollback Plan

`git revert` do commit da folha. Nenhum dado, tabela ou rota muda: a alteração é só de tela, de textos e de testes.

## Observability Hooks
(none)

## Anti-Patterns
- pôr margem negativa de volta no Vigia (`margin-block` menor que zero) para ganhar altura; o certo é a linha descer
- trocar "Ordem sua" por ícone sem nome acessível, ou com o nome acessível diferente do que o contrato pede
- afrouxar um teste (tirar uma asserção de posição, de altura ou de alvo) para passar; o 63 px de DA-4 se resolve medindo a grade nova, não tirando a regra
- esconder o filtro em vez de movê-lo, ou mudar a regra de quando o campo abre
- mudar a regra de ordem (`selo(c)` em `Quadro.tsx`, `src/lib/ordem.ts`) ou a rota `/api/quadro/ordem`
- colocar cor fixa em `.ts` ou `.tsx`; usar só tokens (`var(--color-control-border)`, `var(--color-muted)`, `var(--color-ink)`)

## Do-Not-Touch
- `cvg/` (exceto este contrato), `src/server/`, `src/app/api/`, `src/lib/ordem.ts`
- `next-env.d.ts`
- testes fora da lista de `touches_paths` e `creates_paths` desta folha
- `tests/fixtures/idioma/`

## Open Questions
- **Q-1** (resolvida pelo dono em 26/12): tradução "Orden manual" e "Your order" mantidas.
- **Q-2** (resolvida pelo dono em 26/12): Agile com linha 3 só de filtro e ordem.
- **Q-3** Limite de 240 px: a spec 341 v1 diz "menos de 240"; esta folha usa 240 px ou menos (a amostra do coordenador). Se o dono quiser "menos de 240", a spec vai para v2 e T341-4 muda para 239.
- **Q-4** Altura do cabeçalho em DA-4: a folha mede a grade nova; o número não é fixado no teste.
- **Q-5** Dúvida de ordem (23/12, uma ordem ou por seção): fora desta folha; a ordem não muda.
