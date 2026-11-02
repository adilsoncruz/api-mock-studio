# API Mock Studio --- Especificação das Telas

**Versão:** 1.0\
**Produto:** API Mock Studio\
**Plataforma:** Desktop\
**Referência visual:** `DESIGN_SYSTEM.md`\
**Status:** Especificação funcional e visual inicial

------------------------------------------------------------------------

## 1. Objetivo do documento

Este documento descreve a estrutura, os componentes, os comportamentos e
as regras de cada tela do API Mock Studio. Deve ser utilizado junto ao
`DESIGN_SYSTEM.md`.

O Design System define como a interface deve parecer. Este documento
define o que cada tela precisa apresentar e como deve funcionar.

## 2. Estrutura de navegação

### 2.1 Navegação principal

1.  Dashboard
2.  Projects
3.  APIs
4.  Scenarios
5.  Mocks
6.  Match Inspector
7.  Request History
8.  Users
9.  Settings

A seção **Users** só deve aparecer para usuários com perfil Owner ou
Admin.

### 2.2 Hierarquia dos recursos

``` text
Workspace
└── Project
    ├── APIs
    └── Scenarios
        ├── Integrations
        └── Mocks
```

As APIs são cadastradas no contexto do projeto e referenciadas pelas
integrações dos cenários. Uma API pode atuar como origem em uma
integração e como destino em outra.

------------------------------------------------------------------------

# 3. Autenticação

## 3.1 Login

**Objetivo:** permitir acesso ao workspace.

### Componentes

-   Logo API Mock Studio.
-   Campo de e-mail.
-   Campo de senha.
-   Ação para mostrar/ocultar senha.
-   Link "Esqueceu sua senha?".
-   Botão "Entrar".
-   Link para solicitar acesso ou convite.

### Regras

-   Cadastro público desabilitado por padrão.
-   Acesso por convite ou provisionamento administrativo.
-   Não exibir login social se os provedores não estiverem
    implementados.
-   Exibir mensagens claras para credenciais inválidas, conta desativada
    e falhas de autenticação.

## 3.2 Recuperação de senha

-   Campo de e-mail.
-   Confirmação de envio sem revelar se o endereço está cadastrado.
-   Fluxo de redefinição por link seguro.
-   Estados de link expirado ou inválido.

------------------------------------------------------------------------

# 4. Dashboard

**Objetivo:** oferecer visão operacional resumida do workspace.

## 4.1 Cabeçalho

-   Título e descrição.
-   Seletor de período.
-   Ação para atualizar os dados.

## 4.2 Indicadores

-   Total de cenários.
-   Total de mocks.
-   Total de requisições processadas.
-   Taxa de sucesso.

Os indicadores devem respeitar o período selecionado quando aplicável.

## 4.3 Monitoramento

-   Gráfico de requisições por dia.
-   Distribuição por status HTTP.
-   Atividades recentes.

## 4.4 Listas

**Cenários ativos** - Nome do cenário. - Quantidade de integrações. -
Quantidade de mocks. - Status.

**Últimas requisições** - Data/hora. - Método. - Endpoint. - Status
HTTP. - Mock utilizado.

## 4.5 Comportamento

-   Cards e gráficos devem permitir navegação para a tela detalhada
    correspondente.
-   Evitar excesso de métricas ou aparência de dashboard de BI.
-   Exibir empty state quando ainda não houver dados.

------------------------------------------------------------------------

# 5. Projects

**Objetivo:** organizar APIs e cenários por projeto.

## 5.1 Lista de projetos

### Cabeçalho e controles

-   Busca por nome.
-   Filtro por status.
-   Ordenação.
-   Alternância lista/grade, se ambas forem implementadas.
-   Botão "Novo Projeto".

### Colunas

-   Nome.
-   Descrição.
-   Quantidade de cenários.
-   Quantidade de APIs.
-   Quantidade de mocks.
-   Status.
-   Última atualização.

### Ações

-   Abrir detalhes.
-   Editar.
-   Arquivar ou desativar.
-   Excluir, sujeito a confirmação e regras de dependência.

## 5.2 Detalhes do projeto

Ao selecionar um projeto, apresentar: - Nome, descrição e status. -
Contadores de cenários, APIs e mocks. - Lista de cenários do projeto. -
Atividades recentes. - Acesso às APIs cadastradas.

## 5.3 Formulário de projeto

-   Nome obrigatório.
-   Descrição opcional.
-   Status.
-   Metadados de auditoria gerados pelo sistema.

------------------------------------------------------------------------

# 6. APIs

**Objetivo:** cadastrar e gerenciar as APIs utilizadas nas integrações
dos cenários.

## 6.1 Lista de APIs

### Filtros

-   Projeto.
-   Busca por nome.
-   Tipo/papel derivado, quando útil.
-   Status.

### Colunas

-   Nome.
-   Base URL.
-   Projeto.
-   Status.
-   Última atualização.

Não tratar "Origem" e "Destino" como tipos permanentes e exclusivos de
uma API. Esses papéis são determinados por cada integração.

## 6.2 Cadastro/edição de API

Campos: - Nome obrigatório. - Projeto obrigatório. - Base URL. -
Descrição. - Timeout padrão. - Status.

A Base URL pode ser usada como referência/configuração da API; o
endpoint específico pertence à integração.

## 6.3 Detalhes da API

Seções ou abas possíveis: - Visão geral. - Cenários associados. -
Integrações relacionadas. - Endpoints recentes e estatísticas de uso.

Exibir as relações em que a API atua como origem ou destino, sem fixar
um papel global.

------------------------------------------------------------------------

# 7. Scenarios

**Objetivo:** definir o contexto de execução e o comportamento das
integrações HTTP de um teste.

## 7.1 Lista de cenários

### Filtros

-   Projeto.
-   Status.
-   Ambiente.
-   Tags.
-   Busca por nome ou Scenario ID.

### Colunas

-   Nome.
-   Scenario ID.
-   Projeto.
-   Quantidade de integrações.
-   Quantidade de mocks.
-   Status.
-   Atualização.

### Ações

-   Criar.
-   Abrir.
-   Duplicar.
-   Ativar/desativar.
-   Excluir, com confirmação.

## 7.2 Criação de cenário

Campos iniciais: - Nome obrigatório. - Descrição opcional. - Projeto
obrigatório. - Ambiente, se aplicável. - Tags opcionais.

O sistema gera o `X-Scenario-Id`.

## 7.3 Scenario Details

A tela de detalhes possui seis abas:

1.  Visão Geral
2.  Mocks
3.  Integrações
4.  Testes
5.  Histórico
6.  Configurações

### 7.3.1 Visão Geral

Apresentar: - Nome e descrição. - Scenario ID com ação de copiar. -
Projeto. - Ambiente. - Status. - Tags. - Quantidade de integrações e
mocks. - Atividade ou mocks recentes, sem excesso de métricas.

### 7.3.2 Mocks

Lista de mocks pertencentes ao cenário.

Organização preferencial: - Agrupamento por API/integração e endpoint. -
Possibilidade de visualização plana.

Colunas: - Nome. - Target API/endpoint. - Método. - Mock ID. - Matching
configurado. - Score, quando relevante. - Status. - TTL/expiração.

Filtros: - API. - Método. - Status. - Tags. - Expiração.

Ações: - Criar. - Editar. - Duplicar. - Excluir. - Testar. - Copiar Mock
ID.

A estratégia de resolução não é propriedade do Mock; ela é definida na
integração do cenário.

### 7.3.3 Integrações

Apresentar graficamente as chamadas HTTP entre APIs.

O diagrama deve: - Mostrar a API em teste como ponto inicial do fluxo. -
Mostrar chamadas de saída para APIs de destino. - Distinguir destino
mockado de destino real/pass-through. - Mostrar direção das chamadas. -
Indicar propagação do `X-Scenario-Id` quando configurada. - Permitir
selecionar uma integração para ver detalhes.

Detalhes da integração: - Origin API. - Target API. - Método HTTP. -
Endpoint. - Estratégia de resolução: Automatic Matching ou Direct Mock
ID. - Configuração de propagação do Scenario ID. - Mocks associados,
quando aplicável.

**Origin API** representa a API consumidora e pode ser opcional na
configuração de um Mock. Quando não informada no Mock, significa
qualquer origem. **Target API** é obrigatória no Mock.

Não representar cliente de teste, banco, cache ou serviço interno como
API mockada no diagrama.

### 7.3.4 Testes

Objetivo: montar e executar uma requisição contra a API em teste.

Componentes: - Request Builder. - Método, endpoint, headers, query
params e body. - `X-Scenario-Id`. - Opção de informar `X-Mock-Id` quando
o cenário/integracão estiver em Direct Mock ID. - Ação para executar.

Resultado: - Status e duração da requisição inicial. - Chamadas de saída
observadas, quando disponíveis. - Indicação de chamadas mockadas e
reais. - Request/Response Inspector para cada chamada.

Testes representa o que o usuário deseja executar e validar; não
substitui o histórico real do Mock Server.

### 7.3.5 Histórico

Histórico contextual do cenário: - Data/hora. - Endpoint. - Método. -
Mock utilizado. - Status. - Tempo. - Integração.

Ao abrir um registro, mostrar request, response e diagnóstico
disponível.

O histórico do cenário deve seguir a mesma regra do histórico global:
registrar chamadas efetivamente recebidas pelo Mock Server.

### 7.3.6 Configurações

Seções: - General: nome, descrição, projeto e tags. - Identification:
Scenario ID e compartilhamento. - Environment. - Access/permissões. -
Danger Zone.

Regras: - Scenario ID é imutável após criação, salvo operação explícita
de regeneração com tratamento de referências. - A validade do cenário é
diferente do TTL individual dos mocks. - Propagação do Scenario ID é
configurada por integração; não presumir propagação para todas as
chamadas. - Fallback para API real não deve ocorrer silenciosamente
quando um mock falhar.

------------------------------------------------------------------------

# 8. Mocks

**Objetivo:** permitir localizar e administrar mocks cadastrados nos
cenários.

## 8.1 Lista global de Mocks

Filtros: - Projeto. - Cenário. - API de destino. - Método. - Status. -
Tags. - Expiração/TTL.

Colunas: - Nome. - Mock ID. - Cenário. - Origin API, se definida. -
Target API. - Método e endpoint. - Status. - TTL.

Ações: - Criar. - Editar. - Duplicar. - Excluir. - Copiar Mock ID. -
Testar.

## 8.2 Mock Editor

O Mock Editor possui somente três abas: **General**, **Matching** e
**Response**.

### 8.2.1 General

Campos: - Mock ID: gerado automaticamente, único, somente leitura e
copiável. - Nome obrigatório. - Descrição opcional. - Scenario
associado. - Origin API opcional. - Target API obrigatória. - Método
HTTP. - Endpoint. - Tags. - Status. - TTL.

Regras: - Todo Mock tem Mock ID. - Todo Mock possui regras de
matching. - Origin API vazia significa qualquer origem. - TTL pertence
ao Mock e começa na criação. - Ao expirar, o Mock deixa de estar
disponível e é removido conforme a política definida pelo produto.

### 8.2.2 Matching

Objetivo: configurar as condições usadas pelo Automatic Matching.

Tipos de condição: - Headers. - Query Parameters. - Path Parameters. -
Body, com seleção de campo/JSONPath. - Método HTTP. - Endpoint/path. -
Origin API como contexto, quando aplicável.

Cada condição pode definir: - Campo. - Operador. - Valor esperado. -
Peso. - Obrigatoriedade.

Estrutura: - Grupos AND/OR. - Grupos aninhados. - Adição, remoção e
reordenação de condições.

Regras de avaliação: - Condições obrigatórias determinam
elegibilidade. - Uma condição obrigatória não atendida elimina o Mock. -
Pesos contribuem para a pontuação dos Mocks elegíveis. - A pontuação é
usada para comparar Mocks candidatos. - A lógica AND/OR define a
elegibilidade do grupo.

Não exibir painéis grandes explicando a ordem de avaliação ou dicas
repetitivas. Priorizar o construtor de regras.

### 8.2.3 Response

Campos: - HTTP Status. - Tipo de corpo: JSON, texto, binário ou vazio,
conforme suporte do produto. - Headers de resposta. - Delay da
resposta. - Body.

Delay: - Nenhum. - Fixo. - Aleatório com mínimo e máximo.

Body: - Conteúdo estático ou template dinâmico. - Pode referenciar dados
da request, como headers, query, path params e body. - Sintaxe de
template ainda deve ser definida pela implementação.

Regras visuais: - Não exibir painel de preview. - O editor de body deve
receber a maior parte do espaço. - Headers e delay fazem parte da
configuração da Response. - Não criar abas independentes para Headers,
Delay, Falhas, Behavior ou Variables.

### 8.2.4 Auditoria

Criado em, atualizado em, criado por e atualizado por podem aparecer em
uma seção discreta, fora das três abas.

------------------------------------------------------------------------

# 9. Match Inspector

**Objetivo:** simular uma requisição e explicar como o Mock Server
resolveria a integração, respeitando a estratégia definida no Scenario.

## 9.1 Seleção de contexto

Campos: - Scenario obrigatório. - Integração obrigatória.

Após selecionar a integração: - Exibir a estratégia configurada, somente
para consulta. - Não permitir alterar a estratégia nesta tela. - Para
alterá-la, navegar até a configuração da integração no Scenario.

## 9.2 Request Builder

Campos: - Método e endpoint, conforme a integração. - Headers em seção
expansível. - Query Parameters em seção expansível. - Body em seção
expansível. - Scenario ID/contexto.

Não usar abas para Headers, Query e Body; preferir seções expansíveis.

## 9.3 Resultado --- Automatic Matching

Exibir: - Mock selecionado. - Quantidade de candidatos avaliados. -
Tempo de avaliação. - Lista de candidatos. - Pontuação. - Regras
atendidas e não atendidas. - Grupos avaliados. - Condições obrigatórias
que determinaram elegibilidade. - Motivo da seleção ou rejeição.

## 9.4 Resultado --- Direct Mock ID

O comportamento é uma busca exata: 1. Receber o `X-Mock-Id`. 2. Buscar o
Mock por esse identificador. 3. Se encontrado, apresentar o Mock
localizado e sua resposta configurada. 4. Se não encontrado, apresentar
que o Mock ID não foi localizado.

Não executar matching, não calcular score e não comparar candidatos no
modo Direct Mock ID.

O método, endpoint e body podem ser usados para compor o contexto da
simulação, mas não participam da seleção do Mock quando o ID direto é
utilizado.

## 9.5 Princípio de interface

Não criar abas para Automatic Matching e Direct Mock ID. A estratégia é
determinada pela integração selecionada.

------------------------------------------------------------------------

# 10. Request History

**Objetivo:** consultar todas as requisições efetivamente recebidas e
processadas pelo Mock Server no workspace.

## 10.1 Filtros

-   Projeto.
-   Cenário.
-   Integração.
-   Método.
-   Status HTTP.
-   Período.
-   Endpoint.
-   Mock ID.
-   Resultado de matching, quando aplicável.

## 10.2 Tabela

Colunas: - Data e hora. - Método. - Endpoint. - Status HTTP. - Mock
utilizado. - Cenário. - Integração (origem → destino). - Tempo de
processamento.

## 10.3 Detalhes da requisição

Ao selecionar uma linha, apresentar: - Projeto. - Cenário. -
Integração. - Mock utilizado. - Data/hora. - Tempo de resposta. -
Tamanho da resposta. - Request headers e body. - Response headers e
body. - Diagnóstico de matching, quando aplicável.

## 10.4 Regras

-   Registrar chamadas efetivamente recebidas pelo Mock Server.
-   Chamadas pass-through que não passam pelo Mock Server não aparecem
    como requisições processadas por ele.
-   Diferenciar claramente ausência de mock, falha de resolução e erro
    HTTP retornado.

------------------------------------------------------------------------

# 11. Users

**Objetivo:** administrar usuários e acessos do workspace. Tela
exclusiva para Owner e Admin.

## 11.1 Visibilidade

-   Owner: acesso total.
-   Admin: acesso à administração de usuários, convites e permissões.
-   Member: não vê a seção Users.

## 11.2 Lista de usuários

Colunas: - Nome. - E-mail. - Perfil. - Status. - Projetos com acesso. -
Último acesso.

## 11.3 Ações administrativas

-   Convidar usuário por e-mail.
-   Definir perfil Admin ou Member, respeitando as regras do Owner.
-   Ativar/desativar usuário.
-   Remover usuário.
-   Consultar convites pendentes.
-   Reenviar ou cancelar convite.
-   Gerenciar acesso a projetos.

## 11.4 Permissões

Separar: - Papel no workspace. - Permissões por projeto.

Um Member pode ter acesso somente aos projetos autorizados.

Ações administrativas devem ser registradas em auditoria.

------------------------------------------------------------------------

# 12. Settings

**Objetivo:** configurar preferências e políticas do workspace.

A estrutura final das configurações ainda precisa ser detalhada. A
proposta inicial contempla:

-   Dados do workspace.
-   Preferências gerais.
-   Segurança e autenticação.
-   Políticas de acesso.
-   Retenção de histórico.
-   Configurações de auditoria.
-   Preferências de interface.

As opções devem respeitar o perfil do usuário e as permissões
administrativas.

------------------------------------------------------------------------

# 13. Estados globais das telas

Todas as telas com dados devem prever:

-   Loading.
-   Empty state.
-   Erro de carregamento.
-   Sem resultados para filtros.
-   Sucesso de operação.
-   Falha de operação.
-   Acesso negado.
-   Recurso inexistente ou removido.

Formulários devem prever: - Campos obrigatórios. - Validação inline. -
Erro de servidor. - Alterações não salvas. - Confirmação ao descartar
alterações.

## 14. Responsividade desktop

O produto é prioritariamente desktop. As telas devem funcionar em
diferentes larguras de janela:

-   Manter sidebar e topbar quando houver espaço.
-   Permitir recolher a sidebar em larguras menores.
-   Converter painéis laterais em drawers quando necessário.
-   Evitar scroll horizontal na página inteira; tabelas podem ter scroll
    próprio.
-   Priorizar a área de trabalho principal em telas operacionais.

## 15. Pendências de produto

Os itens abaixo precisam de decisão antes da implementação definitiva:

1.  Sintaxe e motor de templates dinâmicos do Response Body.
2.  Semântica completa de grupos AND/OR aninhados e cálculo de score.
3.  Política de expiração e remoção de Mocks por TTL.
4.  Modelo definitivo de ambientes por Scenario.
5.  Permissões detalhadas por projeto.
6.  Retenção e paginação do Request History.
7.  Escopo exato de Settings.
8.  Formatos de resposta suportados (JSON, texto, binário e vazio).
9.  Semântica e escopo de Hooks, caso sejam adicionados futuramente.
10. Comportamento de erros de busca no Direct Mock ID.

------------------------------------------------------------------------

## 16. Checklist de implementação por tela

-   [ ] Login e recuperação de senha
-   [ ] Dashboard
-   [ ] Projects --- lista, criação, edição e detalhes
-   [ ] APIs --- lista, cadastro, edição e detalhes
-   [ ] Scenarios --- lista e criação
-   [ ] Scenario Details --- Visão Geral
-   [ ] Scenario Details --- Mocks
-   [ ] Scenario Details --- Integrações
-   [ ] Scenario Details --- Testes
-   [ ] Scenario Details --- Histórico
-   [ ] Scenario Details --- Configurações
-   [ ] Mocks --- lista global
-   [ ] Mock Editor --- General
-   [ ] Mock Editor --- Matching
-   [ ] Mock Editor --- Response
-   [ ] Match Inspector --- Automatic Matching
-   [ ] Match Inspector --- Direct Mock ID
-   [ ] Request History --- lista e detalhes
-   [ ] Users --- administração
-   [ ] Settings

------------------------------------------------------------------------

**Fonte de verdade:** manter este documento alinhado com
`DESIGN_SYSTEM.md`. Alterações de domínio devem ser refletidas aqui e no
design system quando também afetarem padrões visuais ou componentes
globais.
