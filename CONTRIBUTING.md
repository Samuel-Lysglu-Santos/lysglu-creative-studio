# Contribuindo

1. Leia `AGENTS.md`, `docs/ROADMAP.md` e `docs/ARCHITECTURE_CONSOLIDATION.md`.
2. Abra uma issue ou use um finding reproduzível da rodada de simulação.
3. Crie uma branch `feat/`, `fix/`, `test/` ou `docs/` para uma mudança focada.
4. Adicione testes para o caminho de sucesso e falha relevante.
5. Execute `pytest -q`, `python scripts/validate_agent_simulations.py` e os builds/testes do módulo alterado.
6. Rode as personas impactadas quando a mudança tocar o fluxo do usuário.
7. Atualize changelog, roadmap e verification quando alterar o estado de uma capacidade.
8. Abra um PR usando o template; merge somente com CI verde e revisão humana.

Não inclua segredos, dados pessoais, mídia privada, bancos locais, dependências instaladas ou build output.