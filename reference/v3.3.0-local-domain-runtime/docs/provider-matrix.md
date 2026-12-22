# Matriz de capacidades e estado dos adapters

**Revisão:** 2026-12-21. Os limites abaixo são os contratos consultados na documentação pública nesta data. Podem variar por versão de modelo, região, workspace ou conta.

| Plataforma / modelo | Melhor capacidade para anime | Limite/atenção principal | Integração no LYSGLU |
|---|---|---|---|
| Higgsfield Elements + Soul ID | Cast e ativos persistentes com `@`; identidade de personagem | Soul ID não é exportável; drift ainda existe; Elements é do ecossistema | Canon Identity Vault próprio; não copiamos embeddings |
| Higgsfield Genjutsu | Transferência de movimento de vídeo para imagens de sujeito | Exige vídeo de movimento e imagens de sujeito; credenciais próprias | Adapter de motion transfer; schema testado, API live não validada |
| Runway Dev + Kling 4.5 | Take de 3–45s com áudio nativo e first/last frame | Sem video-to-video nesta rota; áudio sempre ligado | Adapter conectado no código para `kling_4_5`; conta/API real pendente |
| Runway Gen-4.5 / Aleph | Geração e edição como ferramentas separadas | Operações e modelos têm schemas e disponibilidade distintos | Pesquisados, não integrados nesta versão |
| Seedance 2.6 / ModelArk | Referências de imagem, vídeo e áudio; edição e extensão | 4–30s; edit pede `ratio=adaptive` e `duration=-1` | Adapter de API ModelArk no código; chave/conta live pendente |
| Veo 3.1 / Google Cloud | Áudio nativo, first/last frame, reference images e extensão | 4/6/8s; referência de sujeito apenas 8s; projeto/região/GCS | Adapter Vertex AI no código; credenciais/conta live pendentes |
| Kling 4.5 Preview direto | Take longo de 3–45s, draft 480p e final 1080p | First/last frame; rota de geração diferente da Omni | Adapter direto no código; chave live pendente |
| Kling 3.0 Omni direto | Até 6 shots e referências de imagem/vídeo | Até 15s por tarefa; durações dos shots precisam somar exatamente; `feature_video` multi-shot exige áudio off | Adapter `contents` tipado no código; chave live pendente |
| Luma Ray 3.2 | 1–64 keyframes com índices temporais | 5s ou 10s; anchors start/end incompatíveis com 10s; índices na grade 24fps | Adapter no código; chave live pendente |

## Adapters e modos com teste automatizado

- **Runway/Kling 4.5:** text-to-video ou image-to-video, `ratio` com dimensões reais, first/last, draft e task polling.
- **ModelArk Seedance 2.6:** conteúdo tipado, first/last e referências multimodais; validação de edit e extensão.
- **Google Veo 3.1:** contrato Vertex AI com `instances`, `parameters`, GCS, imagens de referência e regras de duração.
- **Higgsfield Genjutsu:** vídeo de movimento, imagens de sujeito e uso da `status_url` que o próprio serviço devolveu.
- **Kling 4.5 Preview:** endpoints diferentes para texto e imagem, frame inicial obrigatório no image-to-video e final opcional.
- **Kling 3.0 Omni:** endpoint `/omni-video/kling-3.0-omni`, `contents` tipado, até seis shots, durações exatas e referências.
- **Luma Ray 3.2:** anchors ou keyframes, não ambos; índices únicos e no grid de 24 fps.

## Estados que a UI precisa distinguir

- `not_connected`: nenhuma credencial local encontrada.
- `key_present_policy_blocked`: há credencial, mas envio externo está desativado.
- `ready_to_submit`: config presente; ainda depende dos gates de cena, direitos, aprovação e confirmação do dono.
- `submission_unknown`: a conexão falhou depois do POST; não repetir às cegas.
- `candidate_ready`: a geração existe, mas ainda não foi aprovada como final.

## Fontes primárias

- [Higgsfield Elements](https://higgsfield.ai/creator-hub/changelog/2026-02)
- [Higgsfield Soul ID](https://higgsfield.ai/creator-hub/help-center/ai-models/how-do-i-create-and-use-a-soul-id-character)
- [Higgsfield API](https://docs.higgsfield.ai/docs)
- [Runway Dev Models](https://docs.dev.runwayml.com/guides/models/)
- [BytePlus Seedance 2.6](https://docs.byteplus.com/en/docs/modelark/seedance-2-6)
- [Google Veo 3.1](https://docs.cloud.google.com/gemini/platform/models/veo/3-1-generate)
- [Kling 4.5 Preview](https://kling.ai/document-api/api/video/4-5-preview)
- [Kling 3.0 Omni](https://kling.ai/document-api/apiReference/model/OmniVideo)
- [Luma Ray 3.2](https://docs.agents.lumalabs.ai/guides/videos/generation/)