#!/usr/bin/env python3
"""Ordem do Vigia (T-20261224-vigia-ordem): o SUPERVISOR recebe a ordem pela pasta, em até 2 min (R-2, A-2).

`manda` grava ordens/<sessao>.md; o SUPERVISOR responde com `folha.py ordem` (ordens/<sessao>.lida).
`cobra` avisa a conversa dona (orca orchestration send) de ordem sem resposta com 2 min ou mais, uma vez.
Casos (T-20261225-vigia-casos): `caso` grava cada cutucada de etapa em casos.jsonl, que só cresce; `responde` fecha os
casos abertos da conversa com a causa, e a causa que chega a 2 vira proposta em propostas/<causa>.md.
Pasta: FABRICA_VIGIA_DIR (padrão ~/.local/state/fabrica/vigia). `orca` vem de ORCA_CLI_COMMAND."""
import argparse, datetime, hashlib, json, os, re, shlex, subprocess, sys, tempfile, uuid
from pathlib import Path
from zoneinfo import ZoneInfo

import desempenho

LIMITE_S = 2 * 60  # sem resposta por este tempo, a conversa dona é avisada (R-7, B-8)
ISO = "%Y-%m-%dT%H:%M:%SZ"
SESSAO = re.compile(r"[A-Za-z0-9_-]+")
HISTORICO = "historico.jsonl"  # uma linha por resposta; fonte do placar (B-1, B-5)
EFEITOS = ("ajudou", "nada", "atrapalhou")  # B-2
FECHADA = "fechada"  # ordem sem resposta que fechou sozinha: o placar a conta como sem resposta (B-3, B-4)
COMANDO = ("Responda com: python3 ~/fabrica/bin/folha.py ordem --efeito ajudou|nada|atrapalhou "  # B-2: último parágrafo
           '[--causa <código>|necessaria] [--seguiu sim|nao] "<o que você fez>"')
OBSERVACOES = "observacoes.jsonl"  # uma linha por ordem nova, com o texto do modelo e se seria filtrável (A-3, B-3)
# Verbo de ação concreta no texto do modelo: sem nenhum, a ordem é vaga (A-3). Heurística de palavra, só para observação.
ACAO_CONCRETA = re.compile(r"\b(?:corte|cortar|tire|tirar|pare|parar|rode|rodar|confira|conferir|responda|remova|"
                           r"troque|mude|apague|revise|corrija|conclua|guarde|mande|execute|feche|saia|encerre|retome)\b",
                           re.I)
DECISOES = "decisoes.jsonl"  # uma linha por ocorrência avaliada pelo Vigia, inclusive o silêncio (classe Decisoes)
EXIBICOES = "exibicoes.jsonl"  # o que o renderizador (bloco) mostrou de cada ordem, em resumos sha1; só cresce
CASOS = "casos.jsonl"  # um caso por etapa cobrada, e uma linha de resposta por caso fechado; só cresce (B-1, A-4)
CAMPOS_CASO = ("sessao", "tarefa", "etapa", "tipo", "folha", "gasto_s", "previsto_s", "mediana_s", "p90_s", "p99_s",
               "casos", "testes", "arquivos", "comando")
CAUSAS_ORDEM = [*desempenho.CAUSAS, "necessaria"]  # causa do caso: os códigos do medidor e `necessaria` (A-4)
PROPOSTA_MIN = 2  # A-5: a 2ª ocorrência da causa propõe a lição; a 3ª não reabre
USO = ("input_tokens", "output_tokens", "cache_read_input_tokens", "cache_creation_input_tokens")  # B-4
ZONA = ZoneInfo("America/Sao_Paulo")  # o dia do placar é o de São Paulo (B-5)


def raiz():
    return Path(os.environ.get("FABRICA_VIGIA_DIR") or Path.home() / ".local/state/fabrica/vigia")


def pasta():
    return raiz() / "ordens"


def agora_utc():
    return datetime.datetime.now(datetime.timezone.utc).replace(microsecond=0)


def iso(dt):
    return dt.strftime(ISO)


def hora_de(texto):
    """Data de um texto ISO com Z (UTC); None se não der para ler."""
    try:
        return datetime.datetime.strptime(texto, ISO).replace(tzinfo=datetime.timezone.utc)
    except (TypeError, ValueError):
        return None


def une(valor):
    """Quebra de linha vira espaço: cada campo do cabeçalho cabe em uma linha (B-3)."""
    return " ".join(valor.splitlines()).strip()


def le_ordem(texto):
    """(linhas do cabeçalho, corpo) de um arquivo de ordem: o cabeçalho acaba na primeira linha em branco."""
    partes = texto.split("\n\n", 1)
    return partes[0].splitlines(), (partes[1] if len(partes) > 1 else "").rstrip("\n")


def campo(cab, nome):
    for l in cab:
        if l.startswith(nome + ": "):
            return l[len(nome) + 2:]
    return ""


def motivos(cab):
    return [l[len("motivo: "):] for l in cab if l.startswith("motivo: ")]


def respondidos(cab):
    """Motivos que a SUPERVISORA já respondeu em ordem desta tarefa (linhas `respondido: `, B-4)."""
    return [l[len("respondido: "):] for l in cab if l.startswith("respondido: ")]


def sugestoes(cab):
    """Lições sugeridas na ordem (linhas `sugestao: NNN`, B-4), sem repetir."""
    return list(dict.fromkeys(l[len("sugestao: "):] for l in cab if l.startswith("sugestao: ")))


def escreve(arq, conteudo):
    """Arquivo temporário + os.replace, modo 600. Falha no meio apaga o temporário e propaga o erro."""
    arq.parent.mkdir(parents=True, exist_ok=True)
    fd, tmp = tempfile.mkstemp(dir=arq.parent, prefix=arq.name + ".", suffix=".tmp")
    try:
        with os.fdopen(fd, "w") as f:
            f.write(conteudo)
        os.chmod(tmp, 0o600)
        os.replace(tmp, arq)
    except BaseException:
        Path(tmp).unlink(missing_ok=True)
        raise


def acrescenta(corpo, texto):
    """O texto novo entra no corpo por parágrafo, sem repetir o que já está lá: a FIXA sai uma vez só (T-20261225)."""
    ja = set(corpo.split("\n\n"))
    novos = [p for p in texto.strip().split("\n\n") if p.strip() and p not in ja]
    return "\n\n".join(p for p in [corpo.rstrip("\n"), *novos] if p)


def com_comando(corpo):
    """O comando de resposta é o último parágrafo, uma vez só, mesmo depois de a ordem ganhar trechos (B-2)."""
    return "\n\n".join([*(p for p in corpo.split("\n\n") if p.strip() and p != COMANDO), COMANDO])


def manda(sessao, tarefa, motivo, texto, dona, fato_novo=False, sugestao=None, modelo=None):
    """Grava o sinal na ordem da sessão. `fato_novo`: etapa nova é fato novo, então o motivo não sai como respondido.
    `sugestao`: a lição sugerida neste sinal vai no cabeçalho (`sugestao: NNN`, B-4); a SUPERVISORA diz se seguiu.
    `modelo`: o texto do modelo que saiu na ordem (ou None): só a observação de ordem nova o guarda (A-3, B-3)."""
    d = pasta()
    md, lida, avisada = d / f"{sessao}.md", d / f"{sessao}.lida", d / f"{sessao}.avisada"
    tarefa, motivo, dona = une(tarefa), une(motivo), une(dona)
    nova = lida.exists() or not md.exists()  # ordem nova: a antiga já foi respondida (ou não existe)
    if nova:
        ja = []  # motivos que a SUPERVISORA já respondeu, se a antiga é desta tarefa (B-4, B-5)
        if lida.exists() and md.exists():
            antiga, _ = le_ordem(md.read_text(errors="replace"))
            if campo(antiga, "tarefa") == tarefa:
                ja = motivos(antiga) + respondidos(antiga)
        if fato_novo:
            ja = [m for m in ja if m != motivo]
        cab = [f"hora: {iso(agora_utc())}", f"tarefa: {tarefa}", f"dona: {dona}", f"motivo: {motivo}",
               *[f"respondido: {m}" for m in dict.fromkeys(ja)]]
        if sugestao:
            cab.append(f"sugestao: {sugestao}")
        corpo = texto.rstrip("\n")
    else:  # sinal de novo com a ordem ainda sem resposta: uma ordem só, a hora original fica (B-2)
        cab, corpo = le_ordem(md.read_text(errors="replace"))
        if fato_novo:
            cab = [l for l in cab if l != f"respondido: {motivo}"]
        if motivo not in motivos(cab):
            cab.append(f"motivo: {motivo}")
        if sugestao and f"sugestao: {sugestao}" not in cab:
            cab.append(f"sugestao: {sugestao}")
        corpo = acrescenta(corpo, texto)  # o texto novo entra, sem repetir o que já está na ordem (B-6)
    escreve(md, "\n".join(cab) + "\n\n" + com_comando(corpo) + "\n")
    lida.unlink(missing_ok=True)
    if nova:  # a ordem nova entra na observação; falha ali não tira a ordem (A-3: nada é suprimido)
        try:
            observa(sessao, tarefa, campo(cab, "hora"), modelo)
        except OSError as e:
            print(f"AVISO: observação da ordem não gravada ({e}); a ordem segue", file=sys.stderr)
    # tudo respondido: não há o que cobrar, e o .avisada diz por quê (B-4); motivo sem resposta: é cobrado de novo (B-5)
    sem_resposta = [m for m in motivos(cab) if m not in respondidos(cab)]
    if motivos(cab) and not sem_resposta:
        escreve(avisada, "ja respondida\n")
    elif nova or (avisada.exists() and avisada.read_text(errors="replace").strip() == "ja respondida"):
        avisada.unlink(missing_ok=True)  # B-1: trecho novo não apaga o aviso; ordem nova, ou que ganhou fato, pode avisar


def filtravel(texto):
    """Ordem vaga (A-3): texto do modelo sem nenhum verbo de ação concreta. Só marca a observação; a entrega não muda."""
    return isinstance(texto, str) and bool(texto.strip()) and not ACAO_CONCRETA.search(texto)


def dicionario(linha):
    """A linha de um registro JSONL como dicionário; None se quebrada ou não for objeto."""
    try:
        d = json.loads(linha)
    except (ValueError, RecursionError):
        return None
    return d if isinstance(d, dict) else None


def linhas_dict(nome):
    """Registro JSONL da pasta do Vigia como lista de dicionários; a quebrada é pulada e nada é reescrito (B-4)."""
    try:
        texto = (raiz() / nome).read_text(encoding="utf-8", errors="replace")
    except FileNotFoundError:
        return []
    return [d for d in (dicionario(l) for l in texto.splitlines()) if d is not None]


def observa(sessao, tarefa, hora, texto):
    """Observação local (A-3, B-3): sessão, texto final do modelo e se seria filtrável. Sem desfecho até a resposta.
    Só cresce, em arquivo 600: o registro local não sai daqui."""
    linha = {"hora": hora, "sessao": sessao, "tarefa": tarefa, "texto_final": texto,
             "filtraria": filtravel(texto), "desfecho": None}
    arq = raiz() / OBSERVACOES
    arq.parent.mkdir(parents=True, exist_ok=True)
    fd = os.open(arq, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
    os.fchmod(fd, 0o600)
    with os.fdopen(fd, "a", encoding="utf-8") as f:
        f.write(json.dumps(linha, ensure_ascii=False) + "\n")


def _dia_ou_none(texto):
    try:
        return dia_de(texto)
    except ValueError:
        return None


def relatorio(dia):
    """Relatório somente leitura (B-4), de um dia de São Paulo. Casa observação e resposta pela sessão e pela hora da
    ordem; sem desfecho não conta como resultado. Registros antigos sem texto final ou sessão não entram: não se
    reconstrói o que não foi guardado. Não escreve em nenhum arquivo."""
    hist = [h for h in linhas_dict(HISTORICO) if _dia_ou_none(h.get("hora_ordem")) == dia]
    obs = [o for o in linhas_dict(OBSERVACOES) if _dia_ou_none(o.get("hora_ordem", o.get("hora"))) == dia]
    respostas = {(h.get("sessao"), h.get("hora_ordem")): h.get("efeito") for h in hist}
    casados = [(o, respostas[(o.get("sessao"), o.get("hora_ordem", o.get("hora")))]) for o in obs
               if (o.get("sessao"), o.get("hora_ordem", o.get("hora"))) in respostas]
    filtraveis = [(o, efeito) for o, efeito in casados if o.get("filtraria") is True]
    return {"dia": dia, "total": len(hist), "ordens_emitidas": len(casados), "casos_casados": len(casados),
            "filtraveis": len(filtraveis),
            "ajudou_perdidas": sum(1 for _, efeito in filtraveis if efeito == "ajudou")}


def tipos_de(ms):
    """Tipo de cada motivo: a chave de vigia.MOTIVO com o mesmo texto; o resto vira `outro` (B-3)."""
    from vigia import MOTIVO  # import tardio: vigia.py importa este módulo
    por_texto = {texto: tipo for tipo, texto in MOTIVO.items()}
    return list(dict.fromkeys(por_texto.get(m, "outro") for m in ms))


def hora_transcript(texto):
    """Hora de uma linha do transcript (ISO com Z, às vezes com frações); None se não der ou não tiver fuso."""
    try:
        dt = datetime.datetime.fromisoformat(str(texto).replace("Z", "+00:00"))
    except ValueError:
        return None
    return dt if dt.tzinfo else None


def tokens_do_transcript(sessao, hora):
    """Soma do usage das mensagens `assistant` desde a hora da ordem, cada message.id uma vez; None sem dado (B-4)."""
    soma, vistos = None, set()
    for arq in sorted(Path.home().glob(f".claude/projects/*/{sessao}.jsonl")):
        try:
            linhas = arq.read_text(encoding="utf-8", errors="replace").splitlines()
        except OSError:
            continue
        for l in linhas:
            try:
                d = json.loads(l)
            except ValueError:  # transcript ainda sendo escrito: linha pela metade é pulada
                continue
            msg = d.get("message") if isinstance(d, dict) else None
            if not isinstance(msg, dict) or d.get("type") != "assistant" or not isinstance(msg.get("usage"), dict):
                continue
            t = hora_transcript(d.get("timestamp"))
            if t is None or t < hora:
                continue
            mid = msg.get("id")
            if mid is not None:
                if mid in vistos:
                    continue
                vistos.add(mid)
            usos = [v for v in (msg["usage"].get(k) for k in USO) if type(v) is int]  # bool não é token
            soma = (soma or 0) + sum(usos)
    return soma


def paragrafos(texto):
    """Resumo curto de cada parágrafo de uma ordem, sem o comando de resposta: diz o que foi mostrado sem guardar texto."""
    return [hashlib.sha1(p.encode()).hexdigest()[:12] for p in texto.split("\n\n") if p.strip() and p != COMANDO]


def anota_exibicao(sessao, hora, texto):
    """Exposição: o renderizador mostrou estes parágrafos da ordem. Não prova ato nem avanço. Fica em arquivo à parte
    porque o Vigia regrava decisoes.jsonl inteiro: quem junta é o ciclo (Decisoes.recibos). O já anotado não repete."""
    vistos = {p for l in linhas_dict(EXIBICOES) if (l.get("sessao"), l.get("hora_ordem")) == (sessao, hora)
              for p in l.get("trecho") or []}
    novos = [p for p in paragrafos(texto) if p not in vistos]
    if not novos:
        return
    linha = {"hora": iso(agora_utc()), "sessao": sessao, "hora_ordem": hora, "trecho": novos}
    fd = os.open(raiz() / EXIBICOES, os.O_WRONLY | os.O_APPEND | os.O_CREAT, 0o600)
    with os.fdopen(fd, "a", encoding="utf-8") as f:
        f.write(json.dumps(linha) + "\n")


class Decisoes:
    """decisoes.jsonl: uma linha por ocorrência avaliada (tarefa, despacho, folha, tentativa, etapa, ocorrência),
    inclusive o silêncio. Repetir o ciclo ou reiniciar não duplica. A linha só é regravada quando a decisão muda ou chega
    recibo; a quebrada fica como está. Quem chama só passa dado sem segredo: texto fixo, número, hora e identificador.
    Tradeoff: o arquivo inteiro é lido e regravado por ciclo; se ficar grande, separar por mês."""

    IDENTIDADE = ("tarefa", "despacho", "folha", "tentativa", "etapa", "ocorrencia")

    def __init__(self):
        self.arq, self.mudou = raiz() / DECISOES, False
        try:
            self.linhas = self.arq.read_text(encoding="utf-8", errors="replace").splitlines()
        except FileNotFoundError:
            self.linhas = []
        self.onde, self.registros = {}, {}  # chave -> índice da linha; chave -> registro
        for i, linha in enumerate(self.linhas):
            d = dicionario(linha)
            if d and isinstance(d.get("chave"), str):
                self.onde[d["chave"]], self.registros[d["chave"]] = i, d

    def chave(self, ident):
        return json.dumps([ident.get(k) for k in self.IDENTIDADE], ensure_ascii=False)

    def le(self, ident):
        return self.registros.get(self.chave(ident))

    def ordem_de(self, ident, destino):
        """A ordem já registrada desta ocorrência (ou de uma cobrança `#k` dela) para este destino, ou None."""
        k, atual = 1, self.le(ident)
        while atual:
            if atual.get("decisao") == "ordem" and atual.get("destino") == destino:
                return atual
            k += 1
            atual = self.le({**ident, "ocorrencia": f"{ident['ocorrencia']}#{k}"})
        return None

    def _guarda(self, d):
        linha = json.dumps(d, ensure_ascii=False)
        if d["chave"] in self.onde:
            self.linhas[self.onde[d["chave"]]] = linha
        else:
            self.onde[d["chave"]] = len(self.linhas)
            self.linhas.append(linha)
        self.registros[d["chave"]], self.mudou = d, True

    def anota(self, ident, decisao, motivo, **campos):
        """`decisao` é `ordem` ou `silencio`. Ordem registrada não vira silêncio; outra ordem da mesma ocorrência (nova
        cobrança ou outro destino) ganha linha própria."""
        atual = self.le(ident)
        if atual and atual.get("decisao") == "ordem":
            if decisao != "ordem":
                return
            base, k = ident["ocorrencia"], 1
            while self.le(ident):
                k += 1
                ident = {**ident, "ocorrencia": f"{base}#{k}"}
            atual = None
        if atual and (atual.get("decisao"), atual.get("motivo"), atual.get("destino")) == (
                decisao, motivo, campos.get("destino")):
            return
        self._guarda({"chave": self.chave(ident), "hora": iso(agora_utc()), **{k: ident.get(k) for k in self.IDENTIDADE},
                      "decisao": decisao, "motivo": motivo, "exibido": False, "ato": None, "avancou": False, **campos})

    def atualiza(self, registro, **campos):
        if any(registro.get(k) != v for k, v in campos.items()):
            self._guarda({**registro, **campos})

    def recibos(self):
        """Junta à ordem registrada a exposição (exibicoes.jsonl, só o renderizador a grava) e o ato (historico.jsonl: o
        efeito dito, um dos três, nunca o texto livre). Uma não prova a outra; fechada sem resposta não é ato."""
        efeitos = {(h.get("sessao"), h.get("hora_ordem")): h.get("efeito") for h in linhas_dict(HISTORICO)}
        mostrados = {}
        for l in linhas_dict(EXIBICOES):
            mostrados.setdefault((l.get("sessao"), l.get("hora_ordem")), set()).update(l.get("trecho") or [])
        for d in list(self.registros.values()):
            if d.get("decisao") != "ordem":
                continue
            ordem, campos = (d.get("destino"), d.get("hora_ordem")), {}
            if d.get("trecho") and set(d["trecho"]) <= mostrados.get(ordem, set()):  # tudo o que a decisão escreveu
                campos["exibido"] = True
            if efeitos.get(ordem) in EFEITOS:
                campos["ato"] = efeitos[ordem]
            self.atualiza(d, **campos)

    def grava(self):
        if self.mudou:
            escreve(self.arq, "\n".join(self.linhas) + "\n")
            self.mudou = False


class Recusa(Exception):
    """Pedido recusado antes de gravar qualquer coisa: a mensagem diz o que falta (A-4)."""


def linhas_casos():
    """Linhas de casos.jsonl que se leem como dicionário; a quebrada é pulada (sem reescrever o arquivo)."""
    try:
        texto = (raiz() / CASOS).read_text(encoding="utf-8", errors="replace")
    except FileNotFoundError:
        return []
    linhas = []
    for l in texto.splitlines():
        try:
            d = json.loads(l)
        except (ValueError, RecursionError):
            continue
        if isinstance(d, dict):
            linhas.append(d)
    return linhas


def acrescenta_casos(linhas):
    """Acrescenta ao fim do registro, em UTF-8; se o arquivo acabou sem quebra de linha, a quebra entra antes (B-1)."""
    arq = raiz() / CASOS
    arq.parent.mkdir(parents=True, exist_ok=True)
    with open(arq, "ab+") as f:
        f.seek(0, os.SEEK_END)
        if f.tell():
            f.seek(-1, os.SEEK_END)
            if f.read(1) != b"\n":
                f.write(b"\n")
        f.write("".join(json.dumps(l, ensure_ascii=False) + "\n" for l in linhas).encode("utf-8"))


def caso(dados):
    """Grava o caso de uma etapa cobrada e devolve o id (B-1). `dados` não traz id nem hora; campo ausente fica nulo."""
    linha = {"id": uuid.uuid4().hex[:12], "hora": iso(agora_utc()), **{k: dados.get(k) for k in CAMPOS_CASO}}
    if dados.get("silencio"):
        linha["silencio"] = True  # a cobrança não virou ordem: mede, e ninguém tem de dizer a causa
    acrescenta_casos([linha])
    return linha["id"]


def casos_abertos(linhas, sessao):
    """Casos desta conversa sem resposta: o que já foi respondido não volta a ficar aberto (A-4)."""
    fechados = {str(l.get("resposta_de")) for l in linhas if "resposta_de" in l}
    return [l for l in linhas if "resposta_de" not in l and l.get("sessao") == sessao and not l.get("silencio")
            and str(l.get("id")) not in fechados]


def tempo(s):
    """Segundos como minutos e segundos; sem dado diz `sem dado`, nunca zero (B-3)."""
    return "sem dado" if type(s) not in (int, float) else f"{int(s) // 60} min ({int(s)} s)"


def proposta(causa, linhas):
    """Escreve propostas/<causa>.md com os casos da causa, as respostas e o rascunho da lição e da skill; devolve o
    caminho. O Vigia não escreve no repositório: quem aplica é o SUPERVISOR, por pull request (A-5)."""
    casos = {str(l.get("id")): l for l in linhas if "resposta_de" not in l}
    fechados = [l for l in linhas if "resposta_de" in l and l.get("causa") == causa]
    nome = desempenho.CAUSAS.get(causa, causa)
    corpo = [f"# Lição proposta: {causa} ({nome})", "",
             f"A causa `{causa}` ({nome}) apareceu em {len(fechados)} casos. A lição sai como regra da skill.", "",
             "## Casos", ""]
    for r in fechados:
        c = casos.get(str(r.get("resposta_de")), {})
        corpo.append(f"- tarefa {c.get('tarefa')} · etapa {c.get('etapa')} · tipo {c.get('tipo')} · "
                     f"gasto {tempo(c.get('gasto_s'))} · previsto {tempo(c.get('previsto_s'))} · "
                     f"resposta do SUPERVISOR: {r.get('resposta')}")
    corpo += ["", "## Texto para a skill", "",
              "Onde: `skills/factory-licoes/licoes/` (bloco da causa) e `skills/factory/SKILL.md` se a regra mudar o fluxo.",
              f"Rascunho da regra para a causa `{causa}`: a SUPERVISORA escreve a regra final ao aplicar por pull request."]
    arq = raiz() / "propostas" / f"{causa}.md"
    escreve(arq, "\n".join(corpo) + "\n")
    return arq


def fecha_casos(linhas, abertos, causa, resposta, efeito, agora):
    """Uma linha de resposta por caso aberto, no registro. Devolve as propostas que nasceram: a contagem da causa cruza 2
    nesta resposta (dois casos na mesma resposta contam dois), e a 3ª ocorrência não reabre (A-5)."""
    if not abertos:
        return []
    novas = [{"resposta_de": c["id"], "causa": causa, "resposta": resposta, "efeito": efeito, "hora": agora}
             for c in abertos]
    antes = sum(1 for l in linhas if "resposta_de" in l and l.get("causa") == causa)
    acrescenta_casos(novas)
    if causa == "necessaria" or not antes < PROPOSTA_MIN <= antes + len(novas):
        return []
    return [proposta(causa, [*linhas, *novas])]


def responde(sessao, resposta, efeito, causa=None, seguiu=None):
    """Grava a linha do histórico, as respostas dos casos abertos e depois o .lida. None se não há ordem pendente desta
    sessão (B-7); senão, a lista das propostas que nasceram. Caso aberto sem causa: recusa, sem gravar nada (A-4).
    Ordem com sugestão de lição: recusa sem `seguiu` (sim ou não), e o histórico grava cada lição (B-5)."""
    d = pasta()
    if not SESSAO.fullmatch(sessao or "") or not (d / f"{sessao}.md").exists() or (d / f"{sessao}.lida").exists():
        return None
    if causa is not None and causa not in CAUSAS_ORDEM:
        raise Recusa(f"causa {causa!r} fora da lista: use um de {', '.join(CAUSAS_ORDEM)}")
    linhas = linhas_casos()
    abertos = casos_abertos(linhas, sessao)
    if abertos and causa is None:
        raise Recusa(f"há {len(abertos)} caso(s) aberto(s) nesta conversa: diga a causa com --causa <código>, "
                     f"um de: {', '.join(CAUSAS_ORDEM)}")
    cab, _ = le_ordem((d / f"{sessao}.md").read_text(errors="replace"))
    licoes = sugestoes(cab)
    if licoes and seguiu not in ("sim", "nao"):  # B-5: recusa antes de gravar qualquer coisa
        raise Recusa(f"a ordem traz sugestão de lição ({', '.join(licoes)}): diga se seguiu com --seguiu sim|nao")
    agora = iso(agora_utc())
    hora = hora_de(campo(cab, "hora"))
    ms = motivos(cab)
    linha = {"hora_ordem": campo(cab, "hora"), "hora_resposta": agora, "sessao": sessao,
             "tarefa": campo(cab, "tarefa"), "tipos": tipos_de(ms), "motivos": ms, "resposta": resposta,
             "efeito": efeito, "tokens": tokens_do_transcript(sessao, hora) if hora else None}
    if licoes:  # B-5: cada lição sugerida na ordem, com o que a SUPERVISORA fez
        linha["sugestoes"] = [{"licao": lic, "seguiu": seguiu, "mudou": resposta} for lic in licoes]
    with open(raiz() / HISTORICO, "a", encoding="utf-8") as f:  # uma escrita só, antes do .lida (B-1)
        f.write(json.dumps(linha, ensure_ascii=False) + "\n")
    # O relatório associa o desfecho do histórico à observação por sessão e hora (B-3, B-4).
    propostas = fecha_casos(linhas, abertos, causa, resposta, efeito, agora)
    escreve(d / f"{sessao}.lida", f"{agora}\n{resposta}\n")
    return propostas


def pendente(sessao):
    """A ordem ainda sem .lida, como dicionário; None se não há. OSError se o arquivo não se lê (B-8)."""
    d = pasta()
    if not sessao or (d / f"{sessao}.lida").exists() or not (d / f"{sessao}.md").exists():
        return None
    cab, corpo = le_ordem((d / f"{sessao}.md").read_text(errors="replace"))
    return {"hora": campo(cab, "hora"), "tarefa": campo(cab, "tarefa"), "dona": campo(cab, "dona"),
            "motivos": motivos(cab), "texto": corpo.strip()}


def bloco(sessao, folha):
    """O bloco ORDEM DO VIGIA do folha.py, ou None sem ordem pendente."""
    o = pendente(sessao)
    if o is None:
        return None
    trecho = "\n\n".join(p for p in o["texto"].split("\n\n") if p != COMANDO)  # o comando sai uma vez só, abaixo (B-2)
    linhas = ["ORDEM DO VIGIA", f"  hora: {o['hora']}", f"  tarefa: {o['tarefa']}",
              *[f"  motivo: {m}" for m in o["motivos"]], "  texto:",
              *[f"    {l}" for l in trecho.splitlines()],
              f'Responda com: python3 {folha} ordem --efeito ajudou|nada|atrapalhou [--causa <código>] '
              f'[--seguiu sim|nao] "<o que você fez>"'
              # comentário de shell: quem só vê a última linha sabe o motivo e onde ler, e o comando segue colável
              f"  # motivo: {'; '.join(o['motivos'])} | ordem: {pasta() / f'{sessao}.md'}"]
    try:
        anota_exibicao(sessao, o["hora"], o["texto"])
    except OSError as e:  # o registro da exposição nunca esconde a ordem
        print(f"AVISO: exibição da ordem não registrada ({e}); a ordem segue", file=sys.stderr)
    return "\n".join(linhas)


def cobra(agora):
    d = pasta()
    avisos_ilegiveis = 0
    for md in (sorted(d.glob("*.md")) if d.is_dir() else []):
        sessao = md.stem
        if (d / f"{sessao}.lida").exists() or (d / f"{sessao}.avisada").exists():
            continue
        try:
            cab, corpo = le_ordem(md.read_text(errors="replace"))
            hora = hora_de(campo(cab, "hora"))
            if hora is None:
                raise ValueError("hora ilegível")
        except (OSError, ValueError) as e:
            print(f"AVISO: ordem {sessao} ilegível ({e}); pulada", file=sys.stderr)
            avisos_ilegiveis += 1
            continue
        tarefa, dona, ms = campo(cab, "tarefa"), campo(cab, "dona"), motivos(cab)
        idade = max(0.0, (agora - hora).total_seconds())  # relógio que volta: idade negativa conta zero
        if idade < LIMITE_S:
            continue
        if not dona:
            print(f"AVISO: ordem {sessao} (tarefa {tarefa}) sem dona: ninguém foi avisado", file=sys.stderr)
            continue
        corpo_aviso = (f"A ordem do Vigia da tarefa {tarefa} não tem resposta há {int(idade // 60)} min. "
                       f"Motivo: {'; '.join(ms)}. Arquivo: {md}")
        cmd = shlex.split(os.environ.get("ORCA_CLI_COMMAND") or "orca") + [
            "orchestration", "send", "--to", dona, "--item", tarefa, "--type", "handoff",
            "--subject", f"Ordem sem resposta na tarefa {tarefa}", "--body", corpo_aviso]
        try:
            r = subprocess.run(cmd, capture_output=True, text=True, timeout=60)
            falhou = r.returncode != 0
            motivo_falha = f"rc {r.returncode}"
        except (OSError, subprocess.SubprocessError) as e:
            falhou, motivo_falha = True, str(e)
        if falhou:  # não marca: a próxima cobrança tenta de novo
            print(f"AVISO: envio do aviso da tarefa {tarefa} ({sessao}) falhou: {motivo_falha}", file=sys.stderr)
            continue
        escreve(d / f"{sessao}.avisada", iso(agora) + "\n")
    if avisos_ilegiveis:
        print(f"AVISO: {avisos_ilegiveis} arquivo(s) de ordem ilegível(is) pulado(s) no cobra", file=sys.stderr)
    return 0


def fecha(sessao, agora, porque):
    """Fecha a ordem sem resposta: sai de ordens/ para ordens/fechadas/<sessao>-<hora>.md, sai o .avisada e entra no
    histórico com efeito `fechada`, que o placar conta como sem resposta (B-3, B-4). Nada se apaga. Devolve o caminho
    novo, ou None se não há ordem pendente desta sessão. OSError propaga: quem chama avisa e segue."""
    d = pasta()
    md = d / f"{sessao}.md"
    if not SESSAO.fullmatch(sessao or "") or not md.exists() or (d / f"{sessao}.lida").exists():
        return None
    cab, _ = le_ordem(md.read_text(errors="replace"))
    ms = motivos(cab)
    fechadas = d / "fechadas"
    fechadas.mkdir(parents=True, exist_ok=True)
    stamp = agora.strftime("%Y%m%dT%H%M%SZ")
    destino, k = fechadas / f"{sessao}-{stamp}.md", 1
    while destino.exists():  # nunca sobrescreve: a mesma sessão no mesmo segundo ganha sufixo
        k += 1
        destino = fechadas / f"{sessao}-{stamp}-{k}.md"
    os.replace(md, destino)
    (d / f"{sessao}.avisada").unlink(missing_ok=True)
    linha = {"hora_ordem": campo(cab, "hora"), "hora_resposta": iso(agora), "sessao": sessao,
             "tarefa": campo(cab, "tarefa"), "tipos": tipos_de(ms), "motivos": ms,
             "resposta": f"sem resposta: {porque}", "efeito": FECHADA, "tokens": None}
    # depois de mover: se a gravação falhar, a ordem já saiu da pasta e não entra de novo no histórico
    with open(raiz() / HISTORICO, "a", encoding="utf-8") as f:
        f.write(json.dumps(linha, ensure_ascii=False) + "\n")
    return destino


def dia_de(texto):
    """Dia de São Paulo de uma hora ISO com Z; ValueError se não der para ler."""
    h = hora_de(texto)
    if h is None:
        raise ValueError(f"hora ilegível: {texto!r}")
    return h.astimezone(ZONA).date().isoformat()


def historico_lido():
    """Linhas do historico.jsonl já no formato do placar; a quebrada é pulada com aviso (B-5)."""
    try:
        texto = (raiz() / HISTORICO).read_text(encoding="utf-8", errors="replace")
    except FileNotFoundError:
        return []
    linhas = []
    for n, l in enumerate(texto.splitlines(), 1):
        if not l.strip():
            continue
        try:
            d = json.loads(l)
            if not isinstance(d, dict) or d["efeito"] not in (*EFEITOS, FECHADA):
                raise ValueError("efeito fora dos três")
            if (d["tokens"] is not None and type(d["tokens"]) is not int) or not isinstance(d["tipos"], list):
                raise ValueError("tokens ou tipos fora do formato")
            efeito = None if d["efeito"] == FECHADA else d["efeito"]  # fechada conta como sem resposta (B-3)
            linhas.append({"dia": dia_de(d["hora_ordem"]), "tipos": d["tipos"], "efeito": efeito,
                           "tokens": d["tokens"]})
        except (ValueError, KeyError, TypeError) as e:
            print(f"AVISO: linha {n} do histórico ilegível ({e}); pulada", file=sys.stderr)
    return linhas


def pendentes_do_placar():
    """Ordens sem .lida: entram como sem resposta, no dia da hora delas (B-5)."""
    d = pasta()
    linhas = []
    for md in (sorted(d.glob("*.md")) if d.is_dir() else []):
        if (d / f"{md.stem}.lida").exists():
            continue
        try:
            cab, _ = le_ordem(md.read_text(errors="replace"))
            linhas.append({"dia": dia_de(campo(cab, "hora")), "tipos": tipos_de(motivos(cab)), "efeito": None,
                           "tokens": None})
        except (OSError, ValueError) as e:
            print(f"AVISO: ordem {md.stem} ilegível ({e}); pulada", file=sys.stderr)
    return linhas


def custos_por_dia():
    """Custo US$ de chamadas.jsonl somado por dia; a linha quebrada é pulada com aviso (B-5)."""
    custos = {}
    try:
        texto = (raiz() / "chamadas.jsonl").read_text(encoding="utf-8", errors="replace")
    except FileNotFoundError:
        return custos
    for n, l in enumerate(texto.splitlines(), 1):
        if not l.strip():
            continue
        try:
            d = json.loads(l)
            c = d["custo"]
            if type(c) not in (int, float):
                raise ValueError("custo não é número")
            dia = dia_de(d["hora"])
        except (ValueError, KeyError, TypeError) as e:
            print(f"AVISO: linha {n} de chamadas.jsonl ilegível ({e}); pulada", file=sys.stderr)
            continue
        custos[dia] = custos.get(dia, 0) + c
    return custos


def tokens_somados(valores):
    """Soma dos tokens conhecidos e o status: ok, parcial (alguns sem dado) ou sem dado (nenhum). Sem dado nunca vira 0 (B-4)."""
    conhecidos = [v for v in valores if v is not None]
    if not conhecidos:
        return None, "sem dado"
    return sum(conhecidos), ("ok" if len(conhecidos) == len(valores) else "parcial")


def placar_linhas():
    """Uma linha por dia e tipo, mais a linha `total` do dia; cada ordem conta uma vez na total (B-5)."""
    ordens_do_dia = historico_lido() + pendentes_do_placar()
    custos = custos_por_dia()
    grupos = {}
    for r in ordens_do_dia:
        for tipo in ["total", *r["tipos"]]:
            g = grupos.setdefault((r["dia"], tipo), {"ordens": 0, "ajudou": 0, "nada": 0, "atrapalhou": 0,
                                                     "sem_resposta": 0, "tokens": []})
            g["ordens"] += 1
            if r["efeito"] is None:
                g["sem_resposta"] += 1
            else:
                g[r["efeito"]] += 1
                g["tokens"].append(r["tokens"])
    for dia in set(custos):  # dia só com chamada do Vigia: a total mostra o custo, sem ordens
        grupos.setdefault((dia, "total"), {"ordens": 0, "ajudou": 0, "nada": 0, "atrapalhou": 0,
                                           "sem_resposta": 0, "tokens": []})
    linhas = []
    for (dia, tipo), g in sorted(grupos.items(), key=lambda kv: (kv[0][0], kv[0][1] != "total", kv[0][1])):
        tokens, status = tokens_somados(g["tokens"])
        custo = round(custos[dia], 6) if tipo == "total" and dia in custos else None  # custo não se reparte por tipo
        linhas.append({"dia": dia, "tipo": tipo, "ordens": g["ordens"], "ajudou": g["ajudou"], "nada": g["nada"],
                       "atrapalhou": g["atrapalhou"], "sem_resposta": g["sem_resposta"], "tokens": tokens,
                       "tokens_status": status, "custo_usd": custo})
    return linhas


def mostra_placar(como_json):
    linhas = placar_linhas()
    if como_json:
        print(json.dumps(linhas, ensure_ascii=False, indent=2))
        return 0
    print(f"{'dia':<11}{'tipo':<15}{'ordens':>7}{'ajudou':>8}{'nada':>6}{'atrapalhou':>12}{'sem resposta':>14}  "
          f"{'tokens':<20}{'custo US$':>10}")
    for r in linhas:
        tok = "-" if r["tokens"] is None else str(r["tokens"])
        celula_tokens = f"{tok} ({r['tokens_status']})"
        custo = "-" if r["custo_usd"] is None else f"{r['custo_usd']:.4f}".replace(".", ",")
        print(f"{r['dia']:<11}{r['tipo']:<15}{r['ordens']:>7}{r['ajudou']:>8}{r['nada']:>6}{r['atrapalhou']:>12}"
              f"{r['sem_resposta']:>14}  {celula_tokens:<20}{custo:>10}")
    return 0


def main(argv=None):
    p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    sub = p.add_subparsers(dest="acao", required=True)
    m = sub.add_parser("manda")
    for nome in ("--sessao", "--tarefa", "--motivo"):
        m.add_argument(nome, required=True)
    m.add_argument("--texto", default="")
    m.add_argument("--dona", default="")
    c = sub.add_parser("cobra")
    c.add_argument("--agora", help="hora ISO Z para o teste; padrão: agora")
    pl = sub.add_parser("placar")
    pl.add_argument("--json", action="store_true", help="uma linha por dia e tipo, em JSON")
    a = p.parse_args(argv)
    try:
        if a.acao == "manda":
            if not SESSAO.fullmatch(a.sessao):
                print(f"FALHA: sessão {a.sessao!r} tem caractere fora de [A-Za-z0-9_-]: nada gravado", file=sys.stderr)
                return 2
            if not une(a.motivo):
                print("FALHA: o motivo está vazio: a ordem precisa dizer por quê", file=sys.stderr)
                return 2
            manda(a.sessao, a.tarefa, a.motivo, a.texto, a.dona)
            return 0
        if a.acao == "placar":
            return mostra_placar(a.json)
        agora = agora_utc()
        if a.agora is not None:
            agora = hora_de(a.agora)
            if agora is None:
                print(f"FALHA: --agora '{a.agora}' não é hora ISO com Z", file=sys.stderr)
                return 2
        return cobra(agora)
    except OSError as e:
        print(f"FALHA: {e}", file=sys.stderr)
        return 1


if __name__ == "__main__":
    sys.exit(main())
