# Passagem para a nuvem

O dono vai fechar o Orca; a fábrica local foi interrompida. Este branch é um instantâneo do trabalho, incluindo código NÃO ACEITO pelo juiz.

- Aceito e commitado: ver `git log` de `painel-v1` e `factory/runs.jsonl`.
- Em curso, não aceito: nucleo-dados-v3 (`src/lib`, `src/server`, `scripts`, `tests/unit/dados.spec.ts`). Trate como rascunho: passe pelos gates e pelo juiz.
- Specs em `tasks/`, documentos em `.claude/sdd/features/`, scripts da fábrica em `factory/`.
- Regra do dono (opção B, estrita): só entra o que o juiz aprovar. Tentativas esgotadas = spec substituta com a lista fechada de propriedades a provar; lacuna nova real entra na lista. Registrar tudo no ledger, ausente = null.
- O juiz era o Codex, somente leitura, de família diferente do executor. Sem Codex autenticado aqui: pode construir e rodar gates, mas marque "aguarda juiz"; nada é aceito sem ele nem com outro juiz.
- Só dados sintéticos aqui. Conferência com dados reais e screenshots ficam para a máquina do dono.
- Sem deploy. Não mexer no branch main.
