# LYSGLU Anime Studio v3.3.0

**Uma workstation original de direção e produção de anime**, orientada por cânone, câmera, continuidade, geração multimodelo e aprovação humana.

Este projeto não tenta clonar a interface nem o código de Higgsfield, Runway, Kling, Seedance, Veo ou Luma. Ele estuda padrões públicos e contratos oficiais e transforma esses aprendizados em módulos próprios de produção para anime.

## O que já existe no código

- Frontend React 19 + TypeScript + Vite.
- Backend Node.js 22 com API HTTP.
- Banco local SQLite (`node:sqlite`) e auditoria.
- Canon Manifest: personagens, figurinos, locais e props com IDs `@`, invariantes e fingerprint.
- Shot Graph: timeline, câmera, keyframes e handoffs de continuidade a 24fps.
- Prompt Pack: compilação de prompts por plano com cânone e câmera.
- Sequence Planner: segmentos por limites narrativos, compatibilidade do modelo, frames de handoff e dependência de aprovação.
- Model Router: compatibilidade de duração, áudio, referências, keyframes, edição e extensão.
- Provider Center: estado honesto das credenciais e da política de submit.
- Upload com validação binária, vínculo de referência, confirmação de direitos e URLs assinadas.
- Produção local de storyboard SVG, sempre declarada como storyboard, nunca como vídeo de IA.
- MCP stdio com 14 ferramentas para leitura, planejamento, validação, QA, roteamento e exportação.
- Adaptadores de request para Runway/Kling 4.5, BytePlus Seedance 2.6, Google Cloud Veo 3.1, Higgsfield Genjutsu, Kling 4.5 Preview e Kling 3.0 Omni, e Luma Ray 3.2.

## Stack real

| Camada | Tecnologia |
|---|---|
| Interface | React 19, TypeScript, Vite |
| API | Node.js 22 HTTP |
| Persistência | SQLite nativo do Node |
| Uploads | Storage local + URLs temporárias assinadas |
| MCP | JSON-RPC stdio |
| Testes | `node:test` |

Esta versão **não** usa PostgreSQL, Redis, Celery, MinIO nem FastAPI. Esses podem entrar numa fase de escala, mas não fazem parte da implementação entregue aqui.

## Requisitos

- Node.js `>=22.12.0`
- npm compatível
- VS Code recomendado
- Conta e credencial do provedor para qualquer geração externa

## Instalar no Windows / PowerShell

O caminho guiado está em `TESTAR-LOCAL.md`. Com Node.js 22.12 ou superior, abra o PowerShell na raiz do projeto e execute:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\scripts\start-local.ps1
```

O script cria `.env` a partir de `.env.example`, instala dependências quando necessário, executa os testes, compila o frontend e inicia o servidor. Abra `http://127.0.0.1:4173`.

Também pode executar manualmente:

```powershell
Copy-Item .env.example .env
npm ci
npm test
npm run build
npm run serve
```

Para desenvolvimento com hot reload, use dois terminais:

```powershell
# Terminal 1: API e storage local
npm run serve

# Terminal 2: frontend Vite
npm run dev
```

Vite serve em `http://localhost:5173` e faz proxy de `/api` para a API local.

## Configurar credenciais

As chaves devem permanecer no `.env` privado ou em um secret manager. Nunca coloque uma chave em código do frontend, prompt, log, MCP output ou Git.

Variáveis principais:

- `RUNWAYML_API_SECRET`
- `ARK_API_KEY` e `ARK_VIDEO_MODEL`
- `GOOGLE_ACCESS_TOKEN`, `GOOGLE_CLOUD_PROJECT`, `GOOGLE_CLOUD_LOCATION` e `GOOGLE_CLOUD_OUTPUT_URI`
- `HIGGSFIELD_KEY_ID` e `HIGGSFIELD_KEY_SECRET`
- `KLING_API_KEY` e `KLING_API_BASE_URL`
- `LUMA_AGENTS_API_KEY`

Para manter tudo bloqueado enquanto configura, deixe `STUDIO_ALLOW_EXTERNAL=0`. Só ative `STUDIO_ALLOW_EXTERNAL=1` no ambiente privado depois de testar credenciais, política, referência e direitos. Mesmo então, envio externo exige aprovação e confirmação explícita na UI/API do dono.

Veo 3.1 usa a superfície Google Cloud / Vertex AI com projeto, região e destino GCS; uma Gemini API key não substitui essas configurações neste adapter.

Uploads destinados a APIs externas precisam de `STUDIO_PUBLIC_URL` HTTPS acessível pelo fornecedor e `STUDIO_MEDIA_SIGNING_SECRET`. O servidor gera URLs assinadas e com validade; não publique o servidor inteiro sem proxy e controle de acesso.

## MCP no Codex e Claude Code

O repositório contém `.mcp.json` e `.codex/config.toml`. Ambos iniciam `node mcp/server.mjs` na raiz do projeto.

No terminal:

```powershell
npm run mcp
```

MCP fornece 14 ferramentas:
- estado, cena e export;
- compilar brief;
- QA estrutural;
- plano de direção;
- validação de cânone;
- Shot Graph;
- Prompt Pack;
- Sequence Planner com dependência de frames aprovados;
- roteamento de modelos;
- Provider Center;
- enfileirar storyboard local.

As ferramentas MCP não aprovam gastos, não confirmam direitos, não alteram credenciais e não submetem trabalhos pagos.

## API local

`GET /api/health`  
`GET /api/state`  
`GET /api/providers`  
`GET /api/scenes/:id`  
`GET /api/export/:id`

`POST /api/qa`  
`POST /api/approval`  
`POST /api/brief`  
`POST /api/director-plan`  
`POST /api/director/sequence-plan` com `{ "scene_id": "scene-001", "model_id": "runway-kling-4-5" }`  
`POST /api/references`  
`POST /api/jobs`  
`POST /api/jobs/:id/submit`  
`POST /api/jobs/:id/poll`  
`POST /api/webhooks/:provider`

## Gates de produção

1. Planejar e compilar.
2. Validar cânone, referências e direitos.
3. Passar QA estrutural.
4. Aprovar a cena como dono.
5. Configurar provedor e confirmar parâmetros.
6. Confirmar o envio pago explicitamente.
7. Acompanhar o task ID.
8. Guardar e revisar o resultado como candidato.
9. Aprovar a versão final manualmente.

Quando a conexão falha depois de um POST pago, o job vira `submission_unknown`. Não fazemos retry automático para não duplicar gastos.

## Limitações conhecidas nesta versão

- A sequência automática de múltiplos segmentos ainda está bloqueada. O compilador mostra os segmentos, mas o submit recusa a cena multi-segmento enquanto não existir o executor que transfere o último frame aprovado ao próximo take.
- O arquivo de saída dos provedores não é arquivado automaticamente em todos os adapters; a etapa de download e armazenamento próprio continua no roadmap.
- QA atual é estrutural e de metadados; não é ainda um sistema multimodal treinado para classificar drift visual em vídeos reais.
- Element IDs remotos Kling e Soul IDs proprietários não são criados nem exportados.
- Nenhuma API externa foi validada com geração real nesta versão. Adapter tests usam transporte simulado.

## Verificação

```powershell
npm test
npm run build
```

Consulte:
- `docs/reverse-engineering-study.md`
- `docs/provider-matrix.md`
- `docs/architecture.md`
- `docs/model-routing.md`
- `docs/roadmap.md`

## Princípio do estúdio

**O cânone manda. O diretor decide. O modelo executa. O QA verifica. Samuel aprova.**