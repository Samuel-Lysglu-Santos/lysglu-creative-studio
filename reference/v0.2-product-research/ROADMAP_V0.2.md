# Roadmap de construção

## Fase 0.2: Fundação de produto

- [x] Pesquisar padrões funcionais de plataformas de imagem, vídeo, áudio e 3D.
- [x] Definir visão, taxonomia de capacidades e arquitetura desacoplada.
- [ ] Congelar identidade visual e design system do Studio.
- [ ] Reestruturar a console em React + Vite + TypeScript.
- [ ] Criar navegação real: Projects, Create, Assets, Storyboard, Timeline, Model Hub e Settings.

## Fase 0.3: Núcleo funcional sem cobrança

- [ ] FastAPI e PostgreSQL.
- [ ] CRUD de projetos, cenas, assets e versões.
- [ ] Biblioteca de personagens/locais/props.
- [ ] Model Registry com schema e validação de capabilities.
- [ ] Workflow graph e execução simulada.
- [ ] Ledger append-only, idempotência e trilha de auditoria.

## Fase 0.4: Primeiro motor auto-hospedado

- [ ] Comparar LTX-2.5 e Wan 2.2 em GPU cloud/lab com benchmarks controlados.
- [ ] Conferir licença da variante exata e direitos para o uso pretendido.
- [ ] Integrar o runtime escolhido atrás do adapter LYSGLU.
- [ ] Medir VRAM, velocidade, estabilidade, qualidade de personagem e custo por segundo.
- [ ] Testar fine-tuning/LoRA apenas depois de obter dataset autorizado.

## Fase 0.5: Studios multimodais

- [ ] Image Studio com referências, variações, inpaint e outpaint.
- [ ] Video Studio com text/image-to-video, keyframes e multi-shot.
- [ ] Audio Studio com TTS, diálogo, música, stems e SFX.
- [ ] Media Worker com FFmpeg para proxies, montagem e exportação.
- [ ] QA automático inicial com extração de frames, comparação visual e análise de áudio.

## Fase 0.6: Adapters externos opcionais

- [ ] Implementar adapter somente quando API oficial, termos e disponibilidade estiverem confirmados.
- [ ] Começar com APIs com documentação estável e requisitos compatíveis com o MVP.
- [ ] Não integrar funcionalidades que existam apenas na interface web do fornecedor sem API autorizada.
- [ ] Testes de contrato e de falha para cada adapter.

## Fase 1.0: Produção assistida de ponta a ponta

- [ ] Workflow de episódio com dependências e render paralelo.
- [ ] Timeline, edição, mix e master.
- [ ] QA de continuidade e relatório de revisão.
- [ ] Export de master, versões verticais, stems e pacote de projeto.
- [ ] Observabilidade, backups, políticas de retenção e segurança.

## Definição de pronto

A versão 1.0 estará pronta quando uma equipe conseguir desenvolver, aprovar, produzir, revisar e exportar um episódio curto no LYSGLU Studio com histórico completo e sem depender da interface web de um único fornecedor.