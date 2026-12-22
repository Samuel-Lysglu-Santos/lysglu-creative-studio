# Arquitetura técnica atual

## Stack real deste repositório

- Frontend: React 19, TypeScript, Vite.
- Backend: Node.js 22 HTTP server.
- Persistência: SQLite usando `node:sqlite`.
- Arquivos: armazenamento local em `storage/media`.
- MCP: servidor stdio em Node, compartilhando os módulos e o SQLite.
- Testes: `node:test` com fixtures e fetch simulado.

**Esta versão não usa PostgreSQL, Redis, Celery ou MinIO.** A adoção desses componentes pode ser uma evolução de escala, mas não está neste código.

## Componentes

```text
React UI
  ├─ Project / Story / Canon
  ├─ Shot Graph / Keyframe / Camera
  ├─ Reference Library / Rights
  ├─ Model Router / Provider Center
  ├─ Production / QA / Export
  └─ Owner Approval
       │
       ▼
Node API + Studio Core
  ├─ SQLite state and audit
  ├─ scene validation and approval
  ├─ upload validation and signed media URLs
  ├─ job state machine and idempotency
  └─ explicit external submission endpoint
       │
       ├─ Director Engine
       │    ├─ Canon Manifest
       │    ├─ Shot Graph
       │    ├─ Prompt Pack
       │    └─ Model Router
       │
       ├─ Provider Adapters
       │    ├─ Runway / Kling 4.5
       │    ├─ BytePlus / Seedance 2.6
       │    ├─ Google Cloud / Veo 3.1
       │    ├─ Higgsfield / Genjutsu
       │    ├─ Kling direct / 4.5 + 3.0 Omni
       │    └─ Luma / Ray 3.2
       │
       └─ MCP stdio
            └─ 13 tools for planning, reading, QA, routing, export
```

## State machine de produção

1. `draft`: cena em edição.
2. `ready_for_qa`: dados estruturais completos.
3. `qa_passed`: checks estruturais passaram.
4. `approved`: dono aprovou a cena.
5. `ready_to_submit`: adapter, credencial e política estão presentes.
6. `submitting`: POST externo em andamento.
7. `submission_unknown`: POST pode ter sido aceito, mas a resposta foi perdida; investigar antes de qualquer retry.
8. `submitted` / `running`: task ID externo e polling.
9. `candidate_ready`: resultado concluído, ainda não é final aprovado.
10. `archived`: mídia copiada para storage próprio e checksum guardado.
11. `approved_final` ou `needs_revision`: decisão humana após QA.

`blocked_*` é uma condição de bloqueio, não um sucesso disfarçado.

## Regras de segurança

- Tokens de agentes não podem aprovar gasto, confirmar direitos, alterar credenciais ou submeter jobs pagos.
- Arquivos enviados são validados por assinatura binária, tamanho e MIME, e ligados a cena e ativo.
- Referências só são entregues a APIs após confirmação de direitos.
- URLs assinadas expiram; não são incluídas em export ou logs.
- O backend usa `STUDIO_PUBLIC_URL` apenas para expor mídia de modo temporário e controlado, não para publicar o servidor inteiro.
- Após timeout ambíguo no POST, marcar `submission_unknown`; não repetir automaticamente.
- Um resultado de provedor é sempre `candidate`, nunca atualiza o cânone sozinho.

## Limitação de sequência

O compilador calcula planos segmentados e contratos por segmento. O submit externo bloqueia cenas que exigiriam múltiplas submissões enquanto o Sequence Runner com transferência do último frame aprovado não estiver implementado. Isso impede que uma cena de 45 segundos seja enviada parcialmente a um modelo que só aceita até 15 ou 30 segundos.

## Sequence Planner

The compiler plans narrative-beat segments against model duration/shot limits. It emits explicit dependencies, first/last frame contracts and owner-approval requirements. It is read-only planning: no provider submission or automated stitching is performed.