# Dois limites numéricos declaram qual vence

Evidência: T-20261214-grafo-status. B-3 pedia mínimo de 360px e máximo de 70vh; abaixo de 514px de janela os dois se
contradizem, e o juiz reprovou as duas escolhas. Mudar o spec depois do bind obrigou a refazer o histórico
(`folha.py aceite` exige o primeiro bind como base) e a folha passou do limite duro.

Proposta (skill fabrica-licoes, "Antes de assinar o spec"): mínimo e máximo no mesmo Behavior dizem qual vale quando
se cruzam. Spec que muda depois do bind abre ciclo `-c2` direto, sem tentar religar o mesmo.
