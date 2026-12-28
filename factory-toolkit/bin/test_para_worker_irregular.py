import io
import unittest
from contextlib import redirect_stdout
from unittest.mock import Mock, patch

from para_worker_irregular import conferir, verifica

PARENT = 'ctx_parent'
CHILD = 'ctx_child'
RUN = 'run_prova'
PEDIDO = 'Papel: worker Teste | agentspec:architect:genai-architect.'


def detalhe(modelo='gpt-6-luna', pai=PARENT, estado='dispatched', papel='worker', esforco='high'):
    return {
        'dispatch': {'id': CHILD, 'creatorDispatchId': pai, 'runId': RUN,
                     'taskId': 'task_child', 'status': estado},
        'worker': {'startOptions': {'runtime': {'source': 'admitted', 'model': modelo, 'effort': esforco},
                                    'launch': {'effective': {'model': modelo, 'effort': esforco}}}},
        'projection': {'role': papel},
        'terminalResource': {'ownerDispatchId': CHILD, 'originDispatchId': CHILD},
    }


class ParadaTest(unittest.TestCase):
    def executa(self, filho, pedido, aplicar=True):
        stop = Mock()
        motivo = verifica(CHILD, PARENT, RUN, filho, pedido, stop, aplicar)
        return motivo, stop

    def test_proibidos(self):
        for modelo, esforco in (('claude-opus-4-6', 'high'), ('claude-opus-4-6', 'max'),
                                ('claude-sonnet-4-6', 'xhigh'), ('claude-sonnet-4-6', 'max')):
            with self.subTest(modelo=modelo, esforco=esforco):
                motivo, stop = self.executa(detalhe(modelo, esforco=esforco), PEDIDO)
                self.assertIn('modelo', motivo)
                stop.assert_called_once_with(CHILD)

    def test_opus_encerra_em_todo_esforco(self):
        for esforco in ('low', 'medium', 'high', 'xhigh', 'max'):
            with self.subTest(esforco=esforco):
                motivo, stop = self.executa(detalhe('claude-opus-4-6', esforco=esforco), PEDIDO)
                self.assertIn('modelo', motivo)
                stop.assert_called_once_with(CHILD)

    def test_sonnet_de_low_ate_high_passa(self):
        for esforco in ('low', 'medium', 'high'):
            with self.subTest(esforco=esforco):
                motivo, stop = self.executa(detalhe('claude-sonnet-4-6', esforco=esforco), PEDIDO)
                self.assertIsNone(motivo)
                stop.assert_not_called()

    def test_sonnet_sem_esforco_comprovado_encerra(self):
        motivo, stop = self.executa(detalhe('claude-sonnet-4-6', esforco=None), PEDIDO)
        self.assertIn('modelo', motivo)
        stop.assert_called_once_with(CHILD)

    def test_haiku_e_gpt_seguem_em_qualquer_esforco(self):
        for modelo in ('claude-haiku-5-5', 'gpt-6-luna'):
            for esforco in ('high', 'xhigh', 'max'):
                with self.subTest(modelo=modelo, esforco=esforco):
                    motivo, stop = self.executa(detalhe(modelo, esforco=esforco), PEDIDO)
                    self.assertIsNone(motivo)
                    stop.assert_not_called()

    def test_ausente(self):
        motivo, stop = self.executa(detalhe(), 'Aguarde.')
        self.assertIn('especialista', motivo)
        stop.assert_not_called()

    def test_preserva(self):
        for registro, pedido in [
            (detalhe(), PEDIDO), (detalhe(pai='ctx_outro'), ''),
            (detalhe(estado='completed'), ''), (detalhe(papel='supervisor'), ''),
            (detalhe(), 'Papel: supervisor Teste'), (detalhe(), None),
        ]:
            with self.subTest(pedido=pedido):
                motivo, stop = self.executa(registro, pedido)
                self.assertIsNone(motivo)
                stop.assert_not_called()

    def test_catalogo_vazio_nao_prova_que_especialista_esta_ausente(self):
        with patch('agentes.ler_indice', return_value={}):
            motivo, stop = self.executa(detalhe(), PEDIDO)
        stop.assert_not_called()

    def test_modelo_incompleto_e_modo_seco(self):
        registro = detalhe('opus')
        registro['worker']['startOptions']['runtime']['source'] = 'configured'
        self.assertIsNone(self.executa(registro, PEDIDO)[0])
        motivo, stop = self.executa(detalhe('opus'), PEDIDO, aplicar=False)
        self.assertIn('modelo', motivo)
        stop.assert_not_called()


    def test_papel_em_linha_posterior_e_ausencia_explicita(self):
        for pedido, para in [
            ('Contexto.\n' + PEDIDO, False),
            ('Contexto.\nPapel: worker Teste | sem especialista', True),
            ('Contexto.\nPapel: Designer Teste', False),
        ]:
            with self.subTest(pedido=pedido):
                _, stop = self.executa(detalhe(), pedido)
                self.assertEqual(stop.call_count, int(para))

    def test_followup_herda_e_origem_inconclusiva_so_avisa(self):
        origin = 'ctx_origin'
        atual = detalhe()
        atual['dispatch']['followUpOf'] = origin
        atual['projection']['parent'] = {'taskId': 'task_parent'}
        inicial = detalhe(estado='completed')
        inicial['dispatch'].update(id=origin, taskId='task_origin')
        inicial['projection']['parent'] = {'taskId': 'task_parent'}
        raiz = {'dispatch': {'id': PARENT, 'runId': RUN, 'taskId': 'task_parent'}}
        for origem in ('Contexto.\n' + PEDIDO, None, 'Papel: worker Teste | sem especialista'):
            chamadas = []
            def orca(args):
                if args[1] == 'worker-show':
                    return {PARENT: raiz, CHILD: atual, origin: inicial}[args[3]]
                if args[1] == 'task-list':
                    return {'tasks': [
                        {'id': 'task_child', 'run_id': RUN, 'spec': 'Papel: worker Teste\nContinue.'},
                        {'id': 'task_origin', 'run_id': RUN, 'spec': origem},
                    ]}
                if args[1] == 'worker-stop':
                    chamadas.append(args[3])
                    return {}
                raise AssertionError(args)
            with self.subTest(origem=origem), redirect_stdout(io.StringIO()) as aviso:
                conferir(orca, PARENT, CHILD, aplicar=True)
                self.assertEqual(chamadas, [CHILD] if origem and 'sem especialista' in origem else [])
                if origem is None:
                    self.assertIn('aviso', aviso.getvalue().lower())

    def test_ambiguidade_no_rotulo_e_no_catalogo_sempre_preserva(self):
        for pedido in (
            'Papel: worker Auditar pedidos sem especialista | agentspec:architect:genai-architect.',
            PEDIDO + '\nPapel: worker Teste | sem especialista',
            PEDIDO + '\nPapel: worker Teste | agentspec:nao:existe',
        ):
            with self.subTest(pedido=pedido):
                _, stop = self.executa(detalhe(), pedido)
                stop.assert_not_called()

    def test_revalidacao_deve_confirmar_parada_e_nao_um_aviso(self):
        filho = detalhe()
        filho['projection']['parent'] = {'taskId': 'task_parent'}
        chamadas = []
        def orca(args):
            if args[1] == 'worker-show':
                if args[3] == PARENT:
                    return {'dispatch': {'id': PARENT, 'runId': RUN, 'taskId': 'task_parent'}}
                return filho
            if args[1] == 'task-list':
                return {'tasks': [{'id': 'task_child', 'run_id': RUN,
                                   'spec': 'Papel: worker Teste | agentspec:nao:existe'}]}
            if args[1] == 'worker-stop':
                chamadas.append(args[3])
                return {}
            raise AssertionError(args)
        def catalogo(_):
            return {} if catalogo.lido else {'especialista': {'nome': 'especialista'}}
        catalogo.lido = False
        def muda_catalogo(args):
            result = orca(args)
            if args[1] == 'worker-show' and args[3] == CHILD:
                if getattr(muda_catalogo, 'releu', False):
                    catalogo.lido = True
                muda_catalogo.releu = True
            return result
        with patch('agentes.ler_indice', side_effect=catalogo), redirect_stdout(io.StringIO()):
            conferir(muda_catalogo, PARENT, CHILD, aplicar=True)
        self.assertEqual(chamadas, [])

    def test_nao_para_quando_parentesco_da_origem_muda_na_releitura(self):
        origin = 'ctx_origin'
        atual = detalhe()
        atual['dispatch']['followUpOf'] = origin
        atual['projection']['parent'] = {'taskId': 'task_parent'}
        inicial = detalhe(estado='completed')
        inicial['dispatch'].update(id=origin, taskId='task_origin')
        inicial['projection']['parent'] = {'taskId': 'task_parent'}
        raiz = {'dispatch': {'id': PARENT, 'runId': RUN, 'taskId': 'task_parent'}}
        ausencia = 'Papel: worker Teste | sem especialista'
        leituras, stops = [], []
        def orca(args):
            if args[1] == 'worker-show':
                if args[3] == origin:
                    leituras.append(origin)
                    if len(leituras) == 2:
                        inicial['dispatch']['creatorDispatchId'] = 'ctx_intruso'
                return {PARENT: raiz, CHILD: atual, origin: inicial}[args[3]]
            if args[1] == 'task-list':
                return {'tasks': [
                    {'id': 'task_child', 'run_id': RUN, 'spec': ausencia},
                    {'id': 'task_origin', 'run_id': RUN, 'spec': ausencia},
                ]}
            if args[1] == 'worker-stop':
                stops.append(args[3])
                return {}
            raise AssertionError(args)
        with redirect_stdout(io.StringIO()) as log:
            conferir(orca, PARENT, CHILD, aplicar=True)
        self.assertEqual(len(leituras), 2)
        self.assertEqual(stops, [])
        self.assertIn('aviso', log.getvalue().casefold())

    def test_heranca_nunca_autoriza_parar_dispatch_inativo_ou_alheio(self):
        origin = 'ctx_origin'
        inicial = detalhe(estado='completed')
        inicial['dispatch'].update(id=origin, taskId='task_origin')
        inicial['projection']['parent'] = {'taskId': 'task_parent'}
        raiz = {'dispatch': {'id': PARENT, 'runId': RUN, 'taskId': 'task_parent'}}
        for caso in ('concluido', 'dono_divergente', 'pai_divergente', 'terminal_reutilizado'):
            atual = detalhe()
            atual['dispatch']['followUpOf'] = origin
            atual['projection']['parent'] = {'taskId': 'task_parent'}
            if caso == 'concluido':
                atual['dispatch']['status'] = 'completed'
            if caso == 'dono_divergente':
                atual['terminalResource']['ownerDispatchId'] = 'ctx_outro'
            if caso == 'pai_divergente':
                atual['dispatch']['creatorDispatchId'] = 'ctx_outro'
            if caso == 'terminal_reutilizado':
                atual['terminalResource']['originDispatchId'] = origin
            chamadas = []
            def orca(args):
                if args[1] == 'worker-show':
                    return {PARENT: raiz, CHILD: atual, origin: inicial}[args[3]]
                if args[1] == 'task-list':
                    return {'tasks': [
                        {'id': 'task_child', 'run_id': RUN, 'spec': 'Continue.'},
                        {'id': 'task_origin', 'run_id': RUN, 'spec': 'Papel: worker Teste | sem especialista'},
                    ]}
                if args[1] == 'worker-stop':
                    chamadas.append(args[3])
                    return {}
                raise AssertionError(args)
            with self.subTest(caso=caso), redirect_stdout(io.StringIO()):
                conferir(orca, PARENT, CHILD, aplicar=True)
                self.assertEqual(chamadas, [])


    def test_pedido_com_instrucoes_na_mesma_linha_e_nome_desconhecido(self):
        for pedido, avisa in (
            (PEDIDO + ' Execute somente a prova descrita a seguir.', False),
            ('Papel: worker Teste | agentspec:nao:existe. Execute a prova.', True),
        ):
            with self.subTest(pedido=pedido):
                motivo, stop = self.executa(detalhe(), pedido)
                stop.assert_not_called()
                if avisa:
                    self.assertIn('aviso', motivo.casefold())
                else:
                    self.assertIsNone(motivo)


if __name__ == '__main__':
    unittest.main()
