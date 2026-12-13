# Passagem: estado da fábrica (2026-12-13, fim da sessão do worker)

Esta seção e as seguintes bastam para continuar. Branch `painel-v1` (enviado). Coordenador: `orca_session_id:e7e07a01-2bf4-4d6d-9dc6-252aa662f74f`. Um worker novo por leaf.

## Aceito e enviado
- `tela-a-servidor` (API, adapters, SSE).
- `finops-docs` (README, `.gitignore`; codex UPHELD na 2ª rodada).
- Antes: `nucleo-dados-v7`, `servidor-v2`, `evals-e2e-v12`.

## 1. `tela-b-finops`: NÃO aceito, parado
- Spec: `cvg/tasks/T-20261213-tela-b-finops.md` (assinado; o `Behavior` tem as propriedades P4, P8, P9, D1-D7, F1-F5 e o desenho de store único).
- Código mais recente: branch local `loop/T-20261213-tela-b-finops-1863526` (src e tests). Testes: `tests/e2e/reconexao.spec.ts` nesse branch.
- Único bloqueante aberto: `Num` em `src/components/Provenance.tsx` compara o texto formatado; US$ 1,001 para 1,003 não muda o texto e a fonte velha fica aberta ou pendente. A fonte deve fechar pelo valor bruto/dado novo, não pelo texto. Obs: o teste F4 precisa cobrir colisão de arredondamento.
- Como rodar: branch novo a partir de `painel-v1`; atualizar o spec (F4 + gate), `cvg tasks gate --stamp`, commit; `git checkout <branch do código> -- src tests`, acrescentar o teste que falha, commit; `cvg bind --task`, commit; `cvg loop --issue <spec> --agent claude --model sonnet --effort low --verify --judge codex --base <commit da assinatura>`. `CVG_HOME=~/caixa-forte-app/.agents` (só leitura), `LD_LIBRARY_PATH=~/miniconda3/envs/dev-env/lib`. O trabalho do executor fica sem commit no worktree `/tmp/cvg-wt-*`: commitar antes de remover.
- Limite: a escolha do dono deu 2 rodadas e as duas foram usadas. A skill `fabrica-licoes` hoje permite novo ciclo sem chamar o dono e estaciona após 2 ciclos; o B já passou disso, então confirme com o coordenador antes de rodar.

## 2. `tela-c-execucoes`: assinado, não julgado; depende do B
Usa `data.ts`, `Fields`, `format`, `Provenance` do B. Base no branch local `wip-tela`; o adapter do Claude (pensamento vazio) é deste leaf. Achados antigos a cobrir: P1 (filhos sem papel agrupados por tipo), P7 (regra de `cache_write` do Codex), P8 (reconexão), P9 (execução cortada no período), botão Voltar. O `Behavior` do spec manda. Stash `painel-v1-tela-v2-passe2-task_684dab6328cf` (46378462895f54413cd4e226caebed25424d0d59): não apagar.

## 3. Juízes na arquitetura visual (requisito novo do dono, não iniciado)
- Cada julgamento aparece como nó de juiz, inclusive 2 rodadas do mesmo leaf, juízes diferentes e `codex exec` / `cvg verify` fora do loop. Um mesmo trace pode ter vários.
- A ligação é sempre entre SUPERVISOR e juiz (não entre executor e juiz); o executor julgado é informação da ligação. Sem evidência, marcar como inferida; nunca inventar.
- Mostrar veredito (UPHELD/REFUTED), rodada, modelo, tokens, custo e tempo quando a fonte tiver. Hoje os juízes aparecem sem dado.
- Cartão mostra temperatura junto do modelo: transcripts do Claude Code e logs do Codex desta máquina não a registram, então "não registrada", nunca um padrão presumido. Mostrar o effort (o Claude registra). Se juiz ou executor nossos passarem temperatura explícita, gravar no ledger e exibir.
- O tipo de cada juiz fica sempre visível. Referência: tipos de judges do Databricks (MLflow GenAI: correção, relevância, segurança, groundedness, guidelines, customizado); conferir a documentação oficial antes de fechar a lista. Só rotular quando o ledger ou o prompt registrar; senão "tipo não registrado".
- Gravar `judge_type` (e `judge_temperature`) em toda linha nova de `factory/runs.jsonl`.

## 4. Depois do B e do C
Conferência local com dados reais (`npm run ingest`, `npm run reconcile`, API em 127.0.0.1; nada no git), ainda não feita. No fim, um PR único `painel-v1` para `main`, sem merge e sem deploy.

## Regras

- Regra do dono (opção B, estrita): só entra o que o juiz aprovar. Tentativas esgotadas = spec substituta com a lista fechada de propriedades a provar; lacuna nova real entra na lista. Ledger: ausente = null.
- Nada é aceito com achado do juiz aberto. Tudo passa pela `/fabrica`.
- Juiz indisponível = `AWAITING_JUDGE`; nada é aceito sem ele nem com outro juiz.
- Só dados sintéticos no git. Conferência com dados reais é local.
- Sem deploy. Não mexer no branch main nem no caixa-forte-app.
- O plugin AgentSpec recria `.claude/agents/` no início da sessão: mova para fora antes do aceite (senão `BLAST_RADIUS`).

Adaptações aprovadas pelo dono (2026-12-13): wip local do stash julgado no loop; item que já nasce verde vai a `cvg verify` avulso; medidor e lições em `factory/`; sem PR por leaf, um PR único `painel-v1` para `main` no fim, sem merge.

Lições em `factory/LESSONS.md`.
