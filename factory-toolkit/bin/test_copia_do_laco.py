"""F22 copia-do-laco: cada laço usa uma cópia da Factory feita na partida; atualizar o clone com laço rodando não muda o laço.

Hermético: o folha.py e o motor deste checkout copiados para uma pasta temporária, com um `cvg` de mentira."""
import datetime, json, os, shutil, signal, subprocess, sys, time, unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from test_folha import BOM, Base

RAIZ = Path(__file__).resolve().parent.parent
KERNEL = ".agents/skills/task-loop/scripts/loop-kernel.sh"
# o que o motor lê fora de `.agents`: os limites do brief, a biblioteca de especialistas e quem a carrega
LIDOS = (KERNEL, "skills/fabrica/references/limites.md", "agentes/indice.jsonl", "bin/agentes.py")
# o cvg de mentira diz de onde lê, espera o sinal e só então lê
CVG = '''echo "$CVG_HOME" > ../home; : > ../comecou
while [ -e ../espere ]; do sleep 0.05; done
i=0; for a in %s; do i=$((i+1)); cp "$CVG_HOME/../$a" "../lido-$i" || exit 9; done
''' % " ".join(LIDOS)
# o laço que, ao receber o SIGTERM da parada, ainda sonda a cópia meio segundo depois (como o kernel chama folha.py)
CVG_QUE_LE_NA_PARADA = '''echo "$CVG_HOME" > ../home; : > ../comecou
trap 'sleep 0.5; test -f "$CVG_HOME/../bin/folha.py"; echo $? > ../fim-rc; exit 143' TERM
while [ -e ../espere ]; do sleep 0.05; done
'''


def vivo_no_proc(pid):
    """Vivo no /proc: zumbi conta como morto (o init pode não colher)."""
    try:
        return Path(f"/proc/{pid}/stat").read_text().rsplit(")", 1)[1].split()[0] != "Z"
    except OSError:
        return False


class CopiaDoLaco(Base):
    def setUp(self):
        super().setUp()
        self.commit("a", "1")
        self.factory = Path(self.t.name, "factory")  # uma Factory só do teste, para poder mudar no meio do laço
        for parte in (".agents", "agentes", "bin", "skills"):
            shutil.copytree(RAIZ / parte, self.factory / parte, symlinks=True, ignore=shutil.ignore_patterns("__pycache__"))
        shutil.copytree(RAIZ / "config", self.factory / "config")
        self.falso("cvg", CVG)
        self.env |= {"CVG_CLAUDE_AGENT": "agentspec:python:python-developer", "CVG_HOME": str(self.factory / ".agents")}
        self.espere = Path(self.t.name, "espere")

    def laco(self, *extra, espera="20"):
        return subprocess.run([sys.executable, str(self.factory / "bin/folha.py"), "fundo", "l", "--espera", espera, *extra, "--", "cvg", "loop"],
                              cwd=self.d, env=self.env, capture_output=True, text=True, timeout=60)

    def comeca(self):
        """Laço no meio: o cvg já nasceu e espera o sinal."""
        self.espere.touch()
        self.addCleanup(self.espere.unlink, missing_ok=True)
        r = self.laco(espera="0.3")
        self.assertEqual(r.returncode, 75, r.stdout + r.stderr)
        for _ in range(100):
            if Path(self.t.name, "comecou").exists():
                return
            time.sleep(0.05)
        self.fail("o cvg de mentira não começou")

    def muda_a_factory(self):
        for arq in LIDOS:
            with (self.factory / arq).open("a") as f:  # escreve por cima, o pior caso: um hard link mudaria junto
                f.write("\n# VERSÃO NOVA\n")

    def lidos(self):
        return [Path(self.t.name, f"lido-{i + 1}").read_text() for i in range(len(LIDOS))]

    def home(self):
        return Path(Path(self.t.name, "home").read_text().strip())

    def test_mudar_a_factory_no_meio_nao_muda_o_laco(self):
        self.comeca()
        self.muda_a_factory()
        self.espere.unlink()
        r = self.laco()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(self.lidos(), [(RAIZ / arq).read_text() for arq in LIDOS])

    def test_o_laco_seguinte_usa_a_versao_nova(self):
        self.assertEqual(self.laco().returncode, 0)
        self.muda_a_factory()
        r = self.laco("--de-novo")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(self.lidos(), [(RAIZ / arq).read_text() + "\n# VERSÃO NOVA\n" for arq in LIDOS])

    def test_a_copia_fica_fora_da_factory_e_some_no_fim(self):
        self.comeca()
        self.assertTrue(self.home().is_dir(), "a cópia existe enquanto o laço roda")
        self.assertNotIn(str(self.factory), str(self.home()))
        self.assertEqual(self.git("status", "--porcelain"), "", "a cópia não suja a árvore do projeto")
        self.espere.unlink()
        self.assertEqual(self.laco().returncode, 0)
        self.assertFalse(self.home().parent.exists(), "a cópia ficou depois do fim")

    def test_a_copia_some_quando_o_teto_para_o_laco(self):
        self.commit("spec.md", BOM)
        self.assertEqual(self.run_folha("inicio", "spec.md").returncode, 0)
        self.comeca()
        estado = Path(self.d, ".git/folha/x.json")
        e = json.loads(estado.read_text())
        e["inicio"] = (datetime.datetime.now().astimezone() - datetime.timedelta(minutes=500)).isoformat()
        estado.write_text(json.dumps(e))
        r = self.laco()
        self.assertIn("FUNDO=PARADO", r.stdout, r.stderr)
        self.assertFalse(self.home().parent.exists(), "a cópia ficou depois da parada")

    def test_o_laco_inteiro_morre_antes_de_a_copia_sair(self):
        # 30/12: o killpg do fundo não alcançava o timeout (grupo próprio); a cópia saía com o laço vivo, que não achava folha.py
        self.falso("cvg", CVG_QUE_LE_NA_PARADA)
        self.commit("spec.md", BOM)
        self.assertEqual(self.run_folha("inicio", "spec.md").returncode, 0)
        self.comeca()
        arvore = self.arvore_do_fundo()
        self.assertGreaterEqual(len(arvore), 3, arvore)  # sh do fundo, timeout e o cvg de mentira
        estado = Path(self.d, ".git/folha/x.json")
        e = json.loads(estado.read_text())
        e["inicio"] = (datetime.datetime.now().astimezone() - datetime.timedelta(minutes=500)).isoformat()
        estado.write_text(json.dumps(e))
        r = self.laco()
        self.assertIn("FUNDO=PARADO", r.stdout, r.stderr)
        self.assertEqual([p for p in arvore if vivo_no_proc(p)], [], "processo do laço vivo depois da parada")
        sonda = Path(self.t.name, "fim-rc")
        self.assertEqual(sonda.read_text().strip() if sonda.exists() else "sem sinal", "0", "o laço leu a cópia depois que ela saiu")
        self.assertFalse(self.home().parent.exists(), "a cópia ficou depois da parada")

    def arvore_do_fundo(self):
        """O sh do fundo e tudo que nasceu dele, como o /proc mostra agora."""
        fila, arvore = [int(next(Path(self.d, ".git/folha").glob("l-*/pid")).read_text())], []
        while fila:
            pid = fila.pop()
            arvore.append(pid)
            try:
                fila += [int(x) for x in Path(f"/proc/{pid}/task/{pid}/children").read_text().split()]
            except OSError:
                pass
        return arvore

    def test_laco_morto_sem_resultado_recomeca_com_copia_inteira(self):
        self.comeca()
        pid = next(Path(self.d, ".git/folha").glob("l-*/pid")).read_text()
        os.killpg(int(pid), signal.SIGKILL)
        shutil.rmtree(self.home() / "skills")  # morreu com a cópia pela metade
        self.espere.unlink()
        r = self.laco()
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertEqual(self.lidos(), [(RAIZ / arq).read_text() for arq in LIDOS])

    def test_comando_que_nao_e_laco_nao_ganha_copia(self):
        r = subprocess.run([sys.executable, str(self.factory / "bin/folha.py"), "fundo", "n", "--espera", "20", "--", "sh", "-c", 'echo "CASA=$CVG_HOME"'],
                           cwd=self.d, env=self.env, capture_output=True, text=True, timeout=60)
        self.assertIn(f"CASA={self.factory}/.agents", r.stdout, r.stderr)


if __name__ == "__main__":
    unittest.main()
