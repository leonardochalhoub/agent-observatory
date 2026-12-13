# Aceite do loop não dispensa conferir o veredito

**O que houve:** o `cvg loop --verify --judge codex` terminou `ACCEPTED=1`, mas o `cvg verify` rodado em seguida sobre o mesmo código deu `REFUTED` (payload sem `tool_name`); o recibo não grava o veredito.
**Evidência:** leaf `trava-nucleo` de 2026-12-13, commit dcadc73.
**Regra proposta:** guardar a saída inteira do loop e exigir a linha `CHECK_VERIFY=UPHELD` antes de instalar ou mergear.
