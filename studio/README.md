# Studio Core

Este diretório contém os contratos locais que ligam os agentes à produção:

- `schemas/`: formatos de dados validados.
- `profiles/`: capabilities e preços de referência por provedor; cada profile deve indicar se é apenas referência ou integração operacional.
- `templates/`: documentos de projeto.
- `examples/`: exemplos de cenas e sequências.
- `scripts/`: utilitários sem dependências externas.

A CLI não cria jobs, não envia arquivos, não chama APIs e não usa créditos. Ela valida e calcula estimativas locais apenas.