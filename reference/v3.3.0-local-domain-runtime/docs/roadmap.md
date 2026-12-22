# Roadmap de produto e critérios de aceite

## Concluído nesta base

- [x] Consolidar a raiz de projeto enviada e eliminar a cópia divergente do pacote final.
- [x] Manter React, API Node, SQLite e MCP compartilhando o mesmo domínio.
- [x] Canon Manifest versionado, IDs `@`, invariantes e fingerprint.
- [x] Shot Graph, Keyframe Rail, câmera e handoffs tipados.
- [x] Prompt Pack por plano.
- [x] Model Router por capacidade, runtime e limitações conhecidas.
- [x] Upload com validação binária, direitos e referência assinada.
- [x] Separar criar/enfileirar de submeter externamente.
- [x] Bloquear retry cego após resultado de rede desconhecido.
- [x] Adaptadores de pedido para seis superfícies de API.
- [x] Contrato Kling 3.0 Omni corrigido para endpoint e conteúdo tipado.
- [x] MCP com 14 ferramentas de planejamento, consulta, QA, roteamento e export.
- [x] 29 testes locais de domínio, HTTP, MCP e request compilation.

## P0: confiabilidade e sequência

- [ ] Implementar Sequence Runner como grafo de tarefas dependentes.
- [ ] Exigir cotação + aprovação para cada segmento pago ou para pacote completo com teto e limite explícitos.
- [ ] Esperar o segmento N concluir, baixar e analisar o último frame, e anexá-lo como first frame do segmento N+1.
- [ ] Persistir o estado de continuidade entre segmentos (posição, pose, olhar, props, câmera, som).
- [ ] Implementar cancelamento sem duplicar cobranças.
- [ ] Teste de falha entre segmentos, expiração de URL e retry idempotente.

**Critério de aceite:** uma cena de 45s em modelo com limite de 15s deve gerar três jobs dependentes, nunca três jobs independentes. Cada job herda a saída aprovada do anterior. Se o segmento falhar, os seguintes ficam pausados.

## P1: geração real e arquivo

- [ ] Configurar e validar uma conta por provedor, em ambiente separado.
- [ ] Testar credencial, cotação, POST, polling, falha, webhook e timeout real.
- [ ] Baixar resultado antes de expirar, validar codec/duração/resolução e guardar checksum.
- [ ] Salvar metadados de uso e identificadores externos sem incluir segredos.
- [ ] Mostrar claramente o status live de cada provedor.

**Critério de aceite:** pelo menos uma geração de teste real por provedor habilitado, registrada por task ID e arquivada localmente. Nenhuma geração simulada conta como teste live.

## P2: QA visual para anime

- [ ] Extrair frames em pontos relevantes de cada shot.
- [ ] Comparar personagem com a folha de modelo aprovada.
- [ ] Detectar drift de cabelo, rosto, roupa, proporção e acessórios.
- [ ] Verificar cenário, landmarks, props, eixo e continuidade de movimento.
- [ ] Revisar sincronia de áudio, diálogo, boca e eventos sonoros.
- [ ] Gerar relatório explicável, com frames/evidência e severidade.
- [ ] Exigir aprovação humana do resultado final.

**Critério de aceite:** cada finding precisa apontar frame, requisito do cânone e severidade. O QA nunca aprova automaticamente um resultado.

## P3: módulos criativos proprietários

- [ ] Canon Identity Vault com múltiplos looks, roupas, expressões e estado emocional.
- [ ] Camera Grammar e motion curve editor.
- [ ] Multi-shot storyboard com blocking espacial e eixo de câmera.
- [ ] Audio Director e dicionário de vozes/personagens.
- [ ] Timeline de montagem e transições.
- [ ] Biblioteca de estilos licenciados e presets originais.
- [ ] Export de pacote de episódio e manifesto de ativos.

## P4: produção em equipe e escala

- [ ] Migração SQLite → PostgreSQL quando existir necessidade de concorrência multiusuário.
- [ ] Fila externa com workers e controle de concorrência.
- [ ] Object storage S3/MinIO.
- [ ] Autenticação multiusuário, papéis, workspace e auditoria.
- [ ] Observabilidade, métricas, backups e recuperação.
- [ ] Pipeline CI com migrações e deploy staging/production.

## Ordem de engenharia

Não adicionar mais provedores antes de corrigir continuidade e sequência. O gargalo de um estúdio de anime não é a quantidade de modelos no menu; é fazer personagens, câmera e história permanecerem consistentes ao atravessar várias gerações.

## Delivered in 3.3.0
- Sequence Planner exposed in UI, HTTP API and MCP.
- Narrative beat boundaries are preserved; incompatible duration models are blocked.

## Still P0
- Sequence Runner: sequential provider jobs with verified previous final-frame handoff, idempotency, per-segment status reconciliation, and an approval checkpoint before each subsequent paid segment.