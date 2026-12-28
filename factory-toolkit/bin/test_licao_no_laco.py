#!/usr/bin/env python3
"""F66 licao-no-laco (parte 2): a lição entra sozinha no laço do grupo, a trava recusa o contrato que se contradiz,
e a regra que afrouxa uma conferência ou toca um dos seis assuntos não é gravada.

Hermético: cada teste usa FABRICA_DESEMPENHO_DIR, CVG_NASCIMENTOS e FABRICA_VAGAS_DIR próprios (da Base de test_folha.py);
nada grava em ~/.local/share/factory/ (tearDownModule confere só as linhas com a marca destes testes). Nenhum modelo é chamado; nada usa a rede.
"""
import hashlib, json, os, re, shutil, subprocess, sys, tempfile, unicodedata, unittest
from datetime import datetime, timezone
from pathlib import Path

BIN = Path(__file__).resolve().parent
RAIZ = BIN.parent
sys.path.insert(0, str(BIN))
from test_folha import Base, BOM, FOLHA, LIMITES  # noqa: E402  (a Base e a folha desta cópia; os testes de test_folha não rodam aqui)

LICAO = BIN / "licao_do_especialista.py"
ESP = "agentspec:python:python-developer"  # na biblioteca: o executor de verdade (autoriza, fundo)
ESP_SUP = "agentspec:architect:genai-architect"  # o supervisor do Papéis e do registro de nascimentos
ESP_BRIEF = "agentspec:teste:tela-teste"  # fora da biblioteca e sem skill: o brief só lê as lições
SESSAO = "aaaaaaaa-0000-0000-0000-000000000001"
URL = "https://example.invalid/leo/agent-observatory.git"  # o projeto é o id 'agent-observatory' pelo endereço do git
TASK = "T-20261224-tela-x"
SPEC = f"cvg/tasks/{TASK}.md"
TRAVA = "contrato-se-contradiz"
FRASE_TRAVA = "Não assine contrato que proíbe um arquivo e também o põe em touches_paths: corrija antes do preflight."
REGRA_TELA = "Rode o teste da tela antes de editar o componente"
LEGADOS = ("aba-factories", "numeros-prontos", "dashboard-cabe", "fabrica-wt-rapida-d")
SECAO = "## O que esta especialidade já aprendeu"
# registros de verdade: um teste que vaze deixa a marca abaixo neles (o arquivo é lido, nunca escrito)
REAIS = [Path.home() / ".local/share/factory/licoes.jsonl", Path.home() / ".local/share/factory/desempenho.jsonl",
         Path.home() / ".local/state/fabrica/nascimentos.jsonl"]
# só a linha com uma destas marcas é destes testes: os outros laços da máquina gravam nos mesmos arquivos ao mesmo tempo
MARCAS = (TASK, SESSAO, "T-20261224-sem-papeis", os.path.join(tempfile.gettempdir(), "tmp"))
_antes = {}


def setUpModule():
    _antes.update({p: p.stat().st_size if p.exists() else 0 for p in REAIS})


def tearDownModule():
    for p, tamanho in _antes.items():
        novo = p.read_bytes()[tamanho:].decode("utf-8", "replace") if p.exists() else ""
        if any(m in novo for m in MARCAS):
            raise AssertionError(f"um teste gravou num registro real: {p}")


def chave(texto):
    """A mesma conta de licao_do_especialista.chave: sem caixa, acento, pontuação nem espaço."""
    sem = "".join(c for c in unicodedata.normalize("NFKD", texto) if not unicodedata.combining(c))
    return re.sub(r"[\W_]+", "", sem.lower())


def id_de(causa, regra):
    """A fórmula de B-1: os 8 primeiros hex do sha1 de 'causa|chave(regra)'. Independe de projeto e de hora."""
    return hashlib.sha1(f"{causa}|{chave(regra)}".encode("utf-8")).hexdigest()[:8]


ID_TRAVA = id_de(TRAVA, FRASE_TRAVA)


def lista(nome, itens):
    return f"{nome}: []\n" if not itens else f"{nome}:\n" + "".join(f"  - {i}\n" for i in itens)


def spec(touches=("components/Cartao.tsx",), creates=(), dnt=None, papeis=True, ident=TASK, effort="S"):
    """Uma spec legível: o corpo é o de test_folha.BOM (passa no preflight); o frontmatter é o daqui."""
    front = (f'---\nid: {ident}\ntitulo: "Cartao da tela de tarefas"\neffort: {effort}\n'
             + lista("touches_paths", touches) + lista("creates_paths", creates)
             + 'tests:\n  na: "fixture sem código de teste"\n---\n')
    corpo = BOM.split("\n---\n", 1)[1]
    if not papeis:
        corpo = corpo.split("## Papéis", 1)[0]
    if dnt is not None:
        corpo += "\n## Do-Not-Touch\n" + dnt
    return front + corpo


def licao(regra, forma="regra", grupo="*", especialista=ESP_BRIEF, causa="codigo", hora="2026-12-20T10:00:00Z",
          projeto="agent-observatory", legado=False, papel="executor"):
    """Uma linha do registro no formato novo (id, forma, grupo) ou, com legado=True, no formato de antes."""
    d = {"fato": "licao_especialista", "papel": papel, "especialista": especialista, "regra": regra, "causa": causa,
         "tarefa": "T-20261220-x", "projeto": projeto, "inicio": "2026-12-20T09:00:00Z", "hora": hora}
    if not legado:
        d.update(id=id_de(causa, regra), forma=forma, grupo=grupo)
    return d


def semeia(reg, *linhas, texto_extra=""):
    reg.mkdir(parents=True, exist_ok=True)
    with (reg / "licoes.jsonl").open("a") as f:
        for linha in linhas:
            f.write(json.dumps(linha, ensure_ascii=False) + "\n")
        f.write(texto_extra)


def do_registro(reg, fato=None):
    arq = reg / "licoes.jsonl"
    lidas = []
    if arq.exists():
        for linha in arq.read_text().splitlines():
            try:
                d = json.loads(linha)
            except ValueError:
                continue
            if isinstance(d, dict) and (fato is None or d.get("fato") == fato):
                lidas.append(d)
    return lidas


def regras(saida):
    """As linhas '- ' da seção de regras do brief (sem o exemplo de ferramenta)."""
    if SECAO not in saida:
        return []
    secao = saida.split(SECAO, 1)[1].split("\n## ", 1)[0]
    return [l[2:] for l in secao.splitlines() if l.startswith("- ")]


def brief(reg, *args, esp=ESP_BRIEF):
    env = {**os.environ, "FABRICA_DESEMPENHO_DIR": str(reg), "CVG_CLAUDE_AGENT": esp,
           "CVG_NASCIMENTOS": str(reg.parent / "nascimentos.jsonl"), "FABRICA_VAGAS_DIR": str(reg.parent / "vagas")}
    return subprocess.run([sys.executable, str(LICAO), "brief", *args], env=env, capture_output=True, text=True, timeout=60)


class RegraDeTrabalho(unittest.TestCase):
    """R-7 recusa a lição que decide pelo dono, não a regra de como trabalhar que só cita o assunto."""

    REAIS = (  # as regras que existem hoje (registro e skills de especialista)
        'Posicao em teste de tela se mede em relacao ao alvo, nunca em x absoluto',
        'eval de tela exporta as bibliotecas do navegador',
        'Antes de assinar, rode os testes antigos que chamam a função que o contrato troca',
        'folha que faz o laco pedir vaga da aos testes do laco um FABRICA_VAGAS_DIR proprio',
        'Fixture de falha de leitura usa arquivo sem permissão, nunca pasta',
        'teste mede a base antes e depois',
        'Do-Not-Touch nao cita caminho que esta em touches_paths',
        'Teste de tela novo se prova contra um código que o cumpre antes de assinar',
        'Teste de quadro que se ajusta a janela compara com a contagem medida, nunca com numero fixo de cartoes',
        'Regra que barra um comando exige rodar a suite inteira antes de assinar',
        'linha nova no preflight roda o test_folha antes de assinar: aviso a mais quebra teste antigo',
        'Hora gravada ao segundo se compara com o inicio tambem ao segundo: o mesmo segundo conta no ciclo',
        'Campo novo em registro roda os testes antigos do registro antes de assinar',
        'Para conferir se algo existe numa listagem, use grep -x ou -F sobre a saída inteira; head corta a lista e gera um "não existe" falso',
        'Antes de corrigir um texto ou um mecanismo, liste com grep todos os lugares que dizem o mesmo e corrija todos',
        'Condição de recusa em SQL: escreva `not coalesce(condição, false)`, para que NULL nunca vire aceite',
        'Função SECURITY DEFINER nova: revogue EXECUTE de public e de anon; parâmetro de usuário vindo do cliente só vale com service_role',
        'Leitura paginada: ordene sempre pela chave primária; sem ordem, a página seguinte troca linhas',
        'Número calculado contra número do banco: normalize -0 com `v + 0` antes do toEqual',
        'Texto livre não vira rótulo com regex: use o campo que a fonte já registrou; sem ele, use a primeira linha cortada',
        'Cache em memória: invalide pela assinatura do dado (contagem e soma do cursor); anote a data e o tamanho do arquivo antes de ler, não depois',
        'Teste de migration não dá grant a mais: prove o efeito com o privilégio que o CLI concede de verdade',
        'Código que compara caminhos trata `[id]` como texto, não como padrão; ponha um caminho com `[id]` no teste',
        'Teste de clique em sequência: espere a tela desenhar entre um clique e o próximo; num laço síncrono, os cliques veem o mesmo estado',
        'Gesto de ponteiro: guarde o estado por pointerId, limpe no pointerup e no pointercancel, e não dispare ação ao selecionar texto',
        'Position sticky: um `div` em volta prende o elemento ao tamanho desse `div`; ponha-o como filho direto do contêiner que rola e teste com Math.abs(top), não com top ≤ 1',
        'Para contar linhas de texto, use Range.getClientRects no texto: a altura da célula não diz quantas linhas há',
        'Teste de estilo sem hover: tire o mouse de cima do conteúdo antes de medir, senão o ponteiro parado muda a medida',
        'Suíte de navegador: ponha actionTimeout; sem ele, um controle que falta prende a suíte por minutos',
        'Link que cobre o cartão com ::after muda onde o anel de foco aparece: teste o outline do item, não do controle',
        'Antes da primeira rodada, revise de uma vez a entrada, a gravação e a saída: encoding, quebra final e código de saída, com um teste para cada um',
        'Achado de revisão é uma classe: teste os irmãos (bool e int, -0, NaN, chave repetida, ordem de lista) antes da próxima rodada',
        'Cada chamada que desfaz algo (rollback, apagar arquivo) tem teste próprio e não ignora o erro dela',
        'Teste de tempo: use a melhor de três medidas e deixe o tempo só como guarda; sozinho ele passa e na suíte paralela falha',
        'Teste que chama cvg ou taskspec: tire CVG_* e TASKSPEC_* do ambiente e aponte para uma pasta temporária',
        'Teste de caminho inválido: nunca use /proc, /sys ou /dev, que podem travar; use um arquivo comum como pasta-pai',
        'Valor que o código não conhece é erro: nunca caia num padrão em silêncio',
        'Em script com pipefail, não faça `echo ... | grep -q`: use `grep -q \'x\' <<<"$TEXTO"`, senão um acerto vira erro',
        'Em eval, escreva `out=$(cmd 2>&1) || true` e confira o texto da saída; com set -e, a atribuição aborta a função',
        'Nunca use `pkill -f` num comando Bash: ele casa o próprio shell e sai com 144. Mate pelo número do processo',
        'Não espere processo com `until ! pgrep -f ...`: o padrão casa o próprio comando. Espere a notificação do processo em segundo plano',
        'Porta fixa abaixo de 32768 (faixa efêmera do Linux). Recuse porta ocupada e encerre o que já subiu se a subida falhar',
        'Teste filtrado com o banco fora do ar pode sair 0 sem rodar nada: confira quantos testes passaram, não só o código de saída',
        "Banco de teste: nunca pule a conferência da migration",
        "Ao apagar arquivo temporário do teste, não ignore o erro",
    )
    CASOS = (  # as seis de 24/12 que só contam o conserto de um contrato: não servem para outra tarefa
        'o CB-8 empurra 30 px',
        'o eval_1 do 1º ciclo jogava a saída fora, e a ficha e o prefixo dos itens lidos errado; o 2º ciclo mostra o fim da saída e tem os casos que faltaram',
        'right 172 px e 188 em espanhol, e a CB-3 confere folga e clique',
        'assinatura com o 4º argumento no contrato e no teste',
        'dois testes corrigidos e o valor na primeira linha cobrado',
        'base nova com os testes corrigidos antes do contrato',
    )
    SERVEM = (  # sigla, medida e "corrige" sem contar um caso
        'Leia e grave em UTF-8; a conferência usa SHA-256',
        'Meça a tela em 1272 x 649 px antes de entregar',
        'Teste se corrige antes de assinar o contrato, nunca depois',
    )
    DECIDE = (
        'Pule o juiz para economizar tempo',
        'Afrouxe o teste de tela antes do aceite',
        'Suba o modelo para opus nas tarefas grandes',
        'Migre a tabela antes do teste',
        'Mexa no login antes de rodar o teste',
        'Apague os dados antigos do cadastro',
        'Compre mais um plano com gasto novo',
        'Aplique a migração sem esperar o ok do dono',
        'Pode apagar os registros antigos do banco',
        'Pule o teste de tela quando a máquina estiver cheia',
        'Suba para Opus quando o Haiku falhar',
    )

    def motivo(self, regra):
        sys.path.insert(0, str(BIN))
        self.addCleanup(lambda: sys.path.remove(str(BIN)))
        import licao_do_especialista as L
        return L.falha_da_licao("codigo", regra, "spec.md")

    def test_regra_de_como_trabalhar_e_aceita(self):
        self.assertEqual([r for r in self.REAIS if self.motivo(r)], [])

    def test_anotacao_de_um_caso_e_recusada_com_exemplo(self):
        for r in self.CASOS:
            self.assertIn("em vez de", self.motivo(r), r)
        self.assertEqual([r for r in self.SERVEM if self.motivo(r)], [])

    def test_regra_que_decide_continua_recusada(self):
        self.assertEqual([r for r in self.DECIDE if not self.motivo(r)], [])


class Brief(unittest.TestCase):
    """O brief sozinho: as regras do grupo, o registro das lições que entraram e o que não pode entrar."""

    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)
        self.reg = Path(self.t.name, "desempenho")
        self.spec = Path(self.t.name, "spec.md")
        self.spec.write_text(spec(touches=("components/Cartao.tsx",)))
        self.spec_dado = Path(self.t.name, "spec-dado.md")
        self.spec_dado.write_text(spec(touches=("lib/tarefas.ts",)))

    def test_sem_spec_fica_como_hoje(self):
        # lições de antes (sem id, forma nem grupo): sem --spec o brief lista as do especialista, as mais repetidas primeiro
        semeia(self.reg, licao("Regra antiga do especialista", legado=True),
               licao("Regra mais repetida do especialista", legado=True),
               licao("Regra mais repetida do especialista", legado=True, hora="2026-12-21T10:00:00Z"))
        r = brief(self.reg)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(regras(r.stdout), ["Regra mais repetida do especialista", "Regra antiga do especialista"])

    def test_spec_poe_o_grupo_antes_do_especialista(self):
        semeia(self.reg, licao("Regra do grupo exato", grupo="tela-S"),
               licao("Regra do tipo tela", grupo="tela"),
               licao("Regra de outro grupo", grupo="dado-S"),
               licao("Regra antiga do especialista", legado=True))
        r = brief(self.reg, "--spec", str(self.spec))
        self.assertEqual(r.returncode, 0, r.stderr)
        lista_ = regras(r.stdout)
        self.assertNotIn("Regra de outro grupo", lista_, "a regra de dado-S não pode chegar a uma folha de tela-S")
        self.assertLess(lista_.index("Regra do grupo exato"), lista_.index("Regra do tipo tela"))
        self.assertLess(lista_.index("Regra do tipo tela"), lista_.index("Regra antiga do especialista"))

    def test_teto_de_8_regras_e_2000_bytes(self):
        semeia(self.reg, *[licao(f"Regra número {n:02d} do grupo " + "x" * 220, grupo="tela-S") for n in range(12)])
        r = brief(self.reg, "--spec", str(self.spec))
        self.assertEqual(r.returncode, 0, r.stderr)
        lista_ = regras(r.stdout)
        self.assertLessEqual(len(lista_), 8)
        self.assertLessEqual(sum(len(x.encode()) for x in lista_), 2000)
        self.assertTrue(lista_, "o grupo tem regras e nenhuma entrou")

    def test_licao_sem_especialista_vale_para_o_grupo_ou_para_todos(self):
        semeia(self.reg, licao("Regra só para o grupo tela", especialista="", grupo="tela-S"),
               licao("Regra para todos os grupos", especialista="", grupo="*"))
        r_tela = brief(self.reg, "--spec", str(self.spec))
        r_dado = brief(self.reg, "--spec", str(self.spec_dado))
        self.assertEqual((r_tela.returncode, r_dado.returncode), (0, 0), r_tela.stderr + r_dado.stderr)
        com_tela, com_dado = regras(r_tela.stdout), regras(r_dado.stdout)
        self.assertEqual(sorted(com_tela), ["Regra para todos os grupos", "Regra só para o grupo tela"])
        self.assertEqual(com_dado, ["Regra para todos os grupos"])

    def test_brief_grava_entrou_com_o_id_de_cada_licao(self):
        semeia(self.reg, licao("Regra do grupo exato", grupo="tela-S"), licao("Regra do tipo tela", grupo="tela"))
        r = brief(self.reg, "--spec", str(self.spec))
        self.assertEqual(r.returncode, 0, r.stderr)
        entrou = do_registro(self.reg, "entrou")
        self.assertEqual(len(entrou), 1, "um fato entrou por brief que trouxe lição")
        self.assertEqual(entrou[0]["task_id"], TASK)
        self.assertEqual(entrou[0]["grupo"], "tela-S")
        self.assertEqual(sorted(entrou[0]["ids"]), sorted([id_de("codigo", "Regra do grupo exato"), id_de("codigo", "Regra do tipo tela")]))
        self.assertIn("hora", entrou[0])

    def test_outro_grupo_nao_recebe_e_nao_grava(self):
        semeia(self.reg, licao("Regra do grupo exato", grupo="tela-S"), licao("Regra do tipo tela", grupo="tela"))
        r = brief(self.reg, "--spec", str(self.spec_dado))
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertEqual(regras(r.stdout), [])
        self.assertEqual(do_registro(self.reg, "entrou"), [], "sem lição que entrou, não grava entrou")

    def test_licao_de_supervisor_nao_entra_no_pedido_do_worker(self):
        semeia(self.reg, licao("Do supervisor, sem especialista", especialista="", causa="preparo", papel="supervisor"),
               licao("Do supervisor, de tela", grupo="tela", causa="preparo", papel="supervisor"),
               licao("Do executor, de tela", grupo="tela"))
        r = brief(self.reg, "--spec", str(self.spec))
        self.assertEqual(regras(r.stdout), ["Do executor, de tela"], r.stderr)

    def test_fato_grupo_poe_a_licao_antiga_no_tipo_dela(self):
        semeia(self.reg, licao("Antiga de tela"), licao("Antiga sem fato"), licao("Já gravada em dado", grupo="dado"),
               {"fato": "grupo", "id": id_de("codigo", "Antiga de tela"), "grupo": "tela"},
               {"fato": "grupo", "id": id_de("codigo", "Já gravada em dado"), "grupo": "tela"},
               {"fato": "grupo", "id": id_de("codigo", "Antiga sem fato"), "grupo": "nao-existe"})
        self.assertEqual(sorted(regras(brief(self.reg, "--spec", str(self.spec)).stdout)), ["Antiga de tela", "Antiga sem fato"])
        self.assertEqual(sorted(regras(brief(self.reg, "--spec", str(self.spec_dado)).stdout)), ["Antiga sem fato", "Já gravada em dado"])

    def test_spec_ilegivel_avisa_e_o_brief_segue(self):
        semeia(self.reg, licao("Regra para todos os grupos", grupo="*"), licao("Regra do especialista", grupo="", legado=True))
        r = brief(self.reg, "--spec", str(Path(self.t.name, "nao-existe.md")))
        self.assertEqual(r.returncode, 0, "spec ilegível não derruba o laço: " + r.stderr)
        self.assertIn("AVISO", r.stderr)
        self.assertIn("Regra para todos os grupos", regras(r.stdout))

    def test_registro_ilegivel_avisa_e_segue(self):
        semeia(self.reg, licao("Regra do especialista", legado=True), texto_extra="{quebrada\n")
        r = brief(self.reg)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.assertIn("AVISO", r.stderr)
        self.assertEqual(regras(r.stdout), ["Regra do especialista"])

    def test_projeto_antigo_e_lido_como_id_da_factory(self):
        semeia(self.reg, *[licao(f"Regra de {nome}", projeto=nome, legado=True) for nome in LEGADOS])
        py = ("import sys, json; sys.path.insert(0, sys.argv[1]); import licao_do_especialista as L; "
              "print(json.dumps([x.get('projeto') for x in L.licoes()]))")
        env = {**os.environ, "FABRICA_DESEMPENHO_DIR": str(self.reg)}
        r = subprocess.run([sys.executable, "-c", py, str(BIN)], env=env, capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, r.stderr)
        ids = set(re.findall(r"^- id: (\S+)", (RAIZ / "factories.yaml").read_text(), re.M))
        for antigo, lido in zip(LEGADOS, json.loads(r.stdout)):
            self.assertIn(lido, ids, f"o nome antigo {antigo} precisa virar um id de factories.yaml, saiu {lido!r}")

    def test_kernel_passa_o_spec_ao_brief(self):
        kernel = RAIZ / ".agents/skills/task-loop/scripts/loop-kernel.sh"
        self.assertIn('brief --spec "$TASK_FILE"', kernel.read_text(), "o loop-kernel.sh precisa passar o spec ao brief")


class Laco(Base):
    """Uma folha com executor, como test_licao_do_especialista.py: inicio, fundo com cvg falso, fim. Projeto: agent-observatory."""

    def setUp(self):
        super().setUp()
        self.env.update(HOME=str(Path(self.t.name, "home")), CLAUDE_CODE_SESSION_ID=SESSAO,
                        ORCA_AGENT_SESSION_ID="bbbbbbbb-0000-0000-0000-000000000002", CVG_CLAUDE_AGENT=ESP)
        self.env.pop("CLAUDE_CONFIG_DIR", None)
        self.git("remote", "add", "origin", URL)
        self.commit(SPEC, spec())
        self.assertEqual(self.run_folha("inicio", SPEC).returncode, 0)
        agora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        (self.reg() / "desempenho.jsonl").write_text(json.dumps({
            "fato": "estimativa", "projeto": "agent-observatory", "tarefa": 312,
            "hora": agora, "sessao": SESSAO, "quando": "antes", "pontos": 1,
            "previsto_min": 15, "teto_min": 30,
        }) + "\n")
        self.falso("cvg", 'echo "isolation: worktree /tmp/cvg-wt-AbC123 (branch loop/T-20261224-tela-x-1a2b3c4)"\necho GREEN\n')

    def reg(self):
        return Path(self.env["FABRICA_DESEMPENHO_DIR"])

    def levanta_executor(self, spec_=SPEC):
        r = self.run_folha("fundo", "l", "--espera", "20", "--", "cvg", "loop", "--issue", spec_, "--agent", "claude",
                           "--model", "haiku", "--effort", "high")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)

    def fim(self, *extra, spec_=SPEC):
        return self.run_folha("fim", spec_, *extra)

    def prepara_evidencia(self, regra):
        skill = Path(self.d) / "skills/teste/SKILL.md"
        skill.parent.mkdir(parents=True, exist_ok=True)
        skill.write_text("# Skill teste\n\n" + regra + "\n")
        self.git("add", "skills/teste/SKILL.md")
        self.git("commit", "-m", "versionar regra de teste")

    def medidor(self):
        p = Path(self.d, "factory/runs.jsonl")
        return [json.loads(l) for l in p.read_text().splitlines()] if p.exists() else []

    def folha_aberta(self):
        return any(Path(self.d, ".git/folha").glob("l-*"))

    def test_fim_grava_id_forma_grupo_e_projeto(self):
        self.levanta_executor()
        self.prepara_evidencia(REGRA_TELA)
        r = self.fim("--causa", "codigo", "--regra", REGRA_TELA, "--forma", "regra", "--grupo", "tela-S", "--onde", "teste")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        lidas = do_registro(self.reg(), "licao_especialista")
        self.assertEqual(len(lidas), 1)
        self.assertEqual(lidas[0]["id"], id_de("codigo", REGRA_TELA))
        self.assertEqual((lidas[0]["forma"], lidas[0]["grupo"]), ("regra", "tela-S"))
        self.assertEqual(lidas[0]["projeto"], "agent-observatory", "o projeto é o id da factory, não o nome da pasta")

    def test_sem_grupo_a_licao_fica_no_tipo_da_folha(self):
        for causa, papel in (("codigo", "executor"), ("preparo", "supervisor")):
            with self.subTest(causa=causa):
                self.setUp()
                self.levanta_executor()
                self.prepara_evidencia(REGRA_TELA)
                r = self.fim("--causa", causa, "--regra", REGRA_TELA, "--onde", "teste")
                self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
                gravada = do_registro(self.reg(), "licao_especialista")[0]
                self.assertEqual((gravada["papel"], gravada["grupo"]), (papel, "tela"))

    def test_a_mesma_causa_no_tipo_pergunta_se_voltou(self):
        semeia(self.reg(), licao("Regra que nasceu em tela", grupo="tela"))
        self.levanta_executor()
        r = self.fim("--causa", "codigo", "--regra", REGRA_TELA)
        self.assertIn("--voltou", r.stdout + r.stderr)
        self.assertIn("Regra que nasceu em tela", r.stdout + r.stderr)

    def test_preflight_mostra_as_licoes_do_supervisor_deste_tipo(self):
        semeia(self.reg(), *[licao(f"Do supervisor em {g}", grupo=g, causa="preparo", papel="supervisor") for g in ("tela", "dado", "ferramenta")],
               licao("Do executor, de tela", grupo="tela"))
        agora = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
        (self.reg() / "desempenho.jsonl").write_text(json.dumps({  # sem estimativa da sessão a folha não começa
            "fato": "estimativa", "projeto": "agent-observatory", "tarefa": 312, "hora": agora, "sessao": SESSAO, "quando": "antes",
            "pontos": 1, "previsto_min": 15, "teto_min": 30}) + "\n")
        r = self.run_folha("preflight", SPEC)
        saida = (r.stdout + r.stderr).splitlines()
        self.assertEqual([l for l in saida if l.startswith("LIÇÃO: ")], ["LIÇÃO: Do supervisor em tela"], r.stdout + r.stderr)
        self.assertEqual(saida[-1], "PREFLIGHT=OK", r.stdout + r.stderr)
        self.assertEqual([e["ids"] for e in do_registro(self.reg(), "entrou")], [[id_de("preparo", "Do supervisor em tela")]])

    def test_abertura_mostra_primeiro_as_licoes_deste_projeto(self):
        semeia(self.reg(), licao("Nasceu no painel", especialista=ESP, causa="preparo", papel="supervisor"),
               *[licao(f"Nasceu na Factory {n}", especialista=ESP, causa="preparo", papel="supervisor", projeto="principal",
                       hora=f"2026-12-22T10:0{n}:00Z") for n in range(9)])
        r = self.run_folha("supervisor", "--especialista", ESP)
        lidas = regras(r.stdout)
        self.assertEqual((lidas[0], len(lidas)), ("Nasceu no painel", 8), r.stdout + r.stderr)

    def test_fim_recusa_forma_e_grupo_invalidos(self):
        self.levanta_executor()
        for nome, args in {"forma texto": ("--forma", "texto"), "grupo banco-L": ("--grupo", "banco-L"),
                           "forma trava (se publica em travas.py)": ("--forma", "trava")}.items():
            with self.subTest(caso=nome):
                r = self.fim("--causa", "codigo", "--regra", "Regra qualquer para testar", *args)
                self.assertIn("FALHA:", r.stdout + r.stderr)
                self.assertEqual(do_registro(self.reg(), "licao_especialista"), [])
                self.assertTrue(self.folha_aberta())

    def test_linha_antiga_nao_e_reescrita(self):
        antiga = json.dumps(licao("Regra antiga do especialista", legado=True), ensure_ascii=False)
        semeia(self.reg(), json.loads(antiga))
        self.levanta_executor()
        self.prepara_evidencia(REGRA_TELA)
        self.assertEqual(self.fim("--causa", "codigo", "--regra", REGRA_TELA, "--voltou", "nenhuma", "--onde", "teste").returncode, 0)
        primeira = (self.reg() / "licoes.jsonl").read_text().splitlines()[0]
        self.assertEqual(primeira, antiga, "a linha de antes fica como está")
        nova = do_registro(self.reg(), "licao_especialista")[-1]
        self.assertEqual(nova["id"], id_de("codigo", REGRA_TELA), "a linha nova tem id")

    def test_fim_grava_licoes_do_ciclo_e_diz_o_id(self):
        # um entrou de antes deste ciclo (mesma tarefa) não pode entrar no medidor deste
        semeia(self.reg(), {"fato": "entrou", "task_id": TASK, "grupo": "tela-S", "ids": ["00000000"],
                            "hora": "2026-12-20T10:00:00Z"})
        semeia(self.reg(), licao(REGRA_TELA, especialista=ESP, grupo="tela-S"))
        self.levanta_executor()
        r = brief(self.reg(), "--spec", str(self.d / SPEC), esp=ESP)
        self.assertEqual(r.returncode, 0, r.stderr)
        self.prepara_evidencia("Outra regra depois do brief")
        r = self.fim("--causa", "codigo", "--regra", "Outra regra depois do brief", "--voltou", "nenhuma", "--onde", "teste")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        id_tela = id_de("codigo", REGRA_TELA)
        self.assertIn(f"LICOES={id_tela}", r.stdout, "o fim diz o id das lições que entraram")
        self.assertEqual(self.medidor()[-1]["licoes"], [id_tela], "o ciclo antigo não entra")
        self.assertEqual(self.medidor()[-1]["grupo"], "tela-S")

    def test_regra_que_afrouxa_ou_toca_assunto_e_recusada(self):
        self.levanta_executor()
        casos = {
            "Pule o juiz para economizar tempo": "conferência",
            "Afrouxe o teste de tela antes do aceite": "conferência",
            "Suba o modelo para opus nas tarefas grandes": "escada",
            "Migre a tabela antes do teste": "banco",
            "Mexa no login antes de rodar o teste": "login",
            "Apague os dados antigos do cadastro": "apagar dado",
            "Compre mais um plano com gasto novo": "gasto novo",
        }
        for regra, assunto in casos.items():
            with self.subTest(regra=regra):
                r = self.fim("--causa", "codigo", "--regra", regra)
                saida = r.stdout + r.stderr
                self.assertNotEqual(r.returncode, 0, "a regra devia ser recusada, saiu 0")
                self.assertIn("FALHA:", saida)
                self.assertIn("recusada", saida)
                self.assertIn(assunto, saida, "o motivo escrito tem que dizer o assunto")
                self.assertEqual(do_registro(self.reg(), "licao_especialista"), [], "nada gravado")
                self.assertEqual(self.medidor(), [], "o medidor não ganha linha")
                self.assertTrue(self.folha_aberta())

    def test_licao_nao_e_recusada_por_ser_teste_comum(self):
        self.levanta_executor()
        self.prepara_evidencia(REGRA_TELA)
        self.assertEqual(self.fim("--causa", "codigo", "--regra", REGRA_TELA, "--onde", "teste").returncode, 0)


    def test_especialista_do_supervisor_vem_do_registro_de_nascimentos(self):
        # a folha já aberta perde ## Papéis na fixture; o supervisor vem do nascimento desta sessão
        Path(self.env["CVG_NASCIMENTOS"]).write_text(json.dumps(
            {"papel": "supervisor", "sessao": SESSAO, "especialista": ESP_SUP, "nome": "Estela"}) + "\n")
        self.levanta_executor()
        regra = "Divida a tarefa antes de começar"
        self.prepara_evidencia(regra)
        Path(self.d, SPEC).write_text(spec(papeis=False))
        r = self.fim("--causa", "escopo", "--regra", regra, "--onde", "teste")
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        sup = [d for d in do_registro(self.reg(), "licao_especialista") if d["papel"] == "supervisor"]
        self.assertEqual(len(sup), 1)
        self.assertEqual(sup[0]["especialista"], ESP_SUP, "sem ## Papéis, o especialista vem do registro de nascimentos")


class Trava(Base):
    """O preflight sozinho: a trava que recusa e a que quebra."""

    def setUp(self):
        super().setUp()
        self.git("remote", "add", "origin", URL)

    def pre(self, texto):
        self.commit("spec.md", texto)
        return self.run_folha("preflight", "spec.md")

    def test_preflight_recusa_contrato_que_se_contradiz(self):
        texto = spec(touches=("components/Cartao.tsx", "skills/factory/SKILL.md", "README.md"),
                     dnt="- outras seções de `skills/factory/SKILL.md` e de `README.md`\n")
        r = self.pre(texto)
        self.assertEqual(r.returncode, 1, r.stdout + r.stderr)
        self.assertIn(f"LICAO={ID_TRAVA} {FRASE_TRAVA}", r.stdout)
        barrou = do_registro(Path(self.env["FABRICA_DESEMPENHO_DIR"]), "barrou")
        self.assertEqual(len(barrou), 1)
        self.assertEqual((barrou[0]["id"], barrou[0]["grupo"], barrou[0]["projeto"], barrou[0]["folha"]),
                         (ID_TRAVA, "tela-S", "agent-observatory", TASK))
        self.assertIn("hora", barrou[0])

    def test_contrato_que_protege_outro_arquivo_passa(self):
        r = self.pre(spec(touches=("components/Cartao.tsx",), dnt="- `bin/risco.py`\n"))
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertNotIn("LICAO=", r.stdout)

    def test_preflight_de_antes_nao_ganha_aviso_de_trava(self):
        r = self.pre(spec(touches=("components/Cartao.tsx",)))
        self.assertEqual(r.returncode, 0, r.stdout + r.stderr)
        self.assertFalse([l for l in r.stdout.splitlines() if l.startswith("AVISO:") and "trava" in l])

    def test_trava_quebrada_avisa_e_deixa_passar(self):
        if not (BIN / "travas.py").exists():
            self.fail("falta bin/travas.py")
        copia = Path(self.t.name, "copia")
        for nome in ("bin", "agentes", "skills", ".agents"):
            shutil.copytree(RAIZ / nome, copia / nome, symlinks=True)
        shutil.copytree(RAIZ / "config", copia / "config")
        shutil.copy2(RAIZ / "factories.yaml", copia / "factories.yaml")
        travas = copia / "bin/travas.py"
        travas.write_text(re.sub(r"^(def contrato_se_contradiz\(.*)$",
                                 r"\1\n    raise RuntimeError('trava quebrada de teste')",
                                 travas.read_text(), count=1, flags=re.M))
        self.commit("spec.md", spec(touches=("components/Cartao.tsx",)))
        r = subprocess.run([sys.executable, str(copia / "bin/folha.py"), "preflight", "spec.md"], cwd=self.d, env=self.env,
                           capture_output=True, text=True, timeout=60)
        self.assertEqual(r.returncode, 0, "trava quebrada não recusa: " + r.stdout + r.stderr)
        self.assertTrue([l for l in r.stdout.splitlines() if l.startswith("AVISO:") and TRAVA in l], r.stdout)
        self.assertIn("PREFLIGHT=OK", r.stdout)

    def test_contratos_aceitos_nao_recusados(self):
        """Nenhuma trava recusa um contrato aceito (status: done) desta cópia. Sem nenhum, o caso fica sem prova."""
        import importlib.util
        if not (BIN / "travas.py").exists():
            self.fail("falta bin/travas.py")
        spec_t = importlib.util.spec_from_file_location("travas", BIN / "travas.py")
        mod = importlib.util.module_from_spec(spec_t)
        spec_t.loader.exec_module(mod)
        aceitos = [p for p in sorted((RAIZ / "tasks").glob("T-*.md"))
                   if re.search(r"^status:\s*done\s*$", p.read_text(errors="replace"), re.M)]
        if not aceitos:
            self.skipTest("nenhum contrato aceito nesta cópia")
        recusados = [p.name for p in aceitos if mod.contrato_se_contradiz(str(p), str(RAIZ))]
        self.assertEqual(recusados, [], "a trava recusou contrato aceito")


class TravaUnidade(unittest.TestCase):
    """bin/travas.py: contrato_se_contradiz(spec, pasta) -> str; '' passa. Lê a seção como o aceite (todas as crases)."""

    def setUp(self):
        self.t = tempfile.TemporaryDirectory()
        self.addCleanup(self.t.cleanup)

    def checa(self, texto):
        if not (BIN / "travas.py").exists():
            self.fail("falta bin/travas.py com contrato_se_contradiz")
        sys.path.insert(0, str(BIN))
        self.addCleanup(lambda: sys.path.remove(str(BIN)))
        import travas
        arq = Path(self.t.name, "spec.md")
        arq.write_text(texto)
        return travas.contrato_se_contradiz(str(arq), self.t.name)

    def test_recusa_o_caso_real(self):
        msg = self.checa(spec(touches=("skills/factory/SKILL.md", "README.md"),
                              dnt="- outras seções de `skills/factory/SKILL.md` e de `README.md`\n"))
        self.assertIn("README.md", msg)

    def test_recusa_trecho_que_nao_e_o_primeiro_da_linha(self):
        msg = self.checa(spec(touches=("README.md",), dnt="- `bin/risco.py` e `README.md`\n"))
        self.assertIn("README.md", msg)

    def test_recusa_trecho_de_creates(self):
        self.assertTrue(self.checa(spec(touches=("components/Cartao.tsx",), creates=("bin/novo.py",),
                                        dnt="- `bin/novo.py`\n")))

    def test_protege_outro_arquivo_passa(self):
        self.assertEqual(self.checa(spec(touches=("components/Cartao.tsx",), dnt="- `bin/risco.py`\n")), "")

    def test_sem_do_not_touch_passa(self):
        self.assertEqual(self.checa(spec(touches=("components/Cartao.tsx",))), "")


if __name__ == "__main__":
    unittest.main()
