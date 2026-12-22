# LYSGLU Studio — Simulações de agentes

Este pacote define sete perfis de usuário e sete jornadas para testar o estúdio enquanto ele evolui. As simulações são executadas por subagentes do Codex/Claude no ambiente local ou staging, usando contas, arquivos e provedores de teste.

## Regras

- Não usar credenciais reais em testes automatizados.
- Não enviar geração externa paga. Usar mocks, dry-run ou providers não conectados.
- Não misturar observação com hipótese. Todo finding exige passos e evidência.
- Não aprovar gastos, administrar tokens ou publicar mídia por meio de persona/agente.
- Testar uma persona por vez quando compartilhar o mesmo workspace.

## Perfis

- `first_time_creator`: onboarding e primeiro projeto.
- `anime_showrunner`: cânone, shots, continuidade e sequências.
- `motion_designer`: campanhas, direção de câmera e roteamento.
- `post_production_editor`: fila, biblioteca, revisão e entrega.
- `studio_producer`: orçamento, provedores e aprovação humana.
- `client_reviewer`: prévia, feedback e aprovação de versão.
- `technical_operator`: falhas, idempotência, storage e logs.

## Executar

```bash
python scripts/validate_agent_simulations.py
pytest -q
```

Para uma rodada exploratória com Codex, inicie pelo `studio-simulation-lead`, delegue cada cenário ao subagente de persona correspondente e termine com `defect-triage`. O lead não altera código nessa rodada. A correção é feita depois pelos agentes técnicos em branch separada.

Cada rodada deve ser registrada pelo responsável do produto em `qa/agent-simulations/reports/YYYY-MM-DD-<build>.md`, preenchendo `templates/report.md` com a saída do lead e as evidências revisadas. Não considerar uma jornada aprovada apenas porque o agente conseguiu encontrar um caminho alternativo.