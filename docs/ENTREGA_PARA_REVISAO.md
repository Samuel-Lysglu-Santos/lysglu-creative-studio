# LYSGLU Creative Studio 0.4.0 — pacote para revisão

**Data:** 22/12/2026  
**Objetivo:** apresentar a arquitetura, o código-fonte e o estágio de validação do estúdio.

## O que está incluído

- **Frontend:** aplicação React + TypeScript + Vite em `apps/web`.
- **API:** serviço FastAPI em `services/api`, com autenticação, projetos, cenas, provedores, orçamentos, jobs, ativos e acesso MCP.
- **Infraestrutura declarada:** `docker-compose.yml` com PostgreSQL, Redis, MinIO, API, worker, beat e frontend.
- **Integração de vídeo inicial:** adaptador Runway Dev/Kling 4.5 com fluxo de cotação, aprovação humana e fila assíncrona. É necessário cadastrar uma chave própria e ter entitlement no provedor.
- **Camada criativa de referência:** `reference/v3.3.0-local-domain-runtime`, com regras de cânone, Shot Graph, Sequence Planner e contratos de continuidade; ainda não está integralmente portada para a API principal.
- **Agentes:** definições para Codex/Claude, perfis de simulação de usuários e validadores em `agents/`, `.codex/`, `.claude/`, `.agents/` e `qa/`.
- **Documentação:** arquitetura, contratos de provedores, roadmap, disciplina de commits, segurança e processo de build em `docs/`.

## Resultado dos testes executados

- Python: 19 testes aprovados.
- Runtime criativo de referência: 34 testes Node aprovados.
- Compilação sintática Python e validação dos sete perfis/sete cenários de simulação: aprovadas.
- Teaser institucional: MP4 de 14,21 segundos, 1920×1080, 24 fps, com áudio AAC estéreo.

## Limites que devem ser apresentados com transparência

Este pacote é uma base de software em desenvolvimento, não uma instalação de produção hospedada e aprovada ponta a ponta. Nesta sessão não foi possível:

1. iniciar Docker Compose, porque Docker não está instalado no ambiente de validação;
2. concluir o build do frontend, porque o acesso ao registry npm falhou por DNS/rede;
3. completar o smoke test da API, porque `celery` não estava instalado no runner, embora conste nos manifestos de dependência;
4. gerar vídeo pelo provedor: a conta conectada não possuía modelos liberados no Runway e o Higgsfield estava sem créditos;
5. publicar em repositório GitHub: a integração disponível permite operar repositórios existentes, mas não criar um repositório novo.

Consulte `VERIFICATION.md` para a matriz detalhada de evidências.

## Como testar em uma máquina de desenvolvimento

1. Instalar Docker Desktop/Engine com Compose, Python compatível e Node.js LTS.
2. Clonar/baixar o projeto e copiar `.env.example` para `.env`.
3. Gerar valores novos para `APP_FERNET_KEY`, `APP_SECRET_KEY`, senha PostgreSQL e segredo S3. Não reutilizar valores de exemplo.
4. Executar `docker compose config --quiet` e depois `docker compose up --build -d`.
5. Verificar `docker compose ps` e `docker compose logs -f api worker web`.
6. Abrir `http://localhost:3000`, criar conta, projeto e cena; conferir `/api/health` e `/api/docs`.
7. Antes de geração paga, inserir uma chave de provedor própria e validar a cotação. Aprovar explicitamente cada geração.

## Status de entrega

**Código-fonte consolidado e testes de domínio aprovados; frontend, backend integrado e geração real aguardam validação em ambiente com dependências e credenciais.** Não apresentar como “produção pronta” até concluir os testes de ponta a ponta e os itens de segurança do roadmap.

## Repositório público

O repositório `https://github.com/Samuel-Lysglu-Santos/lysglu-creative-studio` existe, está público e foi verificado vazio em 22/12/2026. O primeiro push ainda precisa ser executado em um computador com Git e acesso ao GitHub. O pacote inclui `docs/GITHUB_PUBLISH.md` com os comandos e o Git bundle acompanha a entrega por arquivo separado.

## Teaser institucional entregue separadamente

O MP4 de apresentação é uma composição motion-design criada localmente, com movimentos de câmera em stills, transições e trilha sintética original. A tela do produto está identificada como interface de referência/prévia visual. **O teaser não é uma geração do motor de vídeo do LYSGLU nem uma prova de que o fluxo de geração por provedor está operacional.**