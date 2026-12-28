# Regras e marcação do desenho aprovado
### C. As regras

1. **O que mostrar:** Tudo; Comentários (`tipo: "comentario"`); Histórico (os outros); "Só os seus (n)", que é `autor.tipo === "dono"` em comentário e some com zero. Escolher um dos três desliga "Só os seus". Trocar qualquer filtro volta a 20.
2. **Ordem:** a do servidor é do mais antigo para o mais novo. A tela começa invertida. Dentro de um grupo aberto vale a mesma ordem.
3. **Grupo:** vizinhos do mesmo `tipo` e do mesmo autor, cada um a até 300.000 ms do anterior, nunca do dono. `edicao`, menos a de título; `ligacao`; `comentario` sem pergunta, e só com 3 ou mais. `criada` e `situacao` nunca. Durante a busca não há grupo.
4. **Limite:** 20 linhas (um grupo conta como uma). "Mostrar mais 20 de N" soma 20; no fim, "Mostrar mais 3 de N". O que chega ao vivo soma ao limite. Ao mostrar mais, o foco vai para o primeiro item novo (`tabIndex={-1}`).
5. **Texto longo:** nasce com a classe `cortado`. Depois de montado, se `scrollHeight - clientHeight <= 44`, a classe sai e não há botão. Um link escondido pelo corte que recebe foco abre o texto (`focus` com o alto do link abaixo do fim da caixa).
6. **Busca:** sem acento e sem maiúscula, no que se lê: texto, pergunta, opção, recado, título e nome de quem escreveu. Marca todas as ocorrências com `<mark>`, sem corte.
7. **Anexo:** linha que casa com `/^@\/\S*\/agent-session-attachments\/[^\/\s]+\/(\S+)$/` sai do texto e vira "arquivo, no Orca" embaixo. O caminho do computador nunca aparece.
8. **Link:** `/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+)\)|(https?:\/\/[^\s<>"“”]*[^\s<>"“”.,;:!?)\]])/g`, com `target="_blank" rel="noopener noreferrer"`. Dentro de código não há link. Nada usa `dangerouslySetInnerHTML`.
9. **Tabela e parágrafo:** os blocos saem de `blocos` e `pedacos`, de `src/lib/tarefa.ts`. As linhas `| a | b |` usam as funções de `Spec.tsx`; as células também têm link.
10. **Espera você:** só com `estado === "needs_you"`. A pergunta é a do último comentário com pergunta sem `escolhida`; sem ele, `pergunta.gist`; sem os dois, só a segunda linha. Com `estado === "waiting"` e `espera`, "O que está esperando" com `espera.text`.
11. **Detalhes:** a partir de 900 px ficam sempre abertos e o `summary` não recebe foco. Abaixo disso nascem fechados. `Factory` sai sem a palavra "Factory " no começo do nome. "Pontos": `medido` com `etapas.xs + etapas.s` partes e `etapas.minutos`; `estimado` com `porque`.
12. **Hora:** `dataCurta` na linha, `dateTime` na dica, dentro de `<time dateTime>`.

### D. A marcação

O código do ensaio está em `ensaio-monta.txt`, nesta pasta,, função `monta`. A estrutura:

- `div.agile.conversa` (a classe `agile` traz as cores e os botões; importe `agile.css` antes de `conversa.css`) com `div.conversa-coluna` e `details.conversa-detalhes`.
- `div.conversa-espera[data-situacao=esperando]`: `Sinal` de 16 px e o texto.
- `section.conversa-cartao[aria-label=Conversa]`: `div.conversa-cab`, `ol.conversa-fio`, `button.conversa-mais`.
- `div.conversa-cab`: `span.agile-medida[role=group]` com três botões `aria-pressed`; `button.conversa-seus[aria-pressed]`; `span.agile-busca` com o ícone e `input[type=search]`; `button.conversa-ordem` com `aria-label`, `title`, o ícone e um `span`.
- Comentário: `li.conversa-fala[data-dono]` com `span.conversa-rosto[aria-hidden]` (iniciais; as do dono saem de `AUTOR`) e uma `div`: `div.conversa-quem` (`b` nome, `i` "bot" ou "sistema", `time`), `p.conversa-resposta`, `div.texto-item`, `button.conversa-tudo[aria-expanded]`, `div.conversa-pergunta` (`p` e `ul > li[data-escolhida]`), `p.conversa-imagens`.
- Fato: `li.conversa-fato` com `span.conversa-no` (o `Sinal` da situação nova, ou o ícone de lápis, elo ou pull request, de 14 px) e uma `div`: a frase, com os nomes em `b`, o `time` e `p.conversa-nota` com o recado.
- Grupo: `li.conversa-fato` com `button.conversa-tudo[aria-expanded]`; aberto, os itens vêm logo depois, cada um na sua `li`.
- Detalhes: `summary` "Detalhes" e até três `dl`: chave, pontos, épico, factory e responsável; as datas; os pull requests.
- A aba: `button[role=tab]#aba-conversa` com "Conversa" e `span.aba-numero`. O nome acessível diz "Conversa, 26 comentários".

