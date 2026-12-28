# Lição didática 117

Separe testes existentes dos testes que provam o comportamento novo. Os existentes devem passar na base; se forem excluídos do eval, registre o motivo. O novo teste pode permanecer vermelho na base quando a mudança ainda não existe, mas deve passar na implementação do contrato. Preserve patches recuperáveis em cópia isolada, reaplique-os pelo mecanismo autorizado e confira estado e diff antes de remover a cópia.
