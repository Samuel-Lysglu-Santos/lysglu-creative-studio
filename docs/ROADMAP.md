# LYSGLU Creative Studio — Roadmap de execução

**Versão-base consolidada:** 0.4.0 (proposta desta consolidação)  
**Data:** 22/12/2026  
**Direção:** anime como vertical inicial; arquitetura preparada para motion design, publicidade e produção audiovisual multimodal.

## Estratégia

O produto será uma workstation de produção, não apenas um catálogo de modelos. O núcleo próprio é direção criativa, memória/cânone, planejamento, orquestração, controle de custos, continuidade, revisão e entrega. Modelos externos são provedores de inferência e continuam sujeitos às próprias APIs, preços e licenças.

## Fase 0 — Consolidação e baseline

**Estado: executada nesta consolidação; requer validação local do pacote final.**

- [x] Selecionar FastAPI 0.3.0 como backend canônico.
- [x] Preservar o runtime de domínio 3.3.0 como referência de capacidades, sem manter dois backends de produção.
- [x] Preservar blueprints e pesquisa 0.2.0 em `reference/`.
- [x] Inventariar lacunas, responsabilidades e critérios de aceite.
- [x] Criar equipe de simulação e cenários reproduzíveis.
- [x] Criar validador do pacote de simulação e CI inicial.

## Fase 1 — Fundação confiável

**Estado: parcialmente implementada na 0.3.0.**

Já existe: React/TypeScript conectado à API, FastAPI, autenticação, tenancy, PostgreSQL/Alembic, fila Celery/Redis, MinIO/S3, MCP, quote/approval/submit e adapter Runway Dev/Kling 4.5.

Próximas entregas:
- [ ] Executar integração Docker real com PostgreSQL, Redis e MinIO.
- [ ] Testar dois tenants ponta a ponta e validar ownership em todos os recursos.
- [ ] Adicionar rate limiting, verificação/recuperação de e-mail e quotas de gasto.
- [ ] Adicionar KMS/secret manager, MFA, alertas e política de retenção.
- [ ] Validar uma geração real controlada, somente após credencial, permissão e aprovação explícitas.
- [ ] Criar restore drill e documentação de incidentes.

**Gate:** nenhuma exposição pública com segredos de desenvolvimento, sem rate/usage controls e sem backup/restore verificados.

## Fase 2 — Experiência de produção

**Estado: interface funcional básica existente; experiência de workstation ainda incompleta.**

- [ ] Consolidar o design system original do LYSGLU, responsivo e acessível.
- [ ] Tornar a navegação um fluxo claro: Project → Develop → Direct → Produce → Review → Deliver.
- [ ] Integrar Storyboard/Shot Graph ao workspace, sem depender de uma segunda aplicação.
- [ ] Adicionar painel de cena, referências, versões e preview.
- [ ] Adicionar uma timeline inicial de montagem com estados reais; não simular edição que não existe.
- [ ] Melhorar onboarding, empty states, erros, feedback e ajuda contextual.
- [ ] Suportar upload seguro e revisão de assets com proveniência.

**Gate:** um criador iniciante conclui uma tarefa-chave sem ajuda; um diretor consegue revisar cena e shot plan; teclado e viewport mobile passam em QA.

## Fase 3 — Inteligência e continuidade

**Estado: parte da lógica existe na referência 3.3.0; integração no backend canônico pendente.**

- [ ] Portar Canon Manifest / Identity Vault para entidades e API canônicas.
- [ ] Portar Shot Graph, keyframes, câmera e Prompt Pack.
- [ ] Portar Model Router por capabilities, duração, áudio, referências e limites.
- [ ] Integrar Sequence Planner à API, persistindo plano e dependências.
- [ ] Implementar Sequence Runner real: jobs sequenciais, handoff validado, idempotência e aprovação por segmento/pacote.
- [ ] Criar `Continuity Supervisor` que compare requisitos aprovados e evidências reais.
- [ ] Fazer os agentes produzirem propostas versionadas, não alterações silenciosas no cânone.

**Gate:** uma sequência longa é dividida respeitando beats e limites; cada segmento aguarda saída, validação e aprovação antes do seguinte; sem retry pago cego.

## Fase 4 — Diferenciação: Motion Engine e QA multimodal

**Estado: planejada.**

- [ ] Criar representação temporal de pose, câmera, trajetória, contato e estado de objetos.
- [ ] Analisar frames amostrados para drift de personagem, roupa, proporção, cenário e props.
- [ ] Validar movimento: continuidade de posição, aceleração aproximada, clipping, contato e estabilidade.
- [ ] Gerar relatório explicável com timecode, requisito, evidência, severidade e sugestão.
- [ ] Adicionar revisão de áudio, sincronização e mix básica.
- [ ] Criar ferramentas de finalização e export com preservação do original.

**Gate:** QA identifica defeitos com evidência reproduzível; nunca aprova o arquivo final sem aprovação humana. Detecção probabilística deve ser apresentada como sinal, não verdade absoluta.

## Fase 5 — Escala e produção colaborativa

**Estado: planejada.**

- [ ] Colaboração por workspace, funções, permissões e histórico.
- [ ] Portal seguro de cliente para preview, comentários e aprovação de versão.
- [ ] Observabilidade, métricas, alertas, SLOs e gestão de filas.
- [ ] CI/CD, staging/production, deploy repetível e migrações seguras.
- [ ] Backup/restore automatizados, retenção e storage lifecycle.
- [ ] Catálogo de provedores incrementado somente após adapters e ciclos de polling/erro/arquivo verificados.

**Gate:** operações críticas rastreáveis; isolamento entre tenants; orçamento e permissões explícitos; recuperação testada.

## Ordem de prioridade recomendada

1. Fazer a consolidação funcionar em ambiente local limpo.
2. Rodar simulações de usuário e registrar evidências.
3. Corrigir P0/P1 de segurança, integridade e bloqueios.
4. Portar o domínio criativo 3.3.0 para a arquitetura FastAPI, uma capacidade por vez.
5. Só depois ampliar provedores e módulos de motion.

## Política de release

Um recurso só muda para `implemented` quando está conectado à experiência real, persistido quando necessário, autorizado, coberto por testes e demonstrado no ambiente de integração. Usar `planned`, `reference-only`, `mocked`, `blocked` e `live-verified` corretamente.