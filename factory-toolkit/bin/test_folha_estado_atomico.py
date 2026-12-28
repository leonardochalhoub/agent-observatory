import importlib.util
import json
import os
import sys
import tempfile
import threading
import unittest
from pathlib import Path


FOLHA_PATH = Path(__file__).with_name("folha.py")
SPEC = importlib.util.spec_from_file_location("folha_estado_atomico", FOLHA_PATH)
folha = importlib.util.module_from_spec(SPEC)
sys.modules[SPEC.name] = folha
SPEC.loader.exec_module(folha)


class EstadoAtomico(unittest.TestCase):
    def test_leitora_concorrente_so_ve_json_completo(self):
        with tempfile.TemporaryDirectory() as tmp:
            estado = Path(tmp, "estado.json")
            antigo = {"task": "estado", "raiz": str(FOLHA_PATH.parents[1]), "size": "S",
                      "versao": "antigo", "carga": "a" * 8_000_000}
            novo = {**antigo, "versao": "novo", "carga": "b" * 8_000_000}
            estado.write_text(json.dumps(antigo))
            inicio = threading.Barrier(2)
            gravador_entrou = threading.Event()
            truncado = threading.Event()
            observou = threading.Event()
            concluido = threading.Event()
            falhas = []
            leituras = []

            def ler():
                inicio.wait()
                gravador_entrou.wait()
                while not concluido.is_set():
                    try:
                        valor = json.loads(estado.read_text())
                        leituras.append(valor["versao"])
                    except (json.JSONDecodeError, KeyError, OSError) as exc:
                        falhas.append(f"{type(exc).__name__}: {exc}")
                        observou.set()
                        break
                observou.set()

            def mudar(valor):
                valor.update(novo)

            def gravar():
                inicio.wait()
                gravador_entrou.set()
                try:
                    write_text = Path.write_text

                    def controlado(path, data, *args, **kwargs):
                        if path == estado:
                            with path.open("w", encoding=kwargs.get("encoding")):
                                pass
                            truncado.set()
                            observou.wait(10)
                        return write_text(path, data, *args, **kwargs)

                    Path.write_text = controlado
                    try:
                        folha.anotar(estado, mudar)
                    finally:
                        Path.write_text = write_text
                finally:
                    concluido.set()

            leitor = threading.Thread(target=ler)
            escritor = threading.Thread(target=gravar)
            leitor.start()
            escritor.start()
            escritor.join(20)
            concluido.set()
            leitor.join(20)
            self.assertFalse(escritor.is_alive(), "anotar não terminou")
            self.assertFalse(leitor.is_alive(), "leitora não terminou")
            self.assertTrue(leituras, "a leitora não observou o estado")
            self.assertEqual(falhas, [], f"leitora observou JSON incompleto: {falhas}")
            final = json.loads(estado.read_text())
            self.assertEqual(final["versao"], "novo")
            self.assertEqual(final["carga"], novo["carga"])


if __name__ == "__main__":
    unittest.main()
