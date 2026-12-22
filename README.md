# LYSGLU Creative Studio

**Uma workstation própria para direção e produção audiovisual com IA.**

O LYSGLU organiza a jornada completa: ideia, briefing, roteiro, personagens, cenas, câmera, movimento, geração multimodelo, continuidade, revisão e entrega. O diferencial é a camada de direção criativa, memória de projeto, orquestração, controle de custos e QA. Modelos externos são provedores, não tecnologia proprietária do LYSGLU.

> Esta é uma base de produto em evolução. Nem todos os módulos estão integrados ou verificados ao vivo. Consulte `docs/ROADMAP.md` e `docs/VERIFICATION.md` antes de considerar qualquer capacidade pronta para produção.

## Estado consolidado

| Área | Estado |
|---|---|
| React + TypeScript | Workspace conectado à API |
| FastAPI + autenticação/tenancy | Implementado na base 0.3.0 |
| PostgreSQL + Alembic | Schema e migração inicial; precisa de teste Docker integrado |
| Redis + Celery | Fila assíncrona; integração real precisa de validação |
| MinIO/S3 | Persistência de mídia implementada; precisa de teste integrado |
| Runway Dev / Kling 4.5 | Adapter implementado; requer credencial e entitlement |
| Quote → aprovação humana → submit | Gate no backend |
| MCP | Ferramentas para Codex/Claude |
| Canon Manifest / Shot Graph / Prompt Pack / Sequence Planner | Implementados na referência v3.3.0; port para o backend principal pendente |
| Sequence Runner e QA multimodal | Planejados, não implementados |
| Timeline profissional / áudio / portal de cliente | Roadmap |
| Equipe de simulação | 7 personas, 7 cenários, rubric e agentes de triagem |

## Arquitetura canônica

```text
React + TypeScript
      │ JWT / REST
      ▼
FastAPI ─ PostgreSQL / Alembic
  │
  ├── Quotes + aprovação humana + auditoria
  ├── Provider adapters (inicialmente Runway Dev / Kling 4.5)
  └── Redis + Celery ─ provider API ─ MinIO / S3

Codex / Claude ─ MCP stdio ─ FastAPI
```

O runtime Node.js + SQLite da versão 3.3.0 está preservado em `reference/v3.3.0-local-domain-runtime` para migrar suas capacidades criativas com segurança. Ele não compartilha banco nem estado com a API FastAPI.

## Começar localmente

Requisitos: Docker Desktop/Engine com Compose, Python 3.11+, Node.js compatível e npm. Para geração paga, também é necessário um token próprio do provedor e entitlement do modelo. Sem credenciais, é possível testar cadastro, projetos, cenas e fluxo de MCP.

1. Copie `.env.example` para `.env`.
2. Gere segredos novos:

   ```bash
   python -c "from cryptography.fernet import Fernet; print(Fernet.generate_key().decode())"
   python -c "import secrets; print(secrets.token_urlsafe(48))"
   ```

3. Coloque os valores em `APP_FERNET_KEY` e `APP_SECRET_KEY`. Configure também senhas próprias para PostgreSQL e S3.
4. Suba os serviços:

   ```bash
   docker compose up --build -d
   docker compose ps
   ```

5. Abra `http://localhost:3000` e a documentação da API em `http://localhost:8000/api/docs`.
6. Crie sua conta, projeto e cena. Para testar geração, configure a chave do provedor em Settings, solicite cotação e revise todos os parâmetros. A geração somente é enviada após aprovação humana explícita.

## Verificações

```bash
# Python backend + simulações
python -m pip install -e ".[dev]"
pytest -q
python -m compileall -q services tests scripts
python scripts/validate_agent_simulations.py

# Frontend principal
cd apps/web
npm install
npm run build

# Runtime de domínio 3.3.0 (referência isolada)
cd ../../reference/v3.3.0-local-domain-runtime
npm ci
npm test
npm run build
```

## Agentes e subagentes

- Desenvolvimento: `fullstack-dev`, `ux-ui-designer` e especialistas técnicos.
- Simulação: `studio-simulation-lead`, sete personas e `defect-triage`.
- As personas simulam criador iniciante, diretor de anime, motion designer, editor, produtor, cliente e operador técnico.
- As rodadas são read-only, usam dados sintéticos e providers mock/dry-run. Nenhuma persona pode aprovar custos ou realizar geração paga.

Leia `docs/AGENT_SIMULATION_SYSTEM.md` e `qa/agent-simulations/README.md`.

## Roadmap

Veja `docs/ROADMAP.md` para as cinco fases de desenvolvimento, gates de aceite e prioridades. A ordem é: consolidar base, melhorar experiência de produção, integrar inteligência/continuidade, criar Motion Engine/QA multimodal e escalar colaboração/operação.

## Segurança

Nunca coloque chaves em variáveis `VITE_*`, prompts, screenshots, logs ou commits. Nunca publique `.env`, bancos locais, `node_modules`, arquivos privados ou credenciais. Não exponha a aplicação publicamente antes de habilitar rate limits, recuperação de conta, quotas, KMS/secret manager, backups, observabilidade, HTTPS e revisão de segurança.

## Licenças e provedores

O código e os fluxos originais do LYSGLU devem ser separados de modelos, assets e serviços de terceiros. Cada adapter só pode ser habilitado depois de verificar autenticação, limites, polling, falhas, persistência de saída e condições comerciais.


## Licença

A escolha de licença ainda está pendente. Até que o responsável pelo projeto escolha e adicione uma licença, a publicação do código não concede automaticamente direitos de reutilização, redistribuição ou uso comercial.