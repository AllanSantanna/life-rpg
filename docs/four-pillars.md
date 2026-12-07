# Quatro pilares — registros locais

Os módulos são acessíveis pelos cartões do dashboard, pela aba **Pilares** e
pelas URLs `/financas`, `/treinos`, `/descanso` e `/conhecimento`.
Os registros continuam locais, sem autenticação. Finanças consulta BTC/BRL e PTAX
(USD) públicos e cotações de ações e FIIs pelo proxy `market` da API; os demais
pilares não dependem dessas integrações.

## Registros e cálculos

- **Finanças:** receitas e despesas usam centavos inteiros. Descrição, categoria,
  data e valor são obrigatórios. O mês selecionado filtra totais e histórico.
  Investimentos têm nome, categoria e operações próprias. A aplicação inicial é
  gravada junto ao cadastro, atomicamente. Quantidade × preço determina o custo
  quando os dois são informados. Retiradas não podem deixar saldo aplicado negativo
  em nenhuma data; editar/excluir um aporte também respeita essa validação.
  A carteira distingue custo de aquisição e valor atual manual/estimado. Bitcoin
  usa satoshis, custo médio e cotação pública. O saldo usa uma carteira interna
  única e automática, sem cadastro de contas; aberturas, contas e transferências
  de versões anteriores continuam preservadas e não alteram o fluxo mensal. Patrimônio = disponível + investimentos.
  Consulte [Finanças](../apps/web/src/modules/finances/README.md) para contas,
  vendas parciais, avaliações, gráficos e compatibilidade com os dados anteriores.
  Aportes/retiradas são transferências da carteira: não criam receitas/despesas de
  consumo nem alteram o saldo operacional mensal (receitas menos despesas).
- **Treinos:** um registro por data, com Sim/Não. Salvar novamente substitui o
  registro; excluir remove. Calendário mensal navegável e clicável, frequência nos
  últimos 7 dias e mês selecionado, total e consistência mensal. Consistência =
  dias treinados / dias decorridos do mês. Ausência de registro difere de Não.
  As modalidades ficam em abas: **Musculação** (Modo Avançado opcional) e
  **Corrida** (distância, tempo, tipo, esforço e observações; ritmo e velocidade
  calculados). Registrar uma corrida marca o dia como Sim; o XP continua sendo
  um por dia treinado, sem somar por corrida.
- **Descanso:** um registro de 0–24 horas por data, aceitando vírgula decimal.
  Médias incluem apenas dias registrados; a interface informa a quantidade de
  amostras. Consistência = dias com horas >= meta / dias decorridos do mês. Meta
  pessoal entre 1–24 horas. Alterá-la recalcula consistência e XP das noites salvas,
  sem acumular recompensas. A data fica fixa na edição; para trocar de data,
  remova o registro incorreto e cadastre o dia correto.
- **Conhecimento:** o livro tem título e total obrigatórios; autor, versão ou
  edição (ex.: NTLH), formato (físico, e-book ou audiolivro), capa e anotações
  são opcionais. A busca de dados (Google Books, com Open Library como reserva)
  só preenche o formulário; nada é salvo sem confirmação. O leitor escolhe a
  **unidade de progresso**: páginas ou capítulos no físico e no e-book; minutos
  ou capítulos no audiolivro. Em minutos, a duração total (até 99 h 59 min)
  usa o seletor oficial de duração, e o registro pede **onde a pessoa parou**
  (“Parei em”): o app calcula o tempo ouvido como a posição menos o que já
  estava registrado, mostra o resultado antes de salvar e recusa posição
  anterior à atual ou além do fim. Na correção, a posição exibida é onde
  aquela leitura terminou; a quantidade gravada continua em minutos.
  **Biblioteca e histórico** é uma única seção, recolhida por padrão, com três
  abas para que só uma lista apareça por vez e a página não cresça com o
  acervo: **Linha do tempo**, **Concluídos** e **Anos anteriores**, cada uma
  com a contagem no rótulo. A **Linha do tempo** reúne leituras e sessões de
  estudo agrupadas por dia, com o total do dia sem misturar unidades,
  filtros (Tudo, Livros, Audiolivros, Sessões), capa, marco “Concluiu o livro”,
  menu “Ações” (Editar, Excluir com confirmação) e 7 dias por vez. Vários
  registros do mesmo livro no mesmo dia (toques de +5 páginas, trechos de
  audiolivro) aparecem numa linha com o total do dia e “N registros”; “Ver N
  registros” abre os individuais para corrigir ou excluir. A aba
  **Concluídos** lista os livros terminados em linhas compactas (capa pequena,
  autor, data de conclusão), do mais recente ao mais antigo, 10 por vez, com
  “Editar livro” e “Remover” no menu “Ações”. Na linha do tempo, as
  sessões de audiolivro aparecem junto das demais leituras, com o tempo ouvido e a posição em que pararam (“Audiolivro · 45 min
  ouvidos · parou em 3 h 5 min”); os avisos de confirmação também usam tempo. O total e as leituras ficam nessa unidade, e um
  livro com leituras não troca de unidade. Leituras somam a quantidade de cada
  sessão; edição substitui uma sessão e exclusão remove sua contribuição.
  Progresso nunca excede o total. Diminuir o total abaixo do já lido é
  bloqueado. Concluir um livro registra o restante hoje, mantendo a entrada no
  histórico; editar/excluir essa leitura corrige/desfaz a conclusão. Livros
  finalizados ficam na biblioteca. Livros em andamento mostram o ritmo médio dos
  últimos 14 dias e a previsão de término nesse ritmo. **Sessões de estudo**
  registram tipo (idioma, curso, estudo, podcast, artigo, vídeo-aula, outro),
  assunto, duração (seletor oficial de duração, até 23 h 59 min; gravada em
  minutos), data e anotações. Os indicadores não misturam
  unidades: páginas e capítulos dos últimos 7 dias aparecem separados, e
  “Estudo e áudio” soma os minutos de audiolivros e sessões. A Quest automática
  de páginas e o Comando por voz consideram apenas livros medidos em páginas.
  Nenhum formulário fica aberto na página: no topo, **Registrar leitura**
  (livros e audiolivros; sem livros, **Adicionar livro**), **Sessão de
  estudo** e **Novo livro** abrem o formulário numa janela (`FormDialog`); os três usam `ActionButton`, e
  “Editar” no histórico abre a mesma janela já na correção.
  Cada registro do pilar (livro adicionado, leitura, conclusão, sessão,
  importação, exclusão) mostra uma **confirmação visual** depois da gravação
  confirmada, com o dado real (título, quantidade, progresso) e destaque no
  item alterado; leituras e sessões novas podem ser desfeitas no próprio aviso.
  **Editar livro** abre uma tela própria (`/conhecimento/livro/<id>`) com capa,
  progresso e o formulário; o cadastro da página fica só para livros novos.
  Ao salvar, o app volta para Conhecimento com “Livro atualizado”. Nessa tela,
  **Procurar capa** busca capas no Google Books e no Open Library ao mesmo
  tempo (com título e autor já preenchidos) e mostra só os resultados com
  capa; escolher uma capa a coloca no formulário, e ela é gravada ao salvar.
  **Remover livro** está em Lendo agora, na aba Concluídos e na tela de
  edição: a confirmação informa quantas leituras saem junto e que progresso,
  XP e Radar desses dias são recalculados; não há como desfazer. Livros de
  anos anteriores são removidos um a um na própria estante.
  **Lendo agora** fica no topo da página: cada livro em andamento mostra capa,
  progresso, ritmo e botões rápidos que registram a leitura de hoje com um
  toque (+5, +10 ou +20 páginas; +1 ou +3 capítulos; +15 ou +30 minutos, só os
  que cabem no que falta). O último registro rápido pode ser desfeito no
  próprio cartão. Ao digitar o título de um livro (3 caracteres ou mais), o app
  sugere livros com capa após uma pausa curta na digitação; escolher uma
  sugestão preenche autor, páginas e capa, sem salvar. O gráfico **Livros lidos
  por ano** soma os livros importados (pelo ano informado) e os concluídos na
  biblioteca (pelo ano da conclusão), sem pular anos vazios, com valores ao
  focar cada barra e tabela em “Consultar valores”.
  **Livros lidos em anos anteriores** são um registro histórico à parte da
  biblioteca: o jogador escolhe um ano e cola um livro por linha (opcionalmente
  “Título - Autor”); uma linha só com um ano (ex.: 2023) inicia o grupo daquele
  ano. O app busca capa e autor de cada título (duas consultas por vez, até 200
  livros por importação), mostra a revisão e só grava ao confirmar. Repetições
  do mesmo título no mesmo ano são ignoradas. A aba Anos anteriores mostra um
  ano por vez (o mais recente, ou o recém-importado), escolhido nos botões de
  ano em ordem cronológica, e **não gera XP nem conta para Radar,
  classe ou conquistas**. Um livro cujo título é só um número de quatro
  dígitos (ex.: 1984) precisa do autor na linha para não ser lido como ano.

Datas são civis no fuso local do navegador; os cálculos de intervalos usam dias
inteiros para não depender de horário de verão. Formulários bloqueiam datas futuras.
O dia atual é atualizado ao abrir, a cada minuto e ao retornar à aba. Semana =
últimos 7 dias incluindo hoje; mês = mês calendário. Nenhum registro real é preenchido
com dados fictícios. Os indicadores absolutos do dashboard usam somente registros reais.

## XP sem duplicação

As fórmulas de nível e os prêmios das missões existentes continuam iguais.
Todo jogador começa no nível 1/0 XP; a origem fictícia anterior é removida pela migração v3. Novos registros têm teto por **área/dia**:

| Área         | XP por dia qualificado | Condição                                             |
| ------------ | ---------------------: | ---------------------------------------------------- |
| Finanças     |                     80 | Ao menos uma movimentação, aporte ou retirada válida |
| Treinos      |                    150 | Dia marcado Sim (inclusive por corrida)              |
| Descanso     |                    120 | Sono >= meta pessoal atual                           |
| Conhecimento |                    100 | Ao menos uma leitura ou sessão de estudo             |

Valores financeiros, páginas adicionais e várias entradas no mesmo dia não
multiplicam XP. Cadastrar um investimento sem operação ou um livro sem leitura
não dá XP. Dia Não e sono abaixo da meta não dão XP de registros.

Missões confirmadas pelo usuário são datadas e compartilham o limite de área/dia
com os registros reais. Nenhuma missão começa concluída. Marcar/desmarcar não
acumula recompensas: a projeção calcula uma única recompensa por área/data
qualificada. As duas missões de Descanso compartilham o teto de 120 XP.

XP total = soma dos prêmios dos dias qualificados reais. O nível permanece
`1 + floor(XP_total / 2000)` e a barra usa `XP_total % 2000`. Editar, excluir,
alternar Sim/Não ou mudar a meta recalcula as fontes. Posições iniciais, cotações,
avaliações e transferências entre contas não geram XP. O gráfico semanal usa
somente ações e missões reais datadas, sem saldo inicial ou demonstração.

## Modulação dos pilares

Em **Configurações › Pilares** o jogador desativa os pilares que não usa (por
exemplo, só Finanças, ou só Treinos). Ao menos um pilar fica sempre ativo.

| Efeito de um pilar desativado | Comportamento                                                                                        |
| ----------------------------- | ---------------------------------------------------------------------------------------------------- |
| Interface                     | Atalhos, cartão do painel e classes apagados; a página mostra um aviso; Ações rápidas omitem o pilar |
| Registros                     | Novos comandos do pilar são recusados no `App` (inclusive pelo Comando por voz); cotações continuam  |
| XP                            | Dias qualificados e Quests do pilar (ou com métrica do pilar) não somam XP; os tetos não mudam       |
| Radar e atributos             | O pilar não pontua; as fórmulas são as mesmas, apenas as fontes são filtradas                        |
| Classe                        | A classe do pilar não pode ser atribuída; Mestre exige os quatro pilares ativos                      |
| Dados existentes              | Preservados; reativar devolve o histórico às projeções, sem recompensa extra                         |

XP é uma projeção: desativar um pilar retira dele também o XP já obtido enquanto
estiver desativado, e reativar o restaura. Assim, o jogador nunca acumula mais
XP do que os pilares que usa permitem. Conquistas não dão XP e continuam
calculadas de todos os registros. A escolha é salva em `PlayerState.modules`
(desde a v9) e acompanha o backup. Regras em
[pillarModules.ts](../apps/web/src/modules/records/pillarModules.ts).

## Radar e dados legados

A fórmula existente permanece **70% esforço + 30% frequência**, com escala 0–100,
metas semanais Finanças 3, Treinos 4, Descanso 7 e Conhecimento 5, proporcionais aos
períodos de 7/30/90 dias. Janelas anteriores não se sobrepõem às atuais.

Registros reais fornecem por área/dia: Finanças 1 independentemente de valor;
Treinos 1 para Sim; Descanso `min(horas/meta, 1)`; Conhecimento 1 se houver leitura
ou sessão de estudo (sessões valem como um dia de leitura, sem mínimo de minutos).
Há no máximo 1 unidade por área/dia. Sono parcial contribui proporcionalmente para
o radar, mas só dá XP quando a meta é atingida. Várias atividades financeiras,
leituras ou sessões de estudo no mesmo dia não somam pontos extras.

O histórico fictício não participa das projeções e é retirado pela migração v3.
As missões efetivamente marcadas pelo usuário no catálogo antigo são preservadas
quando eram inicialmente pendentes; a missão já concluída por padrão é descartada.
A data fixa antiga 13/11/2026 é conservada para essas conclusões porque o formato
anterior não armazenava a data do clique. Novas confirmações usam a data real.
XP histórico real não expira; dedicação recente diminui conforme o tempo passa.

Atributos Força/Conhecimento/Riqueza usam os escores reais de Treinos/Conhecimento/
Finanças em 7 dias; Disciplina usa a média dos quatro pilares. As 42 conquistas
derivam dos registros (dias distintos, sequências, semanas, livros concluídos e
organização), conforme o [catálogo](../apps/web/src/modules/gamification/README.md#conquistas).
Não há desbloqueios iniciais nem bônus de XP.

## Persistência e migração

Mesma chave `life-rpg:player-state`; a versão atual é **9** (histórico abaixo:
introduzido na v3). V1/v2 válidas são migradas uma
única vez, normalizando a origem de progresso e retirando dados demonstrativos.
O perfil pessoal, preferências e todos os registros reais são preservados. Falhas
de gravação mantêm o original; versões desconhecidas não são sobrescritas.
[Contrato completo de persistência](../apps/web/src/shared/storage/README.md).
As projeções não são salvas como acumuladores ou valores financeiros novos.

## Verificar no navegador

```bash
nvm use
npm run dev:web
```

1. **Finanças:** adicione uma receita e uma despesa, edite/exclua e selecione um
   mês anterior. Cadastre um investimento (por valor ou quantidade/preço), faça
   aportes e retiradas e confira que o saldo de consumo não muda.
2. **Treinos:** marque Sim, depois Sim novamente. Confira que há um único dia.
   Toque em dias anteriores no calendário para corrigir. Teste Não e remover.
3. **Descanso:** registre 7,5 horas, edite a noite, altere a meta e confira as médias.
4. **Conhecimento:** cadastre livros, registre páginas, tente exceder o total,
   conclua um livro e corrija a leitura de conclusão no histórico.
5. Volte ao dashboard e confira XP, indicadores e radar. Abra Estatísticas pelo
   radar e teste os filtros 7/30/90. Um treino e sua missão na mesma data não
   duplicam recompensa. Missões antigas são identificadas pela data legado.
6. Pressione F5 e feche/reabra no mesmo endereço. Registros e rota devem permanecer.
   DevTools → Application → Local Storage mostra `version: 2` na chave do app.

## Arquivos da implementação

Criados em `apps/web/src/`:

- `modules/finances/{types.ts,calculations.ts,FinancesPage.tsx}`.
- `modules/workouts/{types.ts,calculations.ts,WorkoutsPage.tsx}`.
- `modules/rest/{types.ts,calculations.ts,RestPage.tsx}`.
- `modules/knowledge/{types.ts,calculations.ts,KnowledgePage.tsx}`.
- `modules/records/{types.ts,dates.ts,commands.ts,progression.ts,metrics.ts,form.ts,
RecordUI.tsx,useCommand.ts,useToday.ts,PillarLinks.tsx,records.test.ts}`.
- `app/{views.ts,Pillars.test.tsx,migration.test.tsx}`.

Alterados em `apps/web/src/`:

- `app/{App.tsx,Navigation.tsx,useUrlNavigation.ts,playerState.ts,usePlayerState.ts,
Persistence.test.tsx}`.
- `modules/evolution/{EvolutionPanel.tsx,README.md}`.
- `modules/missions/MissionList.tsx`.
- `shared/components/MetricCard.tsx`.
- `shared/storage/{localStateStorage.ts,localStateStorage.test.ts,README.md}`.
- `shared/styles/index.css` e `test/setup.ts`.

Documentação criada/atualizada: `docs/four-pillars.md`, `README.md`,
`docs/architecture.md` e `docs/product.md`.
