# Lição didática 078

- **Falha:** `echo "$TEXTO" | grep -q 'x'` com `pipefail`: o `grep -q` acha e fecha o cano; se o `echo` ainda escrevia, ele
  morre, e o acerto sai como erro. Um spec certo era recusado com "agent_contract version: 2 is required" ou
  "required_tools is required (v2)". Com a máquina cheia, 128 respostas erradas em 9.600; com 300 KB de texto, sempre.
- **Regra:** em script com `pipefail`, pergunte com `grep -q 'x' <<<"$TEXTO"`. `bin/test_validador_cano.py` cobra isso nos
  seis scripts por onde toda folha passa.
- **A cópia que vale é a instalada:** quem muda `ferramentas/task-spec/3.8.0` copia a pasta para
  `<clone isolado>`, com nada rodando, e confere com `diff -r`. Sem isso, nada muda no uso.
