#!/usr/bin/env python3
"""Vigia, casos e lição (tarefa 314, parte 2, folha vigia-casos): R-4, R-5; A-4, A-5.

Cada cutucada de etapa vira um caso em casos.jsonl (só cresce), a resposta do SUPERVISOR fecha o caso com a causa, e a
causa que aparece pela 2ª vez vira proposta de lição e skill em propostas/<causa>.md.

Hermético: HOME, TMPDIR, FABRICA_VIGIA_DIR, FABRICA_VAGAS_DIR, FABRICA_AGORA_DIR, FABRICA_DESEMPENHO_DIR e
CVG_NASCIMENTOS são pastas temporárias; `orca` é um script falso; nenhum modelo. O último caso sobe o vigia.py com as
pastas do test_vigia. Dados inventados ("Loja Aurora", tarefas 81 a 90). Só mata os processos que cria."""
import json, os, re, shutil, subprocess, sys, tempfile, time, unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
ORDENS, FOLHA, ESPERA = HERE / "ordens.py", HERE / "folha.py", HERE / "espera.sh"
sys.path.insert(0, str(HERE))
import test_vigia as base  # noqa: E402
from desempenho import CAUSAS  # noqa: E402

CODIGOS = [*CAUSAS, "necessaria"]
ISO_Z = r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$"
# chama ordens.caso como o vigia.py chama: entra um dicionário, sai o id
CHAMA_CASO = ("import json, sys; sys.path.insert(0, sys.argv[1]); import ordens; "
              "print(ordens.caso(json.loads(sys.argv[2])))")
CHAMA_BLOCO = "import sys; sys.path.insert(0, sys.argv[1]); import ordens; print(ordens.bloco(sys.argv[2], 'folha.py'))"


def dados(tarefa=81, sessao="S", **muda):
    """O dicionário de um caso, com os campos do desenho."""
    return {"sessao": sessao, "tarefa": tarefa, "etapa": "testando", "tipo": "rodada-testes-tela",
            "folha": f"T-20261225-loja-aurora-{tarefa}", "gasto_s": 8220, "previsto_s": 1200, "mediana_s": 900,
            "p90_s": 1500, "p99_s": 2400, "casos": 12, "testes": 48, "arquivos": 3,
            "comando": "npx playwright test tests/e2e/carrinho.spec.ts"} | muda


class Caso(unittest.TestCase):
    def setUp(self):
        self.t = Path(tempfile.mkdtemp(prefix="vigia-casos-"))
        self.addCleanup(shutil.rmtree, self.t, True)
        for pasta in ("home", "tmp", "bin", "vagas", "agora", "desempenho", "repo"):
            (self.t / pasta).mkdir()
        orca = self.t / "bin" / "orca"
        orca.write_text("#!/bin/sh\nexit 0\n")
        orca.chmod(0o755)
        self.vigia, self.repo = self.t / "vigia", self.t / "repo"
        self.ordens, self.propostas = self.vigia / "ordens", self.vigia / "propostas"
        self.arq_casos, self.historico = self.vigia / "casos.jsonl", self.vigia / "historico.jsonl"
        subprocess.run(["git", "init", "-q", str(self.repo)], check=True)

    def ambiente(self, sessao="S", **extra):
        env = {k: v for k, v in os.environ.items()
               if not k.startswith(("CLAUDE_CODE_", "ORCA_", "FABRICA_", "CVG_", "SEGUNDOS", "MINUTOS", "SEM_"))}
        return env | {
            "HOME": str(self.t / "home"), "TMPDIR": str(self.t / "tmp"), "FABRICA_VIGIA_DIR": str(self.vigia),
            "FABRICA_VAGAS_DIR": str(self.t / "vagas"), "FABRICA_AGORA_DIR": str(self.t / "agora"),
            "FABRICA_DESEMPENHO_DIR": str(self.t / "desempenho"), "CVG_NASCIMENTOS": str(self.t / "nascimentos.jsonl"),
            "ORCA_CLI_COMMAND": str(self.t / "bin" / "orca"), "CLAUDE_CODE_SESSION_ID": sessao,
            "PYTHONDONTWRITEBYTECODE": "1", "SEM_CORREIO": "1", "SEM_WORKER": "1"} | extra

    def roda(self, *args, sessao="S", **extra):
        return subprocess.run(args, env=self.ambiente(sessao, **extra), cwd=self.repo, capture_output=True, text=True,
                              timeout=60)

    def caso(self, tarefa=81, sessao="S", **muda):
        r = self.roda(sys.executable, "-c", CHAMA_CASO, str(HERE), json.dumps(dados(tarefa, sessao, **muda)),
                      sessao=sessao)
        self.assertEqual(r.returncode, 0, r.stderr)
        return r.stdout.strip()

    def ordem_pendente(self, sessao="S", tarefa=81):
        """Ordem no formato que o `manda` grava, sem a resposta anterior."""
        self.ordens.mkdir(parents=True, exist_ok=True)
        (self.ordens / f"{sessao}.lida").unlink(missing_ok=True)
        (self.ordens / f"{sessao}.md").write_text(
            f"hora: 2026-12-25T12:00:00Z\ntarefa: {tarefa}\ndona: bot:aurora\nmotivo: passou do previsto\n\n"
            "Etapa testando passou do previsto.\n")

    def responde(self, texto="cortei os testes que não medem o que mudou", causa=None, sessao="S"):
        args = [str(FOLHA), "ordem", "--efeito", "ajudou", *(["--causa", causa] if causa else []), texto]
        return self.roda(sys.executable, *args, sessao=sessao)

    def conteudo(self):
        return self.arq_casos.read_text() if self.arq_casos.exists() else ""

    def linhas(self):
        return [json.loads(l) for l in self.conteudo().splitlines() if l.strip()]

    def respostas(self):
        return [l for l in self.linhas() if "resposta_de" in l]

    def propostas_gravadas(self):
        return sorted(p.name for p in self.propostas.iterdir()) if self.propostas.exists() else []

    def foto(self):
        return self.conteudo(), self.historico.read_text() if self.historico.exists() else None

    def recusou(self, r, antes, sessao="S"):
        """A recusa não deixa rastro: nem histórico, nem .lida, nem linha no registro."""
        self.assertNotEqual(r.returncode, 0, r.stdout)
        self.assertNotIn("Traceback", r.stderr)
        self.assertFalse((self.ordens / f"{sessao}.lida").exists())
        self.assertEqual(self.foto(), antes)


class Registro(Caso):
    """R-4, A-4: o caso, a causa e a resposta ficam num registro que só cresce."""

    def test_caso_grava_uma_linha_com_os_campos_e_devolve_o_id(self):
        idc = self.caso()
        (linha,) = self.linhas()
        self.assertEqual(linha["id"], idc)
        self.assertRegex(linha["hora"], ISO_Z)
        self.assertEqual({k: linha.get(k) for k in dados()}, dados())

    def test_sem_percentil_fica_nulo_e_os_ids_nao_se_repetem(self):
        ids = [self.caso(81, p90_s=None, p99_s=None, casos=7), self.caso(82), self.caso(83)]
        self.assertEqual(len(set(ids)), 3, ids)
        primeira = self.linhas()[0]
        self.assertIsNone(primeira["p90_s"])  # sem dado nunca vira zero
        self.assertIsNone(primeira["p99_s"])

    def test_tres_casos_com_causa_e_resposta_e_o_registro_so_cresce(self):
        antes, ids = "", []
        rodadas = (("S", 81, "testes"), ("T", 82, "vaga"), ("U", 83, "ferramenta"))
        for sessao, tarefa, causa in rodadas:
            self.ordem_pendente(sessao, tarefa)
            ids.append(self.caso(tarefa, sessao))
            self.assertTrue(self.conteudo().startswith(antes), "o caso novo acrescenta, não reescreve")
            antes = self.conteudo()
            r = self.responde(f"tarefa {tarefa}: cortei o que sobrava", causa, sessao)
            self.assertEqual(r.returncode, 0, r.stderr)
            self.assertTrue(self.conteudo().startswith(antes), "a resposta acrescenta, não reescreve")
            antes = self.conteudo()
        self.assertEqual(len(self.linhas()), 6)
        self.assertEqual([l["id"] for l in self.linhas() if "resposta_de" not in l], ids)
        self.assertEqual([(l["resposta_de"], l["causa"], l["resposta"], l["efeito"]) for l in self.respostas()],
                         [(i, causa, f"tarefa {tarefa}: cortei o que sobrava", "ajudou")
                          for i, (_, tarefa, causa) in zip(ids, rodadas)])
        for linha in self.respostas():
            self.assertRegex(linha["hora"], ISO_Z)

    def test_uma_resposta_fecha_os_casos_da_sessao_e_so_os_dela(self):
        meus = [self.caso(81, etapa="escrevendo", tipo="escrevendo"), self.caso(81)]
        self.caso(82, "OUTRA")
        self.ordem_pendente("S", 81)
        r = self.responde(causa="codigo")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(sorted(l["resposta_de"] for l in self.respostas()), sorted(meus))
        self.ordem_pendente("OUTRA", 82)  # o caso da outra conversa segue aberto: pede a causa
        antes = self.foto()
        self.recusou(self.responde(sessao="OUTRA"), antes, "OUTRA")

    def test_caso_respondido_nao_fica_aberto(self):
        self.ordem_pendente()
        self.caso()
        self.assertEqual(self.responde(causa="testes").returncode, 0)
        antes = self.conteudo()
        self.ordem_pendente()  # ordem seguinte, sem caso novo
        r = self.responde("segui o passo")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.conteudo(), antes)

    def test_linha_quebrada_no_registro_nao_trava_a_resposta(self):
        self.vigia.mkdir(parents=True)
        self.arq_casos.write_text("{isto não é json\n")
        self.ordem_pendente()
        idc = self.caso()
        r = self.responde(causa="testes")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertNotIn("Traceback", r.stderr)
        self.assertTrue(self.conteudo().startswith("{isto não é json\n"))
        self.assertEqual(json.loads(self.conteudo().splitlines()[-1])["resposta_de"], idc)


class Causa(Caso):
    """`folha.py ordem --causa`: obrigatória só com caso aberto."""

    def test_sem_causa_com_caso_aberto_recusa_sem_gravar_nada(self):
        self.ordem_pendente()
        self.caso()
        antes = self.foto()
        r = self.responde()
        self.recusou(r, antes)
        self.assertIn("causa", (r.stdout + r.stderr).lower(), "a recusa diz o que falta")
        r = self.responde(causa="testes")  # a ordem segue pendente
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertTrue((self.ordens / "S.lida").exists())

    def test_causa_fora_da_lista_recusa_sem_gravar(self):
        self.ordem_pendente()
        self.caso()
        antes = self.foto()
        self.recusou(self.responde(causa="preguica"), antes)

    def test_cada_causa_do_medidor_e_necessaria_sao_aceitas(self):
        for i, codigo in enumerate(CODIGOS):
            self.ordem_pendente(f"S{i}")
            self.caso(81, f"S{i}")
            r = self.responde(causa=codigo, sessao=f"S{i}")
            self.assertEqual(r.returncode, 0, f"{codigo}: {r.stderr}")
        self.assertEqual([l["causa"] for l in self.respostas()], CODIGOS)
        self.assertEqual(self.propostas_gravadas(), [], "cada causa uma vez: nenhuma se repete")

    def test_ordem_sem_caso_segue_sem_causa(self):  # guarda: já passa na base
        self.ordem_pendente()
        r = self.responde("fiz o commit")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertTrue((self.ordens / "S.lida").exists())
        self.assertEqual(len(self.historico.read_text().splitlines()), 1)
        self.assertEqual(self.conteudo(), "")

    def test_causa_sem_caso_aberto_e_aceita_sem_registro_nem_proposta(self):
        for sessao in ("S", "T"):  # a mesma causa duas vezes, sem caso: não há o que propor
            self.ordem_pendente(sessao)
            r = self.responde(causa="testes", sessao=sessao)
            self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.conteudo(), "")
        self.assertEqual(self.propostas_gravadas(), [])

    def test_instrucao_da_ordem_e_do_espera_cita_causa(self):
        self.ordem_pendente()
        self.caso()
        r = self.roda(sys.executable, "-c", CHAMA_BLOCO, str(HERE), "S")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("--causa", r.stdout)
        r = self.roda("bash", str(ESPERA), SEGUNDOS="5")
        self.assertTrue(r.stdout.startswith("ORDEM"), r.stdout)
        self.assertIn("--causa", r.stdout)


class Proposta(Caso):
    """R-5, A-5: a causa que se repete vira proposta de lição, com o texto da skill."""

    def ocorrencia(self, sessao, tarefa, causa="escopo", **muda):
        """Um caso e a resposta dele; devolve o que o folha.py imprimiu."""
        self.ordem_pendente(sessao, tarefa)
        self.caso(tarefa, sessao, **muda)
        r = self.responde(f"tarefa {tarefa}: cortei o que sobrava", causa, sessao)
        self.assertEqual(r.returncode, 0, r.stderr)
        return r.stdout + r.stderr

    def test_primeira_nao_propoe_segunda_propoe_terceira_nao_reescreve(self):
        arq = self.propostas / "escopo.md"
        saida = self.ocorrencia("S", 81, gasto_s=8220)  # 137 min
        self.assertEqual(self.propostas_gravadas(), [], "a 1ª ocorrência não propõe")
        self.assertNotIn(str(arq), saida)

        saida = self.ocorrencia("T", 82, tipo="rodada-testes-unidade", gasto_s=8940)  # 149 min
        self.assertEqual(self.propostas_gravadas(), ["escopo.md"])
        self.assertIn(str(arq), saida, "o caminho da proposta sai quando ela nasce")
        texto = arq.read_text()
        baixo = texto.lower()
        self.assertIn("escopo", baixo)  # a causa
        for nomes in (("rodada-testes-tela", "rodada de testes de tela"),
                      ("rodada-testes-unidade", "rodada de testes de unidade")):
            self.assertTrue(any(n in baixo for n in nomes), f"falta o tipo {nomes[0]}:\n{texto}")
        for minutos, segundos in ((137, 8220), (149, 8940)):
            self.assertTrue(re.search(rf"\b{minutos}\b", texto) or str(segundos) in texto,
                            f"falta o tempo de {minutos} min:\n{texto}")
        self.assertTrue("lição" in baixo or "licao" in baixo, texto)
        self.assertIn("skill", baixo)
        self.assertIn("regra", baixo)

        antes = (texto, arq.stat().st_mtime_ns)
        saida = self.ocorrencia("U", 83)
        self.assertEqual((arq.read_text(), arq.stat().st_mtime_ns), antes, "a 3ª não reescreve")
        self.assertEqual(self.propostas_gravadas(), ["escopo.md"])
        self.assertNotIn(str(arq), saida)

    def test_proposta_aplicada_e_apagada_nao_renasce_na_terceira(self):
        self.ocorrencia("S", 81)
        self.ocorrencia("T", 82)
        arq = self.propostas / "escopo.md"
        self.assertTrue(arq.exists())
        arq.unlink()  # o SUPERVISOR aplicou por pull request e limpou
        self.ocorrencia("U", 83)
        self.assertFalse(arq.exists(), "a 3ª não reabre")

    def test_causas_diferentes_ou_necessaria_nao_propoem(self):
        for sessao, tarefa, causa in (("S", 81, "testes"), ("T", 82, "codigo"),
                                      ("U", 83, "necessaria"), ("V", 84, "necessaria")):
            self.ocorrencia(sessao, tarefa, causa)
        self.assertEqual(self.propostas_gravadas(), [])

    def test_duas_etapas_na_mesma_resposta_sao_duas_ocorrencias(self):
        self.ordem_pendente()
        self.caso(81, etapa="escrevendo", tipo="escrevendo")
        self.caso(81)
        r = self.responde(causa="testes")
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.propostas_gravadas(), ["testes.md"])


class Ligacao(base.Caso):
    """A cutucada de etapa do vigia.py chama ordens.caso uma vez por etapa, mesmo com a ordem ainda sem leitura."""

    SLUG = "T-20261225-loja-aurora"

    def etapa_atrasada(self):
        """Tarefa em dia (5 h de 10 h) com uma etapa `testando` há 90 min numa folha estimada em 60."""
        self.estimativa(81, base.ha(hours=5), previsto=600)
        self.item(81)
        self.folha(slug=self.SLUG, inicio=base.ha(minutes=30))  # a etapa vem do registro; o início da folha não é o dela
        pid = self.vivo()
        self.registro_agora(pid, etapa="testando", slug=self.SLUG)
        arq = self.agora / f"{pid}.json"
        arq.write_text(json.dumps(json.loads(arq.read_text()) | {"desde": base.iso(base.ha(minutes=90))}))
        self.conversa(base.ha(seconds=10))
        self.commit(base.ha(minutes=1))
        self.suite_rodando()

    def test_cutucada_de_etapa_grava_um_caso_so_e_a_resposta_o_fecha(self):
        self.etapa_atrasada()
        casos = self.vigia / "casos.jsonl"
        self.liga()
        vigia = self.sobe()
        self.espera(lambda: casos.exists() and casos.read_text().endswith("\n"))
        time.sleep(2.5)  # mais dois ciclos de 1 s: a mesma etapa não vira outro caso
        vigia.terminate()
        vigia.wait(timeout=10)
        self.assertTrue(casos.exists(), "a cutucada de etapa não gravou caso em casos.jsonl")
        linhas = [json.loads(l) for l in casos.read_text().splitlines()]
        self.assertEqual(len(linhas), 1, linhas)
        linha = linhas[0]
        self.assertEqual((linha["sessao"], str(linha["tarefa"]), linha["etapa"], linha["folha"]),
                         ("S", "81", "testando", self.SLUG))
        self.assertEqual(linha["previsto_s"], 900)  # sem 5 casos: o menor entre o tipo (15 min) e a folha (60)
        self.assertTrue(5340 <= linha["gasto_s"] <= 5700, f"o tempo é o da etapa, não o da tarefa: {linha['gasto_s']}")

        r = subprocess.run([sys.executable, str(FOLHA), "ordem", "--efeito", "ajudou", "--causa", "testes", "cortei"],
                           env=self.ambiente(CLAUDE_CODE_SESSION_ID="S"), cwd=self.repo, capture_output=True,
                           text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(json.loads(casos.read_text().splitlines()[-1])["resposta_de"], linha["id"])


if __name__ == "__main__":
    unittest.main()
