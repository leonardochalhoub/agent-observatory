# Spec do que falta: agent-observatory, painel-v1 (2026-12-14)

Substitui a tabela de estados de `SPEC_PRODUTO_FINAL_AGENT_OBSERVATORY.md` (2026-12-13). As regras de produto, a seção 2 (DESIGN) e a seção 3 (EVALS) daquele arquivo continuam valendo. Base: `origin/painel-v1` @ d060bde.

## 1. Estado de cada requisito

| R | Requisito | Estado em d060bde | Tarefa |
|---|---|---|---|
| R1 | Claude Code e Codex ingeridos | FEITO | — |
| R2 | Ligar workers e juízes a quem os chamou | FEITO na execução "Terminar o E2E da Escola Sem Diploma" (1 supervisor, 3 workers, 8 juízes); conferir o dourado R2 no e2e (E-ARCH vermelho) | T3 |
| R3 | Histórico, contexto, entradas, saídas, decisões | PARCIAL: painel de detalhe com 4 abas (PRs 55 e 65). Decisões vazias no supervisor; Chamadas sem tokens; painel abre no fim da página e sem limite; pensamento vazio descartado na ingestão (E-HISTUI) | T2 |
| R4 | Modelos e tempo real | PARCIAL: ao vivo A, B1 e B2 (PRs 57, 61, 63). Falta o B3 (escrita num worker avisa o worker e os ancestrais, e não as execuções sem ligação) e o teste `reconexao` P8 instável | T4 |
| R5 | Papel dos bots | FEITO (PR 59) | — |
| R6 | Tokens, custo e tempo no hover e no cartão | FEITO | — |
| R7, R8, R11, R26 | Grafo em camadas, juiz em linha própria, zoom e centralizar | FEITO | — |
| R9, R10 | Juiz nunca sozinho; tipo do juiz | FEITO (PR 31: 471 de 570 juízes ligados; 99 sem prova ficam ocultos) | — |
| R12 | Nomes legíveis, nunca UUID | PARCIAL: nós com título; a Tabela não tem coluna Nome (código pronto no commit 330a7b1, sem merge) | T1 |
| R13 | Busca, filtros, voltar/avançar | A CONFERIR pelos e2e vermelhos | T3 |
| R14 | Cartão: modelo, temperatura, effort, custo, contexto máximo, selo >200k | PARCIAL: falta o effort (está no registro `assistant` do Claude Code e no `turn_context` do Codex) | T5 |
| R15 | Sem coluna duplicada sem filhos | FEITO | — |
| R16 | Spans: cascata, detalhe, filtro, totais iguais à soma | FEITO na lista de Passos; falta o effort por chamada | T5 |
| R17 | Tabela de agentes | FEITO (PRs 47 e 51), menos a coluna Nome | T1 |
| R18 | Máx. 30 linhas visíveis | PARCIAL: o painel de detalhe passa do limite | T2 |
| R19, R20 | FinOps e gráficos | FEITO (PRs 34 e 37); legenda e clique no dia a conferir pelos e2e | T3 |
| R21 | Evals de fidedignidade | contínuo | todas |
| R22 | Reconciliação local | FEITO (PRs 48 e 53) | — |
| R23 | Pontos do Designer | A CONFERIR pelos e2e vermelhos (layout E-UI) | T3 |
| R24 | e2e verde | NÃO: cerca de 13 vermelhos antigos. Cartão E-CARD-1/3/4, grafo E-ARCH, layout E-UI, procedência E-PROV x3, sem-dado E-NODATA x2, totais E-LABEL, E-HISTUI e E-LIVE | T2, T3, T4 |
| R25 | Prévia estável em :4400 | NO AR: `next start` em `~/.local/share/obs-previa` (não há serviço systemd). Nunca derrubar sem subir de novo na mesma folha | todas |
| R27 | Vercel com autenticação e só métricas sanitizadas | FORA deste ciclo | — |
| R28 | Um PR painel-v1 → main, sem deploy | NÃO | T6 |

## 2. Tarefas, uma por vez

Regra do dono: um supervisor com seus workers por vez. A tarefa seguinte, com outro supervisor e outros workers, só começa quando a anterior terminar. O supervisor quebra a tarefa em folhas com a /fabrica e o task-spec (TaskPlan e Task-Specs assinados). As folhas abaixo são sugestão; o supervisor pode fatiar mais.

### T1. Coluna Nome na Tabela (R12, R17)
- **Folha:** entrega do commit 330a7b1. O executor faz o merge do painel-v1 e resolve os conflitos.
- **Pronto quando:** a coluna Nome vem logo depois de Papel, com o mesmo título do nó; é ordenável; corta com "…" e mostra o nome completo no title; nunca mostra UUID.
- **Commit da spec:** esta spec entra no repositório como `.claude/sdd/features/SPEC_RESTANTE_PAINEL_V1.md`, no PR desta tarefa.

### T2. Painel de detalhe completo (R3, R18)
1. **detalhe-decisoes:** decisões estruturais, cada uma com a fonte:
   - delegou a <filho>: <tarefa>;
   - pediu julgamento, com o veredito;
   - modelo e esforço, na primeira chamada e quando mudam;
   - compactou o contexto.
   Quando não há nada, mostra "Nenhuma decisão registrada pela fonte".
2. **detalhe-chamadas:**
   - cada chamada mostra hora, modelo, os quatro tokens, custo e "ver a fonte";
   - a soma das chamadas é igual ao total;
   - "sem dado" quando falta usage;
   - no máximo 30 linhas, com "mais N";
   - a asserção da linha 27 do E-HISTUI passa a esperar "sem dado".
3. **pensamento-vazio:** reaproveita o commit 2358b5c. A causa é o `if (body)` em `claude-code.ts` e `codex.ts`. Casos:
   - texto vazio vira "pensamento · texto omitido pelo provedor";
   - `redacted_thinking` vira "pensamento · protegido pelo provedor";
   - o E-HISTUI fica verde.
4. **detalhe-layout:**
   - ao abrir, a página rola até o painel e põe o foco na primeira aba; Esc fecha e devolve o foco ao nó;
   - blocos longos mostram as primeiras 30 linhas, com "ver tudo";
   - listas mostram no máximo 30 itens, com "mais N".

### T3. e2e verde (R24, com R2, R13, R19, R20 e R23)
Para cada vermelho antigo, a folha decide uma de duas coisas, com a justificativa no PR:
- **asserção desatualizada** por regra posterior do dono: muda o teste e cita a regra;
- **defeito real:** corrige o produto.

Teste instável tem a causa achada e o isolamento corrigido. Nunca se afrouxa nem se pula uma asserção. As folhas são por grupo:
- cartão: E-CARD-1/3/4 (`card-open` não existe mais);
- grafo e layout: E-ARCH e E-UI;
- procedência: E-PROV x3;
- sem dado e totais: E-NODATA x2 e E-LABEL.

**Pronto quando:** o e2e completo fica verde em 3 rodadas seguidas, exceto E-LIVE e `reconexao`, que são da T4.

### T4. Ao vivo, final (R4)
- **ao-vivo-b3:** uma escrita num worker avisa o worker e as execuções acima dele, e não as execuções sem ligação. Reaproveita as branches `leaf-ao-vivo-b3-c2` e `task/ao-vivo-b3-c2`.
- **reconexao-p8:** achar a causa da instabilidade (relógio, ordem ou carga) e corrigir o isolamento.

**Pronto quando:** E-LIVE e `reconexao` estão verdes no e2e completo.

### T5. Effort (R14, R16)
- O effort é lido do campo `effort` do registro `assistant` (Claude Code) e do `turn_context` (Codex).
- Aparece no cartão, na Tabela e em cada chamada. Sem dado mostra "não registrado", nunca um padrão presumido.

### T6. Julgamento único e PR final (R28)
Só depois que a cota do Codex voltar (por volta de 2026-12-19):
1. Juiz Codex sobre o diff painel-v1 → main. Ele recebe a lista dos merges marcados "Sem juiz" e as correções feitas fora do loop (por exemplo, o apoio `openCard` do PR 65).
2. Cada achado é corrigido em folha própria.
3. PR final painel-v1 → main, sem deploy. Só faz o merge quando o dono pedir.

## 3. Regras de processo (lições de 2026-12-14, valem em toda folha)
1. **Tamanho:** toda folha é declarada S, nunca XS. A estimativa inclui a conferência (duas suítes completas mais a espera pelo cadeado, cerca de 30 min).
2. **Ponto de partida:** branch nova a partir do origin/painel-v1 mais recente. Se o painel-v1 andar, faça merge antes da conferência.
3. **Behavior e testes:** todo B-n tem pelo menos um teste citado no Validation Card. Antes do bind, a lista B-n → teste vai no spec.
4. **Evals:**
   - cada eval falha no ponto de partida antes do bind (rc diferente de 0); "ALL evals already pass" é parada;
   - cada arquivo de teste novo roda sozinho, com `test -f <arquivo> &&`;
   - teste vermelho na base nunca entra num eval, exceto o teste que é o alvo da folha.
5. **Cadeado da máquina:** todo e2e e todo vitest completo rodam com `flock /tmp/agent-observatory-e2e.lock <comando>`.
6. **Base compartilhada:** o e2e da base roda uma vez por SHA do painel-v1, e o resultado fica em `/tmp/obs-e2e-base/<sha>.txt`, com um teste vermelho por linha e gravação atômica.
7. **Teste instável:** repete só ele, com `--repeat-each=5`.
8. **Build:** num worktree novo, rode `npm run build` antes do e2e.
9. **Spec substituído:** sai de `cvg/tasks` e vai para `factory/substituidas/`.
10. **`folha.py progresso`:** um PARADO durante a espera pelo cadeado ou durante a conferência é falso alarme. Confira o tempo real contra o limite duro.
11. **Workers do supervisor:** no máximo 2 executores ao mesmo tempo, e só com caminhos de escrita disjuntos.
12. **Modelo:**
    - executor começa em Haiku 5.5, com esforço pelo tipo (A medium, B high, C xhigh);
    - se travar, sobe para Sonnet 5.5 low e depois para Sonnet 5.5 medium;
    - se falhar de novo, estaciona.
13. **Sem juiz (decisão do dono, até a cota do Codex voltar):**
    - conferência limpa em worktree novo: `npm ci`, build, typecheck, unidade, evals e e2e completo, sem vermelho novo contra a base;
    - PR com a primeira linha "Sem juiz: cota do Codex esgotada, decisão do dono em 2026-12-14. Julgamento único do painel-v1 antes do PR final para main.";
    - merge;
    - `folha.py fim` sem `--aceita`.
14. **Prévia:** depois de cada merge, atualize `~/.local/share/obs-previa` a partir do origin/painel-v1, com `npm run build`, e reinicie `PORT=4400 npm run start` com setsid e nohup. Confira HTTP 200 pelo PowerShell do Windows. Tire screenshots com o Playwright do WSL (`LD_LIBRARY_PATH=/home/leochalhoub/miniconda3/envs/dev-env/lib`), porque o Edge headless trava com o SSE aberto.
15. **Dados:** os dados reais têm conteúdo pessoal. Nunca copie texto de mensagem para PR, commit, relatório ou fixture: no git só entram fixtures sintéticas.
