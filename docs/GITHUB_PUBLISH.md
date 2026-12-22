# Publicar o LYSGLU Creative Studio no GitHub

O repositório público **já foi criado** e verificado em 22/12/2026:

- URL: https://github.com/Samuel-Lysglu-Santos/lysglu-creative-studio
- Owner: `Samuel-Lysglu-Santos`
- Visibilidade: `public`
- Branch: `main`
- Estado observado: vazio, sem commit inicial

A conexão GitHub desta sessão consegue consultar e alterar conteúdo de repositórios existentes, mas não disponibiliza um transporte de pasta local (`git push`) nem uma ação de upload em massa. O shell deste runner também não consegue resolver `github.com`. Por isso, o envio inicial deve ser feito pelo computador que tenha Git e acesso ao GitHub.

## Opção A: usar o Git bundle entregue junto ao ZIP

1. Baixe `LYSGLU-CREATIVE-STUDIO-0.4.0.bundle`.
2. No PowerShell, navegue até a pasta onde o arquivo foi baixado.
3. Execute:

```powershell
git clone .\LYSGLU-CREATIVE-STUDIO-0.4.0.bundle LYSGLU-CREATIVE-STUDIO
cd .\LYSGLU-CREATIVE-STUDIO
git remote set-url origin https://github.com/Samuel-Lysglu-Santos/lysglu-creative-studio.git
git push -u origin main
```

O bundle contém o commit local inicial `chore: bootstrap LYSGLU Creative Studio 0.4.0`.

## Opção B: enviar a partir do ZIP do projeto

Extraia `LYSGLU-CREATIVE-STUDIO-0.4.0.zip`, abra o PowerShell na raiz `LYSGLU-STUDIO-PRO` e execute:

```powershell
git init -b main
git add .
git status --short
git commit -m "chore: bootstrap LYSGLU Creative Studio 0.4.0"
git remote add origin https://github.com/Samuel-Lysglu-Santos/lysglu-creative-studio.git
git push -u origin main
```

Confira `git status --short` antes do commit. Não envie `.env`, chaves, bancos de dados, mídia privada, `node_modules` ou arquivos locais.

## Próximos commits

Use branches pequenas e mensagens Conventional Commits. Exemplos:

```text
feat: port canon manifest to FastAPI
feat: add persistent shot graph
feat: implement sequence runner handoffs
fix: reconcile unknown provider submissions
test: add producer approval simulation
```

As regras estão em `docs/COMMIT_DISCIPLINE.md`. Ative CI e branch protection em `main` depois do primeiro push. Não publique um deploy aberto antes dos gates de segurança da Fase 1.