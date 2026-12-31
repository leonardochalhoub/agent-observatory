#!/usr/bin/env python3
"""Vigia, parte 6 (T-20261224-vigia-uma-vez): uma vez por fato (R-13, A-13), comando rodando (R-14, A-14),
tarefa de agora (R-15, A-15) e comando sem segredo (R-16, A-16).

Hermético: fixtures de test_vigia (tv) e o claude falso de test_vigia_chama (tc). Nenhum modelo de verdade.
Nenhum caso espera 130 min: os carimbos são movidos (estimativa mais antiga, ordem respondida há 3 min).
Costura: FABRICA_VIGIA_TESTE_S (mínimo em s para um comando de teste ser julgado; padrão 120) dá idade >2 min
a um teste sem dormir. Processos de teste são `cat` com o comando como argv (exec -a), mortos no fim do caso."""
import importlib, json, os, subprocess, sys, unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import test_vigia as tv  # noqa: E402  (fixtures e Caso)
import test_vigia_chama as tc  # noqa: E402  (Chama: claude falso, linhas, claude_vezes, espera_ciclos)
vg = importlib.import_module("vigia")  # noqa: E402  (texto_do_comando: a função pura que R-16 exige)

SEGREDO = "exemploSEGREDO123"

# (argv como o /proc mostra, o texto que deve sair, ou None se só não pode vazar o segredo)
TABELA = [
    (["python3", "bin/test_x.py", "-v"], "python3 bin/test_x.py"),  # caso legítimo: opção sem valor sai
    (["python3", "bin/test_x.py", "--token=exemploSEGREDO123"], "python3 bin/test_x.py"),
    (["python3", "bin/test_x.py", "--token", "exemploSEGREDO123"], "python3 bin/test_x.py"),
    (["python3", "bin/test_x.py", "-p", "exemploSEGREDO123"], "python3 bin/test_x.py"),
    (["npx", "vitest", "run", "tests/unit/a.spec.ts"], "npx vitest run tests/unit/a.spec.ts"),  # legítimo
    (["npx", "vitest", "run", "tests/unit/a.spec.ts", "--token=exemploSEGREDO123"], "npx vitest run tests/unit/a.spec.ts"),
    (["pytest", "a.py", "-p", "exemploSEGREDO123"], None),
    (["curl", "https://u:exemploSEGREDO123@h/x"], None),  # endereço com senha embutida
    (["git", "clone", "https://u:exemploSEGREDO123@h/x.git"], None),
    (["npx", "vitest", "run", "'exemploSEGREDO123'"], None),  # entre aspas
    (["curl", "-H", "Authorization: exemploSEGREDO123", "https://h/x"], None),  # valor com espaço
    (["env", "TOKEN=exemploSEGREDO123", "pytest", "a.py"], "pytest a.py"),  # atribuição NOME=valor
    (["sh", "-c", "export T=exemploSEGREDO123; pytest a.py"], None),
    (["sh", "-c", "cat <<EOF\nexemploSEGREDO123\nEOF"], None),  # heredoc
    (["sh", "-c", "echo exemploSEGREDO123 | npx vitest run a.spec.ts"], None),  # pipe
    (["sh", "-c", "pytest a.py && echo exemploSEGREDO123"], None),  # &&
    (["sh", "-c", "pytest a.py || echo exemploSEGREDO123"], None),  # ||
    (["sh", "-c", "pytest a.py; echo exemploSEGREDO123"], None),  # ;
    (["sh", "-c", "pytest a.py & echo exemploSEGREDO123"], None),  # &
    (["sh", "-c", "echo $(cat exemploSEGREDO123) pytest a.py"], None),  # $(...)
    (["sh", "-c", "echo `cat exemploSEGREDO123` pytest a.py"], None),  # crase
    (["sh", "-c", "pytest a.py > exemploSEGREDO123"], None),  # redirecionamento
    (["bash", "-c", "source /tmp/snap 2>/dev/null || true && eval 'TOKEN=exemploSEGREDO123 npx vitest run a.spec.ts' "
                    "< /dev/null && pwd -P >| /tmp/x"], "npx vitest run a.spec.ts"),  # forma real do Bash
    (["sh", "-c", "cd /x/y && pytest a.py"], "pytest a.py"),  # o `cd` de preparo não é o comando
    (["timeout", "600", "python3", "bin/test_x.py"], "python3 bin/test_x.py"),
    (["echo", "exemploSEGREDO123"], None),  # palavra solta não é subcomando
    (["sshpass", "exemploSEGREDO123", "ssh"], None),
    (["aws", "configure", "set", "k", "wJalr/exemploSEGREDO123"], None),  # barra não faz um arquivo
    (["curl", "h/x?key=exemploSEGREDO123"], None),
]


class Uma(tc.Chama):
    """Chama com o claude falso e sem o `sleep` que tc.Chama põe na sessão: cada caso põe o comando que quer."""

    def setUp(self):
        super().setUp()
        self.md = tv.Cobrado(self, self.SESSAO)
        self.lida = self.vigia / "ordens" / f"{self.SESSAO}.lida"

    def comando_vivo(self, sessao=None):  # tc.Chama põe um `sleep` aqui; este caso põe o seu
        pass

    def vivo_como(self, cmd, sessao=None):
        """Processo da sessão cujo comando, como o /proc o mostra, é `cmd` (exec -a). Fica em `cat` até o fim do caso."""
        sessao = sessao or self.SESSAO
        p = subprocess.Popen(["bash", "-c", 'exec -a "$0" cat', cmd], stdin=subprocess.PIPE,
                             stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, start_new_session=True,
                             env={"PATH": os.environ["PATH"], "CLAUDE_CODE_SESSION_ID": sessao})
        self.procs.append(p)
        return p

    def estimativa_em(self, n, minutos, previsto=60, sessao=None):
        """Só a estimativa da tarefa: o começo dela `minutos` atrás (o gasto é a idade dela)."""
        sessao = sessao or self.SESSAO
        (self.desemp / "desempenho.jsonl").write_text("")
        self.estimativa(n, tv.ha(minutes=minutos), previsto=previsto, sessao=sessao)

    def ajusta(self, gasto_min, n=7):
        """Tarefa andando: estimativa de `gasto_min` atrás, item em andamento, conversa e commit de agora."""
        self.estimativa_em(n, gasto_min)
        self.item(n)
        self.conversa(tv.ha(seconds=10))
        self.commit(tv.ha(seconds=30))

    def parado_ha(self, minutos, n=7):
        """Nenhuma atividade desde `minutos` atrás (conversa e commit), sem comando vivo."""
        self.estimativa_em(n, minutos)
        self.item(n)
        self.conversa(tv.ha(minutes=minutos))
        self.commit(tv.ha(minutes=minutos))

    def respondida(self, minutos=3):
        self.lida.parent.mkdir(parents=True, exist_ok=True)
        self.lida.write_text(tv.iso(tv.ha(minutes=minutos)) + "\nfiz o que deu\n")

    def marca(self):
        return self.md.stat().st_mtime_ns if self.md.exists() else None

    def mudou(self, antes):
        return self.md.exists() and self.md.stat().st_mtime_ns != antes

    def assume(self, n, quando, sessao=None):
        sessao = sessao or self.SESSAO
        linha = {"fato": "assume", "projeto": "loja-aurora", "tarefa": n, "hora": tv.iso(quando),
                 "quando": "antes", "pontos": None, "previsto_min": None, "teto_min": None, "sessao": sessao}
        with (self.desemp / "desempenho.jsonl").open("a") as f:
            f.write(json.dumps(linha) + "\n")

    def arquivo_sem_commit(self):
        self.folha()  # só há arquivo para comparar com folha aberta
        (self.repo / "mudou.txt").write_text("x")


class Uma_vez(Uma):  # R-13, A-13
    def test_etapa_cobrada_uma_vez_e_etapa_nova_cobra_de_novo(self):  # tarefa 314: o tempo cobra por etapa, não por degrau
        self.ajusta(60)
        self.etapa_vencida()
        p = self.roda()
        self.espera_ciclos(2)
        self.assertTrue(self.md.exists(), "a etapa passou do previsto: a primeira ordem de tempo")
        self.respondida()
        for gasto in (90, 130):  # o tempo da tarefa anda e a etapa é a mesma
            antes = self.marca()
            self.ajusta(gasto)
            self.espera_ciclos(2)
            self.assertFalse(self.mudou(antes), f"com {gasto} min gastos, a mesma etapa não é cobrada de novo")
            self.respondida()
        antes = self.marca()
        self.etapa_vencida(etapa="conferindo")
        self.espera_ciclos(2)
        self.para(p)
        self.assertTrue(self.mudou(antes), "uma etapa nova que passa do previsto é cobrada")

    def test_parado_nao_volta_sem_atividade_nova(self):  # parado = a hora da última atividade
        self.parado_ha(10)
        p = self.roda()
        self.espera_ciclos(2)
        self.assertTrue(self.md.exists(), "10 min sem nada: ordem de parado")
        self.respondida()
        antes = self.marca()
        self.espera_ciclos(2)
        self.para(p)
        self.assertFalse(self.mudou(antes), "parado respondido não volta sem atividade nova")


class Falha_da_Orca(Uma):  # R-13: fonte que falha não é sinal que sumiu
    def test_orca_que_falha_uma_volta_nao_cobra_o_mesmo_fato_de_novo(self):
        self.ajusta(60)
        self.etapa_vencida()
        p = self.roda()
        self.espera_ciclos(2)
        self.assertTrue(self.md.exists(), "a primeira ordem de tempo")
        self.respondida()
        antes = self.marca()
        item = self.orca_dir / "7.json"
        guardado = item.read_text()
        item.unlink()  # a Orca não lê o item
        self.espera_ciclos(2)
        item.write_text(guardado)
        self.espera_ciclos(2)
        self.para(p)
        self.assertFalse(self.mudou(antes), "o mesmo degrau não é cobrado de novo depois de a Orca falhar")


class Comando(Uma):  # R-14, A-14
    def test_comando_vivo_nao_e_parado(self):
        self.parado_ha(10)
        self.vivo_como("fechamento.sh")  # fechamento de 10 min: comando que não é teste
        p = self.roda()
        self.espera_ciclos(2)
        self.para(p)
        self.assertFalse(self.md.exists(), "comando rodando não gera ordem de parado")
        self.assertEqual(self.claude_vezes(), 0, "nem chamada ao modelo")

    def test_comando_que_nao_e_teste_nao_chama_o_modelo(self):
        self.ajusta(70)
        self.etapa_vencida()  # tempo: há sinal
        self.vivo_como("fechamento.sh")
        self.arquivo_sem_commit()
        p = self.roda(FABRICA_VIGIA_TESTE_S="0")
        self.espera_ciclos(2)
        self.para(p)
        self.assertEqual(self.claude_vezes(), 0, "só teste chama o modelo (R-14)")
        self.assertTrue(self.md.exists(), "sai o texto fixo")
        self.assertIn("fechamento.sh", self.md.read_text())

    def test_suite_sem_o_que_mudou_gera_uma_chamada_so(self):  # A-14
        self.ajusta(70)
        self.etapa_vencida()
        self.vivo_como("npx vitest run tests/unit/a.spec.ts")
        self.arquivo_sem_commit()
        p = self.roda(FABRICA_VIGIA_TESTE_S="0")
        self.espera_ciclos(3)
        self.para(p)
        self.assertEqual(self.claude_vezes(), 1, "uma chamada só, com o passo guardado")


class Executor(Uma):  # R-14: comando vivo nos executores da sessão
    def test_executor_vivo_nao_e_parado(self):
        self.parado_ha(10)
        pasta = self.t / "executor"
        pasta.mkdir()
        (self.t / "nascimentos.jsonl").write_text(json.dumps({"papel": "executor", "pai": self.SESSAO, "pasta": str(pasta)}) + "\n")
        p0 = subprocess.Popen(["sleep", "600"], cwd=pasta, env={"PATH": os.environ["PATH"]}, start_new_session=True)
        self.procs.append(p0)
        p = self.roda()
        self.espera_ciclos(2)
        self.para(p)
        self.assertFalse(self.md.exists(), "executor rodando não é parado")


class Tarefa_de_agora(Uma):  # R-15, A-15
    def test_sessao_que_trocou_de_tarefa_nao_recebe_cobranca_da_anterior(self):
        self.estimativa_em(7, 70)  # tarefa 7 estourou o previsto, da sessão S
        self.item(7)
        self.assume(8, tv.ha(minutes=5))  # a S assumiu a tarefa 8 depois
        self.item(8)
        self.conversa(tv.ha(seconds=10))
        self.commit(tv.ha(seconds=30))
        p = self.roda()
        self.espera_ciclos(2)
        self.para(p)
        self.assertTrue(not self.md.exists() or "tarefa: 7" not in self.md.read_text(),
                        "a tarefa 7 não é mais da S")


class Segredo(Uma):  # R-16, A-16
    def test_tabela_de_comandos_nao_mostra_o_valor(self):
        for argv, esperado in TABELA:
            with self.subTest(argv=argv):
                texto = vg.texto_do_comando(argv)
                self.assertNotIn(SEGREDO, texto)
                self.assertNotIn("u:", texto)
                if esperado is not None:
                    self.assertEqual(texto, esperado)

    def test_ponta_a_ponta_nao_mostra_o_segredo(self):
        cmd = "npx vitest run tests/unit/a.spec.ts --token=exemploSEGREDO123 https://u:exemploSEGREDO123@h/x"
        self.ajusta(70)
        self.etapa_vencida()
        self.vivo_como(cmd)
        self.arquivo_sem_commit()
        p = self.roda(FABRICA_VIGIA_TESTE_S="0")
        self.espera_ciclos(2)
        self.para(p)
        self.assertTrue(self.md.exists(), "a ordem saiu")
        self.assertIn("npx vitest run tests/unit/a.spec.ts", self.md.read_text())
        self.assertTrue(self.stdin.exists(), "o claude falso recebeu o pedido")
        for arq in (*(a for a in self.md.arqs if a.exists()), self.stdin, self.argv, self.vigia / "memoria.json", self.vigia / "chamadas.jsonl"):
            self.assertTrue(arq.exists(), arq.name)
            self.assertNotIn(SEGREDO, arq.read_text(errors="replace"), arq.name)


if __name__ == "__main__":
    unittest.main()
