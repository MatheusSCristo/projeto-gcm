# Projeto GCM — Loja Virtual

Sistema de controle de produtos e estoque de uma loja virtual, desenvolvido para a disciplina
DIM0517 — Gerência de Configuração e Mudanças (UFRN).

## Operações

- Cadastrar Produto
- Consultar Estoque
- Entrada de Estoque
- Saída de Estoque
- Venda

## Como executar

Requer Node.js 20 ou superior.

```bash
npm install
npm run dev   # sobe a API em http://localhost:3000 (porta configurável por PORT)
npm run cli   # em outro terminal: front-end console (URL da API configurável por API_URL)
```

## Estrutura

```
src/
  service/   camada de serviço: regras de negócio, independente da API e do front-end
  api/       API REST: repassa as requisições para a camada de serviço
  cli/       front-end console: consome a API REST
```

## Fluxo de branches (GitFlow)

| Branch | Papel |
|---|---|
| `main` | Versões em produção |
| `develop` | Integração das funcionalidades da próxima versão |
| `feature/<issue>-<descricao>` | Uma funcionalidade ou mudança; sai de `develop` e volta para `develop` |
| `release/v1` | Estabilização da versão 1; sai de `develop`, recebe apenas correções, número de versão e notas, e volta para `main` e `develop` |
| `hotfix/<issue>-<descricao>` | Correção urgente em produção; sai de `main` e volta para `main` e `develop` |

Toda branch auxiliar está associada a uma issue, cujo número aparece no nome da branch, nos commits e
no pull request. Nenhuma branch é removida.

## Versões e baselines

| Tag | Branch | Descrição |
|---|---|---|
| `rc-1.2` | `release/v1` | Saída e venda permitem estoque negativo (#19) |
| `rc-1.1` | `release/v1` | Versão 1 com as 5 operações, pronta para testes (não para produção) |

### Estabilização da versão 1

1. Cada defeito encontrado nos testes é registrado como issue com a label `bug`.
2. A correção é feita diretamente na `release/v1`, em commits que citam o número da issue.
3. Ao fim de cada rodada de correções, uma nova baseline é criada em `release/v1`: `rc-1.2`, `rc-1.3`, …
4. As correções da `release/v1` são integradas de volta em `develop`.
5. Quando a versão estiver estável, `release/v1` é integrada em `main` com a tag `v1.0` e de volta em `develop`.

## Integração contínua

Os testes unitários ficam em `tests/` e chamam a camada de serviço diretamente:

```bash
npm test            # executa os testes unitários (Vitest)
npm run typecheck   # checa os tipos sem gerar arquivos
npm run lint        # análise estática de qualidade (Biome)
```

Quatro workflows do GitHub Actions automatizam a validação do código:

| Workflow | Arquivo | Quando roda | O que faz |
|---|---|---|---|
| Build | `build.yml` | Push em `feature/**` | Instala as dependências e checa os tipos |
| Validação de PR | `validacao-pr.yml` | Abertura e atualização de PR para `develop` | Sobre o resultado do merge com a `develop`, instala as dependências, checa os tipos e executa os testes |
| Tag | `tag-build.yml` | Merge de PR de `feature/*` na `develop` | Cria ou atualiza a tag `build-<branch sem feature/>` no commit de merge |
| Release Candidate | `release-candidate.yml` | Push de tag `rc-X.Y.Z` | Verifica que a tag está em uma branch `release/**`, builda, executa os testes e publica a análise estática como artefato `quality-<tag>.txt` |

O relatório de qualidade é publicado mesmo que a análise aponte problemas; o workflow Release Candidate
só falha se a tag estiver fora de uma branch `release/**` ou se o build ou os testes falharem.

A `develop` é protegida por um ruleset: só recebe mudanças por pull request, com merge commit, e o
merge fica bloqueado enquanto o check `validacao` não passar.

## Equipe

- Matheus Cristo
- Humberto
