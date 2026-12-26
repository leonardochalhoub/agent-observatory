---
id: T-20261222-vigia-guia-revisao-356
title: "Guia do Vigia com atividade, efeitos e custos"
titulo: "Guia de qualidade do Vigia"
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
  - src/components/VigiaHistorico.tsx
  - src/components/vigia.css
  - src/components/MaisPaginas.tsx
  - src/server/vigia-historico.ts
  - src/app/api/vigia/historico/route.ts
  - src/app/vigia/page.tsx
  - src/i18n/principal.json
  - src/i18n/casca.json
  - tests/e2e/filtro-barra.spec.ts
  - tests/e2e/vigia-cartao.spec.ts
creates_paths:
  - tests/unit/vigia-guia.spec.ts
  - tests/e2e/vigia-guia.spec.ts
source_note: "F18a vigia-guia-revisao-356"
created: 2026-12-26T17:52:26Z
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
accepted_at: 2026-12-26T18:15:23Z
evidence_refs: []

tests:
  paths:
    - tests/unit/vigia-guia.spec.ts
    - tests/e2e/vigia-guia.spec.ts
    - tests/e2e/filtro-barra.spec.ts
    - tests/e2e/vigia-cartao.spec.ts
signed_off: true
signed_off_by: supervisor:vigia-guia
signed_off_at: 2026-12-26T17:55:15Z
signed_off_sig: hmac-sha256-v3:705d1b9b:edee9cd72bfa8842f02bd9ae896aeb277641b82f88f8b9042837a7c8db837094
accepted_tier: 1
accepted_attempt_id: 405b7197-6e13-47ff-be21-2c929590664d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:edee9cd72bfa8842f02bd9ae896aeb277641b82f88f8b9042837a7c8db837094
acceptance_record_digest: sha256:d1338480406249f81b14d9daa9f780dc3711911c857f5bbb2d84aaddd6da69be
---
Papel: worker guia-qualidade | especialista-telas.

## Pedido do dono
"adicionar uma guia Com dados, storytelling, resumos, etc, do Vigia" e "USD 0,000008 , eu quero que apareça"

## Behavior
- **B-1** [pedido: "adicionar uma guia Com dados, storytelling, resumos, etc, do Vigia"] Reusar a rota /vigia e a navegação existente do painel; a guia fica acessível pelo menu existente em desktop e móvel, sem criar uma segunda entrada concorrente.
- **B-2** [pedido: "adicionar uma guia Com dados, storytelling, resumos, etc, do Vigia"] Usar `PeriodoNoEndereco` compartilhado (não criar select), aceitar `24h`, `dia`, `ontem`, `semana`, `mes`, `6meses`, `12meses`, `geral` e `intervalo` validados pela URL existente, e aplicar o mesmo recorte a síntese, métricas, comparações, casos e custo. Datas agrupadas usam o calendário de São Paulo. Calcular agregados sobre o conjunto completo do período antes de limitar a lista de histórico a 100 linhas; mais de 100 eventos não podem alterar os agregados.
- **B-3** [pedido: "adicionar uma guia Com dados, storytelling, resumos, etc, do Vigia"] Exibir síntese e placar com contagens explícitas de ajudou, não mudou, sem resposta e casos totais, somente se houver regra e dados comprováveis. Sem desfecho validado, mostrar “não calculado”; zero observado é 0 e ausência de campo/registro é “sem dado”. Não preencher lacunas com inferência.
- **B-4** [pedido: "adicionar uma guia Com dados, storytelling, resumos, etc, do Vigia"] Mostrar comparação diária e semanal como contagens absolutas com rótulo de intervalo e denominador, somente quando calculáveis. Todo gráfico começa em zero. Não exibir percentuais ou afirmar melhora/acerto sem desfecho e denominador validados.
- **B-5** [pedido: "adicionar uma guia Com dados, storytelling, resumos, etc, do Vigia"] Mostrar casos que ajudaram apenas quando o registro e a regra de classificação sustentarem essa leitura; caso contrário, indicar que a classificação não foi calculada. Não converter texto livre em causalidade.
- **B-6** [pedido: "USD 0,000008 , eu quero que apareça"] Mostrar custo agregado das chamadas do período a partir dos registros de chamadas, sem custo de respondentes/conversa. Preservar positivos abaixo da precisão decimal como positivo; distinguir zero registrado de dado ausente e usar formatação localizada existente.
- **B-7** [pedido: "adicionar uma guia Com dados, storytelling, resumos, etc, do Vigia"] Apresentar lições como propostas, separadas de resultados observados, e sinal textual com sua fonte/estado. Minutos poupados, causa, falso aviso, acerto e regras não comprováveis ficam “não calculado” ou “sem dado”, com distinção consistente.
- **B-8** [pedido: "adicionar uma guia Com dados, storytelling, resumos, etc, do Vigia"] Manter a seção histórica existente e seu limite visual de até 100 linhas, com recorte coerente com o período. Agregados vêm antes desse limite.

## Context
A rota /vigia e o seletor comum já existem. Adicione Vigia em Mais páginas e preserve o acesso pelo olho. A amostra privada V3 recebeu 9/10: síntese explicita exemplo sintético e presença de resposta; efeito agregado não calculado; custos fictícios separados; comparação deixa claro que contagens ilustrativas repetidas não são observações. Ela foi conferida em 1248×790 escuro, 984×662 claro e 390 px claro, com foco de teclado e troca local do período. Base de dados/custos deve ser obtida de registros existentes; não reconstruir histórico ausente nem usar dados reais em fixtures. A folha vigia-custo-356 altera `src/components/format.ts` e `src/components/Vigia.tsx`; não incluir esses caminhos nesta folha.

A síntese começa pela atividade observada no período. Compare dia civil observado com o dia civil anterior e semana observada com a semana anterior, rotulando datas e deixando claro quando o período atual é parcial. Faça comparações só entre janelas de mesma duração ou separe a parcial explicitamente. Se o recorte personalizado não sustenta comparação, preserve o recorte e indique a limitação. Use as quatro classes observáveis, mantenha sem resposta separada de sem classificação e explique que propostas de lição são registros de proposta.
Ordem da amostra aprovada: título e síntese, placar, regras de parada e evidência de tempo, desfechos, ordens úteis, lacunas observáveis, custos, propostas, sinal do olho e histórico. Use uma coluna em 390 px. Nos blocos de lacunas, explicite a observação que falta. Mostre estados em texto e mantenha os títulos legíveis também quando há estado ao lado. As histórias e os números do protótipo são sintéticos e não entram no produto.

## Interface estável da folha

`leHistorico(pasta, { periodo, agora })` aceita `periodo: PeriodKey`, incluindo intervalo com `{from,to}` conforme `periodRange` e `agora: Date` (instante injetável, sem relógio global). Mantém `acoes`, `analises`, `licoes`, `parados` como listas históricas limitadas a 100 e acrescenta `resumo: { acoes: { total: number }, desfechos: { ajudou: number, naoMudou: number, atrapalhou: number, semResposta: number }, custo: { estado: "calculado" | "sem-dado", valor: number | null } }`. Período é dia local de São Paulo ou a semana civil (segunda a domingo) retornada por `periodRange`; intervalo customizado usa as datas inclusivas validadas pelo seletor; registros fora do recorte não entram. Somente `ajudou`, `nada` e `atrapalhou` reconhecidos contam; Conte em `semResposta` apenas registros explicitamente fechados sem resposta, com `efeito: "fechada"` e campo de resposta vazio ou ausente. Fechada com resposta e ausência de efeito ficam sem classificação; deixe visível a diferença entre total e casos classificáveis. Custo zero com chamadas presentes é `{estado:"calculado",valor:0}`; arquivo ausente é `{estado:"sem-dado",valor:null}`. A tela usa `PeriodoNoEndereco` compartilhado com `data-testid="periodo-dia"` e `periodo-semana`, `vigia-resumo-acoes`, `vigia-resumo-ajudou`, `vigia-custo-periodo` e `vigia-acoes` no histórico existente (preservar id), e linhas de dados consultadas excluindo cabeçalho (ou em viewport desktop). A UI distingue `acoes === null` de lista vazia, mesmo quando o contador observado é zero. Esses nomes e a forma acima são a interface estável que os testes importam/consultam; mudar exige ajustar contrato e testes antes da assinatura.

A API recebe o período do seletor em `periodo` e datas opcionais do intervalo em `from` e `to`. Valide com as mesmas regras do painel, usando `now()` do servidor. Semana é a abertura sem filtro na URL. Preserve o leitor legado quando chamado sem opções; para recorte customizado, as opções do leitor incluem `intervalo: { from, to }`. Preserve leituras desconhecidas do histórico geral. Para agregação de custo, some valores numéricos válidos; se nenhum custo foi registrado, indique ausência. Nos dados do olho, use a leitura disponível sem alterar o estado do Vigia.

## Goal
Entregar uma guia /vigia acessível pelo menu, consistente com o período comum, que apresente dados sustentados e declare claramente o que não pode calcular.

## Bordas
- entrada: eventos zero, ausentes, incompletos e positivos; datasets sintéticos de 0, 1, 100 e 137 registros (eval_1, eval_2).

- legado: menu/rota, seletor comum, seção histórica, internacionalização e formatação existentes preservados (eval_2).

- colisao: evento na fronteira de dia e período avaliado no calendário `America/Sao_Paulo`; teste usa timestamps fixos e conta explícita (eval_1, eval_2).

- tempo: trocar dia/semana muda todos os agregados juntos; corte de 100 linhas ocorre após agregação (eval_1, eval_2).

- falha: zero é distinto de ausência; sem causa, tempo, regra ou desfecho comprovável, mostrar “não calculado”/“sem dado”, sem inferência (eval_1, eval_2).

- real: somente fixtures sintéticas nos testes; nunca dados de usuário em snapshots, logs ou patch (eval_1, eval_2).

## Success Criteria
```bash
eval_1() {
  cd "$(git rev-parse --show-toplevel)" && npm run typecheck && npx vitest run tests/unit/vigia-guia.spec.ts tests/unit/vigia-historico.spec.ts tests/unit/idioma.spec.ts --maxWorkers=2
}
eval_2() {
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  set -o pipefail
  npm run build 2>&1 | tail -40
  local rc=$?
  git restore -- next-env.d.ts
  [ "$rc" = 0 ] || return "$rc"
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/vigia-guia.spec.ts tests/e2e/filtro-barra.spec.ts tests/e2e/vigia-cartao.spec.ts -g 'VG-1|VG-2|VG-3|FB-1 |B-5, B-6: o cartão|B-8: a 390 px o cartão|VC-2:'
}
```

## Validation Card
```yaml
success_criteria:
  - id: eval_1
    description: "Agregação por período, zero/ausência, limite do histórico e fronteira São Paulo com fixtures sintéticas"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-4, B-6, B-8]
    terminal: true
    expected_duration_sec: 60
  - id: eval_2
    description: "Menu, período, conteúdo e layout em três idiomas e três larguras com fixtures sintéticas"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8]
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
  timeout_minutes: 15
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

A prova cria `tests/unit/vigia-guia.spec.ts` e `tests/e2e/vigia-guia.spec.ts` (2 arquivos, abaixo do limite de 12). Não tocar `format.ts` nem `Vigia.tsx`.

Os controles existentes são `periodo-dia`, `periodo-semana` (botões, `src/components/Periodo.tsx`), `tema` (`role=switch`, `src/components/ThemeButton.tsx`) e o cookie `obs-idioma-escolhido`.

## Conferência da revisão
- Em Comparações, mostre os quatro recortes por padrão: hoje civil, dia anterior, semana civil atual e semana anterior. Cada bloco mostra datas, quantidade de ordens registradas e informa quais recortes estão parciais. Explicite quando a comparação lista janelas de durações diferentes. Essas janelas de referência têm rótulo próprio e não substituem os agregados do seletor. Se a origem de ordens está ausente, indique ausência. Sem percentuais nem afirmação de melhora.
- Em Ordens úteis, mostre casos do recorte com efeito explícito ajudou. Use identificador/descrição disponível, sem duplicar o mesmo registro e sem alegar causalidade. Mostre sem resposta e sem classificação como medidas distintas.
- Em Sinal, diga o estado disponível e a fonte já usada pelo olho. Ausência de batida é um estado explícito. Não leia nem exponha caminho, sessão ou comando. A origem ausente deve aparecer na síntese e no histórico sem introduzir contagem observada artificial.
- Preserve as traduções esperadas pela bateria de idioma e reutilize as chaves que já existem. A primeira candidata já corrigiu ID-1 no resultado final, e a unidade passou. A validação no navegador revelou dois fixtures legados desalinhados com a nova leitura temporal e com a distinção entre ausente e vazio. Preserve os seletores de período, históricos e olho que passaram. A revisão inclui os fixtures corrigidos e provas para comparações, casos e sinal, que a candidata anterior deixou incompletos.
- Mantenha a hierarquia da amostra aprovada, com síntese e placar destacados, blocos de leitura separados ao longo da página e uma coluna a 390 px. Use as classes e os tokens de tema já disponíveis. A seção histórica continua com os mesmos IDs, colunas e estados acessíveis, após a leitura resumida.
- Aproveite a implementação anterior da própria Factory se estiver disponível. Ela está em folha/guardado/vigia-guia-356-20261226-144200/vivo.patch, sob o diretório Git comum do checkout. O patch contém somente os oito arquivos de produto desta folha. Confira a aplicação, reaproveite o que já passou e complete os comportamentos acima. Em um checkout sem patch local, use o contrato e os testes da folha.
- A prova VG-3 usa o contêiner vigia-comparacoes e os valores numéricos vigia-comp-dia-atual, vigia-comp-dia-anterior, vigia-comp-semana-atual e vigia-comp-semana-anterior. A seção vigia-casos-ajudaram mostra o caso explícito; vigia-sinal mostra o estado e a fonte. Os IDs de teste não substituem títulos e textos acessíveis.

## Papéis
- supervisor: vigia-guia | agentspec:architect:genai-architect
- worker: guia-qualidade | especialista-telas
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
