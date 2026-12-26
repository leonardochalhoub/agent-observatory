---
id: T-20261222-tempo-real-tela-359
title: "Tempo real tela 359"
titulo: "cabecalho e exportacao"
status: ready
format_version: 3
profile: standard
effort: XS
budget_iterations: 5
agent: any
parent: (none)
depends_on: []
supersedes: (none)

touches_paths:
  - src/components/RunTabs.tsx
  - src/app/tarefas/[numero]/page.tsx
  - src/components/Graph.tsx
creates_paths: []
source_note: "F18a tempo-real-tela-359"
created: 2026-12-26T18:13:52Z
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
    - tests/e2e/tempo-real-cabecalho.spec.ts
    - tests/e2e/tempo-real-png.spec.ts
signed_off: false
signed_off_by: (none)
signed_off_at: (none)
---
Papel: worker painel-tempo | especialista-telas.

## Objetivo
Concluir a segunda folha da tarefa 359: apresentar o cabeçalho temporal coerente e a exportação legível na execução e na tarefa, reutilizando resumo comum e agrupamento existente.

## Comportamentos
- B-1 [pedido: "eu quero saber início real"] A execução mostra pedido em separado, primeiro início do trabalho do grupo e fim/atualização do mesmo grupo; decorrido respeita esses extremos e preserva custo, tokens e equipe. Um teste sintético falha na base quando um turno recente é confundido com o início da sessão.
- B-2 [pedido: "quantidade de pausas, com um i pequeniniho ao lado"] Cabeçalho e PNG exibem trabalho, espera, pausas e último reinício a partir de dados sintéticos com evidência; card lista hiato, duração e motivo, usa “sem registro” quando falta cobertura e liga à aba Desempenho pelo mesmo grupo.
- B-3 [pedido: "tempo em espera, tempo de processamento/trabalho"] A tela e PNG compartilham resumo temporal, preservam medidas legadas, unem trabalho paralelo, contam comando longo ativo e mostram agente-horas em separado. Fixture não contém dados do dono.
- B-4 [pedido: "com outro i pequeniniho ao lado, com as datas e horários utc-3 dos reinícios"] Ajuda abre em ponteiro e foco, fixa em clique e fecha com Escape; lista reinícios do mais recente ao mais antigo com UTC−3 e mudança de dia.
- B-5 [pedido: "página da execução e imagem exportada"] No grupo de tarefa usa fotoDoDespacho e no run usa Graph; imagens e tela exibem os mesmos valores e notas legíveis lado a lado. Comparação segue os cortes de amostra 7/8/19/20 e medidas/grupo de Desempenho.
- B-6 [pedido: "página da execução e imagem exportada"] Conferir desenho da spec v3 em 1272 × 649 e os três idiomas, sem overflow; interações operáveis por teclado.
- B-7 [pedido: "eu quero saber início real"] IA-4 cobre cabeçalho temporal do PNG e metadados, IA-6 cobre cabeçalho de execução e IA-11 cobre cabeçalho de despacho; corrigir o teste antigo contraditório que compara início de despacho com duração do grupo.

## Bordas
- vazio: sem evidência temporal, mostra “sem registro” sem inventar zero ou pausa.
- limite: início/fim e duração não excedem a janela, ativo atualiza até agora.
- paralelo: intervalos sobrepostos unidos; agente-horas podem exceder janela.
- falha: hiato sem pergunta aberta é espera sem causa; sem cobertura é “sem registro”.
- idioma: português, inglês e espanhol, datas no fuso UTC−3.
- teclado: foco abre, clique fixa, Escape fecha e foco retorna.

## eval_1
Provar tipos/unidade do contrato e invariantes de intervalo, união e classificação sem dados reais do dono.

## eval_2
Executar testes novos de PNG/cabeçalho e os casos IA-4, IA-6, IA-11, além dos casos de comportamento acima, em 1272 × 649 e três idiomas; corrigir teste legado contraditório na mesma folha. Não incluir testes de produto ou assinatura.

## Papéis
- supervisor: Codex | agentspec:architect:genai-architect
- worker: painel-tempo | especialista-telas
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
