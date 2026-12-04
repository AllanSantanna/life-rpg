# Novidades da versão: guia de publicação

Regra permanente do Life RPG. Resumo em [AGENTS.md](../../AGENTS.md); etapas de
Git no [fluxo obrigatório](../ai/git-workflow.md#preparar-uma-publicação). O
comportamento técnico da janela está no
[README do módulo](../../apps/web/src/app/whats-new/README.md).

**Atualizar Novidades da versão faz parte do processo de publicação, não do
processo de desenvolvimento.** Várias funcionalidades são desenvolvidas e
commitadas separadamente; ao preparar uma publicação no GitHub Pages, as
mudanças desde a última versão publicada são reunidas em **uma única entrada**.

## Quem atualiza e quando

| Momento                                     | Quem                               | O que fazer com o catálogo                                               |
| ------------------------------------------- | ---------------------------------- | ------------------------------------------------------------------------ |
| Desenvolvimento de funcionalidade/correção  | Claude ou quem implementa          | Não alterar. Descrever as mudanças nos commits.                          |
| Tarefa sobre o próprio sistema de novidades | Quem implementa                    | Pode alterar, no escopo da tarefa.                                       |
| Publicação, merge ou deploy autorizado      | Codex ou quem prepara a publicação | Revisar sempre, mesmo sem pedido; criar uma entrada, se houver novidade. |

Não existe automação que escreva no catálogo. O deploy da `main` apenas confirma
que houve uma decisão (seção 6).

## Onde fica

| Item                            | Caminho                                                                                                                                 |
| ------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Catálogo (fonte única)          | [releases.ts](../../apps/web/src/app/whats-new/releases.ts)                                                                             |
| Validação do catálogo           | [releases.test.tsx](../../apps/web/src/app/whats-new/releases.test.tsx)                                                                 |
| Decisão da janela e adiamentos  | [useWhatsNew.ts](../../apps/web/src/app/whats-new/useWhatsNew.ts) e [presentation.ts](../../apps/web/src/app/whats-new/presentation.ts) |
| Versão já vista neste navegador | [whatsNewPreference.ts](../../apps/web/src/app/whats-new/whatsNewPreference.ts) (`life-rpg:whats-new`)                                  |
| Verificação da decisão          | [check-release-notes.mjs](../../scripts/check-release-notes.mjs) (`npm run release-notes:check`)                                        |
| Declaração “sem novidades”      | `docs/product/release-notes-decision.json` (criado só quando necessário)                                                                |
| Deploy do GitHub Pages          | [pages.yml](../../.github/workflows/pages.yml): cada push na `main` publica                                                             |

## 1. Identificar a última versão publicada

Cada push na `main` publica pelo `pages.yml`. A última versão publicada é o
commit do último deploy bem-sucedido, normalmente `origin/main`:

```bash
git fetch origin
git rev-parse origin/main
gh run list --workflow pages.yml --branch main --status success --limit 1 \
  --json headSha,createdAt
```

Se o último deploy falhou, use o `headSha` do último sucesso como base. Confira
também a última entrada de `releases.ts` (o comentário de cada entrada indica o
que ela cobre).

## 2. Comparar o que será publicado

Com a integração preparada localmente (antes do push), compare a base
publicada com o resultado:

```bash
git log --oneline --no-merges <publicada>..HEAD
git diff --stat <publicada>...HEAD -- apps/web/src apps/web/public apps/web/index.html
npm run release-notes:check -- <publicada>
```

Classifique cada mudança:

| Tipo de mudança                                              | Vai para as novidades?             |
| ------------------------------------------------------------ | ---------------------------------- |
| Funcionalidade nova, tela nova, novo registro ou atalho      | Sim                                |
| Melhoria visual ou de uso que o usuário percebe              | Sim, agrupada                      |
| Correção de problema que existia na versão publicada         | Sim, se for relevante              |
| Testes, documentação, auditorias, CI, refatoração sem efeito | Não                                |
| Correção de algo introduzido e corrigido na mesma publicação | Não; descreva só o resultado final |
| Funcionalidade que não está integrada nesta publicação       | Não                                |

## 3. Criar a entrada da publicação

Siga o formato do [README do módulo](../../apps/web/src/app/whats-new/README.md#como-anunciar-uma-nova-atualização):

1. Acrescente **uma** entrada ao final de `releases`, com `id` novo
   `AAAA-MM-DD` (data da preparação, maior que a última) e `version` igual à
   nova versão SemVer (ver [Versionamento](#versionamento-semver)). Nunca
   altere `id`, `version` nem conteúdo de entradas já publicadas.
2. Agrupe as mudanças por área (`groups`), juntando funcionalidades
   relacionadas em um item. Prefira de 2 a 6 itens no total.
3. Cada item tem `id` único em todo o catálogo, título de até 32 caracteres,
   descrição de 21 a 140 caracteres e um ícone existente.
4. Faça o commit do catálogo **antes do commit final de publicação**, na mesma
   integração das funcionalidades, para o Pages receber tudo junto.

Uma publicação gera no máximo uma entrada, independentemente do número de
branches, commits ou Pull Requests integrados.

### Escrever para o usuário

- Diga o que a pessoa pode fazer agora, não como foi implementado.
- Frases curtas, em português, no tom do aplicativo; um benefício por item.
- Sem hashes, nomes de branch, commits, `IndexedDB`, `localStorage` ou termos
  de código (o teste recusa vários deles); sem travessão nem meia-risca.

## 4. Evitar duplicações

- Leia as entradas anteriores antes de escrever; nada já anunciado volta a
  aparecer.
- A entrada descreve só o que mudou desde a última versão publicada.
- `releases.test.tsx` falha com `id` de item ou título repetido no catálogo.
- Não crie entrada porque documentação, testes ou este guia mudaram.

## Versionamento (SemVer)

Desde a versão 1.2.0, toda publicação do Life RPG recebe um número
[SemVer](https://semver.org/lang/pt-BR/) `MAJOR.MINOR.PATCH`. As publicações
anteriores foram numeradas retroativamente: `2026-11-26` = 1.0.0,
`2026-11-30` = 1.1.0 e `2026-12-02` = 1.2.0.

| Incremento | Quando usar                                                                                                                                            | Exemplo       |
| ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------- |
| MAJOR      | Mudança incompatível percebida pelo usuário: dados que uma versão anterior não lê de volta sem conversão manual, remoção de funcionalidade ou de pilar | 1.2.0 → 2.0.0 |
| MINOR      | Funcionalidade nova ou ampliada, compatível com os registros existentes                                                                                | 1.2.0 → 1.3.0 |
| PATCH      | Só correções ou melhorias internas, sem funcionalidade nova                                                                                            | 1.2.0 → 1.2.1 |

A versão do app é independente de `PLAYER_STORAGE_VERSION` (formato dos
registros): uma nova versão de armazenamento com migração automática não exige
MAJOR por si só.

Na preparação de cada publicação:

1. Defina o incremento a partir das mudanças comparadas no passo 2.
2. Atualize `version` em `package.json` e `apps/web/package.json` (os dois
   iguais) e execute `npm install --package-lock-only` para o
   `package-lock.json` acompanhar.
3. Com novidades, a entrada do catálogo usa a mesma `version`. Publicações só
   técnicas (PATCH) sobem a versão sem entrada nova.
4. Depois da integração na `main`, e com autorização, crie a tag anotada
   `vMAJOR.MINOR.PATCH` no commit publicado
   (`git tag -a v1.3.0 -m "Life RPG 1.3.0"`) e envie só a tag
   (`git push origin v1.3.0`).

`releases.test.tsx` exige SemVer válido, versões estritamente crescentes no
catálogo e `package.json` nunca atrás da última entrada.

## 5. Publicações exclusivamente técnicas

Se a publicação só tiver testes, documentação, auditorias, CI, dependências,
refatoração sem efeito visível ou correções imperceptíveis, **não crie
entrada** (nenhuma janela abre). Quando `npm run release-notes:check` acusar
arquivos do aplicativo mesmo assim, registre a decisão no mesmo commit de
preparação:

```json
{
  "decision": "no-user-facing-changes",
  "reviewedAt": "2026-11-27",
  "reason": "Somente melhorias internas de desempenho, sem mudança percebida."
}
```

`decision` também aceita `covered-by-existing-release`, com
`"release": "AAAA-MM-DD"` de uma entrada existente, para uma nova publicação
que só ajusta algo já descrito por ela (por exemplo, uma correção logo após um
deploy). `reason` explica a decisão em uma frase.

## 6. Verificação automática

`scripts/check-release-notes.mjs` compara uma base com o `HEAD`:

- Sem mudança em `apps/web/src` (exceto testes e `.md`), `apps/web/public` ou
  `apps/web/index.html`: passa sem exigência.
- Com mudança no aplicativo: passa se `releases.ts` foi alterado **ou** se
  `docs/product/release-notes-decision.json` foi alterado nesse intervalo com
  uma decisão válida. Uma declaração antiga, sem alteração, não vale de novo.

Roda apenas na publicação: no `pages.yml`, em push na `main`, antes do deploy,
com base no commit publicado anteriormente. Não roda em pull requests nem
durante o desenvolvimento, e não escreve no catálogo. Localmente, a base padrão
é `origin/main`; outra base: `npm run release-notes:check -- <ref>`.

A verificação confirma que existe uma **decisão explícita**; a qualidade e a
completude do texto ficam com quem prepara a publicação e com a revisão humana.

## 7. Exibição única da janela

Resumo (detalhes no README do módulo):

- A janela abre uma vez por entrada nova para quem já usava o aplicativo,
  depois que os registros foram carregados, e é adiada enquanto houver outra
  janela, treino em andamento, edição ou aviso de armazenamento.
- Instalação nova registra a versão atual sem abrir.
- Fecha imediatamente pelo ×, por “Começar a usar” ou por Escape; não exige
  leitura nem rolagem. O Perfil mantém “Ver novidades”.
- A versão vista (`life-rpg:whats-new`) só é gravada ao fechar e nunca regride.
  Por isso uma única entrada por publicação significa uma única janela.

## 8. Testar antes de publicar

```bash
npm run test -w @life-rpg/web -- src/app/whats-new src/app/WhatsNew.test.tsx
npm run release-notes:check -- <publicada>
npm run check
```

Confirmação manual quando houver entrada nova, com dados de teste (nunca
registros reais):

1. Grave em `life-rpg:whats-new` a versão anterior:
   `{ "version": 1, "data": { "seen": "<id anterior>" } }`.
2. Recarregue: a janela abre com a nova entrada; feche pelo ×.
3. Recarregue de novo: a janela **não** reabre, e `seen` passou a ser o novo `id`.
4. Em perfil sem registros nem preferência, a janela não abre.
