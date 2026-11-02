# API Mock Studio --- Design System

**Versão:** 1.0\
**Direção visual:** Carbon & Signal / Precision Engineering\
**Plataforma:** Aplicação desktop\
**Tema principal:** Dark\
**Densidade:** Balanced

------------------------------------------------------------------------

## 1. Princípios de design

O API Mock Studio é uma ferramenta técnica para configurar, executar e
diagnosticar mocks de integrações HTTP. A interface deve transmitir
precisão, controle e confiabilidade, sem parecer um dashboard SaaS
genérico.

Princípios:

-   **Clareza operacional:** priorizar informação útil, estados e ações.
-   **Precisão:** apresentar identificadores, métodos, endpoints e
    payloads com hierarquia consistente.
-   **Baixo ruído visual:** evitar cores fortes sem significado,
    gradientes decorativos e excesso de cards.
-   **Consistência:** componentes equivalentes devem ter a mesma
    aparência em todas as telas.
-   **Densidade equilibrada:** mostrar informação suficiente sem
    comprimir a leitura.
-   **Feedback semântico:** cor deve comunicar ação, seleção ou estado
    --- nunca servir apenas como decoração.

## 2. Identidade visual

### 2.1 Conceito

**Carbon & Signal** combina superfícies escuras e neutras com um único
acento de marca: Signal Orange. A interface deve lembrar uma ferramenta
de engenharia de precisão, com estrutura organizada, divisores discretos
e tipografia legível.

### 2.2 Logo

O símbolo oficial é o **AM Ribbon Mark**: uma forma contínua, geométrica
e tridimensional que combina as letras A e M como uma fita.

Regras:

-   Preservar exatamente a geometria do símbolo principal.
-   Não acrescentar extensões, pés, hastes ou elementos vermelhos.
-   Não substituir por hexágono genérico, camadas, `</>` ou outro ícone.
-   As variantes devem alterar somente as cores, nunca a geometria.
-   Não redesenhar o símbolo de forma simplificada sem aprovação.

Variantes oficiais:

1.  **Principal (dark):** símbolo laranja e prata; lettering branco e
    laranja; fundo escuro.
2.  **Positiva (clara):** símbolo laranja e prata; lettering preto e
    laranja; fundo claro.
3.  **Branca:** símbolo e lettering inteiramente brancos.
4.  **Preta:** símbolo e lettering inteiramente pretos.

As versões monocromáticas devem manter volume, proporções e desenho do
símbolo original.

## 3. Cores e tokens

### 3.1 Paleta base

  --------------------------------------------------------------------------
  Token              Nome                               Hex Uso
  ------------------ ---------------- --------------------- ----------------
  `color.signal`     Signal Orange                `#FF7A00` Ação primária,
                                                            seleção ativa,
                                                            foco e
                                                            assinatura da
                                                            marca

  `color.amber`      Amber                        `#FF9F3D` Hover, active e
                                                            destaque
                                                            secundário

  `color.carbon`     Carbon                       `#0B0E13` Fundo principal

  `color.graphite`   Graphite                     `#151B23` Superfícies e
                                                            painéis

  `color.elevated`   Elevated                     `#1C2530` Superfícies
                                                            elevadas,
                                                            popovers e
                                                            controles

  `color.slate`      Slate                        `#2A3440` Bordas,
                                                            divisores e
                                                            elementos
                                                            neutros

  `color.ash`        Ash                          `#94A0AE` Texto secundário
                                                            e ícones neutros

  `color.cloud`      Cloud                        `#E8EDF2` Texto primário

  `color.success`    Success                      `#22C55E` Estado de
                                                            sucesso

  `color.warning`    Warning                      `#EAB308` Avisos e atenção

  `color.error`      Error                        `#EF4444` Erros e ações
                                                            destrutivas

  `color.info`       Info                         `#3B82F6` Informação
                                                            contextual
  --------------------------------------------------------------------------

### 3.2 Uso semântico

-   **Signal Orange:** reservar para ação primária, item selecionado,
    foco e pequenos destaques de marca.
-   **Success:** indicar operação concluída, estado ativo quando isso
    representar sucesso operacional e respostas 2xx.
-   **Warning:** indicar atenção, expiração próxima e respostas 4xx
    quando apropriado.
-   **Error:** indicar falha, erro crítico e respostas 5xx.
-   **Info:** indicar informação contextual, sem competir com o laranja.
-   **Slate/Ash:** usar para estados neutros, metadados, elementos
    secundários e conteúdo sem semântica especial.

### 3.3 HTTP Methods

Todos os métodos HTTP usam o mesmo tratamento neutro. Não atribuir uma
cor diferente para GET, POST, PUT, PATCH ou DELETE.

-   Fundo: `color.elevated` ou `color.graphite`.
-   Texto: `color.cloud`.
-   Borda: `color.slate`.
-   Sem glow, saturação ou cores específicas por método.

O método é um identificador, não um estado.

### 3.4 HTTP Status

Usar cores semânticas de forma moderada:

  Faixa   Semântica                   Token
  ------- --------------------------- ------------------------
  2xx     Sucesso                     `color.success`
  3xx     Redirecionamento / neutro   `color.info` ou neutro
  4xx     Erro do cliente / atenção   `color.warning`
  5xx     Erro do servidor            `color.error`

Aplicar a cor preferencialmente em texto, ponto de estado, borda ou
badge discreto. Evitar grandes áreas preenchidas com cores saturadas.

### 3.5 Regras de contraste e intensidade

-   Não usar neon ou brilho intenso em badges comuns.
-   Evitar fundos saturados em tabelas.
-   Preferir fundos neutros com texto semântico.
-   Não usar laranja em todos os elementos interativos ao mesmo tempo.
-   Reservar o laranja mais intenso para a ação primária ou seleção
    ativa mais importante da área.
-   Garantir contraste legível entre texto e superfície.

## 4. Tipografia

### 4.1 Famílias

-   **Inter:** interface, navegação, formulários, tabelas e textos.
-   **JetBrains Mono:** código, JSON, headers, endpoints, IDs,
    expressões e valores técnicos.

### 4.2 Escala tipográfica

  Estilo         Tamanho Peso       Uso
  ------------ --------- ---------- ---------------------------------------
  H1               32 px Bold       Títulos de páginas principais
  H2               24 px SemiBold   Títulos de seções importantes
  H3               20 px SemiBold   Títulos de painéis
  Body             14 px Regular    Texto principal
  Body small       12 px Regular    Metadados e informação auxiliar
  Caption          11 px Regular    Legendas e detalhes discretos
  Code             13 px Regular    JSON, headers, IDs e valores técnicos

A escala pode ser ajustada para caber em telas desktop, mas deve manter
hierarquia e legibilidade.

## 5. Layout e espaçamento

### 5.1 Estrutura desktop

-   Sidebar: aproximadamente `240 px`.
-   Topbar: aproximadamente `56–64 px`.
-   Conteúdo: ocupar o espaço restante.
-   Painéis: usar alinhamento consistente e largura adequada à tarefa.
-   Tabelas e editores devem receber espaço prioritário em telas
    operacionais.

### 5.2 Sistema de espaçamento

Usar múltiplos de 4 px:

`4, 8, 12, 16, 20, 24, 32, 40, 48`

Regras:

-   4--8 px: elementos muito próximos, ícone e label.
-   12--16 px: campos e conteúdo relacionado.
-   20--24 px: separação entre grupos.
-   32 px ou mais: separação entre seções principais.

### 5.3 Bordas e superfícies

-   Borda padrão: `1 px solid #2A3440`.
-   Radius padrão: `6 px`.
-   Superfície principal: Carbon.
-   Painel: Graphite.
-   Superfície elevada: Elevated.
-   Divisores: Slate com baixo contraste.
-   Sombras discretas; não usar sombras coloridas como decoração.

## 6. Componentes

### 6.1 Botões

**Primário** - Fundo Signal Orange. - Texto escuro ou branco, conforme
contraste validado. - Usar para a ação principal da tela.

**Secundário** - Fundo Graphite/Elevated. - Borda Slate. - Texto Cloud.

**Terciário** - Sem preenchimento forte. - Texto Cloud ou Ash. - Usar
para ações de menor prioridade.

**Destrutivo** - Usar Error com moderação e confirmação quando a ação
for irreversível.

Evitar múltiplos botões primários concorrentes na mesma região.

### 6.2 Inputs e selects

-   Altura típica: `38–40 px`.
-   Fundo Graphite ou Elevated.
-   Borda Slate.
-   Texto Cloud.
-   Placeholder Ash.
-   Foco: borda Signal Orange, sem glow excessivo.
-   Erro: borda e mensagem Error.
-   Campo desabilitado: reduzir contraste sem comprometer legibilidade.

### 6.3 Badges e status

-   Preferir badges compactos, com preenchimento discreto e borda sutil.
-   Método HTTP: sempre neutro.
-   Status HTTP: semântica moderada conforme a faixa.
-   Estado de Mock (ativo/inativo/expirando): usar tokens semânticos.
-   Não usar badges para metadados comuns que podem ser texto simples.

### 6.4 Tabelas

-   Cabeçalho com fundo neutro e texto secundário.
-   Linhas com divisores discretos.
-   Hover sutil.
-   Seleção com realce Signal Orange discreto, sem preencher a linha com
    laranja saturado.
-   Alinhamento consistente de números, datas e status.
-   Ações por linha em menu contextual quando houver muitas opções.

### 6.5 Navegação

-   Sidebar escura e persistente.
-   Item ativo com destaque Signal Orange, sem excesso de brilho.
-   Ícones Lucide Outline monocromáticos.
-   Ícones neutros em Ash/Cloud; laranja somente em estado ativo ou
    ação.
-   Não usar emojis na interface.

### 6.6 Ícones

-   Biblioteca: Lucide Outline.
-   Traço consistente.
-   Cor neutra por padrão.
-   Tamanho coerente com o texto e o controle.
-   Evitar ícones multicoloridos ou ilustrativos.

### 6.7 Editores de código

-   Fonte JetBrains Mono.
-   Fundo Carbon ou Graphite.
-   Syntax highlighting contido e legível.
-   Números de linha discretos.
-   Ações como copiar e expandir devem ser secundárias.
-   Não usar cores de sintaxe excessivamente saturadas.
-   JSON deve permanecer legível em telas densas.

## 7. Padrões de interação

-   Feedback imediato para salvar, copiar, testar e excluir.
-   Confirmação para ações destrutivas.
-   Loading deve preservar o contexto da operação.
-   Empty states devem explicar o que falta e oferecer uma ação
    relevante.
-   Erros devem explicar o problema e, quando possível, como corrigi-lo.
-   Tooltips para conceitos técnicos menos óbvios.
-   Não esconder configurações essenciais em menus excessivamente
    profundos.

## 8. Regras de domínio refletidas na interface

### 8.1 Hierarquia

`Workspace → Project → Scenario → Mock`

APIs são cadastradas no projeto e associadas às integrações dos
cenários.

### 8.2 APIs e integrações

-   Origin API é a API consumidora.
-   Target API é a API chamada.
-   Origin API é opcional na configuração de um Mock.
-   Target API é obrigatória.
-   Uma API pode atuar como origem em uma integração e destino em outra.
-   Não tratar Origem e Destino como tipos permanentes e exclusivos da
    API.

### 8.3 Scenario e Mock

-   `X-Scenario-Id` identifica o contexto do cenário.
-   `X-Mock-Id` identifica um Mock específico.
-   Todo Mock possui um Mock ID único.
-   Todo Mock possui suas próprias regras de matching.
-   A estratégia de resolução é definida na integração do Scenario, não
    no Mock.

### 8.4 Estratégias de resolução

**Automatic Matching** - Avalia os Mocks candidatos. - Regras
obrigatórias determinam elegibilidade. - Pesos contribuem para a
pontuação. - O Mock elegível com maior pontuação é selecionado.

**Direct Mock ID** - Busca exatamente o Mock identificado pelo
`X-Mock-Id`. - Não avalia regras de matching. - Não calcula score. - Não
compara candidatos.

### 8.5 Mock Editor

O Mock Editor possui somente três abas:

1.  **General:** Mock ID, nome, descrição, Target API, Origin API
    opcional, método, endpoint, status, TTL e tags.
2.  **Matching:** grupos AND/OR, condições, obrigatoriedade e pesos.
3.  **Response:** status HTTP, headers, delay e body estático ou
    dinâmico.

Não criar abas separadas para Preview, Behavior, Variables ou Metadados.
Informações de auditoria podem aparecer discretamente fora das abas.

### 8.6 Response

-   Headers pertencem à Response.
-   Delay pertence à Response.
-   Body pode ser estático ou dinâmico.
-   Preview não deve ocupar espaço relevante; não é necessário exibi-lo
    no editor.
-   Dados da request podem ser referenciados no body dinâmico.

### 8.7 Match Inspector

-   Não deve ter abas para escolher a estratégia.
-   O usuário seleciona Scenario e integração.
-   A interface lê a estratégia configurada na integração.
-   Request Builder usa seções expansíveis para Headers, Query e Body.
-   Automatic Matching mostra candidatos, pontuação e regras avaliadas.
-   Direct Mock ID mostra a busca exata pelo ID, sem diagnóstico de
    matching.

### 8.8 Histórico

-   Request History registra chamadas efetivamente recebidas pelo Mock
    Server.
-   Chamadas pass-through que não chegam ao Mock Server não aparecem
    como requisições processadas por ele.
-   Testes e Histórico têm propósitos diferentes: Testes executa
    validações; Histórico registra o que ocorreu.

## 9. Navegação principal

Proposta de navegação:

-   Dashboard
-   Projects
-   APIs
-   Scenarios
-   Mocks
-   Match Inspector
-   Request History
-   Users --- visível somente para Owner e Admin
-   Settings

A navegação deve manter os mesmos ícones, espaçamentos, estados ativos e
hierarquia em todas as telas.

## 10. Acessibilidade e usabilidade

-   Não depender somente da cor para comunicar estado; combinar cor com
    texto ou ícone.
-   Garantir foco visível em navegação por teclado.
-   Manter labels persistentes nos campos.
-   Usar alvos de interação confortáveis.
-   Evitar texto pequeno em informações operacionais importantes.
-   Respeitar preferências de redução de movimento quando aplicável.
-   Manter contraste adequado em estados hover, focus, disabled e
    selected.

## 11. Não fazer

-   Não usar roxo como cor principal ou de destaque.
-   Não usar cores fortes diferentes para cada HTTP Method.
-   Não usar badges saturados em todas as tabelas.
-   Não usar gradientes decorativos em excesso.
-   Não transformar toda informação em card.
-   Não usar ícones multicoloridos ou emojis.
-   Não criar abas sem responsabilidade clara.
-   Não duplicar configurações entre Scenario e Mock.
-   Não apresentar a estratégia de resolução como uma propriedade do
    Mock.
-   Não executar matching no modo Direct Mock ID.
-   Não alterar a geometria oficial do AM Ribbon Mark.

## 12. Checklist de consistência visual

Antes de aprovar uma nova tela, verificar:

-   [ ] Usa Carbon, Graphite e Elevated como superfícies principais?
-   [ ] Signal Orange está reservado para ações e seleção?
-   [ ] HTTP Methods usam estilo neutro uniforme?
-   [ ] Status HTTP usam cores semânticas discretas?
-   [ ] Tipografia Inter e JetBrains Mono está aplicada corretamente?
-   [ ] Espaçamentos seguem múltiplos de 4 px?
-   [ ] Bordas e radius seguem o padrão?
-   [ ] Ícones são Lucide Outline e monocromáticos?
-   [ ] A tela evita excesso de cards, cores e painéis?
-   [ ] A interface respeita as regras de domínio descritas neste
    documento?
-   [ ] O logo mantém a geometria oficial do AM Ribbon Mark?

------------------------------------------------------------------------

**Documento de referência:** este arquivo consolida as decisões visuais
e os principais padrões de interface e domínio definidos para o API Mock
Studio. Novas decisões devem atualizar este documento para manter uma
única fonte de verdade.
