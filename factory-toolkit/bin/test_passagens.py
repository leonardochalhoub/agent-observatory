#!/usr/bin/env python3
"""Passagens das nove etapas (SPEC 442, parte 2): A-3 e as regras de entra e sai (bin/passagens.py).

Hermético: FABRICA_AGORA_DIR, FABRICA_DESEMPENHO_DIR e HOME são pastas temporárias, então nada cai no ~/.local/state de verdade.
Roda sozinho: python3 bin/test_passagens.py -v"""
import contextlib
import io
import json
import os
import re
import sys
import tempfile
import unittest
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE))
import agora  # noqa: E402
import passagens  # noqa: E402

FOLHA = "T-20261228-carrinho"
SESSAO = "sessao-901"
ORCA = "orca-901"
HORA = re.compile(r"\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z")
PASSAGEM = re.compile(r"[0-9a-f]{12}")


CHAVES = ("FABRICA_AGORA_DIR", "FABRICA_AGORA_ARQUIVO", "FABRICA_DESEMPENHO_DIR", "HOME", "CLAUDE_CODE_SESSION_ID",
          "ORCA_AGENT_SESSION_ID")


def gravar_estimativa(tarefa, sessao=None, orca=None):
    """Uma estimativa no desempenho.jsonl da pasta de teste, com os campos que o desempenho.py grava."""
    fato = {"fato": "estimativa", "projeto": "teste", "tarefa": tarefa, "hora": "2026-12-28T12:00:00+00:00",
            "quando": "antes", "pontos": 2, "previsto_min": 20, "teto_min": 40, "razao": "teste"}
    fato.update({k: v for k, v in (("sessao", sessao), ("orca", orca)) if v})
    pasta = Path(os.environ["FABRICA_DESEMPENHO_DIR"])
    pasta.mkdir(parents=True, exist_ok=True)
    with (pasta / "desempenho.jsonl").open("a") as f:
        f.write(json.dumps(fato) + "\n")


class Base(unittest.TestCase):
    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.antes = {k: os.environ.get(k) for k in CHAVES}
        os.environ["FABRICA_AGORA_DIR"] = str(Path(self.t.name, "agora"))
        os.environ["FABRICA_DESEMPENHO_DIR"] = str(Path(self.t.name, "desempenho"))  # o desempenho de verdade fica fora
        os.environ["HOME"] = str(Path(self.t.name, "home"))
        os.environ["CLAUDE_CODE_SESSION_ID"] = SESSAO  # a sessão do ambiente não vaza do shell de quem roda
        for k in ("FABRICA_AGORA_ARQUIVO", "ORCA_AGENT_SESSION_ID"):
            os.environ.pop(k, None)
        self.arq = passagens.ficheiro()

    def tearDown(self):
        for k, v in self.antes.items():
            if v is None:
                os.environ.pop(k, None)
            else:
                os.environ[k] = v
        self.t.cleanup()

    def lidas(self):
        """As linhas completas, lidas como o leitor lê: a última sem quebra não conta."""
        if not self.arq.exists():
            return []
        return [json.loads(b) for b in self.arq.read_bytes().split(b"\n")[:-1]]

    def pares(self):
        return [(d["evento"], d["etapa"]) for d in self.lidas()]

    def entra(self, etapa, **kw):
        passagens.entra(etapa, **{"tarefa": 901, "supervisor": SESSAO, "folha": FOLHA, **kw})

    def sai(self, etapa, **kw):
        passagens.sai(etapa, **{"tarefa": 901, "supervisor": SESSAO, "folha": FOLHA, **kw})


class CaminhoDasNove(Base):
    def test_a3_nove_entradas_e_nove_saidas_com_gates_automaticos(self):
        """A-3: a tarefa de exemplo 901 percorre as nove etapas; aprova e pr saem com a marca automática."""
        for etapa in ("aprova", "plano", "implementa", "verifica", "evidencia", "pr"):
            self.entra(etapa)
            if etapa == "pr":
                self.sai("pr")
        self.entra("release")
        self.sai("release", licao="nenhuma")
        linhas = self.lidas()
        self.assertEqual(self.pares(), [(e, et) for et in passagens.ETAPAS for e in ("entrada", "saida")])
        self.assertEqual(len({d["passagem"] for d in linhas}), 9)
        for d in linhas:
            self.assertEqual((d["v"], d["tarefa"], d["supervisor"], d["folha"]), (1, 901, SESSAO, FOLHA))
            self.assertRegex(d["hora"], HORA)
            self.assertRegex(d["passagem"], PASSAGEM)
            if d["etapa"] in ("aprova", "pr"):
                self.assertEqual(d["modo"], "automática", d)
            else:
                self.assertEqual(d["modo"], "trabalho", d)
        self.assertEqual(linhas[-1]["licao"], "nenhuma")

    def test_volta_de_verifica_a_implementa_cria_passagens_novas(self):
        """A-3: a conferência reprova; a volta fecha verifica com para e motivo, e implementa e verifica abrem de novo."""
        motivo = "conferência reprovou: o frete entra duas vezes no total"
        for etapa in ("aprova", "plano", "implementa", "verifica"):
            self.entra(etapa)
        self.entra("implementa", motivo=motivo)
        self.entra("verifica")
        for etapa in ("evidencia", "pr"):
            self.entra(etapa)
        self.sai("pr")
        self.entra("release")
        self.sai("release", licao="nenhuma")
        linhas = self.lidas()
        self.assertEqual(len({d["passagem"] for d in linhas}), 11)
        volta = next(d for d in linhas if d["evento"] == "saida" and d["etapa"] == "verifica")
        self.assertEqual((volta["para"], volta["motivo_volta"]), ("implementa", motivo))
        self.assertEqual([d["etapa"] for d in linhas if d["evento"] == "entrada"].count("implementa"), 2)
        self.assertEqual(self.pares()[-2:], [("entrada", "release"), ("saida", "release")])

    def test_sai_sem_passagem_aberta_nao_grava(self):
        self.entra("aprova")
        antes = self.arq.read_bytes()
        self.sai("release", licao="nenhuma")
        self.assertEqual(self.arq.read_bytes(), antes)

    def test_release_sem_licao_nao_grava_o_campo(self):
        self.entra("release")
        self.sai("release")
        saida = self.lidas()[-1]
        self.assertEqual(saida["evento"], "saida")
        self.assertNotIn("licao", saida)


class Gates(Base):
    def test_gate_que_vira_humano_regrava_a_entrada_com_o_mesmo_id(self):
        self.entra("aprova")
        self.entra("aprova", modo="humano")
        self.sai("aprova")
        aprova = [d for d in self.lidas() if d["etapa"] == "aprova"]
        self.assertEqual([(d["evento"], d["modo"]) for d in aprova],
                         [("entrada", "automática"), ("entrada", "humano"), ("saida", "humano")])
        self.assertEqual(len({d["passagem"] for d in aprova}), 1)

    def test_gate_humano_ao_abrir_nao_passa_por_automatica(self):
        self.entra("pr", modo="humano")
        pr = [d for d in self.lidas() if d["etapa"] == "pr"]
        self.assertEqual([(d["evento"], d["modo"]) for d in pr], [("entrada", "humano")])

    def test_etapa_de_trabalho_ignora_o_modo_humano(self):
        self.entra("implementa", modo="humano")
        implementa = [d for d in self.lidas() if d["etapa"] == "implementa"]
        self.assertEqual([d["modo"] for d in implementa], ["trabalho"])


class Idempotencia(Base):
    def test_repetir_entrada_ou_saida_nao_grava_de_novo(self):
        self.entra("implementa")
        antes = self.arq.read_bytes()
        self.entra("implementa")
        self.assertEqual(self.arq.read_bytes(), antes)
        self.sai("implementa")
        depois = self.arq.read_bytes()
        self.sai("implementa")
        self.assertEqual(self.arq.read_bytes(), depois)


class LinhaQuebrada(Base):
    def test_linha_sem_quebra_no_fim_espera_e_a_nova_nao_cola(self):
        self.arq.parent.mkdir(parents=True, exist_ok=True)
        quebrada = b'{"v":1,"evento":"entrada","passagem":"aaaaaaaaaaaa","etapa":"pedido"'
        self.arq.write_bytes(quebrada)
        self.entra("aprova")
        partes = self.arq.read_bytes().split(b"\n")
        self.assertEqual(partes[0], quebrada, "a linha quebrada ganha a quebra e fica numa linha só")
        self.assertEqual(partes[-1], b"", "o arquivo termina em quebra")
        novas = [json.loads(bruta) for bruta in partes[1:-1]]  # cada linha nova é JSON inteiro
        self.assertIn(("entrada", "aprova"), [(d["evento"], d["etapa"]) for d in novas])
        self.assertNotIn("aaaaaaaaaaaa", [d["passagem"] for d in novas])


class Identidade(Base):
    def test_sem_numero_nem_sessao_nao_grava(self):
        passagens.entra("aprova")
        self.assertFalse(self.arq.exists())

    def test_sem_numero_vale_a_tarefa_da_mesma_sessao(self):
        self.entra("aprova")
        passagens.entra("plano", supervisor=SESSAO, folha=FOLHA)
        plano = [d for d in self.lidas() if d["etapa"] == "plano"]
        self.assertEqual({d.get("tarefa") for d in plano}, {901})

    def test_outra_tarefa_nao_fecha_a_aberta(self):
        self.entra("aprova")
        passagens.entra("aprova", tarefa=902, supervisor=SESSAO, folha="T-20261228-outra")
        self.assertEqual([d for d in self.lidas() if d["evento"] == "saida" and d["etapa"] == "aprova"], [])

    def test_sai_nao_fecha_passagem_de_outra_folha(self):
        self.entra("implementa", folha="T-20261228-a")
        antes = self.arq.read_bytes()
        self.sai("implementa", folha="T-20261228-b")
        self.assertEqual(self.arq.read_bytes(), antes)

    def test_outra_folha_da_tarefa_fecha_a_aberta_com_motivo(self):
        self.entra("implementa", folha="T-20261228-a")
        self.entra("implementa", folha="T-20261228-b")
        linhas = self.lidas()
        saida = next(d for d in linhas if d["evento"] == "saida" and d["etapa"] == "implementa")
        self.assertEqual(saida["motivo_volta"], passagens.OUTRA_FOLHA)
        self.assertNotIn("para", saida)
        novas = [d for d in linhas if d["evento"] == "entrada" and d["etapa"] == "implementa"]
        self.assertEqual([d["folha"] for d in novas], ["T-20261228-a", "T-20261228-b"])

    def test_motivo_da_volta_tem_ate_120_letras(self):
        self.entra("verifica")
        self.entra("implementa", motivo="x" * 300)
        saida = next(d for d in self.lidas() if d["evento"] == "saida" and d["etapa"] == "verifica")
        self.assertEqual(len(saida["motivo_volta"]), passagens.LETRAS_DO_MOTIVO)


class TarefaDaSessao(Base):
    """Sem número na chamada, a tarefa é a que o desempenho.py liga à sessão (campos sessao e orca)."""

    def test_registro_antes_da_estimativa_e_passagem_depois_sai_com_o_numero(self):
        passagens.entra("aprova", supervisor=SESSAO)  # sem estimativa, a sessão ainda não tem tarefa
        gravar_estimativa(442, sessao=SESSAO, orca=ORCA)
        passagens.entra("plano", supervisor=SESSAO)
        linhas = self.lidas()
        self.assertNotIn("tarefa", linhas[0])  # o registro de antes fica como está: o arquivo só acrescenta
        self.assertEqual((linhas[-1]["etapa"], linhas[-1]["tarefa"]), ("plano", 442))

    def test_sessao_do_orca_acha_a_tarefa_pelo_campo_orca(self):
        gravar_estimativa(443, sessao="sessao-outra", orca=ORCA)
        passagens.entra("plano", supervisor=ORCA)
        self.assertEqual(self.lidas()[-1]["tarefa"], 443)

    def test_numero_da_chamada_vence_a_estimativa(self):
        gravar_estimativa(442, sessao=SESSAO)
        passagens.entra("plano", tarefa=7, supervisor=SESSAO)
        self.assertEqual(self.lidas()[-1]["tarefa"], 7)

    def test_falha_ao_ler_o_desempenho_nao_derruba_a_passagem(self):
        Path(self.t.name, "desempenho").write_text("a pasta do desempenho é um arquivo: a leitura falha")
        with contextlib.redirect_stderr(io.StringIO()) as erro:
            passagens.entra("plano", supervisor=SESSAO)
        self.assertEqual(self.lidas()[-1]["etapa"], "plano")
        self.assertNotIn("tarefa", self.lidas()[-1])
        self.assertIn("AVISO passagens", erro.getvalue())


class Falha(Base):
    def test_falha_de_escrita_vira_aviso_e_o_comando_segue(self):
        bloqueio = Path(self.t.name, "bloqueio")
        bloqueio.write_text("arquivo, não pasta")
        os.environ["FABRICA_AGORA_DIR"] = str(bloqueio / "agora")
        erro = io.StringIO()
        with contextlib.redirect_stderr(erro):
            self.entra("pedido")  # não pode levantar
        self.assertIn("AVISO passagens", erro.getvalue())


class PontosDeChamada(Base):
    """Os pontos que chamam passagens.py: spec (subprocesso de verdade), preflight, release e lição."""

    def test_spec_registra_entra_em_aprova_com_pedido_e_spec_completos(self):
        import subprocess
        spec = Path(self.t.name, "spec.md")
        spec.write_text("# teste\n")
        env = {"PATH": os.environ["PATH"], "HOME": os.environ["HOME"], "FABRICA_AGORA_DIR": os.environ["FABRICA_AGORA_DIR"],
               "FACTORY_SPECS_DIR": str(Path(self.t.name, "specs")), "CLAUDE_CODE_SESSION_ID": SESSAO}
        r = subprocess.run([sys.executable, "-B", str(HERE / "spec.py"), "registra", "--antiga", "901", str(spec)],
                           env=env, capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(self.pares(), [("entrada", "pedido"), ("saida", "pedido"), ("entrada", "spec"),
                                        ("saida", "spec"), ("entrada", "aprova")])
        self.assertEqual({(d["tarefa"], d["supervisor"]) for d in self.lidas()}, {(901, SESSAO)})

    def test_preflight_sem_o_ok_que_falta_pede_humano_e_o_ok_sai_de_aprova_e_entra_em_plano(self):
        import folha
        spec = "cvg/tasks/T-20261228-carrinho.md"
        self.entra("aprova")
        folha.passagem_do_preflight(spec, {"falta": "o ok humano falta na seção Ok", "erros": ["falta"]})
        aprova = [d for d in self.lidas() if d["etapa"] == "aprova"]
        self.assertEqual([(d["evento"], d["modo"]) for d in aprova],
                         [("entrada", "automática"), ("entrada", "humano")])
        folha.passagem_do_preflight(spec, {"falta": "", "erros": []})
        self.assertIn(("saida", "aprova"), self.pares())
        plano = [d for d in self.lidas() if d["etapa"] == "plano"]
        self.assertEqual([d["evento"] for d in plano], ["entrada"])
        self.assertEqual(self.lidas()[-1]["folha"], "T-20261228-carrinho")

    def test_release_leva_o_id_da_licao_nenhuma_ou_sem_dado(self):
        import desempenho
        from types import SimpleNamespace
        sem = SimpleNamespace(sem_licao="sem incidente", licao=None, causa=None)
        self.assertEqual(desempenho.licao_do_release(sem), "nenhuma")
        nada = SimpleNamespace(sem_licao=None, licao=None, causa=None)
        self.assertIsNone(desempenho.licao_do_release(nada))
        com = SimpleNamespace(sem_licao=None, licao="Validar o frete antes do total", causa="atraso")
        self.assertRegex(desempenho.licao_do_release(com), r"[0-9a-f]{8}")

    def test_fecha_sai_o_release_com_a_licao(self):
        """O fecha da tarefa 901 fecha o release aberto (com a lição) e não mexe em outra tarefa."""
        import desempenho
        from types import SimpleNamespace
        self.entra("release")
        desempenho.passagem_do_fecha(901, SimpleNamespace(sem_licao="sem incidente", licao=None, causa=None))
        saida = self.lidas()[-1]
        self.assertEqual((saida["evento"], saida["etapa"], saida["licao"]), ("saida", "release", "nenhuma"))


class PassoDeAgora(Base):
    def test_ficheiro_fica_ao_lado_de_etapas(self):
        self.assertEqual(passagens.ficheiro().with_name("etapas.jsonl"), agora.historico())

    def test_passo_escrevendo_vira_implementa_e_fila_nao_vira_etapa(self):
        cab = {"folha": FOLHA, "titulo": "Carrinho", "projeto": "loja-aurora", "pasta": str(Path(self.t.name, "f")),
               "supervisor": SESSAO, "worker": "Elza", "especialista": "agentspec:python:python-developer",
               "etapa": "escrevendo"}
        passo = agora.Passo(cab)
        passo.muda("fila", 2)
        passo.muda("escrevendo")
        passo.fecha()
        self.assertNotIn("fila", {d["etapa"] for d in self.lidas()})
        implementa = [d for d in self.lidas() if d["etapa"] == "implementa"]
        self.assertEqual([(d["evento"], d["supervisor"], d["folha"]) for d in implementa],
                         [("entrada", SESSAO, FOLHA)])

    def test_troca_de_etapa_do_kernel_vira_verifica(self):
        arq = agora.pasta() / "4242.json"
        arq.parent.mkdir(parents=True, exist_ok=True)
        arq.write_text(json.dumps({"pid": 4242, "etapa": "escrevendo", "folha": FOLHA, "supervisor": SESSAO}))
        os.environ["FABRICA_AGORA_ARQUIVO"] = str(arq)
        self.assertEqual(agora.troca_etapa("testando"), 0)
        verifica = [d for d in self.lidas() if d["etapa"] == "verifica"]
        self.assertEqual([(d["evento"], d["supervisor"], d["folha"]) for d in verifica],
                         [("entrada", SESSAO, FOLHA)])

    def test_mapa_dos_passos_de_agora(self):
        self.assertEqual(passagens.PASSO_DE_AGORA, {"escrevendo": "implementa", "testando": "verifica",
                                                   "conferindo": "evidencia", "entregando": "pr"})


class FimDaEntrega(Base):
    """Correção 2.15.5: o merge leva a tarefa até release com a hora do merge; sem passagem, grava as nove etapas."""
    MERGE = "2026-12-29T17:11:58Z"

    def test_merge_sem_passagem_grava_as_nove_etapas_com_a_hora_do_merge(self):
        passagens.entrega_concluida(tarefa=901, hora=self.MERGE)
        linhas = self.lidas()
        self.assertEqual([d["etapa"] for d in linhas if d["evento"] == "entrada"], list(passagens.ETAPAS))
        self.assertEqual([d["etapa"] for d in linhas if d["evento"] == "saida"], list(passagens.ETAPAS[:-1]))
        self.assertEqual({d["hora"] for d in linhas}, {self.MERGE})

    def test_merge_fecha_a_etapa_aberta_e_preenche_as_que_faltam(self):
        self.entra("plano")  # pedido, spec e aprova entram antes, com a hora de agora
        passagens.entrega_concluida(tarefa=901, hora=self.MERGE)
        linhas = self.lidas()
        self.assertEqual([d["etapa"] for d in linhas if d["evento"] == "entrada"], list(passagens.ETAPAS))
        saida_plano = next(d for d in linhas if d["evento"] == "saida" and d["etapa"] == "plano")
        self.assertEqual(saida_plano["hora"], self.MERGE)
        ate_release = [d for d in linhas if d["etapa"] in ("implementa", "verifica", "evidencia", "pr", "release")]
        self.assertEqual([d["hora"] for d in ate_release], [self.MERGE] * 9)

    def test_release_fica_aberto_ate_o_fecha(self):
        passagens.entrega_concluida(tarefa=901, hora=self.MERGE)
        self.assertEqual(self.pares()[-1], ("entrada", "release"))

    def test_repetir_o_merge_nao_volta_etapa(self):
        passagens.entrega_concluida(tarefa=901, hora=self.MERGE)
        antes = self.arq.read_bytes()
        passagens.entrega_concluida(tarefa=901, hora="2026-12-29T18:00:00Z")  # o comando rodado de novo
        self.assertEqual(self.arq.read_bytes(), antes)

    def test_sem_fecha_o_release_sai_na_propria_entrega(self):
        passagens.entrega_concluida(tarefa=901, hora=self.MERGE, sem_fecha=True)
        self.assertEqual(self.pares()[-1], ("saida", "release"))
        self.assertEqual(self.lidas()[-1]["hora"], self.MERGE)

    def test_sem_tarefa_nem_sessao_avisa_em_vez_de_calar(self):
        erro = io.StringIO()
        with contextlib.redirect_stderr(erro):
            passagens.entrega_concluida(hora=self.MERGE)
        self.assertIn("AVISO passagens", erro.getvalue())
        self.assertFalse(self.arq.exists())

    def test_linha_de_comando_grava_o_merge_com_a_hora_do_fato(self):
        self.assertEqual(passagens.main(["entrega", "--tarefa", "901", "--hora", self.MERGE]), 0)
        self.assertEqual(self.pares()[-1], ("entrada", "release"))
        self.assertEqual({d["hora"] for d in self.lidas()}, {self.MERGE})

    def test_linha_de_comando_recusa_hora_que_nao_e_iso_com_z(self):
        erro = io.StringIO()
        with contextlib.redirect_stderr(erro):
            self.assertEqual(passagens.main(["entrega", "--tarefa", "901", "--hora", "17:11"]), 2)
        self.assertFalse(self.arq.exists())


if __name__ == "__main__":
    unittest.main(verbosity=2)
