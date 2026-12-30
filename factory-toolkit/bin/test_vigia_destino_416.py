#!/usr/bin/env python3
"""Contrato vermelho da parte 1 do Vigia (Tarefa 416, R-1/R-2, A-1/A-2).

Usa a medição normal `vigia.py mede`, com Orca, nascimento e fatos sintéticos.
Não lê conversas reais nem contém identificadores pessoais.
"""
import json
import os
import subprocess
import textwrap
from unittest.mock import patch

import test_vigia as base

SUP_OLD = "supervisor-333-antigo-fixture"
SUP_NEW = "supervisor-333-atual-fixture"
SUP_367 = "supervisor-367-fixture"
ORCA_333 = "orca-task-333-fixture"
ORCA_367 = "orca-task-367-fixture"


def nascimento(*, papel="supervisor", motor="codex", sessao=None, pai=None, orca=None,
               despacho=None, tarefa=None):
    return {k: v for k, v in {"papel": papel, "motor": motor, "sessao": sessao,
                              "pai": pai, "orca": orca, "despacho": despacho,
                              "tarefa": tarefa}.items() if v is not None}


class Destino(base.Caso):
    SESSAO = SUP_NEW

    def preparar_orca(self, detalhes):
        fixture = self.t / "orca-destinos.json"
        fixture.write_text(json.dumps(detalhes))
        self.orca.write_text(textwrap.dedent("""\
            #!/usr/bin/env python3
            import json, os, sys
            data=json.load(open(os.environ['DESTINOS_FIXTURE']))
            if sys.argv[1:3] == ['bot','item'] and sys.argv[3] == 'show':
                print(json.dumps({'ok': True, 'result': {'item': data[sys.argv[4]], 'events': []}}))
                raise SystemExit(0)
            raise SystemExit(91)
        """))
        self.orca.chmod(0o755)
        return fixture

    def mede_destino(self, fatos, itens, nascimentos):
        # preparar_orca monta o envelope Orca real. Os valores recebidos aqui
        # são o conteúdo de result.item, não outro envelope dentro dele.
        self.preparar_orca(itens)
        env = self.ambiente(DESTINOS_FIXTURE=str(self.t / "orca-destinos.json"))
        amostra = next(iter(itens))
        leitura = subprocess.run([str(self.orca), "bot", "item", "show", amostra, "--json"],
                                 env=env, capture_output=True, text=True, check=True)
        envelope_lido = json.loads(leitura.stdout)
        self.assertEqual(envelope_lido["result"]["item"]["status"], itens[amostra]["status"])
        (self.desemp / "desempenho.jsonl").write_text("".join(json.dumps(x) + "\n" for x in fatos))
        registro = self.t / "nascimentos.jsonl"
        registro.write_text("".join(json.dumps(x) + "\n" for x in nascimentos))
        env = self.ambiente(CVG_NASCIMENTOS=str(registro), DESTINOS_FIXTURE=str(self.t / "orca-destinos.json"))
        return self.mede(env)

    def test_troca_supervisor_invalida_sessao_antiga_e_367_aparece_na_estimativa(self):
        agora = base.ha(seconds=1)
        fatos = [
            {"tarefa": 333, "fato": "estimativa", "hora": base.iso(base.ha(minutes=4)), "previsto_min": 24, "sessao": SUP_OLD, "orca": ORCA_333},
            {"tarefa": 333, "fato": "assume", "hora": base.iso(base.ha(minutes=3)), "orca": ORCA_333},
            {"tarefa": 367, "fato": "estimativa", "hora": base.iso(base.ha(minutes=2)), "previsto_min": 15, "orca": ORCA_367},
        ]
        itens = {"333": {"status": "in_progress", "owner": {}}, "367": {"status": "in_progress", "owner": {}}}
        births = [nascimento(sessao=SUP_OLD, orca=ORCA_333, tarefa=333),
                  nascimento(sessao=SUP_NEW, orca=ORCA_333, tarefa=333, despacho="new-dispatch-fixture"),
                  nascimento(sessao=SUP_367, orca=ORCA_367, tarefa=367, despacho="dispatch-367-fixture")]
        resultado = self.mede_destino(fatos, itens, births)
        saida = json.dumps(resultado, ensure_ascii=False)
        self.assertIn(SUP_NEW, saida)
        self.assertNotIn(SUP_OLD, saida)
        self.assertIn("367", saida)
        self.assertIn(SUP_367, saida)

    def test_estimativas_24_a_27_ambiguidade_e_motor_desconhecido_nao_recebem_ordem(self):
        ids = ["fixture-24", "fixture-25", "fixture-26", "fixture-27"]
        tarefas = [724, 725, 726, 727]
        fatos = [{"tarefa": n, "fato": "estimativa", "hora": base.iso(base.ha(minutes=i+1)), "previsto_min": p, "orca": ids[i]}
                 for i, (n, p) in enumerate(zip(tarefas, (24, 25, 26, 27)))]
        itens = {str(n): {"status": "in_progress", "owner": {}} for n in tarefas}
        births = [nascimento(orca=ids[0], sessao="supervisor-24-fixture", tarefa=724),
                  nascimento(orca=ids[1], sessao="supervisor-25-fixture", tarefa=725),
                  nascimento(orca=ids[2], sessao="supervisor-26-a-fixture", tarefa=726),
                  nascimento(orca=ids[2], sessao="supervisor-26-b-fixture", tarefa=726),
                  nascimento(orca=ids[3], sessao="supervisor-27-fixture", tarefa=727, motor="engine-unknown-fixture")]
        resultado = self.mede_destino(fatos, itens, births)
        saida = json.dumps(resultado, ensure_ascii=False)
        self.assertIn("não lido", saida)
        self.assertIn("ambig", saida.lower())
        self.assertIn("engine-unknown-fixture", saida)
        self.assertNotIn("ordem", saida.lower())

    def test_evidencia_reduzida_dos_33_fatos_sem_sessao_e_resolucao_individual(self):
        # A extração real de 24–27/12 encontrou 33 fatos sem sessao, em 18
        # tarefas: 31 com um supervisor Codex inequívoco pelo Orca e 2 sem
        # nascimento resolúvel. Os identificadores e horários ficam de fora;
        # cada linha abaixo representa um fato e exige uma decisão própria.
        # Isso impede que um total agregado esconda uma tarefa sem destino.
        evidencias = [("único", "codex") for _ in range(31)] + [("ausente", None) for _ in range(2)]
        self.assertEqual(len(evidencias), 33)
        self.assertEqual(sum(v == "único" for v, _ in evidencias), 31)
        self.assertEqual(sum(v == "ausente" for v, _ in evidencias), 2)
        for i, (vinculo, motor) in enumerate(evidencias):
            tarefa, orca_id = 800 + i, f"anon-orca-{i}"
            fatos = [{"tarefa": tarefa, "fato": "estimativa", "hora": base.iso(base.ha(minutes=3)),
                      "previsto_min": 10, "orca": orca_id}]
            births = ([nascimento(sessao=f"anon-supervisor-{i}", motor=motor, orca=orca_id, tarefa=tarefa)]
                      if vinculo == "único" else [])
            resultado = self.mede_destino(fatos, {str(tarefa): {"status": "in_progress", "owner": {}}}, births)
            saida = json.dumps(resultado, ensure_ascii=False)
            if vinculo == "único":
                self.assertIn(f"anon-supervisor-{i}", saida, f"fato anônimo {i}")
                self.assertNotIn("não lido", saida, f"fato anônimo {i}")
            else:
                self.assertIn("não lido", saida, f"fato anônimo {i}")
                self.assertRegex(saida.lower(), r"sem|ausente|vínculo|ligação")

    def test_a2_ciclo_despacha_so_para_vinculo_orca_atual(self):
        # Exercita ciclo -> medicao -> manda -> ordens.manda; a pasta de ordens
        # é o transporte real entre Vigia e supervisor. O fake só responde aos
        # comandos normais de leitura do envelope Orca.
        for caso in ("atual", "ambiguo", "motor-desconhecido"):
            with self.subTest(caso=caso):
                self.setUp()
                try:
                    tarefa, chave = 901, "anon-orca-destino"
                    antigo, atual = "anon-supervisor-antigo", "anon-supervisor-atual"
                    self.item(tarefa, dono="bot-anon")
                    self.folha(slug="passo", sessao=atual, inicio=base.ha(minutes=30))
                    folha = json.loads((self.repo / ".git" / "folha" / "passo.json").read_text())
                    folha.update(inicio=base.iso(base.ha(minutes=120)), estimate_min=1)
                    (self.repo / ".git" / "folha" / "passo.json").write_text(json.dumps(folha))
                    self.conversa(base.ha(seconds=10), sessao=atual)
                    self.commit(base.ha(seconds=30))
                    with (self.desemp / "desempenho.jsonl").open("w") as f:
                        f.write(json.dumps({"fato": "estimativa", "tarefa": tarefa,
                                            "hora": base.iso(base.ha(minutes=120)), "previsto_min": 1,
                                            "sessao": antigo, "orca": chave}) + "\n")
                        f.write(json.dumps({"fato": "assume", "tarefa": tarefa,
                                            "hora": base.iso(base.ha(minutes=119)), "orca": chave}) + "\n")
                    births = [nascimento(sessao=antigo, orca=chave, tarefa=tarefa)]
                    if caso == "atual":
                        births.append(nascimento(sessao=atual, orca=chave, tarefa=tarefa))
                    elif caso == "ambiguo":
                        births.append(nascimento(sessao="anon-supervisor-duplicado", orca=chave, tarefa=tarefa))
                        births.append(nascimento(sessao="anon-supervisor-outro", orca=chave, tarefa=tarefa))
                    else:
                        births.append(nascimento(sessao=atual, motor="engine-unknown", orca=chave, tarefa=tarefa))
                    nasc = self.t / "nascimentos.jsonl"
                    nasc.write_text("".join(json.dumps(x) + "\n" for x in births))
                    env = self.ambiente(CVG_NASCIMENTOS=str(nasc))
                    # ciclo roda a medição e chama o transporte normal de ordens.
                    import vigia
                    painel = type("PainelTeste", (), {"ordens_periodo": 0, "acao": "", "destravou": []})()
                    with patch.dict(os.environ, env, clear=True):
                        medidas = vigia.medicao(base.AGORA.timestamp(), {})
                        if caso == "atual":
                            self.assertEqual(len(medidas), 1, "devia existir uma tarefa medida com destino atual")
                            self.assertTrue(medidas[0]["sinais"], "a medição do destino atual precisa ter sinal")
                        vigia.ciclo(base.AGORA.timestamp(), painel, lambda: False)
                    pasta = self.vigia / "ordens"
                    arquivos = sorted(p.stem for p in pasta.glob("*.md")) if pasta.exists() else []
                    calados = self.vigia / "silencios.jsonl"  # o destino vale igual para a cobrança sem alvo
                    if calados.exists():
                        arquivos = sorted({*arquivos, *(json.loads(l)["sessao"] for l in calados.read_text().splitlines())})
                    if caso == "atual":
                        self.assertEqual(arquivos, [atual])
                        self.assertFalse((pasta / f"{antigo}.md").exists())
                    else:
                        self.assertEqual(arquivos, [])
                finally:
                    self.doCleanups()

    def test_item_listado_sem_fato_em_qualquer_equipe_e_nao_lido_sem_ordem(self):
        # Inventário sintético no formato real do Orca: bots e páginas de itens.
        # Cada equipe tem uma página, inclusive uma página vazia; dados pessoais ausentes.
        equipes = ["team-fixture-a", "team-fixture-b", "team-fixture-c"]
        itens = {
            "team-fixture-a": [{"id": 941, "status": "in_progress", "owner": {}}],
            "team-fixture-b": [{"id": 942, "status": "in_progress", "owner": {}}],
            "team-fixture-c": [],
        }
        fixture = self.t / "orca-inventario.json"
        fixture.write_text(json.dumps({"bots": equipes, "items": itens}))
        self.orca.write_text(textwrap.dedent("""\
            #!/usr/bin/env python3
            import json, os, sys
            data=json.load(open(os.environ['INVENTARIO_FIXTURE']))
            if sys.argv[1:3] == ['bot','list']:
                print(json.dumps({'ok': True, 'result': {'bots': [{'id': x} for x in data['bots']]}})); raise SystemExit(0)
            if sys.argv[1:4] == ['bot','item','list']:
                team=sys.argv[sys.argv.index('--bot')+1]
                page=int(sys.argv[sys.argv.index('--cursor')+1]) if '--cursor' in sys.argv else 0
                rows=data['items'][team]
                chunk=rows[page*1:(page+1)*1]
                print(json.dumps({'ok': True, 'result': {'items': chunk, 'nextCursor': str(page+1) if (page+1)*1 < len(rows) else None}})); raise SystemExit(0)
            if sys.argv[1:3] == ['bot','item'] and sys.argv[3] == 'show':
                print(json.dumps({'ok': True, 'result': {'item': {'id': int(sys.argv[4]), 'status': 'in_progress', 'owner': {}}, 'events': []}})); raise SystemExit(0)
            raise SystemExit(91)
        """))
        self.orca.chmod(0o755)
        env = self.ambiente(INVENTARIO_FIXTURE=str(fixture))

        # Valida o fixture como CLI real: todas as equipes e a paginação de cada uma.
        listed = json.loads(subprocess.run([str(self.orca), "bot", "list", "--json"], env=env,
                                           capture_output=True, text=True, check=True).stdout)
        self.assertEqual([b["id"] for b in listed["result"]["bots"]], equipes)
        for team, expected in itens.items():
            cursor, encontrados = None, []
            while True:
                comando = [str(self.orca), "bot", "item", "list", "--bot", team]
                if cursor is not None:
                    comando += ["--cursor", cursor]
                comando += ["--json"]
                resposta = json.loads(subprocess.run(comando, env=env, capture_output=True,
                                                      text=True, check=True).stdout)
                encontrados.extend(resposta["result"]["items"])
                cursor = resposta["result"].get("nextCursor")
                if cursor is None:
                    break
            self.assertEqual(encontrados, expected)

        # Nenhum desempenho.jsonl existe: itens in_progress descobertos pela listagem
        # têm de aparecer no resultado como não lidos, com motivo, sem receber ordem.
        resultado = self.mede(env)
        saida = json.dumps(resultado, ensure_ascii=False)
        for tarefa in ("941", "942"):
            self.assertIn(tarefa, saida)
        self.assertIn("não lido", saida)
        self.assertRegex(saida.lower(), r"sem|ausente|fato|estimativa|assume")
        self.assertFalse((self.vigia / "ordens").exists())


if __name__ == "__main__":
    import unittest
    unittest.main(verbosity=2)
