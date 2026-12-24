---
id: T-20261222-filtro-na-coluna-c2
title: "Cada coluna do quadro ganha um filtro que procura nos dados da tarefa"
titulo: "Filtro na coluna"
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
  - src/components/Quadro.tsx
  - src/components/quadro.css
  - src/lib/operacoes.ts
  - src/server/quadro.ts
  - src/server/desempenho.ts
  - src/i18n/principal.json
  - src/lib/filtro-quadro.ts
creates_paths:
  - src/components/FiltroColuna.tsx
source_note: "F18a filtro-na-coluna"
created: 2026-12-24T06:11:56Z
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
accepted_at: 2026-12-24T07:55:19Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Sofia
signed_off_at: 2026-12-24T07:03:44Z
signed_off_sig: hmac-sha256-v3:705d1b9b:492b547d0e594908e1471510749c31dd67a341444032976b10f9f83d295cd12d
accepted_tier: 1
accepted_attempt_id: 6079fdcb-6f26-41d0-9570-3de4a8b5b54b
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:492b547d0e594908e1471510749c31dd67a341444032976b10f9f83d295cd12d
acceptance_record_digest: sha256:db199eeaf7efef6a2d150a0e7b83c3c91ed47e6ea81719cb2679bb18f4955305
---
Papel: worker Caio | especialista-telas.

# Cada coluna do quadro ganha um filtro que procura nos dados da tarefa

## Pedido do dono
"os status dos quadros kanban devem ser filtráveis com metadados das tarefas, como números. filtro não aparece se a barra estiver vazia. [...] quero um filtro bonito integrado de forma orgânica no algoritmo dos quadros kanban, com transparência, apenas um hint do filtro, a pessoa clica e pode digitar para filtrar em tempo real" (P5, 23/12 22:51).

## Context
- A base é a folha `quadro-cabe`: `ColunaQuadro` e `useCabem` em `src/components/Quadro.tsx`, cabeçalho grudado (`.quadro-coluna-cab`, grade de duas colunas, setinha na segunda), `src/lib/quadro-cabe.ts`.
- `norma` está em `src/lib/operacoes.ts`, hoje interna: exportar, não copiar.
- `globals.css` dá fundo e borda a todo `input`: o campo parado precisa desfazer isso no `quadro.css`. O Dashboard não está entre as telas do `controles-tipografia`.
- Vale sobre a direção visual: sem animação ao filtrar (decisão 9 do coordenador), número no texto pede tudo no mesmo dado (decisão 7), e o primeiro Esc só limpa (anexo D4).

## Ciclo anterior

- causa: IP-1 vermelho: o conferidor de idiomas casava a chave {n} de {total} com qualquer titulo com de
- correcao: conferidor corrigido. Falta so criar src/components/FiltroColuna.tsx (B-1, B-2, B-7, B-8), que o Quadro.tsx ja importa: nao mude o resto
- skill: factory-licoes

## Goal
Você acha uma tarefa digitando na própria coluna: parado há só uma dica "Filtrar" na linha do número; a cada letra a coluna mostra o que combina e diz por quê. Esta folha não mexe nos avisos nem na conta de quantos cabem (`quadro-cabe.ts`). A aba Agile ainda não existe: o filtro só precisa aceitar `epico` e `chave` e o nome do quadro na chave guardada.

## Behavior
- **B-1** — Coluna com tarefa tem um filtro; coluna vazia não tem campo no documento. Coluna que esvazia com o campo em uso guarda o campo até ele perder o foco [pedido: "filtro não aparece se a barra estiver vazia"]
- **B-2** — Parado, o filtro é só uma dica sem fundo e sem borda (lupa e "Filtrar"), à direita na linha do número, com contraste de 4,5:1 nos dois temas. Ao clicar, a dica vira o campo no mesmo lugar, o cabeçalho mede o mesmo antes, durante e depois, e nenhum cartão se mexe [pedido: "com transparência, apenas um hint do filtro"]
- **B-3** — A cada letra a coluna mostra só os cartões que combinam, sem botão, sem espera e sem animação; as outras colunas não mudam [pedido: "a pessoa clica e pode digitar para filtrar em tempo real"]
- **B-4** — A busca olha número, título, bot, situação, motivo, factory, pontos, custo, tempo e workers (e épico e chave quando vierem), pelo texto como está na tela, no idioma dela. "Há 9 min" fica fora. `GET /api/quadro` ganha `factory` (o nome) e `pontos` em cada cartão, ou `null` [pedido: "filtráveis com metadados das tarefas"]
- **B-5** — Número vale pelo começo ("22" acha 221 e 22,10, não 122); acento e maiúscula não contam; com número no texto, tudo precisa estar no mesmo dado; só com palavras, podem estar em dados diferentes; o digitado nunca vira expressão regular [pedido: "como números"]
- **B-6** — Sequência: ordem, filtro, grupos, cartões que cabem. A ordem não muda, o campo diz "3 de 25", e a página continua cabendo na janela com as colunas fechadas [pedido: "integrado de forma orgânica no algoritmo dos quadros kanban"]
- **B-7** — O trecho achado fica marcado. Se o dado não aparece no cartão e nenhum dado à vista explica o termo, uma linha diz qual é ("factory Padaria"). Sem cartão nenhum, a coluna diz "Nada em {coluna} com “{texto}”." e oferece "Limpar filtro"; com texto há também um × no campo [pedido: "quero um filtro bonito integrado de forma orgânica"]
- **B-8** — Dado novo passa pelo filtro sem tirar foco, cursor nem texto. O texto fica guardado até fechar a aba (uma chave por quadro e coluna). Esc com texto limpa e mantém o foco; o Esc seguinte recolhe a coluna [pedido: "pode digitar para filtrar em tempo real"]
- **B-9** — O quadro não fica mais lento para responder: sem dado novo, a factory das execuções não é refeita a cada pedido [pedido: "filtrar em tempo real"]

## Onde mexer (arquivo e função)
1. `src/lib/operacoes.ts`: `export const norma`. Nada mais.
2. `src/lib/filtro-quadro.ts` (novo, puro). Contrato dos testes:
   - `type CampoId = "numero"|"titulo"|"bot"|"situacao"|"motivo"|"factory"|"pontos"|"custo"|"tempo"|"workers"|"epico"|"chave"`; `interface Campo { id; texto; visivel }`.
   - `procura(campos, digitado): { marcas: Partial<Record<CampoId, [ini, fim][]>>; linha: CampoId[] } | null`. `null` = o cartão sai; texto vazio ou só espaços = `{ marcas: {}, linha: [] }`.
   - Termos = `norma(digitado)` partido em espaços. Termo que começa por dígito não casa depois de dígito nem depois de `,` ou `.` que siga um dígito. Algum termo com dígito: todos no mesmo `Campo`, e as marcas são só dos campos que têm todos.
   - As posições são as do texto original (título com acento): normalize letra a letra com a própria `norma` (ela apara: o espaço volta como espaço) e guarde a posição de origem. Marcas em todas as ocorrências, sem sobreposição na hora de desenhar (una faixas que se cruzam).
   - `linha`: para cada termo sem achado em campo `visivel`, o primeiro campo escondido que o tem, sem repetir.
   - `chaveDoFiltro(quadro, coluna)`, `leTexto(chave)`, `guardaTexto(chave, texto)` (texto vazio remove), com `sessionStorage` dentro de `try`.
3. `src/components/FiltroColuna.tsx` (novo): um só `<input type="search" data-testid="coluna-filtro">`, sempre o mesmo elemento (a dica é o estado vazio dele), `aria-label` "Filtrar {coluna}", placeholder "Filtrar", `enterKeyHint="search"`. Lupa em SVG. Contagem `data-testid="filtro-contagem"` ("{n} de {total}") só com texto; `data-testid="filtro-limpar"` (×, nome "Limpar filtro"). Esc: `preventDefault` (o `search` apagaria sozinho) e, se há texto, limpa e `stopPropagation`.
4. `src/components/Quadro.tsx`:
   - `ColunaQuadro`: texto em estado, iniciado por `leTexto`; aplica `procura` sobre `cs` antes de separar "Esperam você" e antes de `useCabem`. Os campos saem das mesmas funções que desenham o cartão (`traduz`, `usd` + "parcial", `curto`, "1 worker", `motivoDoPainel` + relato); `numero` é `t("tarefa {n}")`, `factory` é `t("factory {nome}")`, `pontos` é `t("{n} ponto")`/`t("{n} pontos")` (já existem). `visivel`: título, bot, motivo, custo, tempo, workers; situação só quando o cartão a escreve (`.quadro-agora`).
   - O número grande (`coluna-total`) continua sendo o total; o campo em uso o cobre na primeira coluna da grade, sem mudar a altura da linha.
   - `useCabem` recebe a lista filtrada; o texto mudou, esvazia as alturas guardadas (o cartão cresce com a linha). A setinha aparece se sobrar cartão filtrado escondido.
   - Ao filtrar, o quadro mede de novo `lugaresAntes`, para o próximo dado novo não fazer cartão voar.
   - Cartão: `<mark>` nos trechos; linha `data-testid="cartao-filtro-linha"` no alto (12 px, `--color-muted`), itens separados por " · ". Sem nada: `data-testid="filtro-nada"` com a frase e o botão.
5. `src/components/quadro.css`: parado, fundo e borda transparentes, placeholder em `--color-muted` sem opacidade; em uso ou com texto, fundo do tema e borda `--color-control-border` (foco: anel de 2 px `--color-ink`), 28 px de altura com margem de -2 px; até 900 px, alvo de 44 e texto de 16 px. `mark` com `color-mix(in srgb, var(--espera) 30%, transparent)` e texto `--color-ink`. Sem cor fixa.
6. `src/server/quadro.ts`: `Cartao` ganha `factory: string | null` e `pontos: number | null`. Factory = nome declarado de `factoryDaTarefa(t, factoryDasExecucoes(...))`; `SEM_FACTORY` vira `null`. O mapa fica guardado por banco, com chave barata (contagem e maior id de `run`, contagem de `edge` e dos eventos `registro`, factories declaradas).
7. `src/server/desempenho.ts`: exporta os pontos por tarefa a partir de `lerFatos()`, com a mesma "estimativa que vale" da aba Desempenho (não copiar a regra). A rota já roda na linha das contas pesadas; `db.ts` não muda.
8. `src/i18n/principal.json` e gabarito: os textos abaixo.
9. Desempenho (A-8): antes e depois, na mesma máquina e numa cópia do banco, medir a mediana de cinco `/api/quadro`, com e sem memória pronta, e escrever os quatro números na entrega. Acima de 10%, é falha a relatar, não a esconder.

## Bordas
- entrada: 200 letras coladas; título de 130 letras; `(.*`; três espaços. (tests/unit/filtro-na-coluna.spec.ts, F-1 e F-4)
- legado: cartão sem `factory` nem `pontos` abre e filtra igual; texto guardado de coluna vazia é ignorado. (tests/unit/filtro-na-coluna.spec.ts, F-5; tests/e2e/filtro-na-coluna.spec.ts, FC-4)
- colisao: cada quadro e coluna tem a sua chave; filtrar uma coluna não muda as outras. (tests/unit/filtro-na-coluna.spec.ts, F-6)
- tempo: digitar mais rápido do que a tela pinta e dado novo com o campo em uso. (tests/e2e/filtro-na-coluna.spec.ts, FC-3)
- falha: sem `sessionStorage`, ler dá vazio e guardar não lança. (tests/unit/filtro-na-coluna.spec.ts, F-7)
- real: n/a — a prova no dado de hoje é olhar a prévia e medir o A-8 (item 9).

## Rótulos
- Filtrar
- Filtrar {coluna}
- Limpar filtro

## Textos novos
- `"Filtrar": ["Filtrar", "Filter"]`
- `"Filtrar {coluna}": ["Filtrar {coluna}", "Filter {coluna}"]`
- `"{n} de {total}": ["{n} de {total}", "{n} of {total}"]`
- `"Limpar filtro": ["Quitar filtro", "Clear filter"]`
- `"Nada em {coluna} com “{texto}”.": ["Nada en {coluna} con “{texto}”.", "Nothing in {coluna} with “{texto}”."]`
- `"tarefa {n}": ["tarea {n}", "task {n}"]`
- `"factory {nome}": ["factory {nome}", "factory {nome}"]`
- Em `src/i18n/principal.json` e `tests/fixtures/idioma/principal.json`; `FiltroColuna.tsx` entra em `principal.arquivos`.

## Testes
- **Unidade** (`tests/unit/filtro-na-coluna.spec.ts`): a tabela do anexo B, as posições das marcas, a linha do porquê, o texto guardado, `factory` e `pontos` no quadro e a factory não refeita.
- **Tela** (`tests/e2e/filtro-na-coluna.spec.ts`): FC-1 a FC-5.
- **Testes antigos:** nenhum muda; os do quadro e do idioma rodam no eval_2.

## Success Criteria

```bash
# eval_1: tipos e unidade (até 2 min)
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && test -f tests/unit/filtro-na-coluna.spec.ts && npm run typecheck && npx vitest run tests/unit/filtro-na-coluna.spec.ts tests/unit/quadro.spec.ts tests/unit/idioma.spec.ts tests/unit/idioma-principal.spec.ts
}
# eval_2: o filtro na tela e os testes antigos do quadro
eval_2() { cd "$(git rev-parse --show-toplevel)" && test -f tests/e2e/filtro-na-coluna.spec.ts && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/filtro-na-coluna.spec.ts tests/e2e/quadro-cabe.spec.ts tests/e2e/quadro-aberto.spec.ts tests/e2e/quadro-tela.spec.ts tests/e2e/idioma-principal.spec.ts -g "FC-|CB-|QA-|QT-|IP-1|IP-3"; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "a conta do filtro, o texto guardado, factory e pontos no quadro e os idiomas (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-4, B-5, B-7, B-8, B-9]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "o filtro na coluna e os testes antigos do quadro (e2e)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-6, B-7, B-8]
    terminal: true
    expected_duration_sec: 180
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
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

## Papéis
- supervisor: Sofia | agentspec:architect:genai-architect
- worker: Caio | especialista-telas
- juiz: Bruno | agentspec:python:code-reviewer

## Rollback Plan

Reverter os arquivos da folha; estacionar com contexto.

## Observability Hooks
(none)

## Anti-Patterns
- editar teste fora de touches_paths e creates_paths
- mexer em tela, dado ou estilo que o contrato não cita; cor fixa nova

## Do-Not-Touch
- `src/server/label.ts`, `src/server/derive.ts`, testes fora de touches_paths e creates_paths

## Open Questions
(none)
