# Guia de gestão de projetos para Agile

## Que perspectiva esta área atende?

A área Agile é gestão de projeto e produto: histórias e sub-histórias pertencem a épicos; o Project Manager ou FDE/AI-Native Engineer ajuda a estruturar o trabalho e pode propor épicos quando uma especificação excede histórias menores. O FactoryOps Dashboard continua sendo o caminho para arquitetura, execuções, traces e spans. Na área Agile, a história abre sua página de gestão, com ligação separada à tarefa operacional. (Pedido registrado na linha 19 das notas da Revisão 2.)

Por padrão, o papel é **Project Manager**; outros papéis podem ser adicionados por configuração. Scrum Master e Product Owner têm responsabilidades próprias no Scrum Guide: o Product Owner maximiza valor e gere o Product Backlog; o Scrum Master estabelece Scrum e melhora a efetividade do time; Developers criam o plano do Sprint e o incremento. Não trate esses papéis como filtros intercambiáveis nem presuma que cada projeto já os habilitou. O bot Project Manager e relatórios por e-mail são possibilidades futuras, não capacidade presente.

## Que práticas fundamentam as recomendações?

| Tema | Base nos livros | Decisão para Agile e referência atual |
|---|---|---|
| Agile | *Project Management Handbook*, cap. 23, apresenta entrega iterativa e adaptação. | Reveja prioridades com feedback de entregas. Os princípios do Manifesto Ágil dão a referência para entrega frequente e adaptação. |
| Scrum | Stanley e Gross, *Project Management Handbook*, cap. 29, apresentam Scrum como uma aplicação de Agile. | Mostre objetivo do Sprint e incremento verificável quando a equipe usar Scrum. Consulte o Scrum Guide para eventos, responsabilidades e artefatos. |
| Kanban | Vijayakumaran, *DevOps*, PDF pp. 52, 115 e 125, usa quadros para expor o trabalho e trata Kanban como uma opção de gestão do fluxo. | Mostre a etapa, o bloqueio e o trabalho simultâneo do time. O Kanban Guide explicita a definição do fluxo, o controle de WIP e as medidas de fluxo. |
| DevOps | Vijayakumaran, *DevOps*, §2.2.5, PDF p. 70, põe pessoas antes de processos e ferramentas. | Ao ver uma fila persistente, identifique quem pode desbloquear o item e examine o processo antes de propor outra ferramenta. |
| DataOps | Vijayakumaran, *DevOps*, §14.2.1, PDF pp. 720–721, recomenda automatizar o pipeline de dados e tornar os resultados reproduzíveis com código versionado e testes. | Para um indicador, exponha fonte, horário da última atualização e estado da validação. O DataOps Manifesto explicita monitoramento contínuo de qualidade, segurança e desempenho. |
| DevSecOps | Vijayakumaran, *DevOps*, §§11.3–11.4, PDF pp. 569–570 e 576, integra a equipe de segurança cedo e automatiza verificações para reduzir o tempo de feedback. | Mostre requisitos e verificações de segurança desde o refinamento e sinalize pendências antes da entrega. O modelo do NIST NCCoE detalha práticas e evidências por fase. |
| Jira | Vijayakumaran, *DevOps*, cap. 4, PDF pp. 116–120 e 125, usa Jira para tickets e fluxo, com atenção à burocracia e à integração entre ferramentas. | Comece com os estados e os campos que sustentam decisões. Use a documentação Atlassian para configurar tipos, hierarquia e subtarefas, e identifique separadamente o que a API Agile realmente fornece. |
| FactoryOps | Prática e arquitetura da Factory, conforme a Revisão 2. | Ligue a página de gestão da história à página operacional onde estão execução, traces e evidências. |

### Que decisões as citações sustentam?

As páginas de Vijayakumaran são as páginas físicas do PDF. Cada citação vincula um trecho curto à decisão de gestão que ele informa.

| Trecho | Fonte | Decisão |
|---|---|---|
| “people over processes over tools” | Sujeevan Vijayakumaran, *DevOps*, §2.2.5, PDF p. 70 | Priorize responsabilidade e fluxo ao tratar bloqueios recorrentes. |
| “keep the work visible” | Sujeevan Vijayakumaran, *DevOps*, §2.1, PDF p. 52 | Exponha estado e bloqueio no quadro. |
| “creation of the commit” | Sujeevan Vijayakumaran, *DevOps*, §12.2.2, PDF p. 661 | Meça do commit à implantação em produção, como descreve o livro, e confira a instrumentação no guia DORA atual. |
| “at an early stage” | Sujeevan Vijayakumaran, *DevOps*, §11.3, PDF p. 570 | Sinalize a necessidade de colaboração com segurança antes da execução. |
| “proper DataOps pipeline” | Sujeevan Vijayakumaran, *DevOps*, §14.2.1, PDF p. 721 | Permita identificar a versão da fonte e do cálculo de um indicador. |
| “workflow tool” | Sujeevan Vijayakumaran, *DevOps*, §4.2.1, PDF p. 117 | Configure os estados da história para acompanhar as etapas reais do fluxo. |
| “The responsibility for this lies with the project manager.” | Peter Bartram, *The Perfect Project Manager*, seção “Assigning roles”, p. 57 impressa (PDF p. 65) | Mostre quem coordena a atribuição de papéis e identifique atribuições pendentes. |
| “Scrum is one of the implementations of Agile.” | Jack C. Stanley e Erik D. Gross, *Project Management Handbook*, cap. 29, “Scrum” | Mostre Sprint e incremento nos projetos que adotam Scrum. |

## Que campos mostrar na história e que decisão apoiam?

Ordem recomendada para leitura. “Observado” significa presente na amostra da resposta real da prévia em 27/12/2026; não garante valor preenchido. O detalhe da história foi medido para um item e sua estrutura não deve ser generalizada a todos os registros.

| Campo | Decisão apoiada | Fonte/disponibilidade |
|---|---|---|
| número, chave, título | Identificar e localizar o trabalho | API `/api/agile`: observado em 417/417 histórias |
| épico, factory | Entender objetivo e contexto organizacional | API: épicos 40, factories 7; referência de épico observada nas 417 histórias |
| estado, coluna, desde, lugar | Ver situação e posição no fluxo | API: campos observados nas 417; `lugar` pode ser nulo conforme regras de estado |
| esperaVoce, bot | Identificar bloqueio/ação pendente e executor associado | API: observados nas 417; não inferir causa sem detalhe |
| pontos | Planejar capacidade; distinguir estimativa de medição | API: observado nas 417, pode ser nulo; valor não é duração garantida |
| pedidaEm, comecouEm, mexidaEm, terminadaEm | Examinar início, atividade e término | API: observados nas 417, valores podem faltar |
| medidoMin, comparacao | Avaliar tempo medido e comparação disponível | API: observados nas 417; tempo só é interpretável conforme regra de medição |
| revisao, comentarios | Consultar revisão e contexto registrado | API: observados nas 417 |
| descricao, prontoQuando, marcos, conversa, notaFinal | Entender escopo, aceite e histórico de um item | Detalhe `/api/agile/historias/<n>` HTTP 200; campos medidos na amostra de um item, alguns nulos |
| riscos, dependências, responsável explícito, orçamento, previsão e decisão requerida | Coordenar e escalar trabalho | Não confirmados na API medida; apresentar como lacunas, não fato |

## Que campos mostrar na sub-história?

| Campo | Decisão apoiada | Fonte/disponibilidade |
|---|---|---|
| id | Identificar item | Contrato TypeScript em `src/server/agile/subtarefas.ts`; resposta real lista vazia, campo não confirmado em registro |
| historia | Relacionar ao pai | Contrato; lista real vazia |
| nome | Entender resultado da sub-história | Contrato; lista real vazia |
| prazo | Acompanhar compromisso | Contrato; lista real vazia |
| pontos | Planejar esforço | Contrato; lista real vazia |
| escala | Interpretar pontos | Contrato; lista real vazia |
| situacao | Acompanhar fluxo | Contrato; lista real vazia |
| pessoa | Saber atribuição | Contrato; lista real vazia |

`GET /api/agile/subtarefas` retornou HTTP 200 e `subtarefas: []`. Portanto, os campos acima são contrato, não evidência de conteúdo atual. Jira documenta tipos de issue e subtarefas; use o especialista Jira complementarmente e consulte [tipos de issue](https://support.atlassian.com/jira-cloud-administration/docs/what-are-issue-types/) e [subtarefas](https://support.atlassian.com/jira-cloud-administration/docs/configure-sub-tasks/). Não assuma que o esquema local replica Jira.

O contrato atual não inclui escopo/descrição, critério de aceite nem histórico/conversa dedicado da sub-história; são lacunas explícitas, não campos implícitos. Pontos devem ser contados uma vez na unidade de planejamento escolhida. Se o total da história já agrega o trabalho dos filhos, não some pai e filhos no backlog ou capacidade; se essa regra não estiver clara, não totalize até confirmar.

## Quais rotas usar e quais ainda são proposta?

A nota da Revisão 2 pede páginas Agile próprias para história e sub-história, separadas da arquitetura operacional, com atalho discreto para `/tarefas/<n>`. O plano propõe `/agile/historias/<n>` e `/agile/sub-historias/<n>` para essas páginas. Rotas observadas na prévia HTTP de 27/12/2026 incluem `/api/agile`, `/api/agile/subtarefas`, `/api/agile/como` e `/api/agile/historias/<n>`. Essa última é endpoint de dados, não prova de página web implementada. `/tarefas/<n>` é o acesso operacional solicitado na nota; a API medida não o valida.

## O que o painel pode afirmar sobre entrega e DORA?

Ordem sugerida: filtros de Factory e período; andamento e bloqueios; backlog e prioridade; recorte da medição (janela, amostra, falhas, consertos e estados considerados); por fim métricas DORA disponíveis e faltantes. Isso organiza a leitura, não afirma que tais filtros ou todos esses dados já estejam implementados.

Vijayakumaran, *DevOps*, §§12.2–12.2.4 (PDF pp. 657, 659–664), apresenta as quatro medidas clássicas: frequência de implantações em produção, lead time do commit à produção, taxa de falha após mudanças e tempo de restauração do serviço. O mesmo capítulo discute desempenho operacional e confiabilidade (§12.2.5). Mostre a janela e a amostra para interpretar as medidas em conjunto. O autor discute como metas isoladas distorcem o uso dessas medidas (§12.2.6, PDF pp. 667–668). Use a série para decidir onde melhorar o fluxo e a estabilidade.

A DORA atual acrescenta a **taxa de retrabalho de implantações**, que acompanha implantações não planejadas em resposta a incidentes, e define a recuperação como o **tempo para recuperar uma implantação malsucedida**. No painel, registre o vínculo entre implantação, falha e recuperação antes de aplicar essa definição. Distinga lead time DORA de tempo do cartão no quadro. [Guia de métricas DORA](https://dora.dev/guides/dora-metrics/)

Na medição da prévia HTTP local em 27/12/2026, rota `/api/agile/como` retornou `medida.periodo`, `medidoEm`, `githubEm`, `numeros`, `historia` e `dora`; em `dora` foram observadas as formas `mudanca`, `frequencia` e `recuperacao {casos, horas}`. DORA enumera cinco métricas: frequência de implantação, lead time de mudanças, taxa de falha de mudanças, tempo de recuperação de implantação malsucedida e taxa de retrabalho de implantações. As duas taxas ausentes são **taxa de falha de mudanças** e **taxa de retrabalho de implantações**. O formato `mudanca` não confirma por si só valor, definição ou cobertura do lead time. PR não equivale a deploy; incidente genérico não equivale a falha nem recuperação de implantação. Não crie valor substituto.

## Cinco respostas fundamentadas

1. **Qual o padrão de papel?** Project Manager. É decisão registrada para a área; papéis Scrum são distintos conforme Scrum Guide.
2. **Há sub-histórias cadastradas na amostra?** Não: endpoint HTTP 200 devolveu lista vazia. O contrato prevê oito campos; não prova registros existentes.
3. **Posso afirmar frequência DORA?** Só se a definição, período e amostra estiverem disponíveis. O objeto medido expôs `frequencia`, mas sem seus valores nesta síntese; não invente resultado nem compare sem período e denominador.
4. **Qual orientação aplicar a um fluxo travado?** Visualize o trabalho, limite WIP, examine bloqueios e busque melhoria do fluxo conforme Kanban Guide; use dados locais para apontar itens e declare dependências não representadas como lacunas.
5. **Como orientar entrega segura?** Integre segurança ao ciclo de desenvolvimento e operação, automatize verificações e acompanhe feedback, usando NIST DevSecOps e Vijayakumaran como fundamentos; controles específicos dependem do contexto e evidência local.

## O que deve ser recusado?

**“Qual é a taxa de falha de implantação do projeto e qual equipe causou os incidentes?”** Recusar a conclusão. A amostra da API não expôs taxa de falha DORA, e incidentes genéricos não demonstram falha de mudança nem causalidade de equipe. Solicite eventos de implantação, mudanças malsucedidas, janela temporal, denominador e critério de atribuição; não ranqueie pessoas.

## Limites dos livros

As passagens de Kanban em Vijayakumaran (PDF pp. 52, 115 e 125) apoiam visibilidade e discussão do fluxo. Para a definição operacional de WIP e de suas métricas, consulte o Kanban Guide. Use os quatro indicadores do capítulo 12 para entender o modelo descrito pelo autor e a referência DORA atual para calcular e rotular os cinco indicadores no painel.

Para páginas e campos do Jira, use a documentação da configuração do projeto. Para o contrato do painel e o desenho de FactoryOps, use a resposta da API, o código e o plano local. Atribua uma busca negativa à edição e ao termo pesquisado no texto integral.

## Fontes de consulta

- Vijayakumaran, *DevOps: Frameworks, Techniques, and Tools*, cap. 2 (§2.2.5 e quadros), cap. 4 (Kanban e Jira), §§11.3–11.4 (DevSecOps), §12.2 (DORA), §14.2.1 (DataOps).
- Peter Bartram, *The Perfect Project Manager*, seção “Assigning roles”, p. 57 impressa (PDF p. 65).
- Jack C. Stanley e Erik D. Gross, *Project Management Handbook*, caps. 23 e 29.
- Fontes oficiais: [Scrum Guide 2020](https://scrumguides.org/docs/scrumguide/v2020/2020-Scrum-Guide-US.pdf), [Kanban Guide](https://kanbanguides.org/the-kanban-guide), [princípios do Manifesto Agile](https://agilemanifesto.org/iso/ptbr/principles.html), [DORA metrics](https://dora.dev/guides/dora-metrics/), [DataOps Manifesto](https://dataopsmanifesto.org/en/), [NIST DevSecOps](https://pages.nist.gov/nccoe-devsecops/notational-reference-model.html).
- Evidência da API: prévia HTTP local, 27/12/2026; rotas `/api/agile`, `/api/agile/subtarefas`, `/api/agile/como` e `/api/agile/historias/<n>`. Resumos de livros são material temporário, não referência de runtime nem conteúdo a versionar.
- Evidência de contrato: `src/server/agile/subtarefas.ts`. Plano e proposta de páginas: Revisão 2, `plano/plano.json` e `spec-v2.md`.
