const colorLiteral =
  /(^|[\s,(])#[\da-f]{3,8}\b|\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color-mix)\(/i;
const arbitraryColor =
  /(?:^|[\s:])(?:bg|text|border(?:-[trblxy])?|fill|stroke|ring|outline|shadow)-\[(?:#|(?:rgba?|hsla?|oklch|oklab|hwb|lab|lch)\()/i;

/**
 * Rótulos de tempo: data, mês, ano, horário, hora, minuto, segundo, duração,
 * tempo ou período. Um campo numérico com esse sentido deve usar os seletores
 * oficiais (CustomDatePicker com mode date/month/year; CustomTimePicker com
 * mode time/duration). "Dias" (quantidade) não entra.
 */
const temporalLabel =
  /\b(?:datas?|date|m[eê]s(?:es)?|month|anos?|year|hor[aá]rios?|horas?|hour|minutos?|minute|min|segundos?|second|dura[cç](?:[aã]o|[oõ]es)|duration|tempo|time|per[ií]odo)\b/i;

function literalValue(node) {
  if (node?.type === 'Literal') return node.value;
  if (node?.type === 'JSXExpressionContainer')
    return literalValue(node.expression);
  // Template literal: só as partes fixas (`Séries · exercício ${n}`).
  if (node?.type === 'TemplateLiteral')
    return node.quasis.map((part) => part.value.cooked).join(' ');
  return undefined;
}
function attributeValue(node, name) {
  const attribute = node.attributes.find(
    (item) => item.type === 'JSXAttribute' && item.name.name === name,
  );
  return attribute ? literalValue(attribute.value) : undefined;
}

export default {
  rules: {
    'no-visual-drift': {
      meta: {
        type: 'suggestion',
        schema: [],
        messages: {
          buttonType:
            'Declare type="button" ou type="submit" explicitamente para evitar submissões acidentais. Consulte docs/design-system/accessibility.md.',
          select:
            'Use CustomSelect. Consulte docs/design-system/components.md.',
          date: 'Use CustomDatePicker para data/mês. Consulte docs/design-system/components.md.',
          time: 'Use CustomTimePicker para horário. Consulte docs/design-system/components.md.',
          temporalNumber:
            'Campo numérico de data, ano, horário ou duração: use CustomDatePicker (mode "date", "month" ou "year") ou CustomTimePicker (mode "time" ou "duration", com maxHours se passar de 23 h). Consulte "Qual controle usar" em docs/design-system/components.md.',
          numberMode:
            'Evite input type="number" (mostra as setas nativas do navegador): para quantidade inteira use NumberStepper; para decimal, texto com inputMode="decimal". Campo legado mantido precisa ao menos de inputMode. Consulte "Qual controle usar" em docs/design-system/components.md.',
          color:
            'Reutilize tokens de cor ou classes existentes; evite cores literais no JSX. Consulte docs/design-system/colors.md.',
        },
      },
      create(context) {
        function checkText(node, value) {
          if (typeof value !== 'string') return;
          const attribute = context.sourceCode
            .getAncestors(node)
            .findLast((ancestor) => ancestor.type === 'JSXAttribute');
          if (
            (attribute?.name.name === 'style' && colorLiteral.test(value)) ||
            (attribute?.name.name === 'className' && arbitraryColor.test(value))
          )
            context.report({ node, messageId: 'color' });
        }
        return {
          JSXOpeningElement(node) {
            if (node.name.type !== 'JSXIdentifier') return;
            if (
              node.name.name === 'button' &&
              !node.attributes.some(
                (attribute) =>
                  attribute.type === 'JSXAttribute' &&
                  attribute.name.name === 'type',
              )
            )
              context.report({ node, messageId: 'buttonType' });
            if (node.name.name === 'select')
              context.report({ node, messageId: 'select' });
            if (
              node.name.name === 'input' &&
              node.attributes.some(
                (attribute) =>
                  attribute.type === 'JSXAttribute' &&
                  attribute.name.name === 'type' &&
                  ['date', 'month'].includes(literalValue(attribute.value)),
              )
            )
              context.report({ node, messageId: 'date' });
            if (
              node.name.name === 'input' &&
              node.attributes.some(
                (attribute) =>
                  attribute.type === 'JSXAttribute' &&
                  attribute.name.name === 'type' &&
                  literalValue(attribute.value) === 'time',
              )
            )
              context.report({ node, messageId: 'time' });
            if (node.name.name === 'input') {
              const type = attributeValue(node, 'type');
              const inputMode = node.attributes.some(
                (item) =>
                  item.type === 'JSXAttribute' &&
                  item.name.name === 'inputMode',
              );
              if (type === 'number' && !inputMode)
                context.report({ node, messageId: 'numberMode' });
              // Numérico com sentido de tempo: rótulo do próprio campo ou do
              // `Field`/elemento com `label` que o envolve.
              const numeric =
                type === 'number' ||
                attributeValue(node, 'inputMode') === 'numeric';
              if (numeric) {
                const wrapper = context.sourceCode
                  .getAncestors(node)
                  .findLast(
                    (ancestor) =>
                      ancestor.type === 'JSXElement' &&
                      ancestor.openingElement !== node &&
                      attributeValue(ancestor.openingElement, 'label') !==
                        undefined,
                  );
                const labels = [
                  attributeValue(node, 'name'),
                  attributeValue(node, 'aria-label'),
                  attributeValue(node, 'placeholder'),
                  wrapper && attributeValue(wrapper.openingElement, 'label'),
                ];
                if (
                  labels.some(
                    (label) =>
                      typeof label === 'string' && temporalLabel.test(label),
                  )
                )
                  context.report({ node, messageId: 'temporalNumber' });
              }
            }
          },
          Literal: (node) => checkText(node, node.value),
          TemplateElement: (node) => checkText(node, node.value.cooked),
        };
      },
    },
  },
};
