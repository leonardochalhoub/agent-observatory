#!/usr/bin/env python3
"""DOM renderizado de uma URL, no stdout (Playwright do Python da Factory (FABRICA_PY)). Usado pelo `folha.py previa`.

Espera o `load` e um respiro curto; não espera rede ociosa porque o SSE do painel nunca fecha.
Uso: LD_LIBRARY_PATH=<prefixo-do-python>/lib python bin/dom.py <url>
"""
import sys

from playwright.sync_api import sync_playwright

with sync_playwright() as p:
    b = p.chromium.launch()
    pg = b.new_page()
    pg.goto(sys.argv[1], wait_until="load", timeout=30000)
    pg.wait_for_timeout(1500)
    sys.stdout.write(pg.evaluate("document.documentElement.outerHTML"))
    b.close()
