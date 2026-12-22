# LYSGLU Creative Studio 0.4.0 — pacote para revisão

**Data:** 22/12/2026  
**Repositório:** https://github.com/Samuel-Lysglu-Santos/lysglu-creative-studio  
**Branch:** `main`  
**Commit de reparo funcional do CI:** `c531e3d669c700ab6b34983ba45d46ec3839394d`

## O que está incluído

- **Frontend:** aplicação React + TypeScript + Vite em `apps/web`.
- **API:** serviço FastAPI em `services/api`, com autenticação, projetos, cenas, provedores, orçamentos, jobs, ativos e acesso MCP.
- **Infraestrutura declarada:** `docker-compose.yml` com PostgreSQL, Redis, MinIO, API, worker, beat e frontend.
- **Integração inicial de vídeo:** adaptador Runway Dev/Kling 4.5, com cotação, aprovação humana e fila assíncrona. Requer uma chave própria e acesso ao modelo no provedor.
- **Camada criativa de referência:** `reference/v3.3.0-local-domain-runtime`, com cânone, Shot Graph, Sequence Planner, roteamento de modelos e contratos de continuidade. Essa referência permanece isolada da API principal; sua migração completa ainda é roadmap.
- **Agentes e skills:** definições para Codex/Claude, sete personas simuladas, sete cenários e validadores em `.agents/`, `.codex/`, `.claude/` e `qa/`.
- **Documentação:** arquitetura, contratos de provedores, roadmap, segurança, processo de build e relatório de verificação.

## Resultado dos testes

O workflow GitHub Actions #4 passou nos três jobs:

- Frontend principal: `npm install` e `npm run build` aprovados.
- Runtime criativo 3.3.0: 34 testes Node aprovados, 0 falhas, e build Vite aprovado.
- Backend e simulações: instalação Python aprovada, 19 testes aprovados, compilação sintática e validação das sete personas/sete cenários aprovadas.

Relatório completo: [`docs/VERIFICATION.md`](VERIFICATION.md).  
Execução do CI: https://github.com/Samuel-Lysglu-Santos/lysglu-creative-studio/actions/runs/51195594661

## Limites que ainda precisam ser testados

Esta versão já passa pelos builds e testes automatizados, mas **não deve ser apresentada como uma plataforma de produção pronta** até que sejam concluídos:

1. Teste integrado do Docker Compose com PostgreSQL, Redis, MinIO, API e workers.
2. Teste E2E do navegador cobrindo cadastro, projeto, cena, upload, cotação, aprovação, fila e download.
3. Teste de geração real de vídeo com credencial, modelo liberado e limite de gasto aprovado.
4. Execução das personas em sessões reais do navegador, com contas sintéticas e provedores mockados.
5. Requisitos de segurança e operação listados no roadmap.

## Como iniciar localmente

1. Instale Docker Desktop/Engine com Compose, Python 3.11+ e Node.js 22+.
2. Copie `.env.example` para `.env` e gere segredos novos para `APP_FERNET_KEY`, `APP_SECRET_KEY`, PostgreSQL e S3. Não reutilize valores de exemplo.
3. Execute `docker compose config --quiet` e `docker compose up --build -d`.
4. Verifique `docker compose ps` e `docker compose logs -f api worker web`.
5. Abra `http://localhost:3000`; a documentação da API fica em `http://localhost:8000/api/docs`.
6. Cadastre uma conta, crie um projeto e uma cena. Antes de qualquer geração, configure uma chave própria e confira a cotação. Cada geração paga exige aprovação explícita.

## Teaser institucional

O teaser MP4 entregue separadamente é uma composição motion-design criada localmente, com movimentos de câmera em stills, transições e trilha sintética original. A interface é uma prévia visual. **O teaser não é uma geração do motor de vídeo do LYSGLU nem comprova o fluxo real com provedores.**