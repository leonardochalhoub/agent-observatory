---
id: T-20261222-tokenomics-equipe
title: "Aba Tokenomics: autonomia, equipe, onde você entra, como contamos e as janelas"
titulo: "Aba Tokenomics: a equipe"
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
  - src/app/tokenomics/page.tsx
  - src/components/tokenomics/saiu.tsx
  - src/components/tokenomics/dia.tsx
  - src/components/format.ts
  - src/components/tokenomics.css
  - src/i18n/tokenomics.json
creates_paths:
  - src/components/tokenomics/autonomia.tsx
  - src/components/tokenomics/equipe.tsx
  - src/components/tokenomics/onde.tsx
  - src/components/tokenomics/como.tsx
  - tests/e2e/tokenomics-equipe.spec.ts
  - tests/unit/tokenomics-equipe.spec.ts
  - tests/fixtures/idioma/tokenomics-equipe.arquivos
source_note: "F18a tokenomics-equipe"
created: 2026-12-24T18:35:02Z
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
accepted_at: 2026-12-24T18:55:47Z
evidence_refs: []

tests:
  paths:
    - tests/e2e/tokenomics-equipe.spec.ts
    - tests/unit/tokenomics-equipe.spec.ts
    - tests/fixtures/idioma/tokenomics-equipe.arquivos
signed_off: true
signed_off_by: supervisor:Valentina
signed_off_at: 2026-12-24T18:41:01Z
signed_off_sig: hmac-sha256-v3:705d1b9b:badb2e5e47f3e4e73073b47eb42cae5d2e668f2fe64e33fbf86ffaebf8aa5c30
accepted_tier: 1
accepted_attempt_id: 8846d447-8a61-45b2-9f77-9e0117342e6d
accepted_authorization_ref: hmac-sha256-v3:705d1b9b:badb2e5e47f3e4e73073b47eb42cae5d2e668f2fe64e33fbf86ffaebf8aa5c30
acceptance_record_digest: sha256:48d133e915018c48729683353d9c2ff61cee5d98cf02499fe2c905ca0bec45f5
---
Papel: worker Luna | especialista-telas; leia a definição dela e atue como tal.
Modelo de partida: Haiku 5.5 `medium` (blocos e janelas); sobe para Sonnet 5.6 `low` se B-8 ou B-9 reprovarem duas vezes (foco da janela e atualização ao vivo).

# Tokenomics, equipe: os quatro últimos blocos e as janelas

## Pedido do dono
- P1 (23/12 15:35): "vamos criar nova aba, Tokenomics [...] Nesta aba quero um storytelling, com filtros também, e gráficos, comparando o nosso tokenomics, nível de autonomia, quantidade de horas em paralelo versus horas de um dia, dados sobre produtividade de uma equipe semelhante que você vai me ajudar a estimar supostamente para as mesmas tarefas e kanban para cada período, ou factory, ou tarefa"
- P2 (23/12 15:35): "Quero comparar a eficiência de uma factory x seu concorrente Humano e sugestões da própria factory para os pontos para uma pessoa ou mais fazerem seus HITL"
- P3 (23/12 15:35): "Quero que um dos cards seja o Engenheiro X vezes (10x , 25x, 100x), calculado comparando eu sozinho (1 engenheiro AI-Native) com a Dark Factory versus o estimado para uma equipe de N pessoas e papéis"
- P4 (23/12 15:35): "Pode buscar na internet fontes, vídeos do youtube [...] pode procurar blogs, postagens, sites da anthropic, microsoft, google, snowflake, databricks"
- P5 (23/12 15:35): "Nesta aba é para ter um conteúdo mais Humano de se ler, pode usar outras cores, Imagens de alta qualidade livres e grátis, Desenhos que você gerar para comparar por exemplo a factory com um time. Seja criativa"
- P6 (23/12 15:46): "Apenas o RESUMO que você fizer do livro deve ser usado"
- P7 (23/12 19:08): "eu quero todas ao vivo, com opção de pausar"
- P8 (24/12 11:25): "Sim, pode construir"

## Context
- Fonte única da tela: `tests/fixtures/tokenomics-amostra.html` (484 linhas, já no painel-v1). Ela vale sobre qualquer texto deste contrato: se divergirem, vale a amostra. Não redesenhe, não reescreva texto, não acrescente bloco. Não ler nada fora desta pasta.
- Os blocos desta folha, na amostra: `b4` Quanta autonomia (função `b4`, linhas 306-312; régua na linha 310); `b5` E se fosse uma equipe? (função `b5`, linhas 347-361; botões de equipe em `botoes`, linha 314; prazo e custo em 348-357; "Ver a conta" em 358); `b7` Onde você entra (função `b7`, linhas 397-404; cartões `card`, linha 399; sugestões em `sugestoes`, linhas 380-396); `b8` Como contamos (função `b8`, linhas 411-419). Apoio: `fraco` (315-326), `gente` (327-333), `custo` (334-343), `outros` (344-346), `divergencia` (405-410), `escala` (362-368, só o Engenheiro, folha historia, não usar aqui).
- Janelas na amostra: `<dialog id="dlg">` (linha 129); `abreDlg` e `tarefa` (linhas 458-462); clique em `data-num`, `data-tarefa` e `data-fonte` (linhas 463-484); `ref` com `data-fonte` (linha 170); Esc fecha o índice (linha 454). A amostra NÃO devolve o foco ao gatilho: isso é da página.
- Ao vivo na amostra: `render()` (linhas 423-429) guarda os `details[data-d]` abertos e `#como`, e refaz só o conteúdo dos blocos. A amostra não tem ao vivo nem pausa.
- Contas: `src/lib/tokenomics.ts`. Importar, não duplicar. Nomes reais: `calc(dados, cfg, filtro)`, `nivel(t)`, `nivelDaFactory(niveis)`, `prazo(H, time)`, `folha(time)`, `custoTime(dias, salarios, time)`, `sugestoes(c, dados)`, `avisos(c)`, `custoFactory(c, cambio)`, `faixa`, `mediana`, `soma`, `uteis`, `dia`, `foraDe`, `produto`. Tipos: `Conta`, `Filtro`, `ContasJson`, `TokenomicsConfig`, `Sugestao`, `Time`. A lib não muda nesta folha.
- Dados de teste: `tests/e2e/tokenomics-dados.ts`. `DADOS` (uma equipe, de 8 pessoas, da folha historia) e `DADOS_TRES` (três equipes: 3, 8 e 20 pessoas; `DADOS_DEPOIS_TRES` tem a T8 concluída). Tudo inventado. Os testes desta folha usam `DADOS_TRES`.
- Configuração: `config/tokenomics.json` já tem `times` (3, 8 e 20 pessoas), `cambio`, `fontes` e `fotos`. Não editar.
- Barra e rota: fora desta folha (a rota `GET /api/tokenomics` é da folha `tokenomics-conta`).

### Arquivos desta folha (9 fora de `tests/`; limite 12)
- Existem (touches): `src/app/tokenomics/page.tsx` (ordem dos oito blocos, índice, janela de fonte, uma só pausa); `src/components/tokenomics/saiu.tsx` (o tipo `Janela` ganha `{ tipo: "fonte", n }`, com título e conteúdo); `src/components/tokenomics/dia.tsx` (só a linha 82: a hora de São Paulo sai de `toLocaleString` e vem de `horaDeSP` em `format.ts`, sem mudar o texto); `src/components/format.ts` (ganha `horaDeSP`); `src/components/tokenomics.css` (régua, cartões de sugestão, tabela de equipe, citação e janela, com `var(--tk-*)`); `src/i18n/tokenomics.json` (textos novos).
- Criados: `src/components/tokenomics/autonomia.tsx` (bloco 4), `src/components/tokenomics/equipe.tsx` (bloco 5), `src/components/tokenomics/onde.tsx` (bloco 7), `src/components/tokenomics/como.tsx` (bloco 8).
- Testes (fora do limite): `tests/e2e/tokenomics-equipe.spec.ts` e `tests/unit/tokenomics-equipe.spec.ts` (criados, TE-1 a TE-11 e TKE-1 a TKE-4); `tests/fixtures/idioma/tokenomics-equipe.arquivos` (criado, lista os quatro arquivos novos); `tests/e2e/tokenomics-dados.ts` (já editado: `DADOS_TRES`); `tests/e2e/tokenomics-historia.spec.ts` (TH-14 removido, porque afirmava a ausência destes blocos) e `tests/unit/tokenomics-historia.spec.ts` (TKH-5 removido, pelo mesmo motivo).

## Goal
Você abre a aba Tokenomics, lê de cima a baixo os quatro últimos blocos (autonomia, equipe, onde você entra e como contamos) e vê em que nível a factory trabalha, o que uma equipe de 3, 8 ou 20 pessoas levaria para as mesmas tarefas, onde a sua presença rende mais e de onde sai cada conta. Números estimados vêm tracejados, com faixa e a palavra "estimativa". Os números que mudam ao vivo trocam no lugar, sem a página pular e sem fechar o que você abriu, e a pausa é a mesma do resto do painel.

## Behavior
- **B-1** — Depois dos quatro primeiros blocos, a página tem, nesta ordem, `#b4` (Quanta autonomia), `#b5` (E se fosse uma equipe?), `#b7` (Onde você entra) e `#b8` (Como contamos). O índice (amostra linha 122) tem os oito links, e cada um aponta para uma seção que existe [pedido: "Nesta aba quero um storytelling, com filtros também, e gráficos"]. Prova: TE-1.
- **B-2** — A autonomia (amostra `b4`) é uma régua `ol.regua` de cinco itens, do nível 5 ao 1 (`li .n`), com a contagem de tarefas em cada nível ("3 tarefas", "2 tarefas", "1 tarefa", "nenhuma"). O nível da factory vem marcado (`li[aria-current="true"]`, "← aqui") com a frase "A factory está no nível N: nome." e a regra ao lado ("Tarefa sem parada é nível 5…"). Os cinco níveis são de Feng, McDonald e Zhang (2025), com o link de fonte. Em Tudo, a soma da régua (3 + 2 + 1 = 6) é o número de "tarefas concluídas" de `#b3`. Prova: TE-2, TKE-3a, TKE-3b [pedido: "comparando o nosso tokenomics, nível de autonomia"].
- **B-3** — Onde você entra (amostra `b7`) mostra as sugestões de `sugestoes(c, dados)`: paradas e tarefas refeitas registradas, até três cartões (`.sugs .card.sug`), com "Pede de você:", "O que está em jogo:" e "Ver N tarefas de origem" (`details`). Cada tarefa da origem é um `[data-tarefa]` que abre a janela da tarefa. Nenhuma sugestão afirma causa que não foi medida. Sem sugestão, a frase da amostra ("Neste recorte não há parada nem tarefa refeita registrada.") [pedido: "sugestões da própria factory para os pontos para uma pessoa ou mais fazerem seus HITL"]. Prova: TE-3, TKE-3d.
- **B-4** — Nenhuma estimativa parece medida (R-14). O estimado tem borda tracejada (`.est`, amostra linha 49) e, na faixa, pontilhada (`faixaA`), e a palavra "estimativa" no próprio texto. O medido tem borda cheia (`.med`, linha 50). As barras começam em zero: a primeira barra de cada trilho encosta na borda esquerda dele [pedido: "dados sobre produtividade de uma equipe semelhante que você vai me ajudar a estimar"]. Prova: TE-4, TKE-4.
- **B-5** — A equipe (amostra `b5`). Os botões `[data-time]` ("Equipe de 3", "Equipe de 8", "Equipe de 20", vindos de `times`, em ordem crescente) trocam a conta, e o de 8 começa marcado (`aria-pressed="true"`). Prazo: horas de pessoa ÷ (quem constrói × horas úteis), em faixa (baixo com 6 h úteis, provável com 5 h, alto com 4 h). Em Tudo, com DADOS_TRES, a equipe de 8 tem "provável 4,1 dias úteis"; a de 3, "provável 10 dias úteis" e faixa "de 7,0 dias úteis a 15 dias úteis" (de 84 h a 120 h de pessoa). Prazo da equipe em dias úteis; o da factory, em dias corridos. Custo em faixa, com "Você paga assinatura…" (preço de tabela, não cobrança). "Ver a conta" (`details[data-d="conta"]`) traz a tabela `table.sal` da equipe escolhida. Trocar de equipe não fecha o que está aberto [pedido: "versus o estimado para uma equipe de N pessoas e papéis"]. Prova: TE-5, TKE-3c.
- **B-6** — Os filtros (período, factory e tarefa, do topo da página) reescrevem os blocos 4 a 8 sem recarregar. Com uma tarefa escolhida: "Esta tarefa ficou no nível N: nome." e "A mesma tarefa, feita por pessoas". Com uma tarefa que não terminou, a régua usa o nível do registro e o bloco 3 diz que ela não terminou. Com "Sem factory", a equipe não aparece (sem `[data-time]`) e a frase diz por quê. Nenhum número inventado para o que a conta não permite [pedido: "com filtros também"]. Prova: TE-6.
- **B-7** — O livro entra com duas citações na página (`blockquote`: a do bloco 3 e a do bloco 5), cada uma com autor, obra, ano e página no `footer`: "EJEKE, Patrick. Tokenomics. 2022, p. 82". A citação em inglês sai palavra por palavra, como no livro. Em pt, a tradução "(tradução nossa)" aparece. Em es e en, ela sai só em inglês (D-B). Só o resumo do livro é usado [pedido: "Apenas o RESUMO que você fizer do livro deve ser usado"]. Prova: TE-7, TE-7b.
- **B-8** — Janelas: `[data-num]` abre "De onde vem o número" (a lista das tarefas da conta); `[data-tarefa]` abre a janela da tarefa (a tabela da amostra, linhas 459-462, com "Relógio (medido)" e as demais linhas); `[data-fonte]` (`button.ref`) abre "Fonte N" com o texto da fonte. As três usam o mesmo `<dialog>` da página (`abre`, `fecha` e `volta`): Esc fecha, e o foco volta ao gatilho. A janela de fonte entra como `Janela` do tipo `fonte` em `saiu.tsx`. `Provenance.tsx` não entra: ela abre a proveniência de métricas (`/api/provenance`), e a amostra mostra as fontes da tabela `fontes` [pedido: "kanban para cada período, ou factory, ou tarefa"]. Prova: TE-8.
- **B-9** — Ao vivo, sem pular (R-18). Uma tarefa que termina com a página aberta muda o número em até 15 s, no lugar: a régua de nível 5 vai de 3 para 4 tarefas, a de "tarefas concluídas" vai a 7, e `#b5` não muda de posição (±1 px). Os blocos abertos (`details[data-d]` e `#como`) continuam abertos. A pausa é a da peça comum `AoVivo` (pílula com "Pausar atualização", "Pausado" e "Retomar atualização"): a página não tem outro botão de pausa. Pausada, nenhum pedido novo sai [pedido: "eu quero todas ao vivo, com opção de pausar"]. Prova: TE-9 (só na página).
- **B-10** — Layout e contraste (R-17). Em 1272 × 649, 984 × 662 e 390 × 844, nos dois temas, nada rola de lado (`scrollWidth <= innerWidth`), o contraste de cor passa no axe, e nenhuma linha de texto dos blocos 4 a 8 passa de 66 letras (cada linha mede no máximo 66 vezes a largura do "0" da letra dela). Vale para os textos em todos os idiomas [pedido: "Nesta aba é para ter um conteúdo mais Humano de se ler"]. Prova: TE-10.
- **B-11** — Três idiomas. Em es e en, os quatro títulos saem traduzidos e nenhum título em português aparece em `main`. Os textos novos entram em `src/i18n/tokenomics.json` como `"português": ["espanhol", "inglês"]`, e os quatro arquivos novos estão em `tests/fixtures/idioma/tokenomics-equipe.arquivos` [pedido: "Nesta aba é para ter um conteúdo mais Humano de se ler"]. Prova: TE-11 (só na página), TKE-2, e os testes de idioma que já existem.
- **B-12** — Números só por `src/components/format.ts` e cores só por token `var(--tk-*)`, claro e escuro. A hora de São Paulo de `dia.tsx` (linha 82) sai de `toLocaleString` e vem de `horaDeSP` em `format.ts` (D-E). Prova: TKE-1 e TKE-4 (e TKH-3/TKH-4 da folha historia, que continuam valendo) [pedido: "pode usar outras cores"].

## Decisões
- **D-A (sem dado).** A amostra tem frases com "sem dado" nos blocos desta folha ("Sem dado sobre paradas neste recorte.", "Sem dado sobre as duas estimativas neste recorte.", "E se fosse uma equipe? sem dado sobre equipes."). Carrega-se a decisão da folha historia: a frase sai e o valor "sem dado" fica sozinho na posição dele. Não é gate desta folha; confirmar com o dono antes do bind. Nenhum teste desta folha reprova a amostra por frase.
- **D-B (citação).** A tradução "(tradução nossa)" é só do português. Em espanhol e inglês, a citação sai só em inglês, com autor, obra, ano e página (TE-7b, só na página).
- **D-C (três equipes).** Os tamanhos vêm de `times` da resposta; sem `times`, do `config/tokenomics.json` (3, 8 e 20). A de 8 é a inicial (é a que a cena usa). Nenhuma equipe nova é inventada na tela.
- **D-D (uma pausa só).** `page.tsx` tem hoje um `Pausa` próprio (linhas 41-47 e 215) além do botão de `AoVivo.tsx` (linha 192). Sai o `Pausa` da página, e fica o da peça comum: é ele que o teste de ao vivo busca. Se a peça comum não estiver visível fora do painel aberto, a correção é no `AoVivo`, não numa segunda pausa.
- **D-E (hora de São Paulo).** `dia.tsx` linha 82 usa `toLocaleString` para a hora de São Paulo (ela decide o aviso "(só madrugada)"). Essa conta sai para `horaDeSP(geradoEm)` em `format.ts`, com o mesmo resultado; o texto não muda.
- **D-F (pontos, R-4).** Fora desta folha. A amostra não tem cartão de pontos nos blocos 4 a 8 (o "Pontos" da amostra está só na janela da tarefa, que já existe). A conta por pontos (A-2) é da folha `tokenomics-conta`.
- **D-G (quadro).** O quadro do recorte em cartões (R-11) já está no bloco 3 da folha historia (`Cartao`, com "ver todas"). Não se refaz aqui.

## Bordas
- entrada: tarefa sem `pessoa`, com `pessoa.provavel` nulo, e a factory com uma tarefa concluída sem estimativa (T9): o prazo e o custo usam só as 5 estimadas e a frase diz "(parcial: 5 de 6)"; sem tarefa estimada, "sem estimativa" no lugar do número (TE-5, parte do parcial). (tests/e2e/tokenomics-equipe.spec.ts)
- legado: n/a — a folha só lê campos que existem na resposta (`times`, `nivel`, `paradas`, `pessoa`); contas antigas são da folha da conta (TK-2 em `tests/unit/tokenomics.spec.ts`).
- colisao: tarefa e factory escolhidas ao mesmo tempo: a tarefa manda, e o filtro de factory volta a "Todas". É a regra da folha historia (TH-7), que esta folha não muda. Os blocos 4 a 8 seguem o mesmo estado. (tests/e2e/tokenomics-historia.spec.ts, TH-7)
- tempo: a janela de dias é a do filtro, com `dia()` de São Paulo. A equipe usa a mesma janela. A prova é da folha historia (TH-6). n/a — não há campo de data próprio nesta folha.
- formato: n/a — o caso "menos de 0,1 dia útil" não aparece no dado inventado (o menor prazo é 2,8 dias úteis em Tudo). A regra fica na função `dias` da amostra e não é testada aqui.
- falha: n/a — a amostra não mostra erro de resposta. O aviso de conexão é o da pílula ao vivo, e está provado em TE-9.
- real: n/a — folha de tela; os dados reais não entram no repositório, e a prévia é conferida depois da entrega.

## Uma folha só
Os nove arquivos fora de `tests/` entram juntos, numa folha: os quatro blocos, as janelas, a ordem, a pausa única, a hora de São Paulo e os textos. Os testes desta folha são a prova dela e não mudam depois do bind.

## Textos (pt → es, en)
- Os textos em português são os da amostra, nas linhas citadas acima. Copie-os como estão, sem reescrever. Use `t("...")` ou `tk("...")` como a aba já faz, e `traduz` para o que vem pronto do servidor (as frases de `sugestoes` e `avisos` da lib).
- es e en: traduzir no tom da amostra, com os mesmos `{lugares}`. Entram em `src/i18n/tokenomics.json` no formato `"português": ["espanhol", "inglês"]`.
- Citação: a inglesa sai palavra por palavra (D-B). Não traduzir o título do livro.
- Papéis (tabela de salários): a inicial é maiúscula ("Engenheiro de software", "Gerente de produto", "Engenheiro de qualidade"), e em es e en a concordância segue o gênero do nome do papel. Os nomes vêm dos dados e não se reescrevem na tela.
- Lista de textos novos (para o worker conferir o que entra): "Quanta autonomia"; "Tarefa sem parada é nível 5." e os cinco níveis com a descrição da amostra; "A regra."; "A factory está no nível"; "Esta tarefa ficou no nível"; "Estas tarefas estão no nível"; "E se fosse uma equipe?"; "Equipe de"; "estimativa"; "Prazo"; "Custo"; "Você paga assinatura"; "O que os outros mediram"; "Onde esta estimativa é fraca"; "Ver a conta: quem está na equipe e os salários"; "Onde você entra"; "Pede de você:"; "O que está em jogo:"; "Ver mais"; "Como contamos"; "Abrir a conta, as premissas e as fontes"; "Os limites"; "Fontes"; "De onde vem o número"; "Fonte".

## Success Criteria

```bash
# eval_1: tipos e as contas da folha (até 2 min)
eval_1() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  npm run typecheck 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/tokenomics-equipe.spec.ts tests/unit/idioma.spec.ts 2>&1 | tail -40 || return 1
  npx vitest run tests/unit/tokenomics-historia.spec.ts 2>&1 | tail -40
}
# eval_2: build e a tela, com a trava só em volta do Playwright
eval_2() {
  set -o pipefail
  cd "$(git rev-parse --show-toplevel)" || return 1
  export LD_LIBRARY_PATH="$HOME/miniconda3/envs/dev-env/lib"
  npm run build 2>&1 | tail -20 || return 1
  git checkout -q -- next-env.d.ts 2>/dev/null || true
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-equipe.spec.ts --reporter=line 2>&1 | tail -60 || return 1
  flock /tmp/agent-observatory-e2e.lock npx playwright test tests/e2e/tokenomics-historia.spec.ts --reporter=line 2>&1 | tail -60
}
```

## Validation Card

```yaml
success_criteria:
  - id: eval_1
    description: "tipos, contas da folha e estilo do estimado (TKE-1 a TKE-4) e a folha anterior (TKH)"
    runnable: bash
    check_type: deterministic
    verifies: [B-2, B-3, B-4, B-5, B-12]
    terminal: false
    expected_duration_sec: 120
  - id: eval_2
    description: "a tela dos blocos 4 a 8 (TE-1 a TE-11) e a folha anterior (TH)"
    runnable: bash
    check_type: deterministic
    verifies: [B-1, B-2, B-3, B-4, B-5, B-6, B-7, B-8, B-9, B-10, B-11]
    terminal: true
    expected_duration_sec: 420
retry_policy:
  max_iterations: 3
  circuit_breaker_no_progress: 2
  on_terminal_failure: park_with_context
agent_contract:
  version: 2
  read: [intent, behavior, contract, guardrails]
  produce: [code]
  required_tools: [git, bash]
  timeout_minutes: 60
  sandbox_type: host
  output_artifacts: []
  mcp_dependencies: []
  emit: [pass, fail, retry_with_reason, parked_with_context]
  backend_metadata: {}
```

## Não está nesta folha
- Rota `GET /api/tokenomics` (folha `tokenomics-conta`) e a resposta real. Os testes usam a resposta inventada de `tests/e2e/tokenomics-dados.ts`.
- Blocos 1 a 3 e o quadro do recorte (folha historia). O quadro em cartões já está no bloco 3.
- Pontos (R-4) e a conta por pontos (A-2): folha da conta (D-F).
- Fotos (R-15): nenhum dos blocos 4 a 8 tem foto na amostra.
- Editar `config/tokenomics.json`, `src/lib/tokenomics.ts`, `src/app/tokenomics/` fora do que a lista de arquivos libera, e os testes da folha historia além de TH-14 e TKH-5.
- Estimativas de pessoa lidas de qualquer lugar fora desta pasta.

## Rollback Plan
Reverter os nove arquivos da folha e os dois testes da folha historia (TH-14 e TKH-5), e estacionar com contexto. O `Pausa` da página volta junto, sem duplicar a pausa do `AoVivo`.

## Exit Check

```bash
eval_1 && eval_2
```

## Papéis
- supervisor: Valentina | agentspec:architect:genai-architect
- worker: Luna | especialista-telas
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
