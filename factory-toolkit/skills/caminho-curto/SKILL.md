---
name: caminho-curto
description: Caminho curto da Factory para tarefa simples de troca de cor ou de texto, em até 2 arquivos de produto e sem risco (banco, login, dinheiro, senha, apagar dado). Use quando o pedido for só trocar cor ou texto. A porta `bin/caminho_curto.py decide` decide curto ou completo e grava o motivo; o supervisor não decide o curto à mão.
---

# Caminho curto

Tarefa de troca de cor ou de texto não precisa de spec longa. A porta decide e grava o motivo.

## O que o curto faz

Passos, exatamente: `mudar`, `olhar a tela`, `commit`, `push`. Um agente só faz os quatro.
Não se muda lógica: se a mudança pedir lógica, ou passar de 2 arquivos de produto, volte à porta e siga o caminho completo.

Antes do primeiro passo: `decide` (abaixo) e `python3 bin/desempenho.py estima <projeto> <tarefa> --pontos 1 --razao '<frase>' --pedido '<pedido>'`.
É a estimativa que faz o Vigia acompanhar a tarefa. Depois do push: `medida`.

O curto dispensa:
- sem spec longa (sem `v1.md`, sem Task-Spec completo);
- sem SUPERVISOR (sem papel de supervisor na folha);
- sem suíte de testes (teste não conta como arquivo de produto).

## Quando vai ao completo

O caminho é `completo` e o motivo fica gravado quando:
- o pedido ou um arquivo tem risco: `risco: banco`, `risco: login e permissão`, `risco: dinheiro e preço`, `risco: credencial` ou `risco: apaga dado`;
- há mais de 2 arquivos de produto: `limite: N arquivos de produto (máximo 2)`.

Os arquivos de produto são os que `bin/risco.py` conta como código (`risco.e_codigo`). Teste, texto e imagem não contam.

Na dúvida, o completo. A porta é mecânica: não grave `caminho.json` curto à mão para a folha aceitar.

## Como rodar

```bash
python3 bin/caminho_curto.py decide <N-da-tarefa> --id <T-...> --pedido "<texto>" \
  --arquivo <caminho> [--arquivo <caminho>]...
```

A saída é JSON: `tarefa`, `caminho`, `motivos` e, no curto, `tipo` (`cor-e-texto`), `skill` (`caminho-curto`) e `passos`.
Sai com 0 para qualquer decisão. O tipo e a skill saem antes do primeiro agente; no completo, nenhum dos dois sai.

## Tipo e corte

No curto, o Vigia corta a suíte de telas já na primeira medição da rodada (sem esperar 2 min nem o previsto do tipo) e
aponta esta skill na ordem. No completo, nada disso acontece.

## Medida

Ao fim de uma tarefa curta, grave o tempo do pedido ao push, em segundos:

```bash
python3 bin/caminho_curto.py medida <N-da-tarefa> --segundos <N>
```

Rode `medida` de uma worktree da Factory (nunca de `~/fabrica` nem `~/fabrica-uso`, que ficariam sujas) e leve a skill
por pull request direto. Cada medida vira um caso `caminho-curto:cor-e-texto` no `casos.jsonl` do Vigia (`FABRICA_VIGIA_DIR`) e troca só o bloco
entre os marcadores abaixo. Sem `--segundos` inteiro, o comando sai com erro e não grava nada.

<!-- medida:inicio -->
Mediana: 88 s em 1 casos.
<!-- medida:fim -->


## Registro

`<FACTORY_SPECS_DIR>/<tarefa>/caminho.json` (padrão `~/.local/share/factory/specs`) guarda `id`, `tarefa`, `caminho`, `motivos`, `arquivos` e `hora`. Uma decisão nova na mesma pasta troca o arquivo inteiro.

- A estimativa (`desempenho.spec_registrada`) aceita o registro de caminho `curto`, sem `v1.md`.
- A folha (`folha.problemas_dos_papeis`) não exige `- supervisor:` quando há registro `curto` com o `id` da spec.
- Registro ausente conta como sem registro: a exigência de spec e de SUPERVISOR continua.

## Limites

- O motivo do motor da Factory (`motor da Factory`) não recusa o curto.
- Mudança de banco, login, dinheiro, senha ou dado apagado não entra no curto, mesmo em uma linha.
- Fora da porta, nada de decidir o caminho pelo título: o risco vem dos arquivos e do pedido.
