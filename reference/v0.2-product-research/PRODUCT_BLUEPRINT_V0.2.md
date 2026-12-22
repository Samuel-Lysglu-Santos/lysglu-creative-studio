# LYSGLU Creative Studio

**Blueprint de produto e arquitetura | v0.2 | 21/12/2026**

## 1. O produto que vamos construir

O LYSGLU Creative Studio será uma plataforma própria de criação audiovisual multimodal. A pessoa trabalha em um único espaço para desenvolver uma ideia, personagens, identidade visual, imagens, cenas, vídeo, voz, música, efeitos sonoros, elementos 3D, edição, revisão e exportação.

O Studio não será apenas uma galeria de modelos nem um formulário que encaminha prompts para um fornecedor. Seu núcleo será nosso sistema de direção criativa, memória de projeto, biblioteca de ativos, motor de capacidades, orquestração de workflows, controle de produção e garantia de qualidade.

**Princípio central:** o criador descreve o resultado que deseja; o LYSGLU Director transforma a intenção em um plano de produção, seleciona a técnica ou motor compatível, mantém a continuidade e explica os custos e limites antes da execução.

## 2. O que significa “nosso próprio modelo”

Existem duas entregas diferentes, que não devem ser confundidas:

### A. Nossa plataforma e nosso sistema de inteligência

Isto é o que vamos construir primeiro e controlar integralmente:

- Interface e experiência de criação próprias.
- LYSGLU Director, com nossos prompts de sistema, regras de direção, formatos de cena e memória de projeto.
- Catálogo de capacidades e Model Router independente de marcas.
- Agentes de roteiro, personagem, arte, câmera, movimento, áudio, produção e QA.
- Biblioteca persistente de personagens, locais, objetos, vozes, estilos e cenas.
- Pipeline de geração, edição, pós-produção e exportação.
- Ledger de versões, custos, aprovações, jobs e entregáveis.

### B. Um modelo generativo de mídia criado por nós

Treinar um modelo de vídeo fundamental do zero é um projeto separado, com grande exigência de dados licenciados, pesquisa, GPUs, avaliação e investimento. Não é o primeiro passo recomendado.

A rota pragmática é começar com modelos de pesos abertos que permitam implantação e adaptação segundo suas licenças, desenvolver nossos próprios workflows e controles, e experimentar LoRA/IC-LoRA para identidade visual e comportamento. Isso pode criar uma camada generativa especializada do LYSGLU sem alegar que os pesos de terceiros são nossos.

**Regra de propriedade:** o software, os workflows, a direção, os dados próprios, as avaliações e os ajustes que criarmos podem constituir propriedade do LYSGLU. Pesos de modelos externos continuam sujeitos às licenças dos respectivos autores.

## 3. Escopo funcional do produto

| Área | Responsabilidade | Entrega principal |
|---|---|---|
| Project Studio | Projetos, episódios, versões, pastas, permissões | Fonte única de verdade |
| Creative Director | Brief, conceito, história, roteiro, tom e intenção | Plano criativo aprovado |
| Story & Script | Beats, cenas, diálogos, duração e estrutura | Roteiro e breakdown |
| Character & World Bible | Personagens, expressões, figurinos, locais e props | Ativos reutilizáveis e variantes |
| Visual Studio | Imagem, concept art, styleframes, character sheets e edição | Imagens e referências aprovadas |
| Storyboard & Camera | Enquadramento, lente, composição, movimento e keyframes | Storyboard e plano de câmera |
| Motion Lab | Pose, performance, movimento de personagem, câmera e continuidade | Guia de movimento e clipes controlados |
| Video Studio | Texto para vídeo, imagem para vídeo, referências, multi-shot, extensão | Takes de vídeo |
| Audio Studio | Voz, diálogo, dublagem, música, stems, ambience e SFX | Faixas de áudio separadas |
| 3D Lab | Texto/imagem para 3D, materiais e preparação de assets | Modelos 3D e previews |
| Edit Room | Timeline, cortes, transições, cor, legendas, mix e render | Filme montado |
| Model Hub | Catálogo, capabilities, limites, licenças, custo e disponibilidade | Motor selecionável por tarefa |
| Production Control | Cotações, orçamento, aprovações, fila, logs e versões | Produção rastreável |
| Continuity & QA | Identidade, roupa, props, eixo, estado, flicker, áudio e cortes | Relatório de revisão |
| Delivery | Aspect ratios, codecs, presets e pacotes de projeto | Master e versões derivadas |

## 4. Como a pessoa deverá trabalhar

1. **Create project:** criar um projeto e definir o objetivo, público, formato e direção.
2. **Develop:** transformar a ideia em roteiro, cenas, personagens e mundo.
3. **Build the bible:** gerar e aprovar personagens, locais, objetos, vozes e estilo visual.
4. **Direct:** planejar storyboard, movimentos, câmera, diálogo e som por cena.
5. **Choose capability:** o Director consulta o catálogo e escolhe uma rota compatível com o objetivo, orçamento e referências.
6. **Preview and approve:** exibir parâmetros, limitações, custo e plano de execução. Nenhuma geração paga sem aprovação explícita.
7. **Generate:** executar tarefas independentes em paralelo e tarefas dependentes em sequência.
8. **Review:** avaliar os arquivos reais, não apenas o prompt ou o storyboard.
9. **Edit and finish:** montar, mixar, corrigir cor, interpolar/upscale quando fizer sentido.
10. **Deliver:** exportar o master, cortes para redes, stems e pacote do projeto.

## 5. Diferencial do LYSGLU

- **Direção antes de geração:** o sistema decide o que precisa existir antes de gastar em render.
- **Memória persistente:** personagem aprovado não deve ser reimaginado a cada cena.
- **Continuidade mensurável:** posição, figurino, estado, props, iluminação, eixo e som são registrados.
- **Roteamento por capacidade:** o usuário não precisa decorar nomes e parâmetros de 30 modelos.
- **Modelo certo para cada etapa:** o melhor motor de imagem pode ser diferente do melhor motor de vídeo, voz ou edição.
- **Controle total de produção:** toda cotação, aprovação, job, custo e entrega fica no histórico.
- **Liberdade de execução:** local, nuvem própria ou API oficial, conforme a licença e a capacidade técnica.

## 6. Regras de produto

- Nunca esconder qual tipo de execução será usado: local, nuvem própria ou API externa.
- Nunca apresentar modelo externo como modelo próprio.
- Nunca prometer compatibilidade sem testar o adapter real.
- Nunca enviar uma geração paga antes de mostrar custo/limites e receber aprovação.
- Nunca realizar retry pago automaticamente.
- Manter os arquivos originais e criar novas versões para edições.
- Separar assets gerados, assets fornecidos pelo usuário e assets licenciados.
- Guardar proveniência: modelo, versão, parâmetros, referências e licença aplicável.
- Manter provider IDs fora dos manifests criativos; os manifests usam IDs internos do LYSGLU.

## 7. Fora do MVP

- Treinar um modelo de vídeo fundamental do zero.
- Marketplace público de modelos e workflows.
- Colaboração multiusuário em tempo real.
- Pagamentos, planos SaaS e revenda de créditos.
- Editor profissional de áudio e vídeo com todas as capacidades de uma DAW/NLE.
- Integração com todo provedor existente. Os adapters são habilitados de forma incremental.

## 8. Identidade e naming

Nome da plataforma: **LYSGLU Creative Studio**.

Vertical inicial: **Anime Production Studio**, aproveitando as skills, agentes e estruturas de projeto existentes. A arquitetura será multimodal para permitir expansão para motion design, filmes curtos, conteúdo de marca e campanhas.