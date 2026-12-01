Componentes visuais reutilizáveis sem regras de domínio.

O [catálogo oficial](../../../../../docs/design-system/components.md) orienta a
escolha de controles. `ActionButton.tsx` fornece a ação primária padronizada,
usada por “Importar treino” e “Nova ficha”; suas medidas e tokens estão no
[guia de espaçamentos](../../../../../docs/design-system/spacing.md).
Os detalhes de interação de seleção e calendário permanecem abaixo.

## CustomSelect

`CustomSelect.tsx` é o seletor compartilhado do aplicativo, sem dependências adicionais.
Aceita modo controlado (`value`/`onChange`) ou não controlado (`defaultValue`);
`label` e `options` definem a apresentação. Opções podem ter ícone, cor de área e
estado desabilitado. `compact` é usado na ordenação; `name` inclui um input oculto
com o valor real para `FormData`. Não grava em storage. `describedBy` e `invalid`
associam dicas e erros ao campo.
O botão continua rotulado dentro de `Field` e mostra o texto da opção escolhida.
No modo não controlado, alterações de `defaultValue` não sobrescrevem a escolha;
opções removidas usam a primeira disponível, sem disparar `onChange`. Seleções
vazias/desabilitadas não enviam um valor inválido em `FormData`. Os formulários
reiniciam as escolhas pelos mesmos IDs/revisões que já utilizavam.

Combobox de seleção única com `aria-expanded`, `aria-controls`,
`aria-activedescendant`, listbox/option, `aria-selected` e `aria-disabled`.
O foco fica no botão; setas, Home e End movem a opção ativa sem alterar o valor.
Enter/Espaço confirmam, Escape cancela e restaura foco, Tab fecha e segue a ordem
normal. Letras buscam pelo início do rótulo, ignorando acentos. Itens desabilitados
são ignorados na navegação e não podem ser escolhidos. Clique no controle alterna
a lista; clique fora e foco fora fecham sem roubar foco do destino.

A lista usa portal no `document.body`, posicionamento fixo e limites do viewport,
inclusive `visualViewport`, para evitar recortes por formulários/cartões. Recalcula
posição em scroll/resize, abre acima se necessário e tem rolagem interna e opções
com alvo de 44 px. A saída animada fica inerte e oculta da árvore de acessibilidade;
timers e listeners são limpos ao desmontar. Movimento reduzido desativa as animações.

`CustomSelect.test.tsx` cobre interação, teclado, foco, formulários, opções
desabilitadas, movimento reduzido e posicionamento em viewport móvel/redimensionado.
Os testes de Quests verificam integração com edição, filtros, recarga e conclusão.

É usado em Quests, Finanças (contas, transferências, receitas/despesas, categorias,
aportes/vendas, posição inicial, avaliações e BTC/sats) e Conhecimento (livro da
leitura). O único `<select>` nativo é a exceção documentada do tipo de série em
`SessionPanel` ([catálogo](../../../../../docs/design-system/components.md)). Os testes
`app/SelectControls.test.tsx` verificam contas/transferências/avaliações e leitura
em livros diferentes, com correção, recarga e preservação dos outros pilares.
As suítes financeiras também cobrem Bitcoin, USD e caixinhas com esses controles.

## Disclosure

`Disclosure.tsx` é a seção recolhível oficial, usada por Finanças (históricos e
“Ver detalhes” dos cartões) e pelo Mapa muscular. Props: `title`, `label`, `level`
(2–6), `defaultOpen`, `className`, `variant`, `count`, `hint` e `animated`. O
botão do título tem `aria-expanded` e `aria-controls`; a seta gira sem transição
com movimento reduzido. Sem `hint`, a seta fica direto no botão; sem `animated`,
o conteúdo aparece sem animação (comportamento de Finanças). Com `animated`, entra
com fade curto, desligado por `prefers-reduced-motion`. O conteúdo só é montado
aberto. Para reiniciar (outro item, outro período), o pai troca a `key`.

## NumberStepper

`NumberStepper.tsx` é o controle oficial de quantidade inteira e substitui o
`input type="number"` nativo, cujas setas variam por navegador e destoam do
tema. Campo de texto com `inputMode="numeric"` (aceita só dígitos) entre “−” e
“+”, com estilos próprios em `NumberStepper.css`. O campo vem primeiro no DOM
para o `Field` o nomear; a grade posiciona os botões nas laterais. Botões com
`tabIndex=-1` e nomes “Diminuir/Aumentar {label}”; pelo teclado, ↑/↓ ajustam
de `step` em `step` e PageUp/PageDown de 10 em 10, sempre dentro de
`min`/`max`. Fora do intervalo, `setCustomValidity` impede o envio. Usado em
páginas e capítulos de Conhecimento.

## CustomTimePicker

`CustomTimePicker.tsx` substitui o `input type="time"` nativo, cuja aparência
varia por sistema operacional. Valor controlado `HH:mm` (24 horas) ou `""` para
horário desconhecido; não cria horário ao abrir nem ao navegar. Props: `label`,
`value`, `onChange`, `required`, `disabled` e `describedBy`.

O gatilho reutiliza `.custom-select__trigger` com ícone de relógio. O painel
reutiliza `.custom-calendar` (diálogo modal em portal, cabeçalho, digitação,
rodapé, animação e movimento reduzido); só as colunas `.custom-time-picker__*`
são novas. Duas listas (`role="listbox"`): horas 00–23 e minutos 00–59. Tocar
na hora leva o foco aos minutos; tocar no minuto confirma e fecha. Teclado:
setas, Home/End e PageUp/Down (5 em 5) movem a opção; →/← trocam de coluna;
Enter/Espaço avançam ou confirmam. **Confirmar** aplica a escolha, **Agora**
usa o horário local, **Limpar** (somente se opcional) remove o horário. Escape e
clique fora cancelam e devolvem o foco ao controle. **Digitar horário** aceita
`15:30`, `1530` ou `9:05`, com máscara numérica; valores fora de 00:00–23:59
exibem erro acessível. No celular, opções têm 44 px e o diálogo, na camada
superior, fica acima da navegação inferior e dentro do viewport visual.

## CustomDatePicker

`CustomDatePicker.tsx` substitui todos os campos nativos de data e mês, mantendo
os valores ISO `AAAA-MM-DD` / `AAAA-MM` em `FormData` e nos callbacks. Aceita
`value`/`onChange` ou `defaultValue`, `name`, `min`, `max`, `required`, `readOnly` e
`disabled`. Na tela, datas são DD/MM/AAAA e meses MM/AAAA. Campos opcionais podem
ser limpos; abrir/navegar no calendário não cria uma data nem grava registros.

O controle abre um diálogo com grade de dias, escolha de mês/ano, navegação e
Hoje/Mês atual. Setas movem o foco, Home/End vão às extremidades da semana/linha,
PageUp/Down mudam mês e Shift+PageUp/Down mudam ano. Enter/Espaço selecionam o dia
focado. Escape e clique fora cancelam; o foco retorna ao controle. Tab/Shift+Tab
percorrem os controles do diálogo. O campo **Digitar data/mês** aceita o formato
local e ISO, com máscara numérica; **Aplicar** confirma sem submeter o formulário.

Datas inexistentes e escolhas fora da faixa são bloqueadas. Uma entrada visualmente
oculta participa da validação do formulário; sua mensagem nativa é suprimida e o
calendário apresenta o erro acessível. Campos somente de leitura conservam a data
e o envio do valor, sem permitir alterá-la. A seleção evita conversões de fuso.

`useAnchoredPopover.ts` compartilha geometria, resize/scroll, fechamento e movimento
reduzido com `CustomSelect`. O calendário usa `dialog.showModal()` com fallback,
portal, foco na grade e fechamento de backdrop; limita largura/altura ao viewport,
inclusive quando o teclado móvel encobre o campo. Ao fechar, o diálogo sai da
camada modal antes de animar, sem prender o foco no conteúdo inerte.

`shared/dates/calendar.ts` contém as mesmas funções civis anteriormente em
`modules/records/dates.ts`, que continua reexportando os nomes para compatibilidade.
`shared/dates/picker.ts` cuida de máscara, leitura, limites e navegação sem alterar
regras financeiras, XP ou Radar. Os testes de calendário cobrem datas bissextas,
viradas de mês/ano, teclado, foco, limites, limpeza, formulários e viewport móvel;
`app/CalendarControls.test.tsx` verifica Finanças, Treinos e Quests. As suítes já
existentes cobrem também aquisição antiga, caixinhas, sono e leituras.
