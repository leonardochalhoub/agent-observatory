# Fonte: MLflow's Evaluation Framework (Databricks Learning)

Material oficial da Databricks, colado pelo dono em 2026-12-13 como **material de
referência para os agentes**. É a referência do juiz da Factory. Abaixo, primeiro o
material (resumido fielmente, com os links originais), depois a aula "Guideline Judges"
(colada pelo dono no mesmo dia) e, por fim, como a Factory aplica.

## A. MLflow para avaliar agentes

Na fase de desenvolvimento, um **harness de avaliação** roda a aplicação para cada
registro do conjunto de avaliação e passa cada saída pelos juízes LLM e pelas métricas.

Pilha: Tracing (observabilidade), Scorers & Judges (qualidade automática),
`mlflow.genai.evaluate()` (orquestração), Eval Experiments (comparar e acompanhar),
Monitoring (pontuação em produção). Traces são compatíveis com OpenTelemetry
(https://docs.databricks.com/aws/en/mlflow3/genai/tracing/integrations/open-telemetry/).

## B. Arquitetura: três componentes

```
Evaluation Dataset          Scorers (Judges)              Predict Function
inputs, expectations,       built-in, custom,             (opcional)
outputs                     code-based
            \                     |                     /
             mlflow.genai.evaluate(): orquestra e registra no MLflow
                                  |
             EvaluationResult: run_id · metrics (agregadas) · tables (por exemplo)
```

**Evaluation Dataset:** cada registro é um caso de teste.
- `inputs` (obrigatório): entrada passada ao modelo ou app.
- `outputs` (opcional): saída já gerada, para avaliação posterior.
- `expectations` (opcional): saída esperada ou critério de correção (fatos esperados,
  respostas esperadas, diretrizes por linha).
- `source` (opcional): proveniência do registro. `tags` (opcional): metadados.
- Guardados como JSON ou DataFrame, fáceis de versionar.

**Scorers (Judges):**
- *Built-in*: juízes LLM validados (Correctness, Safety, RelevanceToQuery,
  RetrievalGroundedness...), incluindo **Guidelines** e **ExpectationsGuidelines**,
  que dão passa/não passa contra regras em linguagem natural.
- *Custom LLM judges*: critérios próprios; devolvem número, categoria ou booleano.
- *Code-based*: determinísticos (igualdade exata, formato, desempenho).
- *Third-party*: métricas de frameworks abertos.
- Comece pelos built-in; depois, juízes LLM próprios para o domínio e scorers de código
  para a lógica de negócio determinística.

**Predict Function:** gera as saídas: o método do agente, um lambda que adapta as
entradas, ou nenhum (modo "folha de respostas", avaliando saídas prontas).

## C. `mlflow.genai.evaluate()`

Harness estruturado: entra o dado de teste, roda o app, pontua automaticamente. A mesma
lógica de avaliação do desenvolvimento roda em produção.

```python
import mlflow
from mlflow.genai.scorers import Correctness

results = mlflow.genai.evaluate(
    data=eval_dataset,        # EvaluationDataset, DataFrame, list[dict]...
    scorers=[Correctness()],  # built-in e/ou custom
    predict_fn=my_app,        # opcional
    # model_id="m-abc123...", # opcional: liga a um LoggedModel
)
```
Docs: https://docs.databricks.com/aws/en/mlflow3/genai/eval-monitor/concepts/eval-harness/

`predict_fn`, quando usado: recebe as chaves de `inputs` como argumentos nomeados, devolve
dicionário serializável em JSON, é instrumentado com Tracing e emite exatamente um trace
por chamada.

Fluxo: 1. carregar e validar dados → 2. gerar saídas (predict_fn) → 3. criar traces →
4. executar scorers → 5. agregar e registrar métricas.

Resultado: `EvaluationResult` com `run_id`, `metrics` (agregadas), artefatos e `tables`
(por exemplo). Cada execução tem: um trace por entrada, feedback dos scorers em cada trace,
métricas agregadas (média, taxa de aprovação) e metadados da configuração. Por exemplo:
`mlflow.search_traces(run_id=results.run_id, return_type="list")` e
`trace.info.assessments`.
Docs: https://docs.databricks.com/aws/en/mlflow3/genai/eval-monitor/concepts/evaluation-runs/

## D. Tracing

Captura cada passo: chamadas de modelo (prompt, resposta, parâmetros), ferramentas
(entradas e retornos), recuperação (documentos), tempo por operação e hierarquia.
Tipos de span comuns: CHAT_MODEL, AGENT, TOOL, RETRIEVER, CHAIN (há também LLM, EMBEDDING,
GUARDRAIL, PARSER, RERANKER, EVALUATOR, MEMORY, TASK, WORKFLOW, UNKNOWN).
Alguns juízes (ex.: RetrievalSufficiency) exigem traces. Traces mostram se a falha veio da
recuperação, da escolha de ferramenta ou do raciocínio.
Docs: https://docs.databricks.com/aws/en/mlflow3/genai/tracing/span-concepts/

## E. Produção

Agente em produção registra interações → tabelas de inferência → extrair falhas e casos
de borda → aumentar o dataset. O dataset evolui com o uso real.

## F. Guideline Judges (aula "Lecture - Guideline Judges")

Os juízes prontos cobrem critérios comuns; regras do negócio (tom, conformidade, formato,
regras do domínio) se escrevem em linguagem natural, sem mudar código, por quem conhece o
domínio.

| | Globais | Por linha |
|---|---|---|
| Scorer | `Guidelines()` | `ExpectationsGuidelines()` |
| Regras | as mesmas para toda linha | diferentes para cada exemplo |
| Uso | tom, estilo, formato, conformidade | critério específico do cenário |

```python
from mlflow.genai.scorers import Guidelines
import mlflow

tone_guidelines = Guidelines(
    name="professional_tone",
    guidelines=[
        "The response must use professional language",
        "The response must not use slang",
        "The response must address the user respectfully",
    ],
    model="databricks:/catalog.schema.judge-model",
)
results = mlflow.genai.evaluate(data=eval_data, scorers=[tone_guidelines])
```
Por linha: as diretrizes vêm em `expectations` de cada registro do dataset e o scorer é
`ExpectationsGuidelines()`.

Por que usar: acessível a quem conhece o domínio, rápido de iterar (muda a regra, não o
código), interpretável (a regra documenta o esperado), flexível.

Como escrever:
- Chame a entrada de **"the request"** e a saída de **"the response"** (o juiz extrai as duas
  do trace).
- Padrões: "The response must …" (obrigatório), "The response must not …" (proibido),
  "The response may optionally …" (sugerido).
- Específica e concreta; verificável objetivamente; sobre atributos observáveis da resposta;
  o mínimo de ambiguidade; teste a regra em vários exemplos.
Docs: https://docs.databricks.com/aws/en/mlflow3/genai/eval-monitor/concepts/judges/guidelines/

---

## Como a Factory aplica (decisão do dono, 2026-12-13)

O dono: "juízes avaliam contra datasets dourados; é rápido. Os nossos estão demorando."

- **Dataset dourado por folha** (`inputs`, `expectations`, `source`, `tags`), em JSONL
  versionado, escrito antes do código. Dado sempre inventado: nunca fatura, PDF ou registro
  real do dono.
- **Predict function** = a função sob teste (ex.: a conciliação da fatura), chamada para
  cada caso.
- **Scorers de código primeiro**: igualdade exata de valor, data, contagem, sem duplicata.
  Rodam em segundos e bloqueiam sozinhos.
- **Juiz LLM de diretrizes**: passa/não passa sobre as **saídas** e o diff da folha. Não lê
  o repositório nem roda comandos.
  - *Globais* (`Guidelines`): as regras do dono para o projeto, iguais em toda folha, num
    arquivo versionado do repo (ex.: "The response must not create a second entry for a
    statement line that matches an existing entry by value").
  - *Por linha* (`ExpectationsGuidelines`): no campo `expectations` de cada caso dourado
    (ex.: "The response must flag the entry from the 16th as the same purchase with a
    different date").
  - Escrita no padrão da seção F: "the request"/"the response", must/must not/may
    optionally, verificável, sem ambiguidade. Regra que gerou falso bloqueio é reescrita
    e testada em vários casos.
  - Só "must" e "must not" bloqueiam; "may optionally" nunca bloqueia.
- **Execução registrada**: `run_id`, métricas agregadas (taxa de aprovação por scorer) e
  tabela por exemplo, gravadas no medidor (`factory/runs.jsonl` ou arquivo ao lado).
- **Produção alimenta o dataset**: cada erro visto pelo dono vira um caso dourado novo
  (anonimizado) antes da correção.
- Usar a biblioteca MLflow só se rodar local, com os juízes que já temos, sem serviço
  pago novo; senão, a mesma estrutura no `cvg`.
