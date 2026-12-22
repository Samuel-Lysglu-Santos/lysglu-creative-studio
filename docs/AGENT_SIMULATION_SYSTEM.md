# Sistema de agentes simuladores e subagentes

## Objetivo

Usar agentes para testar o estúdio a partir de diferentes responsabilidades reais, encontrar fricções e transformar evidências em melhorias pequenas e verificáveis. O trabalho não é encenar elogios nem inventar analytics: é tentar concluir tarefas e relatar onde o fluxo falha.

## Equipe

### Orquestração
- `studio-simulation-lead`: monta a rodada, delega cenários, impede sobreposição destrutiva e consolida evidências.
- `defect-triage`: deduplica achados, classifica severidade, identifica dono técnico e cria critérios de aceite.

### Personas de uso
- `persona-first-time-creator`: primeiro contato e primeiro projeto.
- `persona-anime-showrunner`: bíblia, cenas, cânone e continuidade.
- `persona-motion-designer`: briefing comercial, direção de movimento e modelo.
- `persona-post-production-editor`: fila, mídia, versões, revisão e entrega.
- `persona-studio-producer`: provedores, custos, approvals, auditoria e falhas.
- `persona-client-reviewer`: prévia, comentários, versões e aprovação de cliente.
- `persona-technical-operator`: operação, queue, storage, logs e reconciliação.

### Agentes especialistas existentes

A equipe de implementação continua separada dos simuladores: `fullstack-dev`, `ux-ui-designer`, `backend-api-engineer`, `database-engineer`, `provider-integration-engineer`, `qa-security-engineer`, `product-researcher`, `interaction-designer`, `visual-system-designer` e `accessibility-qa`. Os agentes simuladores observam; os agentes de implementação corrigem.

## Loop de melhoria

```text
Build/branch candidata
  → testes automatizados
  → simulações por persona (read-only)
  → relatório com evidências
  → defect triage e prioridade
  → implementação em branch de correção
  → testes automatizados + QA especializado
  → repetir cenários afetados
  → revisão do responsável do produto
  → merge/commit
```

## Como executar no Codex

1. Inicie os serviços locais de acordo com `README.md`, usando `.env` local e dados sintéticos.
2. Execute `python scripts/validate_agent_simulations.py` e `pytest -q`.
3. Peça ao `studio-simulation-lead` para executar `SCN-001` a `SCN-007`.
4. O lead deve acionar um subagente por persona e rodar cenários que compartilham estado em sequência. Cenários isolados podem ser paralelizados.
5. O lead apresenta um relatório preenchido a partir de `qa/agent-simulations/templates/report.md`; o responsável do produto salva em `qa/agent-simulations/reports/` após revisar as evidências.
6. `defect-triage` deduplica os achados e indica os próximos 3–5 itens.
7. A equipe de engenharia recebe tarefas pequenas em branches separadas e deve implementar critérios de aceite.
8. Rode novamente apenas os cenários afetados e, antes do release, a suíte completa.

## Prompt de rodada

```text
Use studio-simulation-lead para executar a suíte completa SCN-001..SCN-007 no build atual.
Spawn um subagente por persona. Use somente ambiente local/staging, contas e arquivos sintéticos e providers mock/dry-run.
Não submeta geração paga, não aprove custos e não altere código durante a rodada.
Registre evidências e separe bug confirmado, limitação conhecida e hipótese.
Ao final, acione defect-triage e entregue os 5 próximos itens priorizados com critérios de aceite.
```

## Critérios de avaliação

As dimensões e escalas estão em `qa/agent-simulations/rubric.json`. Cada finding precisa de cenário, persona, severidade, passos, esperado, observado, evidência, impacto e critério testável. Não usar nota média para esconder um P0/P1.

## Limites honestos

Esses arquivos definem agentes para serem executados por um host compatível com Codex/Claude Code. A existência dos arquivos não significa que os subagentes já rodaram nem que o sistema está sendo monitorado continuamente. Para cada rodada, é necessário iniciar o host e executar os cenários. A simulação não substitui teste com pessoas reais nem testes de carga, segurança ou acessibilidade especializados.