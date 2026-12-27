# Factory School: do pedido à lição

## 1. Uma equipe, uma fábrica

Imagine uma equipe de oito pessoas trabalhando **x horas** em atividades repetidas. Do outro lado, uma pessoa opera **n factories**; cada factory contém **z tarefas e y agentes**. As letras são variáveis didáticas, não uma medição de produtividade. A imagem explica capacidade de organizar trabalho, não promete substituir oito pessoas nem afirma que a fábrica trabalha sem direção.

**Desenho sugerido (ordem e setas):** à esquerda, oito figuras alinhadas → caixa “equipe × x horas”; no centro, uma seta larga “especificar, delegar, verificar”; à direita, pessoa → n caixas Factory, cada uma contendo z cartões de tarefa ao lado de y avatares de agentes. Legenda: “escala ilustrativa; resultado depende de escopo, contexto e validação”.

## 2. O que é uma Factory

Exemplo: chega o pedido “adicione um filtro ao painel”. Antes de alterar código, alguém define qual filtro, em quais dados, como a tela deve reagir e como provar que funcionou. A Factory transforma essa intenção em trabalho especificado, delegável e verificável. Ela combina contexto, ferramentas, papéis, laço de execução, avaliação e registro.

Na palestra *O Futuro da Engenharia é Agêntico*, Luan Moreno apresenta a engenharia agêntica como camadas: modelo, prompt, contexto, harness, loop, eval e grafo/orquestração (PDF, p. 22–29). O fluxo de Factory Engineering aparece na p. 58. A sequência abaixo adapta essas ideias à prática deste projeto; não é uma citação literal nem uma afirmação de que os palestrantes aprovaram o projeto.

**Desenho sugerido (ordem e setas):** pedido → contexto e spec → Task-Spec → SUPERVISOR → WORKERS especialistas → loop de execução/verificação → checkout limpo → entrega → medidor → lição. Desenhe uma seta de retorno da verificação para a spec, rotulada “ajustar quando a evidência pedir”.

## 3. O percurso, do começo ao fim

1. **Pedido:** descreve o resultado desejado. Perguntas humanas removem ambiguidades e definem limites.
2. **Spec:** registra escopo, comportamento, riscos e prova esperada. Uma spec incompleta produz trabalho incompleto.
3. **Task-Spec:** divide a mudança em tarefas pequenas, com arquivos, critérios, dependências e esforço máximo. A Factory Skill pede leitura das lições antes de escrever a Task-Spec.
4. **SUPERVISOR:** escolhe a sequência e os especialistas, prepara o contexto, acompanha o custo e decide quando corrigir ou parar. No recorte documentado, Sol é exclusivo da supervisão.
5. **WORKERS especialistas:** executam unidades delimitadas. Cada um recebe ferramenta, especialidade e modelo adequados. O trabalho delegado continua sujeito a revisão.
6. **Laço:** implementar → observar falha ou evidência → corrigir tarefa, spec ou configuração → executar de novo. Aumentar o esforço não corrige requisito errado.
7. **Commit candidato e eval:** o WORKER entrega um commit candidato. O eval roda os casos declarados contra esse candidato e verifica o comportamento esperado; o commit ainda pode ser recusado.
8. **Prova em checkout limpo:** o aceite abre a revisão do commit candidato em checkout limpo, instala/prepara o projeto conforme o procedimento e repete os gates/evals declarados. A entrega só passa quando a prova reproduz fora do workspace original.
9. **Entrega e medidor:** o resumo informa mudança e evidências. O medidor registra tempo previsto, tempo real e motivo da diferença; essa diferença alimenta a próxima estimativa. Uma regra reutilizável aprendida com falha pode virar lição/skill versionada.

**Desenho sugerido (ordem e setas):** nove cartões em trilha; entre implementação e eval, seta circular “corrigir e repetir”; depois “commit candidato” → “checkout limpo + eval” → “aceite/entrega” → medidor “previsto | real | motivo” → “próxima estimativa”; da lição/skill, seta pontilhada ao preflight seguinte.

## 4. A Factory não roda sozinha

Em 27/12, o caso “evento medido: linha canônica” passou por três rodadas. Na primeira, a prova legada comparava o argumento cru com a linha canônica exigida pelo contrato; essa prova foi corrigida. Na seguinte, outro teste encontrou que a CLI ainda aceitava uma linha longa mesmo com o preflight recusando; o retorno da CLI dizia sucesso. Na rodada aceita, o registro passou a exigir prova Git e validar a própria linha que seria persistida antes de liberar o evento. O aceite usou eval em checkout limpo. O juiz estava desligado; o aceite independente foi a prova registrada.

Outro exemplo de ajuste de tarefa está na lição 059 (`skills/factory-licoes/licoes/059-painel-vagas-autopilot-grupo-a-banco-q.md`): uma tarefa ampla que juntava migração, banco, catálogo e isolamento bateu no teto. O preflight barrou um terceiro ciclo; o escopo virou duas tarefas XS menores, cada uma com pasta própria em `creates_paths` e referência ao ciclo anterior. A mesma lição pede conferir fixture e Borda antes de assinar: a Borda dizia que IDs iguais podiam coexistir, mas o fixture e a migration mostravam uma chave primária global.

Há também ajustes de esforço documentados. Em 27/12, duas tentativas em `high` e `xhigh` ficaram bloqueadas antes de uma rodada aceita em **GPT-6 Luna** `max`. O juiz estava desligado; as notas registram aceite independente em checkout limpo, com 71 provas de F29, laço e especialista. O histórico mostra sequência e evidência de aceite, não isola esforço como causa.

Esse é o trabalho de engenharia: rever pedido e critérios, corrigir spec/prova, dividir a tarefa ou subir esforço após entender a falha. O SUPERVISOR decide; especialistas executam; uma pessoa responde pela entrega.

**Desenho sugerido (ordem e setas):** tarefa ampla → preflight/teto → duas tarefas XS com pastas e dependências declaradas → conferir fixture contra Borda → execução e prova → gate. Em uma trilha abaixo: falha → diagnóstico → corrigir spec/prova ou subir esforço → nova execução. Marque “falha não é instrução para repetir sem diagnóstico”.

## 5. Modelos e esforço: escolha com evidência

No preâmbulo deste recorte, o SUPERVISOR foi declarado como **GPT-6.2 Sol** `low`. A lição 104 reserva Sol à supervisão e manda iniciar WORKERS especialistas em **GPT-6 Luna** ou **Claude Haiku 5.5**, ambos `high`; os recibos deste despacho confirmam Luna `high`. Luna e Haiku são as opções iniciais porque a regra local favorece especialistas com esforço `high` e custo/esforço contidos, mantendo Sol para coordenação. Isso descreve escolha operacional, não prova que um deles seja universalmente melhor.

No arquivo `factory/runs.jsonl`, no dia civil completo de 26/12/2026, horário local `-03`, há **26 registros** com `started_at` cuja data local é 26/12. O filtro conta cada linha registrada uma vez, sem agrupar tarefas; cinco registros não trazem par de modelo/esforço no topo. Pares observados: **Claude Haiku 5.5** `high`, 13/26 (50%); **GPT-6 Luna** `high`, 5/26 (19,2%); **Claude Haiku 5.5** `xhigh`, `max` e **GPT-6 Luna** `xhigh`, um cada (3,8% cada); modelo/esforço ausente, 5/26 (19,2%). Esses valores descrevem prevalência dos pares nos registros daquele dia, não tarefas únicas nem prevalência de uso geral.

A regra operacional da lição 104 é começar WORKER especialista em Luna ou Haiku `high`; após falha de código, ler a falha e subir um nível por tentativa no mesmo modelo (`xhigh`, depois `max`). WORKER de outra especialidade volta a Haiku `high`; o SUPERVISOR permanece em Sol. Considere trocar de modelo quando a falha apontar incompatibilidade de especialidade/capacidade, quando o modelo disponível não puder cumprir a ferramenta ou política exigida, ou quando a escada definida falhar; registre o motivo e preserve Sol apenas na supervisão. Os números do dia não comparam eficácia: não há ensaio controlado nem denominador de tarefas únicas.

**Desenho sugerido (ordem e setas):** trilha SUPERVISOR “GPT-6.2 Sol low” separada; trilha WORKER “GPT-6 Luna / Claude Haiku 5.5 high” → falha de código → xhigh → max; em cada seta, losango “diagnóstico”. Ao lado, ficha “26 registros / dia local 26/12 / cinco sem par / registros ≠ tarefas únicas”.

## 6. Como uma lição volta ao trabalho

O SUPERVISOR Codex precisava registrar a sessão correta: `bin/folha.py` passou a ler `CODEX_SESSION_ID`, e o teste confirmou que o id de thread antigo não substitui esse valor. A regra está em `skills/factory-licoes/licoes/104-codex-supervisor-registra-e-delega.md` e se destina ao SUPERVISOR: registrar a sessão, conferir nome, especialidade e sessão em `nascimentos.jsonl`, e então verificar vínculo e evidência da delegação. A skill `factory-licoes/SKILL.md` indexa as lições e manda lê-las antes de iniciar a Task-Spec, o loop/aceite, depois de reprovação e ao retomar. Para este caso, o SUPERVISOR pode pôr a regra no pedido ao WORKER: “registre e confira a sessão; não use id de thread no lugar de `CODEX_SESSION_ID`”. Isso é instrução contextual, não alegação de que a lição 104 entra automaticamente em todo preflight.

**Desenho sugerido (ordem e setas):** `CODEX_SESSION_ID` → teste contra id de thread → lição 104 → skill indexa e manda ler → SUPERVISOR põe regra no preflight ou pedido ao WORKER → conferência da sessão/vínculo.

## 7. Orca, Claude Code, Codex e Agent Observatory

O Orca pode coordenar sessões e tarefas; Claude Code e Codex podem operar no ambiente de desenvolvimento conforme sua integração; o Agent Observatory é um painel local para acompanhar fontes de sessão e registros configurados. O papel exato depende das ferramentas conectadas e das permissões do ambiente. O observatório não é o agente que decide o produto: ele ajuda a inspecionar atividade e evidência.

Documentação pública confirma que o [Orca mobile](https://orca.dev/docs/mobile) pode parear notebook Orca e controlar sessões, e que [Claude Code pode ser executado no Orca](https://orca.dev/docs/agents/claude-code). A documentação de [Remote Control do Claude Code](https://code.claude.com/docs/en/remote-control) descreve continuidade de uma sessão local. O suporte da Anthropic diz que [Claude Duet pode trabalhar com sessões Claude Code e solicitar um dispositivo confiável](https://support.claude.com/en/articles/17631495-get-started-with-claude-duet). Portanto, Orca + Duet pode ser um encadeamento para acesso remoto continuado a um notebook local, mas essa integração ponta a ponta não foi validada aqui. Não trate a possibilidade como recurso já testado.

**Desenho sugerido (ordem e setas):** notebook local com sessão Claude Code → Orca pareado ↔ dispositivo remoto; em trilha paralela, Codex/Claude Code → arquivos locais de sessão → Agent Observatory. Contorne com linha tracejada a hipótese Duet → sessão do Orca e rotule “possibilidade; ponta a ponta não validada”.

## 8. Dados locais, nuvem e latência

No protótipo, o banco do observatório é local e o servidor escuta em `127.0.0.1`. As fontes são abertas em modo somente leitura. O banco `data/obs.db` guarda trechos de conversas e ferramentas e caminhos de pastas; `data/reconcile.json` recebe dados da reconciliação. Há limpeza de alguns padrões de segredo e dados sensíveis, mas o README declara que ela não é garantia: trate `data/` como sensível e não a envie nem versione.

“Banco local” não significa que nenhum dado sai da máquina. O painel pode permanecer local, mas modelos externos recebem o conteúdo que a integração lhes envia. Use somente provedores e dados permitidos pela política da organização. A autenticação não está implementada; o README alerta para não publicar como está. Um banco em nuvem é um próximo passo possível, com controles próprios. Rede, sincronização e chamadas remotas acrescentam latência; meça-a no ambiente antes de prometer resposta em tempo real.

**Desenho sugerido (ordem e setas):** fontes locais → leitura somente leitura → limpeza → banco local/painel. Uma seta separada “contexto enviado à API” cruza a borda do computador. Embaixo, nuvem futura → rede → latência e controles adicionais.

## 9. Origem e crédito

Esta aula aprende com Luan Moreno e Rafael Rodrigues, professores ligados à Engenharia de Dados Academy. Na Aula 1, Luan fala de guardar lições dos projetos em um lugar centralizado (00:29:08–00:29:12). Na Aula 2, a transcrição registra “a validação, essa validação de código ou a revisão de código” em 00:07:57 e “é responsabilidade que vocês têm” em 00:08:44; não atribuímos essa fala a uma pessoa específica. Na Aula 3, o exemplo de autenticação mostra por que é preciso perguntar qual método e esclarecer o requisito (00:09:17–00:09:40). As ideias estão resumidas, sem reproduzir falas extensas. O crédito reconhece contribuição formativa e não declara aprovação do projeto.

Conheça a escola em [Engenharia de Dados Academy](https://meuscursos.engenhariadedadosacademy.com.br/).

**Desenho sugerido (ordem e setas):** cartões “palestra de Luan” + “aulas e notas” → “práticas desta Factory” → “hipóteses a validar”. No rodapé, crédito aos professores e link da Academy.
