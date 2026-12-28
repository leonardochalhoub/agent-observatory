"""Regressões determinísticas do fechamento rápido (A-1, A-3, A-4, A-5)."""
import functools
import selectors
import subprocess
import sys
import tempfile
import time
import unittest
from pathlib import Path
from unittest.mock import patch

import desempenho
import folha
import test_licao_no_laco as laco

ROOT = Path(__file__).resolve().parents[1]
SKILL = ROOT / "skills/factory-licoes"
_conteudo_cache = functools.lru_cache(maxsize=None)(desempenho.conteudo_da_skill)


def oraculo_antigo(repo, pasta, licao):
    """Algoritmo anterior, copiado para preservar o resultado como oráculo."""
    alvo = desempenho.de_comparacao(licao)
    historico = subprocess.run(
        ["git", "log", "--format=%H %P", "--", pasta], cwd=repo,
        check=True, text=True, capture_output=True,
    ).stdout
    for linha in historico.splitlines():
        revisao, *pais = linha.split()
        agora = _conteudo_cache(repo, revisao, pasta)
        if agora is None or alvo not in desempenho.de_comparacao(agora):
            continue
        antes = _conteudo_cache(repo, pais[0], pasta) if pais else None
        if antes is not None and alvo in desempenho.de_comparacao(antes):
            continue
        regra = next((l.strip() for l in agora.splitlines()
                      if alvo in desempenho.de_comparacao(l)), licao)
        return revisao, regra
    return None


class FechamentoRapido(unittest.TestCase):
    def test_a3_vinte_regras_reais_conferem_com_oraculo_antigo(self):
        pasta = "skills/factory-licoes"
        titulos = [linha.split("](", 1)[0][3:] for linha in
                   (SKILL / "SKILL.md").read_text(encoding="utf-8").splitlines()
                   if linha.startswith("- [") and "](licoes/" in linha][:20]
        self.assertEqual(len(titulos), 20)
        with tempfile.TemporaryDirectory() as tmp:
            repo = Path(tmp)
            subprocess.run(["git", "init", "-q"], cwd=repo, check=True)
            subprocess.run(["git", "config", "user.email", "test@example.invalid"], cwd=repo, check=True)
            subprocess.run(["git", "config", "user.name", "Factory test"], cwd=repo, check=True)
            skill = repo / pasta / "SKILL.md"
            lessons = repo / pasta / "licoes"
            lessons.mkdir(parents=True)
            skill.write_text("# Lições\n", encoding="utf-8")
            subprocess.run(["git", "add", pasta], cwd=repo, check=True)
            subprocess.run(["git", "commit", "-qm", "base"], cwd=repo, check=True)
            esperados = []
            for n, regra in enumerate(titulos, 1):
                arquivo = lessons / f"{n:03}.md"
                arquivo.write_text(f"# {regra}\n\n{regra}\n", encoding="utf-8")
                with skill.open("a", encoding="utf-8") as f:
                    f.write(f"\n- [{regra}](licoes/{n:03}.md)\n")
                subprocess.run(["git", "add", pasta], cwd=repo, check=True)
                subprocess.run(["git", "commit", "-qm", f"regra {n:03}"], cwd=repo, check=True)
                rev = subprocess.run(["git", "rev-parse", "HEAD"], cwd=repo, check=True,
                                     text=True, capture_output=True).stdout.strip()
                esperados.append((regra, rev))
            for regra, rev in esperados:
                with self.subTest(regra=regra):
                    nova = desempenho.revisao_que_incorpora(str(repo), pasta, regra)
                    antiga = oraculo_antigo(str(repo), pasta, regra)
                    self.assertEqual(nova, antiga)
                    self.assertEqual(nova[0], rev)

    def test_recusa_sem_prova_nao_aceita_regra_ausente(self):
        with self.assertRaises(desempenho.Falha):
            desempenho.evidencia_da_skill("factory-licoes", "regra temporária sem prova")

    def test_a5_avisa_pid_uma_vez_e_prossegue(self):
        with tempfile.TemporaryDirectory() as tmp:
            pasta = Path(tmp) / "folha"
            pasta.mkdir()
            lock = pasta / "trava"
            lock.touch()
            script = ("import fcntl, os, sys; f=open(sys.argv[1], 'a+'); "
                      "fcntl.flock(f, fcntl.LOCK_EX); print(os.getpid(), flush=True); "
                      "sys.stdin.readline(); fcntl.flock(f, fcntl.LOCK_UN)")
            dono = subprocess.Popen([sys.executable, "-c", script, str(lock)], stdin=subprocess.PIPE,
                                    stdout=subprocess.PIPE, text=True)
            pid = dono.stdout.readline().strip()
            ticks = iter((0.0, 31.2, 31.3, 31.4, 31.5))
            liberou = False
            avisos = []

            def dormir(_):
                nonlocal liberou
                if not liberou:
                    dono.stdin.write("solta\n")
                    dono.stdin.flush()
                    liberou = True

            @folha.com_trava
            def acao():
                return "entrou"

            try:
                with patch.object(folha, "raiz_e_pasta", return_value=(Path(tmp), pasta)), \
                     patch.object(folha.time, "monotonic", side_effect=lambda: next(ticks, 31.5)), \
                     patch.object(folha.time, "sleep", side_effect=dormir), \
                     patch("sys.stderr.write", side_effect=lambda s: avisos.append(s)):
                    self.assertEqual(acao(), "entrou")
                dono.wait(timeout=2)
            finally:
                if dono.poll() is None:
                    try:
                        dono.stdin.write("solta\n"); dono.stdin.flush()
                    except (BrokenPipeError, OSError):
                        pass
                    try:
                        dono.wait(timeout=2)
                    except subprocess.TimeoutExpired:
                        dono.terminate(); dono.wait(timeout=2)
                dono.stdin.close()
                dono.stdout.close()
            aviso = "".join(avisos)
            self.assertEqual(aviso.count("AVISO: trava comum"), 1)
            self.assertIn(f"PID {pid}", aviso)
            self.assertIn("há 31 s", aviso)

    def test_a1_a4_duas_buscas_fora_da_trava_e_um_fechamento(self):
        fixture = laco.Laco(methodName="runTest")
        fixture.setUp()
        self.addCleanup(fixture.doCleanups)
        fixture.levanta_executor()
        fixture.prepara_evidencia(laco.REGRA_TELA)

        outra_spec = "cvg/tasks/T-20261227-segunda-folha.md"
        Path(fixture.d, outra_spec).parent.mkdir(parents=True, exist_ok=True)
        Path(fixture.d, outra_spec).write_text(laco.spec(
            ident="T-20261227-segunda-folha", touches=("components/Outro.tsx",)))
        fixture.git("add", outra_spec)
        fixture.git("commit", "-m", "adicionar segunda folha de teste")

        wrapper = r'''import sys
sys.path.insert(0, sys.argv.pop(1))
import desempenho, folha
real = desempenho.evidencia_da_skill
def lenta(*args):
    print("PROVA_PRONTA", flush=True)
    if sys.stdin.readline().strip() != "segue":
        raise RuntimeError("teste não liberou a prova")
    return real(*args)
desempenho.evidencia_da_skill = lenta
raise SystemExit(folha.main(sys.argv[1:]))'''
        comando = [sys.executable, "-c", wrapper, str(laco.BIN), "fim", laco.SPEC,
                   "--causa", "codigo", "--regra", laco.REGRA_TELA, "--onde", "teste"]
        filhos = []
        try:
            for _ in range(2):
                p = subprocess.Popen(comando, cwd=fixture.d, env=fixture.env, stdin=subprocess.PIPE,
                                     stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, bufsize=1)
                filhos.append(p)
            for p in filhos:
                with selectors.DefaultSelector() as selector:
                    selector.register(p.stdout, selectors.EVENT_READ)
                    self.assertTrue(selector.select(timeout=15), "fim não anunciou a busca de prova em 15 s")
                self.assertEqual(p.stdout.readline().strip(), "PROVA_PRONTA")

            inicio = subprocess.Popen([sys.executable, str(laco.RAIZ / "bin/folha.py"), "inicio", outra_spec],
                                      cwd=fixture.d, env=fixture.env, stdout=subprocess.PIPE,
                                      stderr=subprocess.PIPE, text=True)
            try:
                out, err = inicio.communicate(timeout=20)
            except subprocess.TimeoutExpired:
                inicio.kill(); out, err = inicio.communicate(timeout=2)
                self.fail("inicio da outra folha bloqueou enquanto as provas estavam paradas: " + out + err)
            self.assertEqual(inicio.returncode, 0, out + err)

            for p in filhos:
                p.stdin.write("segue\n")
                p.stdin.flush()
            resultados = [p.communicate(timeout=30) for p in filhos]
            self.assertEqual(sum(p.returncode == 0 for p in filhos), 1,
                             "uma corrida deve fechar e a outra deve ver o relógio já fechado: " + repr(resultados))
            self.assertEqual(len(fixture.medidor()), 1)
            licoes = laco.do_registro(fixture.reg(), "licao_especialista")
            self.assertEqual(len(licoes), 1, licoes)
            self.assertEqual(licoes[0]["regra"], laco.REGRA_TELA)
        finally:
            for p in filhos:
                if p.poll() is None:
                    try:
                        p.stdin.write("segue\n")
                        p.stdin.flush()
                    except (BrokenPipeError, OSError):
                        pass
                    try:
                        p.wait(timeout=2)
                    except subprocess.TimeoutExpired:
                        p.terminate()
                        try:
                            p.wait(timeout=2)
                        except subprocess.TimeoutExpired:
                            p.kill(); p.wait(timeout=2)


if __name__ == "__main__":
    unittest.main()
