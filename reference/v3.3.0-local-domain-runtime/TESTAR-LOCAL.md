# Testar o LYSGLU Anime Studio no Windows

## Requisitos
- Windows 10/11
- Node.js 22.12 ou superior
- Internet para baixar as dependências npm na primeira instalação

## Caminho mais fácil
1. Extraia o ZIP.
2. Abra a pasta `LYSGLU-ANIME-STUDIO-BUILD` no VS Code.
3. Abra o terminal PowerShell nessa pasta.
4. Execute:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
.\scripts\start-local.ps1
```

5. Quando aparecer `LYSGLU Anime Studio em http://127.0.0.1:4173/`, abra esse endereço no navegador.
6. Para desligar, volte ao terminal e pressione `Ctrl + C`.

## Caminho manual

```powershell
Copy-Item .env.example .env
npm ci
npm test
npm run build
npm run serve
```

Abra `http://127.0.0.1:4173`.

## Segurança e expectativa
- O modo inicial é local e mantém provedores externos desabilitados.
- Você consegue explorar visão geral, cânone, timeline, planejamento, biblioteca e QA local.
- Não adicione chaves de API para apenas conhecer a interface.
- Geração externa pode consumir créditos e exige configurar o provedor, validar direitos, passar os gates e confirmar o envio.
- O Sequence Planner planeja segmentos; o executor automático de segmentos ainda não está habilitado.

## Verificar a API
Com o servidor ligado, abra `http://127.0.0.1:4173/api/health`. Deve responder JSON com `"ok": true`.