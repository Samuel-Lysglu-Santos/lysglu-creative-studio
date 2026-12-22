# Política do Model Router

## Objetivo

Selecionar um modelo que satisfaça a intenção criativa com menor risco de continuidade e falha. O roteador não toma a decisão de gastar créditos nem substitui a aprovação humana.

## Entradas obrigatórias

- duração total e segmentos previstos;
- necessidade de áudio nativo ou áudio externo;
- first frame, last frame, keyframes;
- referências de personagem, estilo, local, vídeo e áudio;
- geração, edição, extensão ou motion transfer;
- proporção, resolução e fps;
- necessidade de multi-shot e quantidade de shots;
- conexão e permissões do workspace.

## Política para cena de 45 segundos

- Kling 4.5 Preview é candidato forte quando o requisito é um take longo de até 45s com áudio nativo e first/last frame.
- Kling 3.0 Omni é candidato para montagem multi-shot e referências tipadas, com no máximo 15s por tarefa.
- Seedance 2.6 é candidato para referências multimodais e edição/extensão, com no máximo 30s por tarefa.
- Veo 3.1 é candidato para segmentos de 4, 6 ou 8s, native audio, first/last frame e referência de sujeito de 8s.
- Luma Ray 3.2 é candidato para 5s ou 10s com anchors ou até 64 keyframes em grade de 24 fps.
- Higgsfield Genjutsu é candidato para transferência de movimento de um vídeo para imagens de sujeito.

A compatibilidade técnica não quer dizer acesso ao modelo; a conta pode exigir plano, região, workspace ou credencial diferente.

## Restrições fundamentais

- Não transformar prompt em áudio nativo se a cena exige silêncio ou áudio externo.
- Não converter `last_frame` isolado em `first_frame`.
- Não alterar duração, proporção ou resolução sem exibir a mudança.
- Não misturar grupos de mídia mutuamente exclusivos.
- Não criar um submit parcial para cena multi-segmento.
- Quando o router não encontrar candidato, devolver incompatibilidades e alternativas, em vez de selecionar o modelo “mais próximo” como se fosse compatível.