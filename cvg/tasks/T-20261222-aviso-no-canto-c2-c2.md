---
id: T-20261222-aviso-no-canto-c2-c2
title: "O aviso dos arquivos vira um cartão no canto, com x, e o alarme falso acaba"
titulo: "Aviso no canto, com x"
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
  - src/server/ingest.ts
  - src/server/dashboard.ts
  - src/components/Dashboard.tsx
  - src/components/dashboard.css
  - src/i18n/principal.json
  - src/components/Avisos.tsx
  - src/components/avisos.css
  - src/components/avisos.ts
creates_paths: []
source_note: "F18a aviso-no-canto"
created: 2026-12-24T03:57:18Z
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
accepted_at: 2026-12-24T04:50:07Z
evidence_refs: []

tests:
  na: "testes do supervisor, commitados antes do bind"
signed_off: true
signed_off_by: supervisor:Sofia
signed_off_at: 2026-12-24T04:41:56Z
signed_off_sig: hmac-sha256-v3:705d1b9b:606d9473eec9b1009777efe18a060872940f6bede342ab03ede18c81895bec0f
accepted_tier: 1
accepted_attempt_id: 319d39df-7e71-4052-85b2-80cd0559cf3d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:606d9473eec9b1009777efe18a060872940f6bede342ab03ede18c81895bec0f
acceptance_record_digest: sha256:c36ce6e418a4aa3cf740ee4d1589599d44114b0d91ec0a572bd24e433b5cc1bc
---
Papel: worker Caio | especialista-telas.

# Aviso no canto: o alarme falso dos arquivos acaba, e os avisos viram um cartão com x

## Pedido do dono
"tem esse erro de 2 arquivos também, que eu nem entendi. gostaria que tivesse um pequeno x para eu fechar. se aparecer, configure para ser um pop up do lado direito superior" (23/12, 23:05). Causa medida em 23/12: os "2 arquivos" são medidores de duas pastas de trabalho já apagadas; a falha fica no banco para sempre, porque nada a tira da lista quando o arquivo deixa de existir.

## Behavior
- **B-1** — Arquivo que não existe mais não gera aviso: o que some entre a lista e a leitura não deixa registro. Uma falha de leitura (`falha ao ler o arquivo`) sai da lista quando o arquivo volta a abrir ou quando deixa de existir, na mesma passada de ingestão. Só esse registro sai; linha de dado nunca é apagada [pedido: "tem esse erro de 2 arquivos também, que eu nem entendi"]
- **B-2** — `GET /api/dashboard` ganha em `leitura` o campo `arquivos`: as 12 primeiras letras hexadecimais do sha256 de cada caminho com falha, em ordem. `arquivosComErro` continua igual. Nenhum caminho aparece na resposta. Resposta sem `arquivos` não quebra a tela [pedido: "tem esse erro de 2 arquivos também, que eu nem entendi"]
- **B-3** — O aviso é um cartão `position: fixed`, com `role="status"`, que não ocupa lugar na página e não cobre botão de período, indicador nem "Pausar movimento". Lugar, medido pela posição dos botões na página: de 1100 px em diante, `top` 56 e 12 px à esquerda dos botões, 360 × 52. De 901 a 1099 px, o mesmo lugar se houver 330 px livres na linha do título; senão, 8 px abaixo dela, à direita, com 320 px de largura. Até 900 px, 8 px abaixo da barra do topo, com a largura da tela menos 16 e um x de 44 px. O cartão não toma o foco [pedido: "se aparecer, configure para ser um pop up do lado direito superior"]
- **B-4** — O x (nome "Fechar aviso") fecha o cartão. Um aviso por tipo, e uma chave por aviso: `orca:<desde>`, `arquivo:<marcas>` (as marcas de B-2, ordenadas e separadas por vírgula) e `preco:<modelos>` (ou `preco:sem-modelo`). Trocar um arquivo muda a chave e vira problema novo. As fechadas ficam em `localStorage`, na chave `obs-avisos-fechados`; sem `localStorage`, na memória. Recarregar não traz de volta. Problema que sai da resposta sai também do conjunto de fechados, e se voltar conta como novo. Outro arquivo com erro é outra chave e reaparece [pedido: "gostaria que tivesse um pequeno x para eu fechar"]
- **B-5** — Cada aviso diz em duas linhas o que houve e o que muda para o dono (a primeira linha é a que já existe nos três idiomas; a segunda é a de Rótulos), com o link "Ver detalhes" para a página dele. Com mais de um aviso, o cartão mostra "{n} avisos do painel" e um "Ver detalhes" que abre a lista, uma linha por aviso, cada uma com a sua frase e o seu "Ver detalhes". Os textos novos estão nos três idiomas em `src/i18n/principal.json` [pedido: "tem esse erro de 2 arquivos também, que eu nem entendi"]

## Onde mexer (arquivo e função)
- `src/server/ingest.ts`, no `catch` de `ingestAll` (hoje, linha 681: grava `falha ao ler o arquivo (código)` para qualquer erro, inclusive `ENOENT`). Regras: `ENOENT` não grava; leitura que dá certo apaga só a falha de leitura do mesmo caminho; na passada que já marca `removed` (`gone`), apaga a falha de quem não existe mais. Nada de linha de dado.
- `src/server/dashboard.ts`, função `leitura` (linhas 61 a 65): acrescenta `arquivos`.
- `src/components/avisos.ts` (novo, sem JSX, como `giro.ts`): funções puras de B-4 e da lista de chaves de B-2 e B-5. Ver Dúvidas abertas.
- `src/components/Avisos.tsx` e `src/components/avisos.css` (novos): o cartão, a lista e o x.
- `src/components/Dashboard.tsx`: `atencaoDe` passa a devolver chave e texto; sai a `ul data-testid="atencao"` do fluxo (linhas 179 a 189) e entra `<Avisos>`.
- `src/components/dashboard.css`: sai `.dashboard-atencao` (linhas 15 a 17).
- `src/i18n/principal.json`: as chaves novas de Rótulos, nos três idiomas.
- `tests/fixtures/idioma/principal.arquivos`: listar os arquivos de tela novos.

## Armadilhas
- `ingest_issue` tem `UNIQUE (path, line)`, e a falha de arquivo usa `line = 1`: quem apaga a falha de leitura tem de filtrar pelo texto `falha ao ler o arquivo`, senão apaga uma linha de dado na linha 1.
- O caminho gravado em `ingest_issue` é o cru (o `redact` só vale para a `shown`); a resposta da API leva só o hash de B-2.
- `db.ts` não muda: a tabela já existe com as colunas certas. Se parecer preciso mudar o esquema, pare e diga.
- A tela não lê `arquivosComErro` sozinha: a lista de chaves sai de `leitura` inteiro, e o gabarito de idiomas (`tests/fixtures/idioma/principal.json`) ganha as chaves novas no mesmo commit.
- Armadilhas do painel-v1 de hoje (origin/painel-v1, 5cba1471): ingest.ts linha 681 e o código do `catch` estão iguais à âncora 0857aa8b; `atencao` continua `ul` no fluxo; o que mudou no caminho desta folha foram só três chaves de i18n e a lista de cabeçalho do teste de página inicial (inclui "Desempenho"), que deve ser mantida ao ajustar PI-5.

## Dúvidas abertas
- O cálculo puro de chaves (B-4, B-5) fica em `src/components/avisos.ts`, como `giro.ts`, porque a spec só cita `Avisos.tsx` e `avisos.css`. Se o dono preferir outro nome, muda só o import.
- "330 px livres na linha do título" (B-3) não tem fórmula na spec: a folha mede a folga entre o fim do texto do título e a borda esquerda dos botões de período, e o teste de 984 px confere a escolha, sem fixar o número.
- Resposta sem `arquivos` mas com `arquivosComErro > 0`: a folha usa a chave `arquivo:sem-marca`. A spec só diz "abre igual".
- Um aviso por tipo (D4: "os outros dois avisos" vão para o mesmo cartão, e "3 avisos do painel" são Orca, arquivos e preço). A spec não diz se "2 arquivos" são um aviso ou dois; a folha faz um só, com a chave de todas as marcas, porque a frase já diz "2 arquivos".
- `tests/e2e/quadro-tela.spec.ts` (linhas 340 e 398) passa `arquivosComErro: 2` sem `arquivos` e não cita o aviso: fica como está, e o caminho legado de AN-3 o cobre.

## Context
- Medido em 23/12 (F4): os "2 arquivos" são medidores de pastas de trabalho apagadas. Hoje `arquivosComErro` = `count(DISTINCT path)` de `ingest_issue` com `ignored = 0` (dashboard.ts, linha 63).
- O aviso de Orca e o de preço já existem em `Dashboard.tsx` (linhas 42 a 45) com a primeira linha de texto pronta.
- A âncora de lugar vem da resposta 5 do Designer (REVISAO_DESIGNER_F61.md): 1272 × 649 dá x 618 a 978 e y 56 a 108, sem tocar os botões (x 990 a 1234, y 64 a 100) nem os indicadores (y ≥ 110).
- Testes antigos que abrem a mesma tela ou citam o texto que muda (já ajustados no patch desta folha): `tests/unit/dashboard.spec.ts` (DB-5, `arquivos`), `tests/e2e/pagina-inicial.spec.ts` (PI-5, de `atencao` para o cartão), `tests/e2e/idioma-principal.spec.ts` (IP-2, abre o cartão e lê as frases), `tests/e2e/dashboard-cena.ts` (padrão de `leitura` com `arquivos`), `tests/fixtures/idioma/principal.json` (gabarito: as seis chaves novas). A PI-6 e o `header` de navegação (com "Desempenho") ficam como estão.

## Ciclo anterior

- causa: AN-5 e AN-7 pediam pasta com nome .jsonl, que a listagem ignora; AC-1 e AC-2 ainda vermelhos no codigo
- correcao: teste corrigido (arquivo sem permissão). Falta: o cartão a 1272 mede 61 px e deve medir 52 (nada pode quebrar linha); a 984 cobre um botão: reveja lugarDoAviso
- skill: factory-licoes

## Ciclo anterior

- causa: AC-1 usava x absoluto com barra de rolagem e AC-2 proibia cobrir indicador, o que a spec nao pede
- correcao: testes medem pelos botoes. O resto ja esta pronto e provado: falta so ligar <Avisos> no Dashboard.tsx (chave e segunda linha em atencaoDe, sem a ul atencao; cabRef na linha do titulo)
- skill: factory-licoes

## Goal
Arquivo que sumiu não aparece como problema; problema de verdade aparece uma vez, no canto, com x, e o x vale até o problema mudar.

## Mensagens esperadas na base (medidas antes do bind)
- `tests/unit/aviso-no-canto.spec.ts` cai inteiro no import na base (medido): `Error: Cannot find module '../../src/components/avisos'`. Esperado, mas AN-5 a AN-8 só mostram a falha de verdade depois que o módulo existe: AN-5 (`arquivos` ausente), AN-7 (a linha de falha não sai) e AN-8 (`expected 1 to be 0`, ENOENT gravado). AN-6 é guarda e passa na base.
- `tests/unit/dashboard.spec.ts` DB-5 falha na base (medido): `AssertionError: expected { … } to deeply equal { … }` (falta `arquivos`).
- `tests/e2e/aviso-no-canto.spec.ts` não foi rodado nesta folha (sem tela, por regra); a falha esperada na base é `element(s) not found` para `aviso-canto`.

## Rótulos
Já existem nos três idiomas (não repetir): "O painel não consegue ler o Orca desde {quando}", "{n} arquivos não foram lidos", "1 arquivo não foi lido", "{n} chamadas com custo não calculado: {falta}".

Novos (acrescentar em `src/i18n/principal.json` e no gabarito, com os mesmos `{lugares}`):
- "Ver detalhes": ["Ver detalles", "See details"]
- "Fechar aviso": ["Cerrar aviso", "Dismiss notice"]
- "{n} avisos do painel": ["{n} avisos del panel", "{n} panel notices"]
- "O que eles registram ficou fora dos números.": ["Lo que registran quedó fuera de los números.", "What they record is missing from the numbers."]
- "As tarefas podem estar atrasadas.": ["Las tareas pueden estar desactualizadas.", "Tasks may be out of date."]
- "O custo dessas chamadas ficou fora do total.": ["El costo de esas llamadas quedó fuera del total.", "The cost of these calls is missing from the total."]

A segunda linha de cada aviso: arquivos → "O que eles registram ficou fora dos números."; Orca → "As tarefas podem estar atrasadas."; preço → "O custo dessas chamadas ficou fora do total."

## Bordas
- entrada: caminho com acento e espaço na falha de leitura (a marca não pode vazar o caminho); `leitura.arquivos` vazio com `arquivosComErro` 0 (eval_1, AN-3); custo com `semPreco > 0` e sem lista de modelos (eval_1, AN-4).
- legado: resposta sem `arquivos`, com `arquivosComErro: 1` abre igual, com `arquivo:sem-marca` (eval_1, AN-3); `tests/unit/dashboard.spec.ts` DB-5 com o formato novo (eval_1).
- colisao: linha de dado na linha 1 do mesmo caminho que a falha de leitura não some (AN-6, eval_1); três avisos num cartão só (eval_2, AC-6).
- tempo: arquivo que volta a abrir na passada seguinte some na passada seguinte, sem esperar o relógio (AN-7, eval_1); o fechado continua fechado depois de uma resposta nova com o mesmo problema (eval_2, AC-4).
- falha: sem `localStorage` o x ainda fecha na memória (eval_2, AC-4); arquivo que existe e não abre (arquivo sem permissão de leitura) fica na lista (AN-5, eval_1).
- real: n/a — a prova no dado de hoje é olhar a prévia depois do merge: os 2 arquivos somem.

## Success Criteria

```bash
# eval_1: tipos e unidade: chaves dos avisos, ingestão da falha de leitura, API com arquivos e o teste antigo DB-5
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/aviso-no-canto.spec.ts tests/unit/dashboard.spec.ts tests/unit/idioma.spec.ts
}
# eval_2: o cartão na tela (1272, 984, 390 e os casos de x e de lista), e as telas antigas com -g
eval_2() { cd "$(git rev-parse --show-toplevel)" && export LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib && npm run build >/dev/null 2>&1; rc=$?; git checkout -q -- next-env.d.ts 2>/dev/null || true; if [ "$rc" -ne 0 ]; then return "$rc"; fi; flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/aviso-no-canto.spec.ts tests/e2e/pagina-inicial.spec.ts tests/e2e/idioma-principal.spec.ts -g "AC-1|AC-2|AC-3|AC-4|AC-6|PI-5|IP-2"; }
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "chaves dos avisos, falha de leitura que some ou fica certa, API com arquivos sem caminho, DB-5 e idioma (typecheck e unidade)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-4, B-5]
    terminal: true
    expected_duration_sec: 120
  - id: eval_2
    description: "cartão no canto a 1272, 984 e 390, x que fecha e fica fechado, lista de três avisos e as telas antigas de aviso (e2e, com -g)"
    runnable: bash
    check_type: deterministic
    verifies: [B-3, B-4, B-5]
    terminal: true
    expected_duration_sec: 240
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 3
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 20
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
- `src/lib/*`, `src/server/label.ts`, `src/server/derive.ts`, testes fora de touches_paths e creates_paths

## Open Questions
(none)
