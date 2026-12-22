# Consolidação de arquitetura

## Decisão canônica

A arquitetura de produção principal é a linha `LYSGLU-STUDIO-PRO` 0.3.0: React/TypeScript, FastAPI, PostgreSQL/Alembic, Celery/Redis, MinIO/S3 e MCP. Ela fornece a fronteira de autenticação, ownership, orçamento, aprovação, execução assíncrona e armazenamento persistente.

A linha `LYSGLU-ANIME-STUDIO-BUILD` 3.3.0 fica preservada em `reference/v3.3.0-local-domain-runtime`. Ela contém capacidades criativas mais avançadas e 34 testes aprovados no snapshot original: Canon Manifest, Shot Graph, Prompt Pack, Sequence Planner, Model Router, seis superfícies de adapters e MCP local. Porém, usa Node.js + SQLite e não é a fonte de dados de produção desta arquitetura.

## Regra de não duplicação

- Não executar os dois backends como se compartilhassem dados.
- Não gravar o mesmo projeto em SQLite e PostgreSQL.
- Não expor os adapters da referência como conectados à API FastAPI.
- Portar regras de domínio com contratos e testes equivalentes; não copiar o runtime inteiro para o caminho principal.
- Quando a migração de uma capacidade for aceita, remover ou marcar a implementação de referência como histórica, sem perder o histórico versionado.

## Mapa de integração

| Capacidade 3.3.0 | Estado na referência | Destino canônico | Gate de integração |
|---|---|---|---|
| Canon Manifest | Implementado/testado localmente | `projects`, `scenes`, `characters`, `assets` + revision/fingerprint | migrations, ownership e round-trip API |
| Shot Graph | Implementado/testado localmente | scene shots, keyframes, camera moves | contrato temporal, validação e persistência |
| Prompt Pack | Implementado/testado localmente | serviço de compilação de prompt | teste de regressão e proveniência |
| Model Router | Implementado com adapters de pedido | provider capability registry | capabilities oficiais, sem falsa disponibilidade |
| Sequence Planner | Planeja e expõe handoffs | plano persistido + job graph | dependências, aprovação, idempotência |
| Sequence Runner | Não implementado na 3.3.0 | Celery workflow coordinator | handoff real, reconciliação e teste de falhas |
| QA multimodal | Estrutural/metadados, não visual completo | pipeline de análise de assets | evidência/timecode e aprovação humana |
| Providers Runway, Kling, Seedance, Veo, Higgsfield, Luma | Contratos/mock tests, geração live não verificada | adapters FastAPI independentes | auth, submit, polling, falhas, arquivo e live test |

## Runtime atual canônico

```text
React + TypeScript
        │ JWT + API
        ▼
FastAPI ─ PostgreSQL/Alembic
   │
   ├─ auth / tenancy / quote / human approval / audit
   ├─ provider adapters (Runway Dev Kling 4.5 inicial)
   └─ Redis + Celery worker ─ provider API ─ MinIO/S3

Codex/Claude ─ stdio MCP ─ FastAPI (scoped agent PAT)
```

## Referência local

A referência `v3.3.0-local-domain-runtime` é útil para estudar e migrar lógica criativa. Execute os seus testes somente para verificar regressões dessa implementação isolada. Não usar o SQLite legado em ambientes públicos, não incluir banco local, `node_modules`, `.env` ou mídia privada no repositório.

## Próximas decisões técnicas

1. Escolher schemas SQL canônicos para Character Bible e Shot Graph.
2. Decidir versionamento imutável de cenas e manifestos.
3. Modelar um DAG de jobs com `depends_on`, input asset IDs e output asset IDs.
4. Implementar Sequence Runner em Celery, com estado `submission_unknown` e reconciliação.
5. Criar contratos de QA com findings ligados a `asset_id`, `frame_time`, requisito e versão do cânone.