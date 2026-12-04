# Treinos: registro diário, Musculação e Corrida

A página mantém o registro diário **Treinou hoje? Sim/Não**, o calendário e as
estatísticas de frequência. A chave **Modo Avançado — Acompanhamento detalhado de
musculação** começa desativada e salva a preferência automaticamente. Desativá-la
oculta as ferramentas e conserva todos os dados.

## Modalidades

As modalidades ficam em abas oficiais (`Tabs`, bloco `workout-modality`):
**Musculação** (a chave do Modo Avançado e as ferramentas abaixo) e
**Corrida** ([running/](running/)). O registro diário e o calendário ficam
abaixo das abas e valem para todas. A aba inicial é a modalidade registrada
mais recentemente (`initialModality`); sem corridas, abre em Musculação.

**Corrida:** mesmo espaço visual da Musculação avançada (`.strength-workspace`):
“Registrar corrida” no topo, numa janela (`FormDialog`), ao lado de
“Importar do Strava” (secundário, ver [Importar do Strava](#importar-do-strava)),
e quatro abas com
ícone ([WorkoutTabs](WorkoutTabs.tsx), compartilhado com a Musculação),
abrindo em Evolução:

- **Evolução:** resumo dos últimos 7 dias (distância, número de corridas, tempo
  e ritmo médio ponderado pela distância), período de Meu Progresso
  (`PeriodControl`, padrão 1M), totais
  do período, **Distância por semana** (semanas iniciadas na segunda-feira, com
  zero nas semanas sem corrida; em 7D, por dia), no visual de barras do volume,
  e **Ritmo por corrida** (`ProgressChart` com eixo ajustado aos valores e
  ritmo menor no alto). Distância e ritmo ficam em gráficos separados, sem
  dois eixos.
- **Recordes:** todo o histórico, em cartões ([RecordCard](RecordCard.tsx),
  compartilhado com Meu Progresso). **Destaques:** corrida mais
  longa, melhor ritmo (a partir de 1 km) e total acumulado. **Marcas por
  distância:** melhor ritmo em 5 km, 10 km, meia e maratona ou mais; a marca
  ainda não alcançada aparece bloqueada, com `ProgressBar` da maior corrida
  até a distância. **Outras marcas:** mais tempo correndo e maior semana. O
  selo “Recente” marca recordes dos últimos 14 dias. Sem parciais, o recorde
  de 5 km é o melhor ritmo entre corridas de 5 km ou mais; em empate, vale a
  mais antiga.
- **Mapa (cardiorrespiratório):** ver [Mapa cardiorrespiratório](#mapa-cardiorrespiratório).
- **Histórico:** só aparece quando a aba é escolhida; Editar e Excluir
  (`ActionMenu` e `ConfirmAction`), 10 por vez. O formulário pede distância (texto decimal, até
  três casas) e tempo (`CustomTimePicker` com `withSeconds`, digitação `mm:ss`);
  esforço percebido (1 a 10, `NumberStepper`) e observações são opcionais. O
  tipo da corrida (leve, longão, prova…) saiu do formulário e do histórico;
  registros antigos mantêm o `kind` gravado, inclusive ao serem corrigidos.
  Ritmo e velocidade aparecem enquanto a pessoa preenche e nunca são gravados.
  Gravar uma corrida marca o dia como treinado no mesmo comando; excluir não
  desmarca. Velocidades acima de 50 km/h são recusadas como provável erro de
  digitação. A corrida também está nas Ações rápidas, no passo Treino. Dados em
  `records.cardioSessions` (armazenamento v12, ver
  [persistência](../../shared/storage/README.md)).

## Importar do Strava

Botão secundário (`.filter-button`, com a largura do `ActionButton`) ao lado de
“Registrar corrida”; no celular, a ação principal fica em cima. Abre uma janela
([StravaImport](running/StravaImport.tsx)) com o passo a passo para exportar o
arquivo da conta no “?” (`ContextHelp`, montado dentro da janela) e a escolha do
`activities.csv`. Sem API do Strava: o arquivo é lido só no navegador
([stravaCsv](running/stravaCsv.ts), cabeçalho em português ou inglês, até 20 MB).

- **Seleção:** só o tipo “Corrida” com elevação registrada (sinal de GPS). Sem
  elevação é esteira; trilha, corrida virtual, treino, caminhada e pedalada
  ficam de fora.
- **Valores:** distância em metros (a segunda coluna “Distância”, arredondada) e
  tempo em movimento (o decorrido só quando falta). A data é a escrita no
  arquivo, sem horário nem conversão de fuso.
- **Prévia:** corridas novas, distância total, período e o que ficou de fora
  (esteira, outras atividades por tipo, já importadas, sem dados válidos).
  Nada é gravado antes da confirmação.
- **Gravação:** `importCardioSessions` grava o lote e marca os dias como
  treinados num único comando. Cada corrida guarda o `stravaId` (armazenamento
  v12), que impede importar a mesma atividade de novo; corrigir a corrida
  preserva o vínculo. Rotas, localização, frequência cardíaca e os demais campos
  do arquivo não são guardados.

## Mapa cardiorrespiratório

Leitura somente de consulta, com o cabeçalho, as abas de modo, a legenda e as
faixas de cor da Recuperação do mapa muscular (≥ 90%, 70–89%, 50–69%, < 50%,
indeterminado). Não grava nada e não altera XP, Radar, níveis ou classes. Não
mede capacidade nem volume pulmonar, que só a espirometria avalia; o texto da
tela diz isso. Cálculos em [running/cardio.ts](running/cardio.ts).

- **Condicionamento:** VDOT (VO2máx estimado pelo desempenho, ml/kg/min) pelas
  equações de Daniels e Gilbert (1979): custo de oxigênio
  `−4,6 + 0,182258·v + 0,000104·v²` (v em m/min) dividido pela fração
  sustentável `0,8 + 0,1894393·e^(−0,012778·t) + 0,2989558·e^(−0,1932605·t)`
  (t em minutos). Exemplo verificado em teste: 5 km em 25:00 dá 38,3. Entram
  **todas as corridas** de 1,5 km e 3,5 min a 300 min (faixa em que as equações
  foram ajustadas), inclusive as importadas do Strava. Uma corrida leve dá um
  VDOT menor que uma prova, por isso vale o melhor de cada período. O
  percentual é o melhor VDOT dos últimos 90 dias em relação ao melhor de todo o
  histórico (100%). Sem corrida recente, mostra só o melhor histórico.
  **Pendência:** os coeficientes foram conferidos pelo exemplo de 5 km, não
  contra a tabela oficial completa de Daniels.
- **Recuperação aeróbica:** carga de cada corrida dos últimos 14 dias pelo
  método session-RPE de Foster (esforço percebido × minutos; sem esforço
  informado, vale 5 e a tela avisa), com meia-vida de 48 horas contada do fim
  do dia da corrida (estimativa conservadora, como no mapa muscular sem
  horário). Índice `100 × e^(−carga residual ÷ 300)`, limitado a 99%. Escala,
  meia-vida e esforço padrão são escolhas do aplicativo, não medida fisiológica
  validada.
- **Ilustração:** “Human Lungs”, NIAID NIH BioArt Source, domínio público
  ([procedência e adaptações](running/art/PROVENANCE.md)), com crédito visível.

## Organização

`advanced/` separa modelos (`types.ts`), catálogo próprio (`catalog.ts`), validação,
comandos puros, cálculos e componentes. A importação usa Fuse.js no navegador;
não há banco, autenticação, recomendações automáticas de carga ou cronômetro.

As seis abas usam navegação por teclado, seletores/calendários existentes e
formulários responsivos; até 600 px ficam em duas linhas de três
(`--strength-tab-narrow-columns` em [WorkoutTabs](WorkoutTabs.tsx)) e, acima,
numa linha só. O registro diário permanece disponível fora das abas.

- **Minhas fichas:** nome, descrição, exercícios ordenáveis, séries e repetições
  planejadas, observações; criação, edição, duplicação e exclusão confirmada.
  O catálogo inicial contém 17 exercícios. O cadastro aceita exercícios próprios,
  grupos principais/secundários e equipamento opcional. Nomes são comparados sem
  acentos, diferenças de maiúsculas ou espaços repetidos para evitar duplicatas.
- **Registrar treino:** ficha reutilizável ou treino livre, data, exercícios,
  séries de aquecimento/válidas, carga em kg, repetições, RIR opcional e conclusão.
  Campos e observações da sessão são salvos a cada alteração. Uma sessão em
  andamento reaparece ao abrir as ferramentas novamente.
- **Histórico:** consulta, correção e exclusão confirmada de sessões. Cada sessão
  contém uma cópia do nome da ficha, exercícios, grupos musculares e planejamento.
  Editar/excluir fichas ou editar o catálogo não reescreve as sessões existentes.
- **Meu Progresso:** Evolução e Volume de treino do período escolhido
  ([detalhes](#meu-progresso)), com os mesmos cálculos das antigas abas
  Evolução de cargas e Volume de treinamento.
- **Recordes:** marcas de todo o histórico, em cartões, numa aba própria
  ([StrengthRecords](advanced/StrengthRecords.tsx), [detalhes](#recordes)).
  Ficam fora de Meu Progresso porque não dependem do período.
- **Mapa muscular:** anatomia frontal/traseira segmentada incorporada do MuscleMap
  (MIT), com seleção por região, Esforço relativo e Recuperação estimada.
  [Métodos, evidências, mapeamento, créditos e limites](advanced/muscle-map/README.md).
  Somente leitura de sessões reais, sem alterar os registros ou o XP/Radar.

## Meu Progresso

Aba de [MyProgress](advanced/MyProgress.tsx), somente leitura das sessões, com
regras puras em [progress.ts](advanced/progress.ts) sobre os cálculos de
[calculations.ts](advanced/calculations.ts). Ordem: informação principal,
comparação e detalhes opcionais. Explicações ficam nos “?” (`ContextHelp` /
`HelpHeading`, o mesmo componente de Finanças); nome, valor, unidade,
exercício e período continuam visíveis.

**Séries válidas** (base de tudo, inalterada): séries `working` concluídas,
com carga e repetições, em sessões concluídas até hoje (`consideredSets`).
Aquecimento (`warmup`), séries não concluídas e sessões em andamento não
contam. O modelo não tem séries de “reconhecimento” nem séries excluídas
marcadas: uma série removida deixa de existir. Exercícios sem carga adicional
são registrados com 0 kg; o peso corporal não é estimado.

**Período:** o controle existente (7D, 1M, 3M, 6M, 1A; padrão 1M) vale para
Evolução e Volume e aparece por extenso. A aba Recordes usa todo o histórico.

**Evolução:** seletor com os exercícios já treinados (o mais recente primeiro).
**Antes × Agora** usa a série mais pesada (no empate, a de mais repetições) da
primeira e da última sessão do período. A diferença só é declarada quando a
comparação é coerente:

| Situação                                                  | Resultado                            |
| --------------------------------------------------------- | ------------------------------------ |
| Mesma carga                                               | Diferença de repetições              |
| Mais carga e repetições iguais ou maiores (ou o inverso)  | Diferença de carga                   |
| Repetições na mesma faixa (até ±2, `REP_RANGE_TOLERANCE`) | Diferença de carga                   |
| Repetições mais distantes em direções opostas             | “Sem comparação direta” (neutro)     |
| Mesma carga e repetições                                  | “Mesma marca” (neutro)               |
| Um único registro no período                              | “Continue registrando…”, sem gráfico |

Melhora usa `--color-positive`; redução usa o tom moderado do pilar
(`--color-workouts`), com texto descritivo, pois pode ser intencional. O gráfico
principal (`ProgressChart`) mostra a maior carga de cada sessão, com datas,
unidade e só pontos reais. “Outros indicadores” (recolhido) preserva repetições
com a mesma carga, volume válido e RIR médio.

**Volume de treino:** **séries válidas** em destaque e **carga movimentada**
como complemento. A carga movimentada é a soma de carga × repetições das
séries válidas (`volumeForDays`, o mesmo volume válido de antes, sem
aquecimento), exibida em kg; 0 kg conta como série, mas não soma carga.
“Detalhes do volume” preserva a opção de incluir aquecimento, o gráfico por
dia e o volume por sessão e exercício (kg·rep). Os totais fixos de 7 e 30 dias
foram substituídos pelo período selecionado (Semanal = 7 dias, Mensal = 30).

## Recordes

Aba de [StrengthRecords](advanced/StrengthRecords.tsx), em cartões
([RecordCard](RecordCard.tsx), o mesmo visual dos Recordes da Corrida), com as
mesmas séries válidas de Meu Progresso. **Destaques:** maior carga entre todos os
exercícios (exercícios só com 0 kg não contam), melhor sessão (maior carga
movimentada, o mesmo volume válido do Volume de treino) e recordes recentes
(quantos exercícios têm a marca nos últimos 14 dias); cálculo em
`recordHighlights`. **Por exercício:** um cartão por exercício, em ordem
alfabética, com a **maior carga** registrada (série real; empate mantém a
data mais antiga, como em `personalRecords`), repetições, data e treino de
origem. Exercícios só com 0 kg mostram “Sem carga” e o máximo de repetições.
“Outras marcas”, recolhido em cada cartão, mantém maior volume em uma série,
melhor sessão e mais repetições por carga. O selo “Recente” marca recordes
dos últimos 14 dias. Não há 1RM nem outra estimativa, e recordes não dão XP;
correções e exclusões recalculam tudo.

## Importação Rápida de Treinos

No Modo Avançado, **Importar treino → Colar texto → Interpretar treino →
Conferir/editar → Confirmar importação** registra uma sessão inteira. O destino
pode ser uma nova sessão livre, qualquer ficha (A–E ou personalizada) ou uma
sessão existente, inclusive concluída. O título escrito no texto não decide o
destino automaticamente.

Aceita blocos por exercício e linhas compactas, como `Supno reto: 60x10,65x8`,
`Elevação lateral: 12,5kg x 12` e `Crucifixo máquina: 35x12 rir 2`. Cargas
decimais, espaços, maiúsculas, acentos, `x`/`×`, RIR zero e marcadores
`aquecimento`/`válida` são reconhecidos. Sem marcador, o tipo é válida; RIR
ausente continua `null`. Carga e repetições ausentes nunca são preenchidas.

`advanced/importing/` separa normalização (reutiliza a do catálogo), busca Fuse.js,
interpretador, validação, prévia, integração com sessões e confirmação atômica.
A busca inclui catálogo completo, exercícios personalizados, sinônimos e
snapshots do destino, prioriza os exercícios da ficha/sessão nas alternativas e
exige escolha quando há ambiguidade. IDs do catálogo e dos slots existentes são
preservados. Blocos reconhecidos como o mesmo exercício têm suas séries reunidas.

A prévia permite trocar exercícios e editar/adicionar/remover séries, carga,
repetições, RIR e tipo. Avisos identificam cabeçalhos e trechos não interpretados.
Alterar texto, destino ou data exige nova interpretação; cancelar descarta o
rascunho. Nenhum comando de persistência é emitido antes da confirmação.

Exercícios com séries preenchidas no destino exigem decisão individual:
**manter**, **substituir as séries daquele exercício** ou **acrescentar somente
as novas**. Acrescentar compara tipo, carga, repetições e RIR, considerando a
quantidade de séries iguais (três séries iguais continuam sendo três).
Substituição preserva os IDs dos slots reutilizados; séries retiradas são
removidas somente após essa escolha explícita. Exercícios adicionais pertencem
somente à sessão; a ficha permanente e outras sessões não mudam.

Um comando confirma a sessão inteira pelo armazenamento já existente. Repetir
esse comando não duplica a importação; uma trava também impede cliques repetidos.
A janela **Treino importado!** aparece somente depois da gravação confirmada,
com o resumo real do que foi escrito; erros de gravação são explicados na própria
tela de importação ([detalhes](../../../../../docs/workout-text-import.md)).
Se a sessão mudou após interpretar, a confirmação falha e pede nova conferência.
A importação não alterou o contrato v1, o envelope nem as chaves do armazenamento.

Séries importadas são marcadas como realizadas, mas novas sessões ficam **em
andamento** para revisão/conclusão pelo fluxo habitual. Corrigir uma sessão já
concluída recalcula suas estatísticas avançadas. Importar nunca marca o registro
diário, avança rotação, concede XP, altera Radar, classe, nível ou recompensas.

Os testes de `importing/` cobrem interpretação, precisão, aproximações,
sinônimos, ambiguidades, edição da prévia, fichas, conflitos, repetição de
comandos/cliques, snapshots, recarga, compatibilidade e independência do RPG.

## Cálculos e limites

`Volume = soma(carga em kg × repetições)` das séries concluídas consideradas.
Os indicadores e recordes usam séries **válidas** de sessões **concluídas**.
Séries pendentes, sessões em andamento e datas futuras não entram nos históricos.
O editor mostra também o volume parcial da sessão em andamento.

Carga aceita zero (sem carga externa) e valores decimais até 2.000 kg. Repetições
são inteiras de 1 a 1.000; RIR é opcional, inteiro de 0 a 10. RIR vazio permanece
`null`, distinto de zero. A média de RIR usa somente campos preenchidos de séries
válidas concluídas, sem converter ausência em zero.

A última carga/repetições corresponde à última série válida da sessão concluída
mais recente do mesmo exercício até a data da sessão atual, excluindo a própria
sessão em edição. Recordes são projeções do histórico atual e se corrigem após
edições/exclusões. Em empate, a data mais antiga vence; na mesma data, mantém a
primeira ocorrência armazenada. **Melhor sessão** significa maior volume válido
registrado naquele exercício, não uma estimativa de força máxima.

Volume e mapa não medem hipertrofia ou qualidade do treino. O índice de
recuperação do mapa é uma heurística orientativa, não medição fisiológica.

## RPG e registro diário

As fontes de XP, Radar, atributos, quests e classe continuam consultando somente
os registros simples e as fontes históricas existentes. Ativar a chave, criar
fichas, preencher séries/RIR ou conquistar recordes não gera esforço ou XP.

**Concluir sessão** abre primeiro a revisão **Finalizar treino?** (`StatusDialog`)
com dados reais: ficha, data, exercícios realizados, séries válidas concluídas,
volume válido, séries não concluídas e a opção de marcar o dia. Não há duração:
a sessão não registra horário de término. Séries pendentes geram um aviso, mas
nada é apagado ou concluído automaticamente. **Revisar** (ou Escape) fecha sem
alterar a sessão. **Finalizar treino** executa o comando existente uma única vez
(“Finalizando…” bloqueia botões e Escape); as validações atuais continuam e seus
erros aparecem no diálogo. **Treino finalizado!** só aparece após `whenSaved()`
confirmar a gravação; falha ou conflito de gravação são explicados no diálogo.

Ao concluir, a opção **Marcar o dia como treinado ao concluir** usa o mesmo
`upsert` por data do registro diário. A operação grava sessão e registro diário
juntos. Repetir a conclusão, usar várias sessões no mesmo dia ou já ter marcado
Sim não cria outro dia nem outro crédito de XP.

Corrigir a data, excluir ou reabrir uma sessão não apaga nem desloca o registro
Sim/Não existente. Sua correção continua no formulário diário. É possível concluir
novamente marcando explicitamente a nova data. Uma sessão que perde todas as
séries concluídas volta a ficar em andamento e sai dos indicadores avançados.

## Persistência e compatibilidade

O campo opcional `records.advancedWorkouts` tem contrato próprio `version: 1`,
com `enabled`, `exercises`, `plans` e `sessions`. Usa o envelope atual v8 no
IndexedDB canônico; `life-rpg:player-state` permanece como original legado,
conforme a [persistência oficial](../../shared/storage/README.md). Resultados
como recordes, volumes e gráficos são derivados das sessões, sem cópias acumuladas.

Registros antigos sem esse campo continuam válidos; a ausência equivale ao modo
inicial desativado, sem gravar na montagem ou exigir migração destrutiva. O campo
só é criado após uma ação. Quatro pilares, perfil, quests e progressão permanecem
intactos. A validação também protege IDs, referências a exercícios e snapshots.
Falhas de armazenamento mantêm a sessão em memória e exibem o aviso existente.

**IDs de catálogo são contrato salvo.** Fichas, sessões e a revisão de papéis do
mapa referenciam `starterExercises` e `library:*` pelo ID. Não renomeie nem
remova um ID sem migração versionada: os validadores rejeitariam o estado salvo.
Desde a proteção de persistência, isso não apaga dados (o app entra em modo
protegido e preserva o conteúdo), mas impediria o uso normal até a correção.

## Verificação

Os testes de cálculo/comandos e integração cobrem preferência e recarga; fichas e
exercícios personalizados; snapshots; séries com cargas distintas; aquecimento;
RIR nulo/zero; volumes; pontos reais; recordes após correções/exclusões; mapa;
sessões em andamento; confirmação de exclusões; integração diária sem XP extra;
preservação de Radar/classes/quests e compatibilidade do armazenamento.

Verificação visual manual recomendada em 375 px e desktop: ativar a chave, criar
uma ficha, iniciar sessão, registrar aquecimento e séries válidas com cargas
diferentes, concluir com marcação diária, navegar pelas abas e reabrir a página.
Desativar/reativar deve restaurar o conteúdo; Tab e setas percorrem as abas, os
pontos do gráfico e os seletores; mapa e legenda continuam consultáveis por toque.
