# Relatório de verificação — LYSGLU Creative Studio 0.4.0

Data da verificação: 22/12/2026.

## Resultado do CI remoto

**GitHub Actions — CI, execução #4 — concluída com sucesso**  
Commit: `c531e3d669c700ab6b34983ba45d46ec3839394d`  
Execução: https://github.com/Samuel-Lysglu-Santos/lysglu-creative-studio/actions/runs/51195594661

| Job | Resultado | Evidência |
|---|---|---|
| `main-web-build` | **Passou** | `npm install` e `npm run build` concluídos; Vite gerou o bundle de produção |
| `domain-reference-regression` | **Passou** | `npm ci`, **34 testes aprovados**, 0 falhas e `npm run build` concluído |
| `backend-and-simulation-tests` | **Passou** | Instalação editável do pacote, **19 testes aprovados**, `compileall` e validação das personas concluídos |

A execução #4 confirmou os três jobs como `success`.

## Correções realizadas

- Corrigida a tipagem estrita no frontend (`id` e callback de `setPrompt`) e removida uma propriedade não utilizada.
- Configurada a descoberta explícita de pacotes Python em `services/api`, corrigindo `pip install -e ".[dev]"`.
- Restaurados no repositório os módulos originais que faltavam no runtime 3.3.0: `server/studio-core.mjs`, `server/director-engine.mjs`, `server/providers.mjs` e `server/index.mjs`.
- Reexecutado o CI completo depois das correções.

## Verificações locais adicionais

| Verificação | Resultado |
|---|---|
| `python -m pip install -e . --no-deps --no-build-isolation` | Passou |
| `pytest -q` | **19 passed** |
| `python -m compileall -q services tests scripts` | Passou |
| `python scripts/validate_agent_simulations.py` | Passou: 7 personas e 7 cenários |
| `node --check reference/v3.3.0-local-domain-runtime/server/studio-core.mjs` | Passou |

## O que ainda não foi validado

- **Docker Compose integrado:** PostgreSQL, Redis, MinIO, API, worker e beat ainda precisam de teste conjunto em um host com Docker disponível.
- **Fluxo completo no navegador:** o build do frontend passou, mas o fluxo de cadastro, criação, upload, cotação, aprovação, submissão, polling e download ainda precisa de um teste E2E em ambiente implantado.
- **Geração real de vídeo:** não foi submetida. É necessária uma credencial válida, acesso ao modelo e saldo/entitlement no provedor. O CI usa testes sem geração paga.
- **Execução exploratória das personas com navegador real:** os sete perfis e cenários estão configurados e validados estruturalmente; não foram executados como sessões autônomas de usuário no browser.
- **Preparação para produção pública:** rate limits, gestão robusta de segredos, backups, observabilidade, HTTPS, quotas e revisão de segurança operacional ainda precisam ser concluídos conforme o roadmap.

## Status honesto

**O código-fonte agora passa pelos builds e testes automatizados do CI.** Isso valida compilação do frontend, runtime de referência e testes unitários/contratuais do backend. Ainda não equivale a um deploy de produção nem comprova uma geração de vídeo real ponta a ponta.