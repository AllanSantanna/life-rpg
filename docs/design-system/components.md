# Catálogo de componentes e estados

## Ações

| Necessidade                                | Implementação real                                                                                           |
| ------------------------------------------ | ------------------------------------------------------------------------------------------------------------ |
| Ação primária de tamanho padrão            | [ActionButton](../../apps/web/src/shared/components/ActionButton.tsx), 160 × 44 px                           |
| Salvar/cancelar em formulários de registro | `Actions` em [RecordUI](../../apps/web/src/modules/records/RecordUI.tsx)                                     |
| Primário de outros contextos existentes    | `.record-primary`; o treino avançado possui override próprio                                                 |
| Secundário/filtro                          | `.filter-button`, com `.active` ou `aria-pressed` conforme o controle                                        |
| Ação textual                               | `.text-action`; não significa automaticamente destruição                                                     |
| Destrutivo financeiro                      | `.financial-danger` e [FinancialConfirmation](../../apps/web/src/modules/finances/FinancialConfirmation.tsx) |
| Exclusão no treino avançado                | `DeleteAction` em [Controls](../../apps/web/src/modules/workouts/advanced/Controls.tsx), confirmação inline  |

Exemplo usado em `PlansPanel`:

```tsx
<ActionButton icon="plus" onClick={() => setCreating(true)}>
  Nova ficha
</ActionButton>
```

`ActionButton` usa `type="button"` por padrão. Aceita atributos nativos, `disabled`,
`ref` do React 19 e `type="submit"` explícito. Recebe `children` para o rótulo;
forneça texto significativo. Sem dependências, estado de domínio ou persistência.
Não crie outro botão primário se esse contrato atende à necessidade. Se precisar
de variante legítima, evolua o componente e documente-a antes de copiar o CSS.

## Formulários e seleção

### Qual controle usar

Antes de criar um campo, escolha o controle pelo **tipo do dado**, não pela
aparência. Esta tabela é obrigatória para qualquer formulário novo; o ESLint
(`design-system/no-visual-drift`) bloqueia os desvios mais comuns.

| Dado                                       | Controle oficial                                                                      | Nunca use                                  |
| ------------------------------------------ | ------------------------------------------------------------------------------------- | ------------------------------------------ |
| Data                                       | `CustomDatePicker` (`DateField` em formulários de registro)                           | `input type="date"`, texto livre           |
| Mês                                        | `CustomDatePicker mode="month"`                                                       | `input type="month"`, select de meses      |
| Ano                                        | `CustomDatePicker mode="year"`                                                        | `input type="number"`, select de anos      |
| Horário (hora do dia)                      | `CustomTimePicker` (modo `time`)                                                      | `input type="time"`, dois campos numéricos |
| Duração ou tempo decorrido                 | `CustomTimePicker mode="duration"`; `maxHours` acima de 23 h (até 99)                 | `input type="number"` em minutos ou horas  |
| Duração com segundos (tempo de corrida)    | `CustomTimePicker mode="duration" withSeconds` (valor `HH:mm:ss`; digitação `mm:ss`)  | Campos separados de minutos e segundos     |
| Posição numa mídia (“Parei em 3 h 5 min”)  | `CustomTimePicker mode="duration"` (o app calcula a diferença)                        | Pedir que a pessoa calcule o tempo         |
| Quantidade inteira (páginas, séries, dias) | `NumberStepper` (“−” campo “+”, teclado numérico, `min`/`max`)                        | `input type="number"` (setas nativas)      |
| Quantidade decimal (carga, horas de sono)  | Texto com `inputMode="decimal"` (aceita vírgula)                                      | `input type="number"`                      |
| Dinheiro                                   | `MoneyInput`                                                                          | Campo numérico com centavos manuais        |
| Escolha entre opções                       | `CustomSelect`; poucas opções visíveis podem usar `.filter-button` com `aria-pressed` | `<select>` nativo                          |
| Texto longo                                | `textarea` com a classe do módulo (ex.: `.knowledge-notes`)                           | `input` para anotações                     |

Se nenhum controle atender, **evolua o componente oficial** (novo `mode`,
nova prop) e documente aqui, como foi feito com `mode="year"`,
`mode="duration"` e `withSeconds`. Não crie um campo paralelo nem desative a regra para o
módulo. As horas de sono continuam decimais (`7,5`) por serem uma quantidade
de horas, não um horário nem uma duração escolhida em colunas.

Os `input type="number"` que ainda existem em Treinos e Metas são legado
anterior ao `NumberStepper` (a grade compacta de séries, `.session-set-row`,
esconde as setas nativas). Não copie esse padrão: o campo nativo exibe as
setas do navegador, fora da identidade escura/vermelha do app. Em telas
novas, ou ao mexer num desses campos, use `NumberStepper`.

- `Field`: label envolvendo rótulo e campo. `RecordForm`: título, `FormData` e
  captura de erro com `role="alert"`. `DateField`, `Summary`, `Empty` e
  `RecordFeedback` também estão em `RecordUI`.
- Inputs usam `.record-field input`; textarea tem regras de Quests, de
  `.strength-workspace` ou `.knowledge-notes` (anotações de Conhecimento).
  Não há componente genérico de input. Capas de livros usam `BookCover`
  ([BookCover](../../apps/web/src/modules/knowledge/BookCover.tsx)), com ícone
  quando não há imagem.
- [MoneyInput](../../apps/web/src/modules/finances/MoneyInput.tsx): máscara monetária
  e input oculto para o valor decimal. Reutilize no domínio financeiro.
- [CustomSelect](../../apps/web/src/shared/components/CustomSelect.tsx): `label`,
  `options`, `value/onChange` ou `defaultValue`; `name` participa de `FormData`.
  `describedBy` e `invalid` associam dicas e erros ao campo. Reutilize em novas
  escolhas; não introduza `<select>` nativo.
- [CustomDatePicker](../../apps/web/src/shared/components/CustomDatePicker.tsx):
  `mode` de data, mês ou ano (`year`: grade de anos e valor `AAAA`, usado no ano
  das leituras importadas em Conhecimento), limites ISO, obrigatório, leitura e
  desabilitado. Reutilize no lugar de `input type="date"` / `type="month"` e de
  campos numéricos para escolher um ano.
- [CustomTimePicker](../../apps/web/src/shared/components/CustomTimePicker.tsx):
  horário de 24 horas (`HH:mm`), controlado por `value/onChange`, com `required`,
  `disabled` e `describedBy`. Reutilize no lugar de `input type="time"`.
  `mode="duration"` escolhe quanto tempo algo durou (00:01 a 23:59, valor
  `HH:mm`): exibe “1 h 30 min”, abre em 30 min, não tem “Agora” e recusa 00:00.
  `maxHours` (até 99) amplia a coluna de horas, como na duração total de
  audiolivros (até 99 h 59 min). Usado na duração das sessões de estudo e no
  tempo de audiolivros; converta com `durationMinutes` e
  `minutesToDuration` ([time.ts](../../apps/web/src/shared/dates/time.ts)).
  Reutilize no lugar de campos numéricos de minutos.
- [NumberStepper](../../apps/web/src/shared/components/NumberStepper.tsx):
  **controle oficial de quantidade inteira** (páginas, capítulos e afins).
  Campo digitável com teclado numérico (`inputMode="numeric"`, só dígitos)
  entre os botões “−” e “+” no visual do gatilho do `CustomSelect`; setas
  ↑/↓ e PageUp/PageDown ajustam pelo teclado, e os botões ficam fora da ordem
  de Tab. `label` nomeia os botões (“Diminuir/Aumentar {label}”), `min`
  (padrão 1), `max`, `step`, `required`, `placeholder`, `name` para
  `FormData`, e `value/onChange` ou `defaultValue`. Valores fora do intervalo
  são recusados pela validação do formulário. Use dentro de `Field` (o campo
  vem primeiro no DOM para receber o rótulo). **Não use `input type="number"`
  em formulários novos:** ele exibe as setas nativas do navegador, fora da
  identidade do app. Quantidades decimais (carga, horas de sono) seguem com
  texto e `inputMode="decimal"`; células compactas da grade de séries de
  Treinos mantêm o campo sem setas (`.session-set-row`).
- [Tabs](../../apps/web/src/shared/components/Tabs.tsx): abas oficiais
  (`tablist`/`tab`/`tabpanel`) com roving tabIndex, setas, Home e End e botões
  `.filter-button` com `.active`; um painel mostra só a aba ativa. `className`
  escolhe o bloco de estilos (`{className}__list`, `__actions`, `__panel`).
  `actions` opcional coloca controles que não são abas ao lado da lista, fora
  do `tablist` (ex.: o botão de privacidade de Finanças). Usado em
  Finanças (`FinanceTabs`), na “Biblioteca e histórico” de Conhecimento e nas
  modalidades de Treinos (Musculação | Corrida, bloco `workout-modality`).
  Reutilize em vez de criar abas locais.
- [Disclosure](../../apps/web/src/shared/components/Disclosure.tsx): componente
  **oficial** de seção recolhível, usado em Finanças e no Mapa muscular. Botão com
  `aria-expanded`/`aria-controls` no título e seta (`chevron`) que gira; conteúdo
  montado só quando aberto. Props: `label` (nome acessível quando o título se
  repete), `level` (h2–h6), `defaultOpen`, `variant="text"` (`.text-action` em
  cartões), `count` (“Título (6)”), `hint` (“Mostrar/Ocultar detalhes”, oculto do
  leitor de tela) e `animated` (entrada discreta). Classes `.disclosure*`; seta e
  animação respeitam movimento reduzido. Troque a `key` para reiniciar o estado.
  Não crie outra seção recolhível.
- `<details>` nativo continua legítimo, e não deve ser trocado automaticamente,
  em quatro casos revisados em 20/11/2026: (1) ajuda e explicação de método
  (“Como funciona”, “Como ler…”, “Sobre os indicadores”), que permanece no DOM
  e na busca da página; (2) alternativa textual de gráfico (“Consultar valores
  do histórico”); (3) trechos de formulário com campos não salvos (“Detalhes do
  exercício”, “Data, horário, observações…”, observações da ficha, avisos da
  importação, apelidos), porque o `Disclosure` desmonta o conteúdo fechado e
  perderia o que foi digitado; (4) detalhes compactos dentro de cartões ou listas
  (sessões, recordes, ciclos de Quests, grupos do mapa). Áreas de seção de página
  usam `Disclosure`: em Finanças, “Avaliações manuais” e
  “Configurações financeiras” foram convertidas para seguir as seções de histórico
  do mesmo módulo. Os históricos de Descanso (“Histórico de sono”) e de
  Conhecimento também usam `Disclosure`, recolhidos por padrão; editar um item
  abre o formulário de correção. Em Conhecimento, a seção
  [KnowledgeHistory](../../apps/web/src/modules/knowledge/KnowledgeHistory.tsx)
  (“Biblioteca e histórico”) combina `Disclosure` e `Tabs`: Linha do tempo,
  Concluídos ([CompletedBooks](../../apps/web/src/modules/knowledge/CompletedBooks.tsx),
  linhas compactas, 10 por vez, `ActionMenu`) e Anos anteriores (um ano por vez,
  escolhido em `.filter-button` com `aria-pressed`). Para históricos longos,
  prefira esse arranjo (uma lista por vez e paginação) a empilhar seções. A
  linha do tempo
  ([KnowledgeTimeline](../../apps/web/src/modules/knowledge/KnowledgeTimeline.tsx)) mostra:
  leituras e sessões agrupadas por dia (“Hoje”, “Ontem”, data) com o total do
  dia, filtros `.filter-button` com `aria-pressed` (Tudo, Livros, Audiolivros,
  Sessões), capa em miniatura, marco “Concluiu o livro”, `ActionMenu` “Ações”
  (Editar, Excluir) em cada item e “Mostrar mais dias” (7 por vez). Registros do mesmo livro no mesmo dia viram
  uma linha com o total e um botão `.text-action` “Ver N registros”
  (`aria-expanded`, seta que gira) que abre a sublista com o menu de cada
  registro. Na estante de anos anteriores, “Remover” fica alinhado na base de
  cada livro da fileira.
  Na edição do livro, [CoverSearch](../../apps/web/src/modules/knowledge/CoverSearch.tsx)
  (“Procurar capa”, `.filter-button`) abre uma busca com campo e botão
  “Buscar”; as capas aparecem numa grade de botões com `aria-pressed` e nome
  “Usar capa de {título}, {autor/ano}”. Enter no campo busca, sem enviar o
  formulário do livro.
- [ContextHelp](../../apps/web/src/shared/components/ContextHelp.tsx): ajuda
  contextual. Botão circular “?” (24 px, área de toque de 44 px) com nome
  acessível “Ajuda sobre {título}”, que abre uma janela não modal
  (`role="dialog"`, título associado) sobre `useAnchoredPopover`: posição
  dentro da viewport e acima da navegação inferior fixa, clique fora, Esc e
  “Fechar ajuda” devolvem o foco ao “?”; animação desligada com movimento
  reduzido. Props: `title`, `label` opcional e o conteúdo. `HelpHeading` põe o
  “?” ao lado de um `h2`/`h3`; `Disclosure` aceita `help` (fora do botão de
  abrir/fechar) e `Summary` aceita `help` por indicador. Use para explicar
  conceitos; informações necessárias para operar continuam visíveis. Não use
  `title` nativo nem um “?” em cada campo comum. Em Finanças os textos ficam em
  [FinanceHelp](../../apps/web/src/modules/finances/FinanceHelp.tsx).
- [ConfirmAction](../../apps/web/src/shared/components/ConfirmAction.tsx): ação
  com confirmação explícita (exclusões, substituição ou restauração de registros).
  Mostra a consequência, “Confirmar …” e “Cancelar”; o foco vai para Cancelar ao
  abrir, Escape cancela e o foco volta ao gatilho. Usa `.strength-confirm`,
  `.record-primary` e `.filter-button`. Reutilize em vez de excluir no clique.
  `startOpen` abre direto na confirmação, para “Excluir” escolhido num
  `ActionMenu`; `onClose` avisa o fechamento (quem chama devolve o foco ao
  menu), como na linha do tempo de Conhecimento.
- Os três compartilham [useAnchoredPopover](../../apps/web/src/shared/components/useAnchoredPopover.ts)
  para portal, geometria, fechamento e movimento reduzido.
- Confirmação com prévia (Gerenciamento de dados nas Configurações): o `DataBackup` reutiliza
  `.strength-confirm`, `.record-primary` e `.filter-button` e o comportamento de
  foco de `ConfirmAction` (Cancelar focado, Escape cancela, foco volta ao gatilho).
  Não usa `ConfirmAction` porque a confirmação nasce da seleção de um arquivo e
  precisa exibir a prévia validada antes dos botões, sem um gatilho adicional.

Exceção atual: o `<select>` de tipo de série em
[SessionPanel](../../apps/web/src/modules/workouts/advanced/SessionPanel.tsx)
ocupa uma célula compacta, mostrando número/A+número. Foi preservado para evitar
alterar a tabela nesta tarefa; possui dispensa local justificada no ESLint.
Não é precedente para novos dropdowns nativos. Sua substituição deve considerar
largura, teclado, toque e contraste no celular.

## Painéis, navegação, tabelas e gráficos

| Tipo                      | Reutilização ou referência                                                                                                                                                         |
| ------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Painel genérico           | Classe `.panel`; não existe componente `Card`                                                                                                                                      |
| Indicador do dashboard    | [MetricCard](../../apps/web/src/shared/components/MetricCard.tsx)                                                                                                                  |
| Linha compacta de valores | [Sparkline](../../apps/web/src/shared/components/Sparkline.tsx), usada por `MetricCard` quando `trend` tem série real; escala 0–100                                                |
| Título de seção           | [SectionHeading](../../apps/web/src/shared/components/SectionHeading.tsx)                                                                                                          |
| Barra com valor acessível | [ProgressBar](../../apps/web/src/shared/components/ProgressBar.tsx)                                                                                                                |
| Navegação principal       | [Navigation](../../apps/web/src/app/Navigation.tsx), botões com `aria-current`                                                                                                     |
| Abas de treino            | [WorkoutTabs](../../apps/web/src/modules/workouts/WorkoutTabs.tsx): abas com ícone da Musculação avançada e da Corrida, `tablist/tab/tabpanel` e teclado                           |
| Cartões de recorde        | [RecordCard](../../apps/web/src/modules/workouts/RecordCard.tsx): Recordes da Corrida e da Musculação; `primary`, `locked` e selo “Recente”                                        |
| Listas e resumos          | `.record-list` e `Summary` com `dl/dt/dd`                                                                                                                                          |
| Linhas de séries          | `SessionPanel`, grade CSS com grupos rotulados e cabeçalho visual; não é tabela HTML genérica                                                                                      |
| Gráfico financeiro        | [FinancialChart](../../apps/web/src/modules/finances/FinancialChart.tsx), modelo separado em `chartModel.ts`                                                                       |
| Pizza de distribuição     | [PieChart](../../apps/web/src/modules/finances/PieChart.tsx): pizza com legenda interativa e classes `.distribution-pie`; usada em Investimentos e nos Gráficos do mês da Carteira |
| Cotação de ativos         | [MarketCharts](../../apps/web/src/modules/finances/MarketCharts.tsx): `PriceSparkline` no cartão e `MarketChart` com classes do `FinancialChart`                                   |
| Radar                     | [EvolutionRadar](../../apps/web/src/modules/evolution/EvolutionRadar.tsx), SVG e valores acessíveis                                                                                |
| Evolução/volume de treino | [ProgressChart](../../apps/web/src/modules/workouts/advanced/ProgressChart.tsx) e [VolumeChart](../../apps/web/src/modules/workouts/advanced/VolumeChart.tsx)                      |
| Evolução da corrida       | `ProgressChart` com `fitToData`, `lowerIsBetter` e `format` (ritmo) e barras no visual `.volume-chart` ([RunCharts](../../apps/web/src/modules/workouts/running/RunCharts.tsx))    |

Não existe tabela compartilhada. Para novos dados tabulares, preserve semântica
de cabeçalhos, leitura e rolagem; não transforme a grade de séries em padrão
universal. Gráficos aceitam medidas calculadas inline, mas não novos temas inline.

`MetricCard` permite `actionLabel` opcional, preservando “Registrar {pilar}” por
padrão. Estatísticas usa “Ver detalhes”, com o pilar no nome acessível, e
`trendLabel` para descrever a série real do gráfico compacto. Valores sem esforço
pontuado usam “—” e explicação explícita. Não preencha `trend` com exemplos fictícios.

O [painel de Estatísticas](../../apps/web/src/modules/statistics/README.md) usa
tokens do tema, `data-area`, `.filter-button` e `CustomDatePicker` mensal. A paisagem
tem alternativa SVG e tabela textual; o heatmap possui intensidades rotuladas,
grade compacta, arraste horizontal e rolagem local. Esses componentes de domínio
não substituem o Radar.

Interruptor liga/desliga: `label.strength-switch` com `input type="checkbox"`,
`role="switch"`, nome acessível e `.strength-switch-track`, como no Modo Avançado
de Treinos e na personalização de Estatísticas. Não crie outro estilo de switch.

## Modais, alertas e estados

- `FinancialConfirmation` usa `<dialog>`, título associado, cancelamento por
  Escape e restauração do foco. É específico de Finanças, não um modal global.
- Calendário usa diálogo próprio; seletor usa listbox. Formulários de ficha são
  inline.
- [FormDialog](../../apps/web/src/shared/components/FormDialog.tsx): janela
  modal de **formulário** (top layer nativo, rolagem interna, no alto da tela
  no celular), com foco no primeiro campo a preencher, Esc e “Fechar”, e
  fechamento bloqueado durante `busy`. Usada pelas Ações rápidas e pelos
  registros de Conhecimento (botões no topo da página abrem o formulário; nada
  fica aberto sem motivo). Classes `.quick-dialog*`, mantidas da origem. Para
  revisar ou confirmar uma operação, use `StatusDialog`.
- [FeedbackToast](../../apps/web/src/shared/components/FeedbackToast.tsx) com
  [useToast](../../apps/web/src/shared/hooks/useToast.ts): confirmação visual
  **transitória e não bloqueante** de um registro concluído, no topo da tela
  (acima da navegação, sem cobrir o botão de ação rápida). Tons `success`
  (ícone `check`), `celebrate` (ícone `trophy`, ex.: livro concluído) e `error`
  (falha de gravação, anunciada como alerta). Título curto, detalhe com o dado
  real e ação opcional (ex.: “Desfazer”); some em 4,5 s (7 s com ação), pausa
  com mouse ou foco e tem “Fechar aviso”. Um aviso por vez. Anuncie sucesso só
  depois de `whenSaved()`. Erros de campo continuam no `RecordForm`; revisões e
  operações maiores continuam no `StatusDialog`. Usado em Conhecimento, com o
  destaque `data-highlighted` (contorno neutro que se apaga em 1,6 s, sem pintar
  a linha) no item criado ou alterado. Avanços de leitura não usam esse
  destaque: o botão rápido tocado acende um brilho verde sutil de 450 ms
  (`QuickAddButtons`) e a barra do livro cresce suavemente na cor do pilar
  (`BookProgress`). Com movimento reduzido, só um contorno breve e a largura
  mudam. As Ações rápidas mantêm o aviso próprio junto ao botão.
- [StatusDialog](../../apps/web/src/shared/components/StatusDialog.tsx): diálogo
  modal compartilhado para **revisar** uma operação antes de executá-la
  (`tone="review"`, ícone `clipboard`) e **confirmar** que ela foi concluída
  (`tone="success"`, ícone `check`), ou **avisar** que uma ação foi recusada
  (`tone="warning"`, ícone `lock`, só a ação “Entendi”). Props: título, mensagem, `summary`
  (`dl` com rótulo e valor reais), conteúdo opcional (avisos com
  `.status-dialog__notice`), `error` (`role="alert"`), ação principal com
  `ActionButton` e secundária com `.filter-button`, `busy` (botões desabilitados,
  rótulo de andamento, `aria-busy` e Escape bloqueado) e `returnFocus` quando a
  origem sai da tela. Foco inicial configurável, Escape fecha quando seguro e o
  foco volta à origem. Abre uma vez por montagem: troque a `key` para outra
  etapa. Fica no top layer (acima do menu inferior), com rolagem interna, largura
  máxima de 440 px e animação curta desativada em movimento reduzido. Usado na
  confirmação da importação e na revisão/confirmação da finalização de treinos.
  Só anuncie sucesso depois de `whenSaved()` (ver
  [persistência](../architecture/transactional-persistence.md)); não use para
  exclusões, que seguem com `ConfirmAction`.
- Erro: `.record-error` com `role="alert"`. Feedback: `RecordFeedback` com
  `aria-live="polite"`; alguns módulos usam `role="status"`.
  Associe o erro ao campo com `aria-describedby` quando aplicável; uma rejeição
  de formulário não deve ser anunciada apenas como mensagem de sucesso/status.
- Vazio: `Empty` / `.record-empty`, ou conteúdo contextual como `.workout-empty`.
  Explique a próxima ação; não preencha gráficos com progresso fictício.
- Hover/foco/desabilitado variam por controle. `ActionButton` usa gradiente de
  hover, outline de 2 px, offset de 3 px e opacidade 0.45 quando desabilitado.
  `CustomSelect` usa borda/outline próprios e opacidade 0.5.
- Não existe spinner ou componente global de carregamento. Se houver operação
  assíncrona, indique status, evite reenvio duplicado e mantenha o nome acessível.
  Não anuncie “salvo” enquanto a operação ainda estiver pendente.

Os cartões da carteira financeira ([InvestmentCard](../../apps/web/src/modules/finances/InvestmentCard.tsx))
usam `.panel` e mostram só duas ações: a principal da categoria (“Aportar”,
“Comprar mais”, “Comprar”) com `ActionButton` e o gatilho “Mais ações”
(`ActionMenu`), que reúne as secundárias, Editar e Excluir (com confirmação).
“Ver detalhes” usa `.text-action` e concentra notas longas, horário da cotação,
custos e operações recentes, sem repetir ações. Valores reutilizam a regra de
`.record-summary dd` e as métricas seguem as linhas `dt/dd` do `MetricCard`. A
grade usa `subgrid` para alinhar cabeçalho, conteúdo, ações e rodapé entre cartões
da mesma linha. Um teste e a auditoria visual falham se surgirem outros botões nos
cartões ou se as ações da mesma linha ficarem desalinhadas. O nome do
investimento fica no rótulo acessível e no título do cartão. Listas de
registros e seus botões permitem quebra de títulos longos sem alargar a página.

## Menu de ações

[ActionMenu](../../apps/web/src/shared/components/ActionMenu.tsx) agrupa ações
secundárias de um item. O gatilho é `.text-action` com seta (`chevron`),
`aria-haspopup="menu"` e `aria-expanded`. O painel usa `useAnchoredPopover`
(portal, posição dentro da viewport, clique fora, saída animada e movimento
reduzido) e as classes visuais do popup de `CustomSelect`
(`.custom-select__popup` e `.custom-select__option`), sem cores ou medidas novas.
Itens são `menuitem` com ícone do catálogo e nome acessível iniciado pelo texto
visível. Teclado: Enter, Espaço ou setas abrem; setas, Home e End percorrem as
opções habilitadas; Escape fecha e devolve o foco ao gatilho; Tab fecha. Ações
destrutivas continuam abrindo a confirmação correspondente. Use-o quando um item
tiver uma ação principal e outras secundárias; não substitui `CustomSelect` para
escolha de valores.

## Ações rápidas

[QuickActions](../../apps/web/src/app/quick/QuickActions.tsx) é o acesso global
para registrar Treino, Sono, Leitura e Finanças sem trocar de página. Fica dentro
da navegação (`Navigation` recebe o conteúdo como `children`):

- Abaixo de 1024 px: botão circular “+” (48 px, gradiente das ações primárias)
  ao lado do botão de voz, no grupo `.global-actions` centralizado logo acima da barra inferior, posicionado em relação à própria
  barra (sem medidas por largura de tela). Herda a camada da navegação (30):
  diálogos nativos, ajudas “?” (80) e avisos de conquista (60) ficam acima.
  Some enquanto houver `.workout-sticky-actions` (edição de ficha), para não
  cobrir “Salvar”.
- A partir de 1024 px: botão “+ Ação rápida” abaixo da lista da navegação
  lateral; o painel abre à direita e sobe se passar da janela.
- Nome acessível “Abrir ações rápidas” / “Fechar ações rápidas”,
  `aria-expanded`; o “+” gira para “×” com o menu aberto.
- Menu (`role="dialog"`, título “Ações rápidas”): grade 2 × 2 com ícone na cor
  do pilar (`data-area`), etapas internas para Treino e Finanças com “Voltar”.
  Setas, Home e End percorrem os itens; Esc volta da etapa ou fecha e devolve o
  foco; clique fora fecha sem roubar o foco.
- Formulários: modal nativo `.quick-dialog` (top layer), no alto da tela no
  celular (longe do teclado virtual), com os mesmos componentes das páginas
  (`SleepForm`, `ReadingForm`, `BookForm`, `MovementForm`). O sucesso só é
  anunciado (região `aria-live`) depois de `whenSaved()` confirmar a gravação;
  falhas mantêm o formulário e os dados, sem reaplicar o comando.
- Apresentação da primeira utilização: balão não modal com “Entendi”, que não
  rouba o foco nem aparece durante treino em andamento. A preferência fica em
  `life-rpg:quick-actions` (localStorage), fora do estado do jogador.
- Pode ser ocultado em Configurações (“Mostrar Ações Rápidas”); ver
  [Configurações](#configurações).

## Configurações

[SettingsPage](../../apps/web/src/app/settings/SettingsPage.tsx) é uma tela única
(`/configuracoes`), igual no celular e no computador; só o acesso muda:

- Abaixo de 1024 px: [SettingsEntry](../../apps/web/src/app/settings/SettingsEntry.tsx)
  no Perfil (`.panel`, engrenagem `settings`, “Configurações” e seta). A barra
  inferior continua com cinco abas; durante Configurações a aba Perfil fica
  destacada (`data-settings-parent`) e “Voltar ao Perfil” (`.text-action`) e o
  Voltar do sistema retornam pelo histórico.
- A partir de 1024 px: item `.nav-item` com engrenagem em `.sidebar-footer`,
  empurrado ao rodapé da navegação lateral por `margin-top: auto` (sem posição
  absoluta), separado por um filete e com `aria-current="page"` quando aberto.
  Fica disponível mesmo com Ações rápidas e Comando por voz ocultos. A
  navegação lateral atual não tem modo recolhido.
- Seção _Interface_: [SettingSwitch](../../apps/web/src/app/settings/SettingSwitch.tsx)
  reutiliza `.strength-switch` (checkbox `role="switch"`, rótulo inteiro
  clicável, descrição em `aria-describedby`). As preferências ficam em
  `life-rpg:interface-settings` (localStorage versionado, padrão ativado, fora
  do `PlayerState` e dos backups) e são aplicadas na hora.
- Botões globais: sem nenhum ativo, `.global-actions` não é montado e o conteúdo
  reserva só a barra (`pb-28`); com um, o grupo centraliza o botão único de
  48 px. Desativar o Comando por voz desmonta o botão, cuja limpeza encerra a
  escuta. Sem Ações rápidas, o diálogo de voz não oferece “Abrir ações rápidas”.
- Seção _Pilares_ (modulação):
  [PillarModulesSettings](../../apps/web/src/app/settings/PillarModulesSettings.tsx)
  reutiliza o mesmo `SettingSwitch`, um por pilar. Tentar desativar o último
  pilar ativo abre um `StatusDialog` `tone="warning"` (“Mantenha ao menos um
  pilar ativo”, ação “Entendi”) e o interruptor continua ligado. Diferente da seção
  _Interface_, a escolha fica no `PlayerState` (`modules`), porque altera XP e
  classe ([regras](../four-pillars.md#modulação-dos-pilares)).
- Pilar desativado na interface: atributo `data-pillar-disabled` (tons de cinza
  e opacidade reduzida, ainda focável) nos atalhos `PillarLinks`, no
  `MetricCard` do painel (`inactive`, ação “Pilar desativado”) e nas cartas da
  galeria de classes. A página do pilar mostra `PillarDisabledNotice`, com
  `ActionButton` “Ativar em Configurações”; as Ações rápidas omitem o pilar.
- Seção _Gerenciamento de dados_: o mesmo `DataBackup` (exportar/importar) e
  `StorageBackups` que ficavam no Perfil, sem outro formato de arquivo.

## Comando por voz

[VoiceCommandButton](../../apps/web/src/modules/voice-commands/VoiceCommandButton.tsx)
fica no grupo `.global-actions`, ao lado do “+” das Ações rápidas, com o mesmo
tamanho (48 px). No celular é um círculo grafite com borda vermelha discreta e
ícone `mic`; ouvindo, ganha borda e anel vermelhos (sem brilho intenso). No
computador é “Comando por voz” abaixo de “Ação rápida”. A janela é um modal
nativo (`.voice-dialog`) com estados explícitos (solicitando permissão,
“Ouvindo...”, frase reconhecida, cartão de confirmação com Editar, Cancelar e
Confirmar). Editar abre os formulários existentes de cada pilar. Regras,
formatos e limitações: [README do módulo](../../apps/web/src/modules/voice-commands/README.md).

## Novidades da versão

[WhatsNewDialog](../../apps/web/src/app/whats-new/WhatsNewDialog.tsx) é um modal
nativo (`.whats-new-dialog`, top layer) centralizado, de até 600 px, com fundo
grafite, borda e detalhes vermelhos e entrada de 200 ms (sem animação com
`prefers-reduced-motion`). Cabeçalho (rótulo da atualização, título, descrição
e × “Fechar novidades da versão”) e rodapé (`ActionButton` “Começar a usar”,
foco inicial) ficam fixos; só a lista de cartões rola. Os cartões são
informativos, agrupados por área, em uma coluna no celular e duas a partir de
640 px. Escape fecha e o foco volta à origem. No Perfil, a seção “Novidades da
versão” usa `.filter-button` (“Ver novidades”). Regras de exibição e manutenção
do catálogo: [README do módulo](../../apps/web/src/app/whats-new/README.md).

## Finanças: abas, áreas recolhíveis e formulários sob demanda

Componentes locais de [FinanceLayout](../../apps/web/src/modules/finances/FinanceLayout.tsx),
restritos ao módulo Finanças até que outra tela precise do mesmo contrato:

| Componente           | Uso                                                                                                          |
| -------------------- | ------------------------------------------------------------------------------------------------------------ |
| `FinanceTabs`        | [Tabs oficial](../../apps/web/src/shared/components/Tabs.tsx) com o bloco de estilos `finance-tabs`          |
| `Disclosure`         | Usa o [Disclosure oficial](../../apps/web/src/shared/components/Disclosure.tsx); a cópia local foi removida  |
| `InlineForm`         | Envolve um `RecordForm` aberto sob demanda: foca o primeiro campo e devolve o foco ao controle que o abriu   |
| `DeleteConfirmation` | Exclusões financeiras via `FinancialConfirmation`, com “Confirmar exclusão” e cancelamento sem alterar dados |
| `SwitchField`        | Interruptor de formulário financeiro sobre o padrão oficial `.strength-switch` (`role="switch"`)             |
| `PrivacyToggle`      | Botão de olho (`.filter-button` 44 × 44 px, `aria-pressed`, `.active` quando ligado) que oculta valores      |
| `EssentialField`     | Classificação opcional da despesa com `CustomSelect` (Não informado, Essencial, Não essencial)               |
| `CategoryField`      | Categoria por `CustomSelect`: mais usadas do tipo no topo, depois as categorias fixas                        |

`Actions` aceita `cancel` para o rótulo do cancelamento (padrão “Cancelar edição”;
formulários de criação usam “Cancelar”). A seta gira sem transição com
`prefers-reduced-motion: reduce`. Formulários continuam inline: popovers de
`CustomSelect`/`CustomDatePicker`/`CustomTimePicker` usam portal e não devem ficar sob um `<dialog>` modal.

Ações de item em listas exibem só a ação (“Editar”, “Editar livro”, “Excluir
investimento”) e levam o nome do item no `aria-label`, que começa pelo texto
visível (ex.: `Editar livro Meditações`). Não repita títulos longos no texto do
botão. Rótulos de botões e abas usam maiúscula só na primeira palavra
(“Importar treino”), exceto nomes próprios como Quests e os pilares.

Quantidades com substantivo usam `plural` de
[shared/lib/plural.ts](../../apps/web/src/shared/lib/plural.ts): `1 treino`,
`2 treinos`, `1 série válida`.

Na importação, `.strength-stack` combinado com `.strength-confirm` mantém a pilha
vertical. A criação de fichas mostra somente a barra de ações do seletor enquanto
ele está aberto; a barra da etapa fica oculta nesse estado.

## Retrato do jogador e galeria de classes

[PlayerPortrait](../../apps/web/src/modules/profile/PlayerPortrait.tsx) é local ao
módulo Perfil e é renderizado por `PlayerHeader` na Visão geral (tamanho padrão)
e no Perfil (`variant="profile"`, retrato ampliado e moldura dupla). Imagem sem
corte, tokens existentes e espaço estável para evitar deslocamentos. O slot
`actions` do cabeçalho recebe os `ActionButton` “Editar perfil” (ícone `edit`,
abre `/perfil/editar`) e “Explorar classes”. Em Editar perfil, a escolha de
gênero usa `.filter-button` com `.active` e `aria-pressed` num grupo rotulado.

[ClassGallery](../../apps/web/src/modules/profile/ClassGallery.tsx) apresenta as
seis classes e as 24 cartas originais. Reutiliza `.text-action` (voltar e “Ver
detalhes”), `.filter-button` com `.active` (outras classes) e `.panel`. As cores
vêm de `data-class` → `--class-color`, que aponta para os tokens dos pilares ou
para os tokens de classe. Cartas de evolução são botões com `aria-pressed`;
estágios futuros usam ícone `lock`, rótulo “Bloqueado” e a arte esmaecida, que
fica nítida ao selecionar. Consulte o
[contrato, estágios e rotas](../../apps/web/src/modules/profile/README.md#galeria-de-classes).

## Conquistas

Componentes do módulo [gamification](../../apps/web/src/modules/gamification/README.md#conquistas):
`AchievementMedal` (medalha WebP decorativa, `aria-hidden`, estados e efeitos por
`data-rarity`/`data-state`), `AchievementCard`, `AchievementsSummary` (Início e
Estatísticas, compacto por container query), `AchievementsSection` (Perfil) e
`AchievementUnlockNotice`. Filtros reutilizam `CustomSelect`; "Ocultar galeria"
reutiliza o interruptor `.strength-switch`; a ação reutiliza `ActionButton`.

A notificação de desbloqueio é **não modal** de propósito: aparece durante
formulários e confirmações, então não usa `<dialog>` nem move o foco. Fica acima
do menu inferior no celular e no canto inferior direito no desktop.

## Marca

[BrandLogo](../../apps/web/src/shared/components/BrandLogo.tsx) usa o SVG local LR;
`compact` mostra somente o monograma. Consulte [a identidade visual](brand.md).
`SectionHeading` aceita `eyebrow` opcional, sem espaço reservado quando ausente.

## Ícones

[Icon](../../apps/web/src/shared/components/Icon.tsx) é o catálogo SVG tipado por
`IconName`, com `currentColor`, `viewBox="0 0 24 24"`, traço 1.65 e tamanho padrão
20 px. As ações padronizadas usam 18 px. Ícones são decorativos (`aria-hidden`);
o nome acessível pertence ao botão ou texto acompanhante. Não adicione biblioteca
de ícones para reproduzir um símbolo que já existe.

## Anatomia interativa em Treinos Avançados

O [Mapa muscular](../../apps/web/src/modules/workouts/advanced/muscle-map/README.md)
é local ao módulo: regiões SVG selecionáveis, lista alternativa de botões de
44 px, duas abas com navegação por setas e `CustomSelect` de período. Título
local de 24 px, detalhes abaixo em contêineres menores e painel lateral a partir
de 820 px de largura disponível. A geometria anatômica não dita o tamanho dos
controles alternativos. Cores e borda de seleção também possuem rótulos textuais.

O mapa cardiorrespiratório da Corrida
([CardioMap](../../apps/web/src/modules/workouts/running/CardioMap.tsx)) usa o
mesmo cabeçalho, abas de modo, legenda e faixas de cor (`.muscle-v2-*`,
`.muscle-tone-*`). A figura é uma ilustração anatômica em domínio público
([procedência](../../apps/web/src/modules/workouts/running/art/PROVENANCE.md)),
em cinza por cima de uma camada da cor da faixa recortada pela própria imagem
(`mask`), com crédito visível abaixo. Não é interativa: a leitura em texto
acompanha a figura.
