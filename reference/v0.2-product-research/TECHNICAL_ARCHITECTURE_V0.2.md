# Arquitetura técnica do LYSGLU Creative Studio

**Proposta v0.2 | 21/12/2026**

## 1. Visão de sistema

```text
React Studio UI
  |-- Project / Story / Asset Bible / Storyboard / Timeline / Model Hub
  v
FastAPI Application Layer
  |-- Auth & Workspace
  |-- Project & Asset Service
  |-- Creative Director API
  |-- Model Registry & Capability Router
  |-- Quote / Approval / Job API
  |-- Review & Delivery API
  v
Workflow Orchestrator (durable jobs + event ledger)
  |-- Story & Asset preparation
  |-- Image / Video / Audio / 3D generation
  |-- Editing / Assembly / Finishing
  |-- QA / Export
  v
Execution Adapters
  |-- Self-hosted model workers
  |-- ComfyUI isolated worker (optional, license reviewed)
  |-- Official provider APIs (enabled individually)
  |-- FFmpeg media worker
  v
PostgreSQL + pgvector | Redis/Queue | S3-compatible media storage
```

## 2. Stack recomendada

| Camada | Escolha inicial | Por quê |
|---|---|---|
| Frontend | React + Vite + TypeScript | Ecossistema direto para a console interativa. |
| UI / state | Tailwind + componentes próprios + Zustand + TanStack Query | Tokens e componentes consistentes; cache e estado de interface separados. |
| Graph editor | React Flow | Workflows visuais e nós de pipeline. |
| Backend | Python + FastAPI + Pydantic | Bom encaixe com modelos, processamento de mídia e ferramentas ML. |
| Dados | PostgreSQL + pgvector | Projetos, eventos, metadados, busca vetorial de assets e referências. |
| Jobs | Redis + Celery/Arq no MVP; avaliar Temporal quando o DAG for mais complexo | Execução assíncrona, fila, retries controlados e workers. |
| Media storage | S3-compatible, com MinIO local em desenvolvimento | Arquivos grandes fora do banco e URLs assinadas. |
| Media processing | FFmpeg + bibliotecas de análise de imagem/áudio | Composição, transcodificação, extração de frames, waveform e validação. |
| Model execution | Worker local/cloud + adapters HTTP | Separa o domínio da tecnologia de cada motor. |
| Observability | OpenTelemetry + logs estruturados | Rastrear cenas, jobs, custos, falhas e latência. |

As tecnologias são uma proposta inicial. Devem ser confirmadas contra o ambiente de execução e o orçamento real antes de congelar a infraestrutura.

## 3. Domínio principal

### Entidades

- `Workspace`: proprietário, membros, funções, orçamento e preferências.
- `Project`: obra, objetivo, estilo canônico, brief e configurações.
- `Episode`: arco, duração e ordem de cenas.
- `Scene`: intenção dramática, elenco, local, beats, shots, áudio e continuidade.
- `Asset`: personagem, local, prop, voz, imagem, vídeo ou 3D; inclui origem, versão, licença e aprovação.
- `Model`: identidade interna, provider, versão, modalidades, capabilities, schema, limites e licença.
- `Workflow`: DAG versionado de operações, inputs, outputs e dependências.
- `Quote`: provedor/modelo, parâmetros, hash, custo, validade e premissas.
- `Approval`: escopo, teto de custo, quote ID, usuário e instante.
- `Job`: status, idempotency key, provider task ID, custos, outputs e erros.
- `Review`: observações por timecode, severidade e decisão.
- `Deliverable`: master, proxies, versões verticais, stems, pacote e checksums.

### Regra de separação

`SceneManifest` descreve a intenção criativa. `ExecutionRequest` traduz a intenção para um modelo específico. `ProviderResponse` registra o que o modelo realmente executou. Nunca misturar os três documentos.

## 4. Model Capability Router

O Router seleciona por requisitos e não por nome comercial.

Exemplo de requisito de uma cena:

```json
{
  "operation": "video.generate",
  "input_mode": "image_references",
  "requirements": {
    "min_duration_seconds": 10,
    "aspect_ratio": "16:9",
    "native_audio": true,
    "character_reference": true,
    "multi_shot": false,
    "max_cost": 20
  },
  "preferences": ["identity_consistency", "motion_quality", "low_latency"]
}
```

O Router deve:

1. Consultar o registry e a disponibilidade atual.
2. Eliminar motores que não aceitam os inputs ou restrições exigidos.
3. Verificar status do endpoint, região, plano, versão e licença.
4. Calcular estimativa/cotação quando fornecida pelo adapter.
5. Classificar candidatos por compatibilidade, consistência, qualidade, latência, custo e privacidade.
6. Exibir a explicação da recomendação e alternativas.
7. Fixar o modelo e parâmetros usados na cotação para que a aprovação não seja aplicada a outro request.

A escolha final deve ser reproduzível. Não alterar modelo, resolução, duração ou parâmetros após a aprovação sem nova cotação e nova aprovação.

## 5. Contrato de adapter

Cada adapter declara:

- `provider_id`, `adapter_version`, `auth_method` e regiões;
- `discover_models()` e `get_capabilities(model_id)`;
- `validate_request()`;
- `quote(request)` ou `pricing_mode: unknown/live_quote_required`;
- `submit(request, idempotency_key)`;
- `get_status(provider_job_id)`;
- `cancel(provider_job_id)` quando suportado;
- `fetch_outputs(provider_job_id)`;
- `normalize_error(error)`;
- limites, mídias e papéis de referência aceitos;
- termos de uso/licença e data da última verificação.

O adapter não pode inventar recursos. Se o provider não expuser cotação, o sistema mostrará “preço a confirmar” e bloqueará submissão até a confirmação apropriada.

## 6. Eventos e segurança de produção

Eventos append-only:

`project_created`, `asset_created`, `scene_planned`, `workflow_validated`, `quote_created`, `approval_granted`, `job_submitted`, `job_status_changed`, `job_completed`, `job_failed`, `review_created`, `deliverable_published`.

- Idempotência por operação e versão do request.
- Reconciliação antes de repetir uma chamada com resultado incerto.
- Chaves API somente no backend/secret manager.
- URLs assinadas curtas para arquivos privados.
- Controle de acesso por workspace/projeto.
- Consentimento e proveniência para vozes, imagens de pessoas e material de terceiros.
- Retenção/deleção de mídia configurável.
- Auditoria do uso de assets e modelo.

## 7. Pipeline multimodal

### Imagem

Prompt planner → capability router → generate/edit → inspect → approve → asset library.

### Vídeo

Scene manifest → storyboard/keyframes → reference pack → capability router → generate → extract frames/audio → continuity QA → edit timeline → export.

### Áudio

Dialogue sheet / music brief / SFX cues → voice/music/SFX adapters → stem cleanup → mix → loudness/sync QA → export.

### 3D

Asset brief → text/image-to-3D → texture/material → preview → format validation → asset library.

### Pós-produção

Media ingest → proxy → timeline/EDL → transitions/color/audio/captions → render → verification → deliverables.

## 8. Estratégia de execução dos modelos

Três rotas, claramente identificadas na interface:

1. **LYSGLU Hosted:** nossos workers em infraestrutura GPU que controlamos, inicialmente avaliando pesos abertos e as licenças correspondentes.
2. **External API:** adapters oficiais ativados individualmente e com chaves do próprio usuário ou conta de serviço autorizada.
3. **Local Runtime:** execução na máquina do criador ou servidor local compatível.

O primeiro modelo hospedado deverá ser escolhido por um benchmark prático, não pela fama. Testar pelo menos um modelo de vídeo open-weight, um modelo de imagem e uma rota de áudio, medindo qualidade, coerência temporal, identidade, tempo, VRAM, custo de GPU e dificuldade operacional.

## 9. Estrutura de repositório proposta

```text
apps/
  web/                 # React + Vite + TypeScript
services/
  api/                 # FastAPI e contratos de domínio
  orchestrator/        # filas e workflows
  media-worker/        # FFmpeg, thumbnails, análise de frames/áudio
packages/
  contracts/           # Schemas compartilhados e tipos
  model-registry/      # Capabilities e metadata de modelos
  provider-sdk/        # Interface base para adapters
  ui/                  # Design system e componentes
infra/
  docker/              # ambiente local
  migrations/          # banco de dados
  storage/             # políticas de armazenamento
models/
  manifests/           # referências de deployment, não necessariamente pesos
workflows/
  templates/           # workflows versionados
projects/              # projetos locais de desenvolvimento/teste
```

## 10. Critérios de aceite do primeiro MVP

- Criar projeto e cena, salvar e reabrir sem perder dados.
- Manter uma bíblia de personagem com versões e referências.
- Criar storyboard com shots, timecodes, keyframes e plano de câmera.
- Registrar uma capability e validar uma requisição contra ela.
- Selecionar um adapter de demonstração sem chamar serviços externos.
- Gerar uma cotação simulada claramente identificada como simulada.
- Exigir aprovação para transformar um plano em job.
- Registrar job e saída em um ledger persistente.
- Exportar manifests e arquivos do projeto em formatos abertos.
- Passar testes unitários e de integração do fluxo inteiro sem gastar créditos reais.

A geração de mídia real entra depois que o núcleo passa esses testes e um motor autorizado foi escolhido.