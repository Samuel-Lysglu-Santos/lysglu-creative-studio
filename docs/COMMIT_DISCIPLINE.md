# Git e disciplina de commits

## Branches

- `main`: sempre buildável e protegida por CI/revisão.
- `feat/<assunto-curto>`: uma funcionalidade focada.
- `fix/<assunto-curto>`: uma correção reproduzível.
- `test/<assunto-curto>`: testes e harness.
- `docs/<assunto-curto>`: documentação.

## Mensagens

Usar Conventional Commits:

- `feat: add sequence runner orchestration`
- `fix: prevent duplicate provider submission`
- `test: add client-review simulation scenario`
- `docs: update production roadmap`
- `refactor: extract canonical scene service`
- `chore: update CI dependencies`

## Ciclo

1. Abrir issue ou registrar finding de simulação.
2. Criar branch a partir de `main`.
3. Implementar uma mudança pequena com teste de regressão.
4. Rodar testes e build afetados.
5. Rodar personas impactadas e anexar evidência.
6. Atualizar changelog, roadmap e verification.
7. Abrir PR; não fazer force-push em `main`.
8. Fazer merge após CI verde e revisão humana.

## O que nunca entra no Git

`.env`, tokens, API keys, bancos locais, `node_modules`, `dist`, caches, logs, arquivos pessoais, mídia privada, screenshots com dados de conta e exports que contenham segredo.