# Novidades da versão: guia de publicação

Regra obrigatória para todas as pessoas e IAs (Claude, Codex e outras) que
preparam uma publicação do Life RPG. Resumo em [AGENTS.md](../../AGENTS.md);
etapas de Git no [fluxo obrigatório](../ai/git-workflow.md#preparar-uma-publicação).
O comportamento técnico da janela está no
[README do módulo](../../apps/web/src/app/whats-new/README.md).

## Objetivo

A janela Novidades da versão mostra, uma única vez, as melhorias de uma
atualização a quem já usava o aplicativo. Ela só é útil se o catálogo
acompanhar o que foi realmente publicado. Por isso, **toda publicação exige a
revisão do catálogo, mesmo que ninguém peça**, e nenhuma novidade é criada sem
mudança perceptível pelo usuário.

## Onde fica

| Item                              | Caminho                                                                                                                                 |
| --------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| Catálogo (fonte única)            | [releases.ts](../../apps/web/src/app/whats-new/releases.ts)                                                                             |
| Validação do catálogo             | [releases.test.tsx](../../apps/web/src/app/whats-new/releases.test.tsx)                                                                 |
| Decisão da janela e adiamentos    | [useWhatsNew.ts](../../apps/web/src/app/whats-new/useWhatsNew.ts) e [presentation.ts](../../apps/web/src/app/whats-new/presentation.ts) |
| Versão já vista neste navegador   | [whatsNewPreference.ts](../../apps/web/src/app/whats-new/whatsNewPreference.ts) (`life-rpg:whats-new`)                                  |
| Verificação automática da decisão | [check-release-notes.mjs](../../scripts/check-release-notes.mjs) (`npm run release-notes:check`)                                        |
| Declaração “sem novidades”        | `docs/product/release-notes-decision.json` (criado só quando necessário)                                                                |

## 1. Identificar o que mudou desde a última publicação

A versão publicada é a `main` do GitHub (o deploy do Pages ocorre a cada push
na `main`). Com o remoto atualizado (`git fetch origin`):

```bash
git log --oneline --no-merges origin/main..HEAD
git diff --stat origin/main...HEAD -- apps/web/src apps/web/public apps/web/index.html
npm run release-notes:check
```

Para integrar várias branches, compare a `main` publicada com o resultado da
integração antes do push. Confira também a última entrada de `releases.ts`:
nada que já esteja nela ou em entradas anteriores pode ser anunciado de novo.

Classifique cada mudança:

| Tipo de mudança                                              | Vai para as novidades?                    |
| ------------------------------------------------------------ | ----------------------------------------- |
| Funcionalidade nova, tela nova, novo registro ou atalho      | Sim                                       |
| Melhoria visual ou de uso que o usuário percebe              | Sim, agrupada                             |
| Correção de problema que o usuário encontrava                | Sim, se for relevante                     |
| Testes, documentação, auditorias, CI, refatoração sem efeito | Não                                       |
| Correção de algo que ainda não foi publicado                 | Não; ajuste a entrada pendente, se houver |
| Funcionalidade ainda não integrada na versão a publicar      | Não                                       |

## 2. Criar uma nova entrada

Siga o [README do módulo](../../apps/web/src/app/whats-new/README.md#como-anunciar-uma-nova-atualização):

1. Acrescente a entrada **ao final** de `releases` com `id` novo `AAAA-MM-DD`
   (data da preparação, maior que a última). Nunca altere o `id` de uma
   entrada já publicada nem a reaproveite para outro conteúdo.
2. Se a entrada mais recente **ainda não foi publicada** (não está na `main`),
   acrescente itens a ela em vez de criar outra.
3. Agrupe por área (`groups`), com 2 a 6 itens no total quando possível.
4. Cada item tem `id` único em todo o catálogo, título de até 32 caracteres,
   descrição de 21 a 140 caracteres e um ícone existente.

## 3. Escrever para o usuário

- Diga o que a pessoa pode fazer agora, não como foi implementado.
- Frases curtas, em português, no tom do aplicativo; um benefício por item.
- Sem hashes, nomes de branch, commits, `IndexedDB`, `localStorage` ou termos
  de código (o teste recusa vários deles); sem travessão nem meia-risca.
- Agrupe mudanças relacionadas em um item só.

## 4. Quando não criar entrada

- Publicação só com testes, documentação, auditorias, CI, dependências ou
  refatoração sem efeito visível.
- Correções de detalhes imperceptíveis.
- Ajustes de algo que já está em uma entrada ainda não publicada.

Nesses casos, se `npm run release-notes:check` acusar mudanças no aplicativo,
registre a decisão no arquivo de declaração (próxima seção) em vez de criar
uma janela desnecessária.

## 5. Verificação automática

`scripts/check-release-notes.mjs` compara uma base com o `HEAD`:

- Sem mudança em `apps/web/src` (exceto testes e `.md`), `apps/web/public` ou
  `apps/web/index.html`: passa sem exigência.
- Com mudança no aplicativo: passa se `releases.ts` foi alterado **ou** se
  `docs/product/release-notes-decision.json` foi alterado nesta mudança com
  uma decisão válida. Uma declaração antiga, sem alteração, não vale de novo.

Onde roda: `quality.yml` em pull requests (base do PR) e `pages.yml` antes do
deploy da `main` (base: o commit publicado antes do push). Localmente, a base
padrão é `origin/main`; outra base: `npm run release-notes:check -- <ref>`.

Formato da declaração:

```json
{
  "decision": "no-user-facing-changes",
  "reviewedAt": "2026-11-27",
  "reason": "Somente melhorias internas de desempenho, sem mudança percebida."
}
```

`decision` aceita `no-user-facing-changes` ou `covered-by-existing-release`
(com `"release": "AAAA-MM-DD"` de uma entrada existente, ainda não publicada,
que já descreve a mudança). `reason` explica a decisão em uma frase.

A verificação garante que existe uma **decisão explícita**; não avalia se o
texto está bom nem se tudo foi anunciado. Essa conferência é do responsável e
da revisão humana.

## 6. Exibição automática

Resumo (detalhes no README do módulo):

- A janela abre uma vez por atualização para quem já usava o aplicativo,
  depois que os registros foram carregados, e é adiada enquanto houver outra
  janela, treino em andamento, edição ou aviso de armazenamento.
- Instalação nova registra a versão atual sem abrir.
- Fecha imediatamente pelo ×, por “Começar a usar” ou por Escape; não exige
  leitura nem rolagem. O Perfil mantém “Ver novidades”.
- A versão vista só é gravada ao fechar e nunca regride.

## 7. Testar antes de publicar

```bash
npm run test -w @life-rpg/web -- src/app/whats-new src/app/WhatsNew.test.tsx
npm run release-notes:check
npm run check
```

Confirmação manual, quando a entrada for nova:

1. Com dados de teste (nunca registros reais), grave em
   `life-rpg:whats-new` a versão anterior: `{ "version": 1, "data": { "seen": "<id anterior>" } }`.
2. Recarregue: a janela abre com a nova entrada; feche pelo ×.
3. Recarregue de novo: a janela **não** reabre, e `seen` passou a ser o novo `id`.
4. Em perfil sem registros nem preferência, a janela não abre.

## 8. Evitar duplicações

- `releases.test.tsx` falha com `id` de item ou título repetido no catálogo.
- Antes de escrever, leia as entradas anteriores e procure o mesmo recurso.
- Uma entrada nova contém só o que mudou depois da entrada anterior publicada.
- Não crie entrada nova apenas porque documentação, testes ou este guia mudaram.
