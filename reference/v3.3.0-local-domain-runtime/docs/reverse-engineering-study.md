# Estudo de engenharia reversa limpa: LYSGLU Anime Studio

**Data de revisão:** 21 de dezembro de 2026  
**Método:** comportamento público, documentação oficial, catálogos de modelos e schemas acessíveis.  
**Limite:** não tentamos acessar código privado, endpoints não documentados, credenciais de terceiros, assets protegidos ou mecanismos internos. Não copiamos código, interface, identidade visual ou material proprietário. Criamos contratos e UX originais a partir das capacidades publicadas.

## 1. O que estamos realmente estudando

Não basta comparar a qualidade de um clipe. Para um estúdio de anime, o que importa é o ciclo completo:

1. criar e travar a identidade do personagem;
2. definir cenário, figurino, props e estado narrativo;
3. planejar ações, enquadramentos, câmera e ritmo;
4. escolher o gerador que suporta a intenção;
5. validar entradas, duração, proporção, áudio e direitos;
6. gerar, acompanhar, revisar e arquivar;
7. comparar o resultado com a bíblia e a continuidade;
8. aprovar ou devolver para correção.

Nossa tese: os modelos de geração são motores substituíveis. O produto proprietário é o sistema que sabe o que deve permanecer consistente, qual modelo é adequado, como dividir a produção e como julgar o resultado.

## 2. Descobertas por plataforma

### Higgsfield

**Padrões públicos observados**
- Elements armazena personagens, locais, roupas e props como referências reutilizáveis chamadas por `@` em prompts.
- Soul ID treina uma identidade de uma pessoa a partir de um conjunto de imagens; essa identidade é reutilizada em partes do ecossistema, mas não é exportável como um arquivo autônomo.
- Genjutsu transfere movimento de um vídeo de referência para imagens de sujeitos.
- A API direta documentada é assíncrona e exige credenciais específicas; o status pode vir em URL própria da solicitação.

**O que aprendemos**
- Identidade não deve ser reescrita como texto a cada plano.
- Personagem, figurino, local e prop são ativos diferentes. Um personagem pode trocar de roupa sem mudar a identidade.
- Motion transfer deve ser um modo específico, não uma opção genérica de image-to-video.

**Nossa versão original**
- Canon Identity Vault: ativos tipados, versões, folha de modelo, figurino, expressão, props, locais, invariantes e direitos.
- `@` local e independente do provedor. O compilador transforma cada menção em referências suportadas pela API escolhida.
- Motion Bridge: contrato explícito `subject_images + motion_video`, com validação de duração e número de sujeitos.
- Soul embeddings não serão tratados como exportáveis nem copiados.

Fontes: [Higgsfield Elements changelog](https://higgsfield.ai/creator-hub/changelog/2026-02), [Soul ID help](https://higgsfield.ai/creator-hub/help-center/ai-models/how-do-i-create-and-use-a-soul-id-character), [Higgsfield API docs](https://docs.higgsfield.ai/docs).

### Runway

**Padrões públicos observados**
- API de desenvolvedor com operações assíncronas e modelos próprios e de parceiros.
- Kling 4.5 no hub: take de 3 a 45 segundos, áudio nativo sempre ligado, texto→vídeo e imagem→vídeo, preview 480p e final 1080p.
- O contrato do Kling 4.5 no hub usa dimensões de saída em `ratio`; não recebe um campo de resolução genérico.
- O modelo dessa rota não é video-to-video. Outras operações do Runway, como edição de vídeo e upscale, são endpoints distintos.

**O que aprendemos**
- O usuário deve escolher intenção criativa; o sistema traduz para o schema exato do modelo.
- Uma tarefa de geração, edição e upscale não deve ser o mesmo tipo de job.
- Links temporários do provedor precisam ser arquivados antes de expirar.

**Nossa versão original**
- Provider Adapter Layer com contratos isolados por modelo.
- Model Router baseado em capacidades e restrições, não apenas na lista de nomes.
- Task Ledger: estados submetido, processando, desconhecido, falho, candidato e arquivado.
- Arquivamento e verificação de integridade são etapas separadas da geração.

Fontes: [Runway Dev Models](https://docs.dev.runwayml.com/guides/models/), [Runway API](https://docs.dev.runwayml.com/api/).

### Seedance 2.6 / BytePlus ModelArk

**Padrões públicos observados**
- Recebe imagens, vídeos e áudios como referências multimodais.
- Distingue text-to-video, first/last frame, reference-to-video, edição e extensão.
- Em edição de vídeo, `ratio` precisa ser `adaptive` e `duration` precisa ser `-1`.
- First/last frame também exige `adaptive`; os papéis de entrada mudam o significado da tarefa.
- A geração comum aceita 4 a 30 segundos, até 30 imagens, 10 vídeos e 10 áudios na superfície documentada.

**O que aprendemos**
- Os arquivos precisam de papéis semânticos. Uma imagem de identidade não é o mesmo que um quadro inicial.
- Uma API multimodal não significa que todas as combinações de referência sejam válidas.
- Edição e extensão não devem ser inferidas apenas da presença de um vídeo; precisam de intenção explícita.

**Nossa versão original**
- Asset Role Registry: `character_reference`, `style_reference`, `first_frame`, `last_frame`, `motion_reference`, `audio_reference` e `source_video`.
- Modo de tarefa explícito e validado antes da cotação.
- Audio Director com diálogo aprovado, idioma, emoção, ambiência, música e efeitos separados.

Fonte: [BytePlus ModelArk Seedance 2.6](https://docs.byteplus.com/en/docs/modelark/seedance-2-6).

### Google Veo 3.1

**Padrões públicos observados**
- Geração de vídeo a partir de texto, imagem e first/last frame.
- Geração de som nativa.
- Referências de imagem por asset; a modalidade com imagens de referência tem duração fixa de 8 segundos.
- Duração de 4, 6 ou 8 segundos, 24 fps, proporções 16:9 e 9:16; a documentação de Google Cloud lista disponibilidade em `us-central1`.
- A integração Vertex requer projeto, localização, armazenamento GCS e credenciais Google Cloud.

**O que aprendemos**
- O resultado precisa ser concebido como um segmento com parâmetros fixos; não devemos alongar silenciosamente um take incompatível.
- Saída e arquivos de referência têm requisitos de armazenamento e região.
- Áudio nativo exige campos e controles próprios.

**Nossa versão original**
- Segment planner com contratos de entrada e saída explícitos.
- Render Bridge para GCS, com credenciais e região configuradas fora do frontend.
- Audio Intent Sheet para especificar fala, ambiente, música, silêncio e eventos sonoros sem conflitar com os prompts visuais.

Fonte: [Google Cloud Veo 3.1](https://docs.cloud.google.com/gemini/platform/models/veo/3-1-generate), [Veo reference images](https://docs.cloud.google.com/gemini/platform/models/video/generate-videos-from-references).

### Kling 4.5 Preview e Kling 3.0 Omni

**Padrões públicos observados**
- Kling 4.5 Preview suporta takes de 3 a 45 segundos, 480p draft e 1080p, texto→vídeo e imagem→vídeo, first/last frame e áudio nativo.
- O API do Kling 4.5 tem rotas separadas para text-to-video, image-to-video e draft-to-video.
- Kling 3.0 Omni usa uma coleção `contents` tipada para prompt, first/last frame, referências de imagem, vídeos e Elements.
- Kling 3.0 Omni permite até seis shots no prompt multi-shot; cada duração é pelo menos 1 segundo, a soma deve ser exatamente a duração total e cada texto de shot tem limite de 512 caracteres.
- `feature_video` fornece referência de movimento/câmera. Nessa rota multi-shot, áudio nativo não é suportado e deve estar desligado.

**O que aprendemos**
- O Kling 4.5 é forte para takes longos com áudio nativo, mas não substitui um fluxo de múltiplas referências.
- O Kling 3.0 Omni é melhor para composição por shots e referências, mas tem um teto curto por tarefa.
- O formato de prompt por shot é um contrato estrutural, não apenas texto livre.

**Nossa versão original**
- Shot Composer com duração exata por plano.
- Camera Grammar com lente, movimento, eixo, foco, velocidade e transição.
- Segment Handoff: frame de saída e estado físico/espacial do personagem viram contrato de entrada do segmento seguinte.
- O adaptador Kling 3.0 Omni gera `contents` tipados e valida shots antes de enviar.
- A sequência inteira de múltiplos segmentos ainda não é submetida automaticamente; esse recurso permanece bloqueado até que o orquestrador com handoff de frames exista.

Fontes: [Kling 4.5 API](https://kling.ai/document-api/api/video/4-5-preview), [Kling 4.5 release notes](https://kling.ai/release-note/release-notes/Kling_4_5_Preview), [Kling 3.0 Omni API](https://kling.ai/document-api/apiReference/model/OmniVideo).

### Luma Ray 3.2

**Padrões públicos observados**
- Geração de texto para vídeo e imagem para vídeo.
- Start/end frame independentes para takes de 5 segundos; anchors first/last não são suportados com duração de 10 segundos.
- Multi-keyframe aceita 1 a 64 frames-guia, com uma posição por frame na grade de `duração × 24 fps`.
- A lista de keyframes e a lista de índices precisam ter o mesmo tamanho; os índices precisam ser únicos e dentro do intervalo.
- O fluxo de extensão usa uma geração anterior como frame de partida ou chegada.

**O que aprendemos**
- Keyframes com posição temporal produzem mais controle que um simples par inicial/final.
- Um frame final deve ser um compromisso de composição e continuidade, não apenas uma referência opcional.
- O sistema precisa impedir combinações inválidas entre anchors e keyframes.

**Nossa versão original**
- Keyframe Rail com marcação de frames em timeline.
- Frame Contract: cada plano declara o que deve entrar, sair, permanecer e mudar.
- Transition Check para comparar o frame de saída e o frame de entrada seguinte.

Fonte: [Luma Ray 3.2 Video Generation](https://docs.agents.lumalabs.ai/guides/videos/generation/).

## 3. Conjunto original LYSGLU

| Módulo nosso | O que resolve | Diferencial |
|---|---|---|
| Canon Identity Vault | Personagens, roupas, props, cenários e versões | Cânone bloqueado e independente do provedor |
| Director System | História, plano, ritmo e intenção | Traduz narrativa em instruções de câmera e ação |
| Shot Composer | Shots com tempo e duração exatos | Verifica soma de duração e transições |
| Camera Grammar | Dolly, pan, tilt, orbit, tracking, foco, lente e eixo | Linguagem de câmera estruturada e testável |
| Keyframe Rail | Frames iniciais, finais e intermediários | Grade temporal por modelo |
| Motion Bridge | Transferência e referência de movimento | Separa motion reference de source-video editing |
| Audio Director | Diálogo, fala, música, foley e ambiência | Áudio aprovado separadamente da imagem |
| Model Router | Seleção do modelo compatível | Considera duração, mídia, áudio, resolução e conta |
| Sequence Runner | Divide takes longos e conecta segmentos | Handoff de frame e estado de personagem |
| Continuity QA | Identidade, roupa, props, eixo, posição, ação | Não aprova automaticamente candidatos |
| Rights & Reference Vault | Origem, licença e uso autorizado | Bloqueia arquivo sem direito confirmado |
| Production Ledger | Cotações, aprovações, jobs e auditoria | Evita gasto e submissão duplicada |

## 3.1 Sequence Planner: uma camada nossa de produção

O planejador recebe os beats da cena e o identificador do modelo. Ele compila segmentos sem cortar dentro de um beat narrativo, valida o intervalo de duração do modelo e cria dependências entre segmentos. Cada segmento expõe frame inicial/final, estado de entrada/saída e a exigência de aprovação do frame final antes de liberar o próximo.

Exemplo validado na cena de 45 segundos `O Jardim que Lembra`:
- Kling 4.5: um segmento de 45s, preservando o take contínuo.
- Kling 3.0 Omni: cinco segmentos nas fronteiras atuais dos beats (10, 8, 10, 10 e 7s), cada um dentro do limite da tarefa.
- Seedance 2.6: dois segmentos (28 e 17s), respeitando o teto de 30s.
- Veo 3.1: bloqueado porque um beat de 10s não cabe nas durações de 4/6/8s.
- Luma Ray 3.2: bloqueado porque os beats de 8 e 7s não respeitam as durações de 5/10s sem alterar a narrativa.

O Sequence Planner é um compilador de plano, não o executor. Não submete segmentos e não faz stitching. O Sequence Runner permanece como próximo marco: gerar, obter o último frame real, passar para o próximo segmento, reconciliar estado e pedir nova aprovação quando a continuidade mudar.

## 4. O que não vamos copiar

- Código-fonte, modelos, pesos, datasets, prompts internos, endpoints privados, tokens, layouts, ícones, logotipos, texto proprietário ou assets.
- A identidade treinada e não exportável de uma plataforma.
- Restrições de cobrança, login, plano ou autorização.
- Comportamentos de API que não estejam documentados ou validados.

## 5. Estado do software nesta versão

**Implementado no repositório**
- React + TypeScript + Vite.
- Backend Node.js 22 com API HTTP e SQLite.
- Diretoria de cena, bíblia de cânone, shot graph, prompt pack e roteamento por capacidades.
- Upload local com validação de tipo binário, vínculo ao ativo/cena, direitos e URLs assinadas.
- Adaptadores de requisição para Runway/Kling 4.5, ModelArk Seedance 2.6, Google Cloud Veo 3.1, Higgsfield Genjutsu, Kling direto 4.5/3.0 Omni e Luma Ray 3.2.
- MCP local com 14 ferramentas de leitura, planejamento, QA, roteamento e exportação.
- Geração local de storyboard SVG, declarada como storyboard e nunca como vídeo IA.
- Aprovação humana e separação entre preparar e submeter.

**Ainda não implementado ou validado**
- Orquestração automática de sequência multi-segmento com reaproveitamento do último frame (Sequence Runner).
- Element IDs remotos do Kling e integração de escrita/treino Soul ID.
- Arquivamento automático de todo resultado externo no storage local.
- QA visual multimodal automático (identidade, roupa, pose, cenário e movimento) sobre frames reais.
- Conectores live validados com as credenciais de cada fornecedor.
- Deploy de produção, multiusuário e storage distribuído.

Não há geração externa real comprovada por esta auditoria; os testes de adapters usam transporte simulado.