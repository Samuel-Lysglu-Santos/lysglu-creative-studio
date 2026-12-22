# Engenharia reversa funcional: o que aprendemos e o que vamos construir

**Data de referência:** 21/12/2026

## Método e limites

O estudo inicial do fluxo Anime Studio foi complementado nesta versão por uma comparação funcional entre plataformas de imagem, vídeo, áudio, 3D e execução local, com consulta às documentações públicas oficiais. Isso é uma engenharia reversa de processo e arquitetura observável, não acesso ao código-fonte, pesos dos modelos, prompts internos ou sistemas privados da Higgsfield. Nosso resultado é um desenho independente.

## Fluxo observado

1. **Intake e pitch:** recolher personagens, local, ação e intenção; apresentar pitch e opções de direção.
2. **Project container:** reunir brief, script, assets, cenas, gerações e entregáveis no mesmo projeto.
3. **Script breakdown:** extrair episódios, cenas, personagens, locais e props de um roteiro.
4. **Asset library:** criar um look default por personagem e reutilizar referências; manter variantes sem substituir o original.
5. **Scene direction:** definir áudio, setting, premise, characters, editing, look, shots e dialogue.
6. **Sequence planning:** distinguir timeline final da duração paga; organizar dependências e paralelizar apenas cenas independentes.
7. **Preflight and quote:** conferir modelo, entradas, parâmetros e custo antes de renderizar.
8. **Approval gate:** aguardar aprovação explícita do plano e do total.
9. **Generation and job tracking:** enviar, registrar IDs, acompanhar o mesmo job e evitar duplicatas.
10. **Finishing:** verificar footage real, continuidade, ações, áudio, runtime, cortes e entrega.

## O que adotamos

| Padrão observado | Decisão própria do LYSGLU Studio |
|---|---|
| Um projeto por obra | Projeto como fonte única de verdade, com histórico versionado |
| Brief + Script | Brief estratégico separado do roteiro e dos metadados de produção |
| Script breakdown | Manifesto JSON validável e extração de ativos/cenas assistida por agentes |
| Assets por personagem/local/objeto | Bíblia de ativos com IDs, default, variantes e estado de cena |
| AI Director | Diretor principal que delega análises delimitadas |
| Shot plan | Timecodes, propósito da câmera, causa/ação/reação e quadro final |
| Quote antes de Generate | Gate independente de cotação, aprovação, submissão e QA |
| Batch de cenas prontas | DAG de dependências; cenas independentes podem ser produzidas em paralelo |
| Finishing review | QA com timestamps e distinção entre plano e observação |
| Assembly plan | Manifesto de montagem com janelas em milissegundos, áudio e legendas |

## O que não copiamos

- Código, interface, identidade visual, nomes comerciais ou instruções privadas da Higgsfield.
- IDs internos como se fossem nossos IDs.
- Suposições de que modelos, preços, parâmetros, limites e créditos serão sempre iguais.
- A dependência de um único provedor ou modelo.

## Lacunas e decisões de produto

- **Consistência de personagens:** guardar imagens aprovadas e estados por cena; comparar antes de renderizar.
- **Continuidade:** modelar entry/exit/handoff para cada fato que atravessa cenas.
- **Gastos:** usar quote real do adapter e bloquear submits sem approval explícita.
- **Falhas:** idempotência e reconciliação antes de retry.
- **Audio:** organizar por stems e cues, sem pressupor que o áudio nativo do modelo será suficiente.
- **Vendor lock-in:** camada Adapter para qualquer provedor de imagem, vídeo, voz, música ou edição.
- **Observabilidade:** ledger imutável de quote, aprovação, job, status, custo e arquivo final.

## Fontes públicas

- Higgsfield, *How to Use Higgsfield Anime Studio*: https://higgsfield.ai/creator-hub/help-center/tools/how-do-i-use-anime-studio
- Higgsfield, *Meet Higgsfield Anime Studio*, publicado em 19/12/2026: https://higgsfield.ai/blog/meet-higgsfield-anime-studio
- OpenAI, *Customization*: https://learn.chatgpt.com/docs/customization/overview
- OpenAI, *Subagents*: https://learn.chatgpt.com/docs/agent-configuration/subagents

As referências oficiais descrevem projetos com brief/script/assets/generations, personagens e lugares reutilizáveis, controles de cena e a separação entre skills, instruções persistentes, MCP e subagentes. Os números de preço nos perfis locais são referências datadas e devem ser substituídos por cotações ao vivo.