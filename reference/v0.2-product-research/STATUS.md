# Status de implementação — v0.1.0

## Entregue

- [x] Guia persistente do projeto (`AGENTS.md`).
- [x] 8 agentes Codex: Anime Director + 7 especialistas.
- [x] 8 skills de fluxo criativo e produção.
- [x] Estrutura de pastas de projeto e templates de brief, personagem, cena e ledger.
- [x] Schema JSON da cena.
- [x] CLI local de inicialização, validação, estimativa e verificação de sequência.
- [x] Perfil de referência Higgsfield separado de adapter de integração real.
- [x] Exemplo Scene 001 com cotação e aprovação registradas, geração bloqueada e 0 créditos gastos.
- [x] Console web local responsiva com navegação, storyboard, timeline, assets, áudio, produção/QA e exportação JSON.
- [x] Testes automatizados básicos e validação sintática dos arquivos TOML/JSON.

## Ainda não implementado

- [ ] Frontend React + Vite + TypeScript.
- [ ] Backend/API e banco de dados de projetos.
- [ ] Autenticação, colaboração e controle de acesso.
- [ ] Upload e armazenamento versionado de mídia.
- [ ] Provider adapters executáveis para imagem, vídeo, voz, música e edição.
- [ ] Execução de jobs, webhooks, retries idempotentes e sincronização de status.
- [ ] Editor de timeline real e renderizador final.
- [ ] Visual QA assistido por frame sampling e audio analysis integrados na UI.

## Resultado dos testes nesta versão

- 5 testes unitários da CLI: aprovados.
- 8 arquivos TOML de agentes: parseados com sucesso.
- Arquivos JSON do kit: parseados com sucesso.
- JavaScript da console: verificado com `node --check`.
- Cena `scene-001`: validação aprovada.
- Sequência de exemplo: validação aprovada.

## Próximo marco

**v0.2 — Studio Console React/Vite + projeto dinâmico.** Separar domínio, interface, persistência local e adapters. Só depois conectar um provedor real, com sandbox, credenciais em secrets e gates de aprovação.