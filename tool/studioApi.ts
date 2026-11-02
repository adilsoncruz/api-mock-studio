import express from 'express';
import crypto from 'node:crypto';
import type {
  EvaluatedConditionDetail,
  EvaluatedMockCandidate,
  HttpMethod,
  MatchInspectorEvaluationResult,
  MatchingCondition,
  MatchingRuleGroup,
  ResolutionStrategy,
  StudioApi,
  StudioMock,
  StudioProject,
  StudioRequestHistoryItem,
  StudioScenario,
  StudioUserRole,
  WorkspaceInvitation,
  WorkspaceMember,
  WorkspaceSettingsConfig,
} from './src/types';

const now = Date.now();
const isoAgo = (minutesAgo: number) => new Date(now - minutesAgo * 60 * 1000).toISOString();
const isoFuture = (hoursAhead: number) => new Date(now + hoursAhead * 3600 * 1000).toISOString();

export const studioProjects = new Map<string, StudioProject>([
  [
    'prj_ecommerce',
    {
      id: 'prj_ecommerce',
      name: 'E-commerce',
      description: 'Cenários de compra, checkout, cliente e pagamento.',
      status: 'Ativo',
      tags: ['ecommerce', 'checkout', 'cliente', 'pagamento'],
      scenariosCount: 5,
      apisCount: 12,
      mocksCount: 64,
      formattedUpdatedAt: '31/10/2026 16:20',
      createdAt: isoAgo(60 * 24 * 18),
      updatedAt: '2026-10-31T16:20:00.000Z',
      createdBy: 'Adilson Cruz',
    },
  ],
  [
    'prj_pagamentos',
    {
      id: 'prj_pagamentos',
      name: 'Pagamentos',
      description: 'Autorização, captura, estorno e conciliação.',
      status: 'Ativo',
      tags: ['pagamentos', 'captura', 'estorno'],
      scenariosCount: 3,
      apisCount: 8,
      mocksCount: 28,
      formattedUpdatedAt: '31/10/2026 15:42',
      createdAt: isoAgo(60 * 24 * 14),
      updatedAt: '2026-10-31T15:42:00.000Z',
      createdBy: 'Adilson Cruz',
    },
  ],
  [
    'prj_clientes',
    {
      id: 'prj_clientes',
      name: 'Clientes',
      description: 'Cadastro, perfil, endereço e preferências.',
      status: 'Ativo',
      tags: ['clientes', 'cadastro', 'perfil'],
      scenariosCount: 2,
      apisCount: 6,
      mocksCount: 18,
      formattedUpdatedAt: '31/10/2026 14:15',
      createdAt: isoAgo(60 * 24 * 12),
      updatedAt: '2026-10-31T14:15:00.000Z',
      createdBy: 'Marina Costa',
    },
  ],
  [
    'prj_pedidos',
    {
      id: 'prj_pedidos',
      name: 'Pedidos',
      description: 'Criação, consulta, status e cancelamento.',
      status: 'Ativo',
      tags: ['pedidos', 'status', 'cancelamento'],
      scenariosCount: 4,
      apisCount: 10,
      mocksCount: 26,
      formattedUpdatedAt: '30/10/2026 18:30',
      createdAt: isoAgo(60 * 24 * 20),
      updatedAt: '2026-10-30T18:30:00.000Z',
      createdBy: 'Lucas Mendes',
    },
  ],
  [
    'prj_logistica',
    {
      id: 'prj_logistica',
      name: 'Logística',
      description: 'Frete, rastreamento e entrega.',
      status: 'Ativo',
      tags: ['logistica', 'frete', 'entrega'],
      scenariosCount: 3,
      apisCount: 7,
      mocksCount: 20,
      formattedUpdatedAt: '29/10/2026 11:05',
      createdAt: isoAgo(60 * 24 * 25),
      updatedAt: '2026-10-29T11:05:00.000Z',
      createdBy: 'Beatriz Almeida',
    },
  ],
  [
    'prj_catalogo',
    {
      id: 'prj_catalogo',
      name: 'Catálogo',
      description: 'Produtos, estoque e preços.',
      status: 'Pausado',
      tags: ['catalogo', 'produtos', 'estoque'],
      scenariosCount: 2,
      apisCount: 5,
      mocksCount: 16,
      formattedUpdatedAt: '25/10/2026 09:48',
      createdAt: isoAgo(60 * 24 * 30),
      updatedAt: '2026-10-25T09:48:00.000Z',
      createdBy: 'Rafael Nogueira',
    },
  ],
]);

export const studioApis = new Map<string, StudioApi>([
  [
    'api_ecommerce',
    {
      id: 'api_ecommerce',
      name: 'E-commerce',
      projectId: 'prj_ecommerce',
      apiType: 'Origem',
      baseUrl: 'https://api.ecommerce.com.br',
      description:
        'API responsável pelas operações de compra, carrinho, checkout e consulta de pedidos do e-commerce.',
      defaultTimeoutMs: 30000,
      status: 'Ativa',
      onboarding: {
        hostConfigured: true,
        accessGroupStatus: 'CONCLUIDO',
        accessGroupProvider: 'FURY',
        accessGroupRequestUrl:
          'https://fury.internal.empresa.com/access-groups/ag-api-mock-studio-consumers/requests/req-9841',
        accessGroupServiceIdentity: 'fury://apps/api-ecommerce-checkout (scope: staging)',
        sdkPrStatus: 'CONCLUIDO',
        sdkLanguage: 'Kotlin / Spring',
        sdkPrUrl: 'https://github.com/empresa/api-ecommerce/pull/482',
        releaseStatus: 'CONCLUIDO',
        releaseVersion: 'v3.14.2',
        releaseDeployUrl: 'https://fury.internal.empresa.com/apps/api-ecommerce/deploys/v3.14.2',
      },
      recentEndpoints: [
        {
          method: 'POST',
          path: '/ecommerce/checkout',
          avgLatencyMs: 3,
          requestsCount: 5400,
          lastUsedLabel: 'há 5 min',
        },
        {
          method: 'GET',
          path: '/ecommerce/pedido/{id}',
          avgLatencyMs: 3,
          requestsCount: 4120,
          lastUsedLabel: 'há 12 min',
        },
        {
          method: 'GET',
          path: '/ecommerce/cliente/{id}',
          avgLatencyMs: 3,
          requestsCount: 2960,
          lastUsedLabel: 'há 28 min',
        },
      ],
      createdAt: isoAgo(60 * 24 * 18),
      updatedAt: isoAgo(5),
    },
  ],
  [
    'api_clientes',
    {
      id: 'api_clientes',
      name: 'Clientes',
      projectId: 'prj_ecommerce',
      apiType: 'Destino',
      baseUrl: 'https://api.clientes.int',
      description:
        'API interna de validação de identidade, consulta cadastral, perfil e documentos de clientes.',
      defaultTimeoutMs: 15000,
      status: 'Ativa',
      onboarding: {
        hostConfigured: true,
        accessGroupStatus: 'CONCLUIDO',
        accessGroupProvider: 'AWS_IAM',
        accessGroupRequestUrl:
          'https://github.com/empresa/infra-terraform-aws-iam/pull/1209',
        accessGroupServiceIdentity:
          'arn:aws:iam::491028374120:role/api-clientes-eks-role',
        sdkPrStatus: 'CONCLUIDO',
        sdkLanguage: 'Java / Spring',
        sdkPrUrl: 'https://github.com/empresa/api-clientes/pull/315',
        releaseStatus: 'CONCLUIDO',
        releaseVersion: 'v2.8.0',
        releaseDeployUrl: 'https://argocd.internal.empresa.com/applications/api-clientes',
      },
      recentEndpoints: [
        {
          method: 'GET',
          path: '/cliente/123',
          avgLatencyMs: 4,
          requestsCount: 3120,
          lastUsedLabel: 'há 6 min',
        },
        {
          method: 'PUT',
          path: '/cliente/123',
          avgLatencyMs: 5,
          requestsCount: 840,
          lastUsedLabel: 'há 19 min',
        },
      ],
      createdAt: isoAgo(60 * 24 * 18),
      updatedAt: isoAgo(12),
    },
  ],
  [
    'api_pagamentos',
    {
      id: 'api_pagamentos',
      name: 'Pagamentos',
      projectId: 'prj_ecommerce',
      apiType: 'Destino',
      baseUrl: 'https://api.pagamentos.int',
      description:
        'Gateway interno de autorização, captura e liquidação de pagamentos para os fluxos de checkout.',
      defaultTimeoutMs: 20000,
      status: 'Ativa',
      onboarding: {
        hostConfigured: true,
        accessGroupStatus: 'CONCLUIDO',
        accessGroupProvider: 'GCP_IAM',
        accessGroupRequestUrl:
          'https://console.cloud.google.com/iam-admin/pam/entitlements/ag-mock-studio-invokers?project=empresa-prd',
        accessGroupServiceIdentity:
          'sa-api-pagamentos@empresa-prd.iam.gserviceaccount.com',
        sdkPrStatus: 'CONCLUIDO',
        sdkLanguage: 'Go',
        sdkPrUrl: 'https://github.com/empresa/api-pagamentos/pull/894',
        releaseStatus: 'CONCLUIDO',
        releaseVersion: 'v4.2.1',
        releaseDeployUrl: 'https://console.cloud.google.com/run/detail/sa-east1/api-pagamentos',
      },
      recentEndpoints: [
        {
          method: 'POST',
          path: '/pagamento',
          avgLatencyMs: 6,
          requestsCount: 2490,
          lastUsedLabel: 'há 7 min',
        },
      ],
      createdAt: isoAgo(60 * 24 * 17),
      updatedAt: isoAgo(18),
    },
  ],
  [
    'api_catalogo',
    {
      id: 'api_catalogo',
      name: 'Catálogo',
      projectId: 'prj_ecommerce',
      apiType: 'Destino',
      baseUrl: 'https://api.catalogo.int',
      description:
        'Serviço interno de consulta de produtos, disponibilidade de estoque e tabela de preços.',
      defaultTimeoutMs: 10000,
      status: 'Em Onboarding',
      onboarding: {
        hostConfigured: true,
        accessGroupStatus: 'CONCLUIDO',
        accessGroupProvider: 'FURY',
        accessGroupRequestUrl:
          'https://fury.internal.empresa.com/access-groups/ag-api-mock-studio-consumers/requests/req-9910',
        accessGroupServiceIdentity: 'fury://apps/api-catalogo (scope: staging)',
        sdkPrStatus: 'CONCLUIDO',
        sdkLanguage: 'Node.js / TypeScript',
        sdkPrUrl: 'https://github.com/empresa/api-catalogo/pull/210',
        releaseStatus: 'EM_ANDAMENTO',
        releaseVersion: 'v1.19.0-rc1',
        releaseDeployUrl: 'https://fury.internal.empresa.com/apps/api-catalogo/deploys/v1.19.0-rc1',
      },
      recentEndpoints: [
        {
          method: 'GET',
          path: '/catalogo/produtos',
          avgLatencyMs: 6,
          requestsCount: 1180,
          lastUsedLabel: 'há 11 min',
        },
      ],
      createdAt: isoAgo(60 * 24 * 16),
      updatedAt: isoAgo(24),
    },
  ],
  [
    'api_logistica',
    {
      id: 'api_logistica',
      name: 'Logística',
      projectId: 'prj_ecommerce',
      apiType: 'Destino',
      baseUrl: 'https://api.logistica.int',
      description:
        'Serviço interno de cotação de frete, expedição e rastreamento de entregas em trânsito.',
      defaultTimeoutMs: 15000,
      status: 'Em Onboarding',
      onboarding: {
        hostConfigured: true,
        accessGroupStatus: 'EM_ANDAMENTO',
        accessGroupProvider: 'AWS_IAM',
        accessGroupRequestUrl:
          'https://github.com/empresa/infra-terraform-aws-iam/pull/1284',
        accessGroupServiceIdentity:
          'arn:aws:iam::491028374120:role/api-logistica-freight-role',
        sdkPrStatus: 'CONCLUIDO',
        sdkLanguage: 'Kotlin / Spring',
        sdkPrUrl: 'https://github.com/empresa/api-logistica/pull/154',
        releaseStatus: 'PENDENTE',
        releaseVersion: '',
        releaseDeployUrl: '',
      },
      recentEndpoints: [
        {
          method: 'GET',
          path: '/entrega/status/456',
          avgLatencyMs: 3,
          requestsCount: 920,
          lastUsedLabel: 'há 14 min',
        },
      ],
      createdAt: isoAgo(60 * 24 * 15),
      updatedAt: isoAgo(30),
    },
  ],
]);

export const studioScenarios = new Map<string, StudioScenario>([
  [
    'cenario_compra_sucesso',
    {
      id: 'cenario_compra_sucesso',
      name: 'cenario_compra_sucesso',
      description:
        'Fluxo completo de compra aprovada no checkout com validação de identidade na integração E-commerce → Cliente.',
      projectId: 'prj_ecommerce',
      environment: 'Staging',
      status: 'Ativo',
      tags: ['checkout', 'compra', 'sucesso'],
      integrationsCountOverride: 3,
      mocksCountOverride: 18,
      integrations: [
        {
          id: 'int_ecom_cliente',
          name: 'E-commerce → Cliente',
          originApiId: 'api_ecommerce',
          targetApiId: 'api_clientes',
          method: 'POST',
          endpoint: '/ecommerce/checkout',
          mode: 'MOCKED',
          resolutionStrategy: 'AUTOMATIC_MATCHING',
          propagateScenarioId: true,
          avgLatencyMs: 3,
        },
        {
          id: 'int_ecom_pagamento',
          name: 'E-commerce → Pagamentos',
          originApiId: 'api_ecommerce',
          targetApiId: 'api_pagamentos',
          method: 'POST',
          endpoint: '/pagamento',
          mode: 'MOCKED',
          resolutionStrategy: 'AUTOMATIC_MATCHING',
          propagateScenarioId: true,
          avgLatencyMs: 8,
        },
        {
          id: 'int_ecom_catalogo',
          name: 'E-commerce → Catálogo',
          originApiId: 'api_ecommerce',
          targetApiId: 'api_catalogo',
          method: 'GET',
          endpoint: '/catalogo/produtos',
          mode: 'MOCKED',
          resolutionStrategy: 'DIRECT_MOCK_ID',
          directMockId: 'lista_produtos',
          propagateScenarioId: true,
          avgLatencyMs: 6,
        },
      ],
      createdAt: isoAgo(60 * 24 * 14),
      updatedAt: isoAgo(5),
      createdBy: 'Adilson Cruz',
    },
  ],
  [
    'cenario_cliente',
    {
      id: 'cenario_cliente',
      name: 'cenario_cliente',
      description: 'Cenário de consulta, autenticação e atualização de dados cadastrais do cliente.',
      projectId: 'prj_ecommerce',
      environment: 'Staging',
      status: 'Ativo',
      tags: ['cliente', 'cadastro', 'auth'],
      integrationsCountOverride: 2,
      mocksCountOverride: 24,
      integrations: [
        {
          id: 'int_cliente_consulta',
          name: 'E-commerce → Cliente (Consulta)',
          originApiId: 'api_ecommerce',
          targetApiId: 'api_clientes',
          method: 'GET',
          endpoint: '/cliente/123',
          mode: 'MOCKED',
          resolutionStrategy: 'AUTOMATIC_MATCHING',
          propagateScenarioId: true,
          avgLatencyMs: 4,
        },
        {
          id: 'int_cliente_auth',
          name: 'E-commerce → Auth Token',
          originApiId: 'api_ecommerce',
          targetApiId: 'api_clientes',
          method: 'POST',
          endpoint: '/auth/token',
          mode: 'MOCKED',
          resolutionStrategy: 'DIRECT_MOCK_ID',
          directMockId: 'token_valido',
          propagateScenarioId: true,
          avgLatencyMs: 2,
        },
      ],
      createdAt: isoAgo(60 * 24 * 12),
      updatedAt: isoAgo(12),
      createdBy: 'Adilson Cruz',
    },
  ],
  [
    'cenario_pagamento',
    {
      id: 'cenario_pagamento',
      name: 'cenario_pagamento',
      description: 'Cenário para simulação de aprovação (201) e recusa (422) de transações de pagamento.',
      projectId: 'prj_ecommerce',
      environment: 'QA',
      status: 'Ativo',
      tags: ['pagamento', 'autorizacao'],
      integrationsCountOverride: 2,
      mocksCountOverride: 16,
      integrations: [
        {
          id: 'int_pagamento_processar',
          name: 'E-commerce → Pagamentos',
          originApiId: 'api_ecommerce',
          targetApiId: 'api_pagamentos',
          method: 'POST',
          endpoint: '/pagamento',
          mode: 'MOCKED',
          resolutionStrategy: 'AUTOMATIC_MATCHING',
          propagateScenarioId: true,
          avgLatencyMs: 8,
        },
      ],
      createdAt: isoAgo(60 * 24 * 10),
      updatedAt: isoAgo(18),
      createdBy: 'Marina Costa',
    },
  ],
  [
    'cenario_cancelamento',
    {
      id: 'cenario_cancelamento',
      name: 'cenario_cancelamento',
      description: 'Cenário de cancelamento de pedido e tratamento de pedidos inexistentes (404).',
      projectId: 'prj_ecommerce',
      environment: 'QA',
      status: 'Ativo',
      tags: ['pedido', 'cancelamento', '404'],
      integrationsCountOverride: 1,
      mocksCountOverride: 8,
      integrations: [
        {
          id: 'int_pedido_consulta',
          name: 'E-commerce → Pedido',
          originApiId: 'api_ecommerce',
          targetApiId: 'api_clientes',
          method: 'GET',
          endpoint: '/pedido/98765',
          mode: 'MOCKED',
          resolutionStrategy: 'AUTOMATIC_MATCHING',
          propagateScenarioId: true,
          avgLatencyMs: 2,
        },
      ],
      createdAt: isoAgo(60 * 24 * 8),
      updatedAt: isoAgo(25),
      createdBy: 'Lucas Mendes',
    },
  ],
  [
    'cenario_entrega',
    {
      id: 'cenario_entrega',
      name: 'cenario_entrega',
      description: 'Cenário de rastreamento de entrega e atualização de status logístico.',
      projectId: 'prj_ecommerce',
      environment: 'Sandbox',
      status: 'Pausado',
      tags: ['entrega', 'logistica'],
      integrationsCountOverride: 2,
      mocksCountOverride: 12,
      integrations: [
        {
          id: 'int_entrega_status',
          name: 'E-commerce → Logística',
          originApiId: 'api_ecommerce',
          targetApiId: 'api_logistica',
          method: 'GET',
          endpoint: '/entrega/status/456',
          mode: 'MOCKED',
          resolutionStrategy: 'AUTOMATIC_MATCHING',
          propagateScenarioId: true,
          avgLatencyMs: 3,
        },
      ],
      createdAt: isoAgo(60 * 24 * 6),
      updatedAt: isoAgo(40),
      createdBy: 'Beatriz Almeida',
    },
  ],
]);

export const studioMocks = new Map<string, StudioMock>([
  [
    'identidade_aprovada',
    {
      id: 'identidade_aprovada',
      name: 'identidade_aprovada',
      description:
        'Valida documento do tipo CUSTOMER no fluxo de checkout e retorna identidade aprovada (HTTP 200).',
      projectId: 'prj_ecommerce',
      scenarioId: 'cenario_compra_sucesso',
      originApiId: 'api_ecommerce',
      targetApiId: 'api_clientes',
      method: 'POST',
      endpoint: '/ecommerce/checkout',
      tags: ['identidade', 'aprovada', '200'],
      status: 'Ativo',
      ttlSeconds: 0,
      priority: 100,
      matchingGroups: [
        {
          id: 'grp_1',
          name: 'Grupo 1',
          logicalOperator: 'AND',
          conditions: [
            {
              id: 'cnd_hdr_scenario',
              source: 'HEADER',
              field: 'X-Scenario-Id',
              operator: 'EQUALS',
              expectedValue: 'cenario_compra_sucesso',
              weight: 100,
              required: true,
            },
            {
              id: 'cnd_body_doctype',
              source: 'BODY_JSONPATH',
              field: '$.document.type',
              operator: 'EQUALS',
              expectedValue: 'CUSTOMER',
              weight: 50,
              required: true,
            },
          ],
        },
        {
          id: 'grp_2',
          name: 'Grupo 2',
          logicalOperator: 'AND',
          conditions: [
            {
              id: 'cnd_qry_source',
              source: 'QUERY_PARAM',
              field: 'source',
              operator: 'EQUALS',
              expectedValue: 'checkout',
              weight: 10,
              required: false,
            },
          ],
        },
      ],
      response: {
        status: 200,
        bodyType: 'JSON',
        headers: [
          { key: 'Content-Type', value: 'application/json' },
          { key: 'X-Mock-Matched', value: 'identidade_aprovada' },
        ],
        delay: { type: 'FIXED', fixedMs: 3 },
        body: JSON.stringify(
          {
            status: 'APPROVED',
            identityStatus: 'VERIFIED',
            documentType: 'CUSTOMER',
            scenario: 'cenario_compra_sucesso',
          },
          null,
          2
        ),
      },
      createdAt: isoAgo(60 * 24 * 12),
      updatedAt: isoAgo(5),
      createdBy: 'Adilson Cruz',
    },
  ],
  [
    'identidade_reprovada',
    {
      id: 'identidade_reprovada',
      name: 'identidade_reprovada',
      description:
        'Mock alternativo avaliado no fluxo E-commerce → Cliente com pontuação inferior (90 pts).',
      projectId: 'prj_ecommerce',
      scenarioId: 'cenario_compra_sucesso',
      originApiId: 'api_ecommerce',
      targetApiId: 'api_clientes',
      method: 'POST',
      endpoint: '/ecommerce/checkout',
      tags: ['identidade', 'reprovada', '422'],
      status: 'Ativo',
      ttlSeconds: 0,
      priority: 50,
      matchingGroups: [
        {
          id: 'grp_rep_1',
          name: 'Grupo 1',
          logicalOperator: 'AND',
          conditions: [
            {
              id: 'cnd_rep_scenario',
              source: 'HEADER',
              field: 'X-Scenario-Id',
              operator: 'EQUALS',
              expectedValue: 'cenario_compra_sucesso',
              weight: 80,
              required: true,
            },
            {
              id: 'cnd_rep_doctype',
              source: 'BODY_JSONPATH',
              field: '$.document.type',
              operator: 'EQUALS',
              expectedValue: 'RESTRICTED',
              weight: 50,
              required: false,
            },
          ],
        },
        {
          id: 'grp_rep_2',
          name: 'Grupo 2',
          logicalOperator: 'AND',
          conditions: [
            {
              id: 'cnd_rep_source',
              source: 'QUERY_PARAM',
              field: 'source',
              operator: 'EQUALS',
              expectedValue: 'checkout',
              weight: 10,
              required: false,
            },
          ],
        },
      ],
      response: {
        status: 422,
        bodyType: 'JSON',
        headers: [{ key: 'Content-Type', value: 'application/json' }],
        delay: { type: 'FIXED', fixedMs: 4 },
        body: JSON.stringify(
          {
            status: 'REJECTED',
            identityStatus: 'DENIED',
            reason: 'Documento com restrição cadastral.',
          },
          null,
          2
        ),
      },
      createdAt: isoAgo(12),
      updatedAt: isoAgo(12),
      createdBy: 'Adilson Cruz',
    },
  ],
  [
    'cliente_encontrado',
    {
      id: 'cliente_encontrado',
      name: 'cliente_encontrado',
      description: 'Retorna os dados completos do cliente 123 (HTTP 200).',
      projectId: 'prj_ecommerce',
      scenarioId: 'cenario_cliente',
      originApiId: 'api_ecommerce',
      targetApiId: 'api_clientes',
      method: 'GET',
      endpoint: '/cliente/123',
      tags: ['cliente', '200'],
      status: 'Ativo',
      ttlSeconds: 0,
      priority: 80,
      matchingGroups: [],
      response: {
        status: 200,
        bodyType: 'JSON',
        headers: [{ key: 'Content-Type', value: 'application/json' }],
        delay: { type: 'FIXED', fixedMs: 4 },
        body: JSON.stringify(
          {
            id: '123',
            name: 'João Silva',
            email: 'joao.silva@empresa.com',
            tier: 'PREMIUM',
          },
          null,
          2
        ),
      },
      createdAt: isoAgo(60 * 24 * 10),
      updatedAt: isoAgo(20),
      createdBy: 'Adilson Cruz',
    },
  ],
  [
    'pagamento_sucesso',
    {
      id: 'pagamento_sucesso',
      name: 'pagamento_sucesso',
      description: 'Confirma criação e autorização da transação de pagamento (HTTP 201).',
      projectId: 'prj_ecommerce',
      scenarioId: 'cenario_pagamento',
      originApiId: 'api_ecommerce',
      targetApiId: 'api_pagamentos',
      method: 'POST',
      endpoint: '/pagamento',
      tags: ['pagamento', '201'],
      status: 'Ativo',
      ttlSeconds: 0,
      priority: 90,
      matchingGroups: [],
      response: {
        status: 201,
        bodyType: 'JSON',
        headers: [{ key: 'Content-Type', value: 'application/json' }],
        delay: { type: 'FIXED', fixedMs: 8 },
        body: JSON.stringify(
          {
            paymentId: 'pay_98412',
            status: 'AUTHORIZED',
            amount: 299.9,
          },
          null,
          2
        ),
      },
      createdAt: isoAgo(60 * 24 * 9),
      updatedAt: isoAgo(22),
      createdBy: 'Marina Costa',
    },
  ],
  [
    'pedido_nao_encontrado',
    {
      id: 'pedido_nao_encontrado',
      name: 'pedido_nao_encontrado',
      description: 'Retorna HTTP 404 quando o pedido consultado não existe na base.',
      projectId: 'prj_ecommerce',
      scenarioId: 'cenario_cancelamento',
      originApiId: 'api_ecommerce',
      targetApiId: 'api_clientes',
      method: 'GET',
      endpoint: '/pedido/98765',
      tags: ['pedido', '404'],
      status: 'Ativo',
      ttlSeconds: 0,
      priority: 70,
      matchingGroups: [],
      response: {
        status: 404,
        bodyType: 'JSON',
        headers: [{ key: 'Content-Type', value: 'application/json' }],
        delay: { type: 'FIXED', fixedMs: 2 },
        body: JSON.stringify(
          {
            error: 'ORDER_NOT_FOUND',
            orderId: '98765',
            message: 'Pedido não encontrado.',
          },
          null,
          2
        ),
      },
      createdAt: isoAgo(60 * 24 * 7),
      updatedAt: isoAgo(30),
      createdBy: 'Lucas Mendes',
    },
  ],
  [
    'lista_produtos',
    {
      id: 'lista_produtos',
      name: 'lista_produtos',
      description: 'Retorna catálogo de produtos ativos em estoque (HTTP 200).',
      projectId: 'prj_ecommerce',
      scenarioId: 'cenario_compra_sucesso',
      originApiId: 'api_ecommerce',
      targetApiId: 'api_catalogo',
      method: 'GET',
      endpoint: '/catalogo/produtos',
      tags: ['catalogo', '200'],
      status: 'Ativo',
      ttlSeconds: 0,
      priority: 60,
      matchingGroups: [],
      response: {
        status: 200,
        bodyType: 'JSON',
        headers: [{ key: 'Content-Type', value: 'application/json' }],
        delay: { type: 'FIXED', fixedMs: 6 },
        body: JSON.stringify(
          {
            items: [
              { sku: 'SKU-101', name: 'Teclado Mecânico Pro', price: 459.9 },
              { sku: 'SKU-204', name: 'Monitor Ultrawide 34"', price: 2899.0 },
            ],
          },
          null,
          2
        ),
      },
      createdAt: isoAgo(60 * 24 * 6),
      updatedAt: isoAgo(45),
      createdBy: 'Beatriz Almeida',
    },
  ],
  [
    'pagamento_recusado',
    {
      id: 'pagamento_recusado',
      name: 'pagamento_recusado',
      description: 'Retorna erro de negócio HTTP 422 para transação recusada pelo emissor.',
      projectId: 'prj_ecommerce',
      scenarioId: 'cenario_pagamento',
      originApiId: 'api_ecommerce',
      targetApiId: 'api_pagamentos',
      method: 'POST',
      endpoint: '/pagamento',
      tags: ['pagamento', '422'],
      status: 'Ativo',
      ttlSeconds: 0,
      priority: 75,
      matchingGroups: [],
      response: {
        status: 422,
        bodyType: 'JSON',
        headers: [{ key: 'Content-Type', value: 'application/json' }],
        delay: { type: 'FIXED', fixedMs: 4 },
        body: JSON.stringify(
          {
            error: 'PAYMENT_REFUSED',
            reason: 'Transação não autorizada pela operadora.',
          },
          null,
          2
        ),
      },
      createdAt: isoAgo(60 * 24 * 5),
      updatedAt: isoAgo(50),
      createdBy: 'Marina Costa',
    },
  ],
  [
    'entrega_em_transito',
    {
      id: 'entrega_em_transito',
      name: 'entrega_em_transito',
      description: 'Retorna rastreamento com status EM_TRANSITO para a entrega 456.',
      projectId: 'prj_ecommerce',
      scenarioId: 'cenario_entrega',
      originApiId: 'api_ecommerce',
      targetApiId: 'api_logistica',
      method: 'GET',
      endpoint: '/entrega/status/456',
      tags: ['entrega', '200'],
      status: 'Pausado',
      ttlSeconds: 0,
      priority: 60,
      matchingGroups: [],
      response: {
        status: 200,
        bodyType: 'JSON',
        headers: [{ key: 'Content-Type', value: 'application/json' }],
        delay: { type: 'FIXED', fixedMs: 3 },
        body: JSON.stringify(
          {
            trackingId: '456',
            status: 'IN_TRANSIT',
            estimatedDelivery: '2026-11-03',
          },
          null,
          2
        ),
      },
      createdAt: isoAgo(60 * 24 * 4),
      updatedAt: isoAgo(60),
      createdBy: 'Beatriz Almeida',
    },
  ],
]);

const defaultCheckoutRequestBody = `{\n  "document": {\n    "type": "CUSTOMER"\n  }\n}`;

export const studioRequestHistory: StudioRequestHistoryItem[] = [
  {
    id: 'req_01',
    timestamp: '2026-10-31T16:24:31.000Z',
    formattedTimestamp: '31/10/2026 16:24:31',
    projectId: 'prj_ecommerce',
    scenarioId: 'cenario_compra_sucesso',
    integrationId: 'int_ecom_cliente',
    integrationShortLabel: 'E-com → Cliente',
    integrationFullLabel: 'E-commerce → Cliente',
    originApiId: 'api_ecommerce',
    targetApiId: 'api_clientes',
    method: 'POST',
    endpoint: '/ecommerce/checkout',
    httpStatus: 200,
    durationMs: 3,
    responseSizeBytes: 162,
    matchingResult: 'MATCHED',
    resolutionStrategy: 'AUTOMATIC_MATCHING',
    selectedMockId: 'identidade_aprovada',
    selectedMockName: 'identidade_aprovada',
    score: 160,
    requestHeaders: {
      'X-Scenario-Id': 'cenario_compra_sucesso',
      'Content-Type': 'application/json',
    },
    requestQuery: { source: 'checkout' },
    requestBody: defaultCheckoutRequestBody,
    responseHeaders: {
      'Content-Type': 'application/json',
      'X-Mock-Matched': 'identidade_aprovada',
    },
    responseBody: JSON.stringify(
      {
        status: 'APPROVED',
        identityStatus: 'VERIFIED',
        documentType: 'CUSTOMER',
        scenario: 'cenario_compra_sucesso',
      },
      null,
      2
    ),
    diagnosticSummary: 'Todas as condições obrigatórias foram atendidas. Pontuação total: 160.',
    evaluatedRulesCount: 3,
  },
  {
    id: 'req_02',
    timestamp: '2026-10-31T16:23:17.000Z',
    formattedTimestamp: '31/10/2026 16:23:17',
    projectId: 'prj_ecommerce',
    scenarioId: 'cenario_cliente',
    integrationId: 'int_cliente_consulta',
    integrationShortLabel: 'Cliente',
    integrationFullLabel: 'E-commerce → Cliente',
    originApiId: 'api_ecommerce',
    targetApiId: 'api_clientes',
    method: 'GET',
    endpoint: '/cliente/123',
    httpStatus: 200,
    durationMs: 4,
    responseSizeBytes: 248,
    matchingResult: 'MATCHED',
    resolutionStrategy: 'AUTOMATIC_MATCHING',
    selectedMockId: 'cliente_encontrado',
    selectedMockName: 'cliente_encontrado',
    score: 100,
    requestHeaders: {
      'X-Scenario-Id': 'cenario_cliente',
      Accept: 'application/json',
    },
    requestQuery: {},
    requestBody: '{}',
    responseHeaders: { 'Content-Type': 'application/json' },
    responseBody: JSON.stringify(
      { id: '123', name: 'João Silva', email: 'joao.silva@empresa.com', tier: 'PREMIUM' },
      null,
      2
    ),
    diagnosticSummary: 'Mock selecionado: cliente_encontrado (Pontuação: 100).',
    evaluatedRulesCount: 2,
  },
  {
    id: 'req_03',
    timestamp: '2026-10-31T16:22:54.000Z',
    formattedTimestamp: '31/10/2026 16:22:54',
    projectId: 'prj_ecommerce',
    scenarioId: 'cenario_pagamento',
    integrationId: 'int_pagamento_processar',
    integrationShortLabel: 'Pagamento',
    integrationFullLabel: 'E-commerce → Pagamentos',
    originApiId: 'api_ecommerce',
    targetApiId: 'api_pagamentos',
    method: 'POST',
    endpoint: '/pagamento',
    httpStatus: 201,
    durationMs: 8,
    responseSizeBytes: 194,
    matchingResult: 'MATCHED',
    resolutionStrategy: 'AUTOMATIC_MATCHING',
    selectedMockId: 'pagamento_sucesso',
    selectedMockName: 'pagamento_sucesso',
    score: 120,
    requestHeaders: {
      'X-Scenario-Id': 'cenario_pagamento',
      'Content-Type': 'application/json',
    },
    requestQuery: {},
    requestBody: JSON.stringify({ orderId: 'ORD-901', amount: 299.9, method: 'PIX' }, null, 2),
    responseHeaders: { 'Content-Type': 'application/json' },
    responseBody: JSON.stringify(
      { paymentId: 'pay_98412', status: 'AUTHORIZED', amount: 299.9 },
      null,
      2
    ),
    diagnosticSummary: 'Mock selecionado: pagamento_sucesso (HTTP 201 Created).',
    evaluatedRulesCount: 2,
  },
  {
    id: 'req_04',
    timestamp: '2026-10-31T16:21:08.000Z',
    formattedTimestamp: '31/10/2026 16:21:08',
    projectId: 'prj_ecommerce',
    scenarioId: 'cenario_cancelamento',
    integrationId: 'int_pedido_consulta',
    integrationShortLabel: 'Pedido',
    integrationFullLabel: 'E-commerce → Pedido',
    originApiId: 'api_ecommerce',
    targetApiId: 'api_clientes',
    method: 'GET',
    endpoint: '/pedido/98765',
    httpStatus: 404,
    durationMs: 2,
    responseSizeBytes: 128,
    matchingResult: 'MATCHED',
    resolutionStrategy: 'AUTOMATIC_MATCHING',
    selectedMockId: 'pedido_nao_encontrado',
    selectedMockName: 'pedido_nao_encontrado',
    score: 90,
    requestHeaders: {
      'X-Scenario-Id': 'cenario_cancelamento',
      Accept: 'application/json',
    },
    requestQuery: {},
    requestBody: '{}',
    responseHeaders: { 'Content-Type': 'application/json' },
    responseBody: JSON.stringify(
      { error: 'ORDER_NOT_FOUND', orderId: '98765', message: 'Pedido não encontrado.' },
      null,
      2
    ),
    diagnosticSummary: 'Mock selecionado: pedido_nao_encontrado (HTTP 404).',
    evaluatedRulesCount: 1,
  },
  {
    id: 'req_05',
    timestamp: '2026-10-31T16:19:42.000Z',
    formattedTimestamp: '31/10/2026 16:19:42',
    projectId: 'prj_ecommerce',
    scenarioId: 'cenario_compra_sucesso',
    integrationId: 'int_ecom_cliente',
    integrationShortLabel: 'E-com → Cliente',
    integrationFullLabel: 'E-commerce → Cliente',
    originApiId: 'api_ecommerce',
    targetApiId: 'api_clientes',
    method: 'POST',
    endpoint: '/ecommerce/checkout',
    httpStatus: 200,
    durationMs: 5,
    responseSizeBytes: 162,
    matchingResult: 'MATCHED',
    resolutionStrategy: 'AUTOMATIC_MATCHING',
    selectedMockId: 'identidade_aprovada',
    selectedMockName: 'identidade_aprovada',
    score: 160,
    requestHeaders: {
      'X-Scenario-Id': 'cenario_compra_sucesso',
      'Content-Type': 'application/json',
    },
    requestQuery: { source: 'checkout' },
    requestBody: defaultCheckoutRequestBody,
    responseHeaders: { 'Content-Type': 'application/json' },
    responseBody: JSON.stringify(
      {
        status: 'APPROVED',
        identityStatus: 'VERIFIED',
        documentType: 'CUSTOMER',
        scenario: 'cenario_compra_sucesso',
      },
      null,
      2
    ),
    diagnosticSummary: 'Todas as condições obrigatórias foram atendidas. Pontuação total: 160.',
    evaluatedRulesCount: 3,
  },
  {
    id: 'req_06',
    timestamp: '2026-10-31T16:18:10.000Z',
    formattedTimestamp: '31/10/2026 16:18:10',
    projectId: 'prj_catalogo',
    scenarioId: 'cenario_catalogo',
    integrationId: 'int_ecom_catalogo',
    integrationShortLabel: 'Catálogo',
    integrationFullLabel: 'E-commerce → Catálogo',
    originApiId: 'api_ecommerce',
    targetApiId: 'api_catalogo',
    method: 'GET',
    endpoint: '/catalogo/produtos',
    httpStatus: 200,
    durationMs: 6,
    responseSizeBytes: 512,
    matchingResult: 'DIRECT_ID',
    resolutionStrategy: 'DIRECT_MOCK_ID',
    selectedMockId: 'lista_produtos',
    selectedMockName: 'lista_produtos',
    score: 100,
    requestHeaders: {
      'X-Scenario-Id': 'cenario_catalogo',
      'X-Mock-Id': 'lista_produtos',
    },
    requestQuery: {},
    requestBody: '{}',
    responseHeaders: { 'Content-Type': 'application/json' },
    responseBody: JSON.stringify(
      {
        items: [
          { sku: 'SKU-101', name: 'Teclado Mecânico Pro', price: 459.9 },
          { sku: 'SKU-204', name: 'Monitor Ultrawide 34"', price: 2899.0 },
        ],
      },
      null,
      2
    ),
    diagnosticSummary: 'Resolvido via Direct Mock ID: lista_produtos.',
    evaluatedRulesCount: 0,
  },
  {
    id: 'req_07',
    timestamp: '2026-10-31T16:16:35.000Z',
    formattedTimestamp: '31/10/2026 16:16:35',
    projectId: 'prj_pagamentos',
    scenarioId: 'cenario_pagamento',
    integrationId: 'int_pagamento_processar',
    integrationShortLabel: 'Pagamento',
    integrationFullLabel: 'E-commerce → Pagamentos',
    originApiId: 'api_ecommerce',
    targetApiId: 'api_pagamentos',
    method: 'POST',
    endpoint: '/pagamento',
    httpStatus: 422,
    durationMs: 4,
    responseSizeBytes: 210,
    matchingResult: 'MATCHED',
    resolutionStrategy: 'AUTOMATIC_MATCHING',
    selectedMockId: 'pagamento_recusado',
    selectedMockName: 'pagamento_recusado',
    score: 110,
    requestHeaders: {
      'X-Scenario-Id': 'cenario_pagamento',
      'Content-Type': 'application/json',
    },
    requestQuery: {},
    requestBody: JSON.stringify({ orderId: 'ORD-902', amount: 15900.0, method: 'CREDIT_CARD' }, null, 2),
    responseHeaders: { 'Content-Type': 'application/json' },
    responseBody: JSON.stringify(
      { error: 'PAYMENT_REFUSED', reason: 'Transação não autorizada pela operadora.' },
      null,
      2
    ),
    diagnosticSummary: 'Mock selecionado: pagamento_recusado (HTTP 422).',
    evaluatedRulesCount: 2,
  },
  {
    id: 'req_08',
    timestamp: '2026-10-31T16:15:02.000Z',
    formattedTimestamp: '31/10/2026 16:15:02',
    projectId: 'prj_logistica',
    scenarioId: 'cenario_entrega',
    integrationId: 'int_entrega_status',
    integrationShortLabel: 'Entrega',
    integrationFullLabel: 'E-commerce → Logística',
    originApiId: 'api_ecommerce',
    targetApiId: 'api_logistica',
    method: 'GET',
    endpoint: '/entrega/status/456',
    httpStatus: 200,
    durationMs: 3,
    responseSizeBytes: 184,
    matchingResult: 'MATCHED',
    resolutionStrategy: 'AUTOMATIC_MATCHING',
    selectedMockId: 'entrega_em_transito',
    selectedMockName: 'entrega_em_transito',
    score: 100,
    requestHeaders: {
      'X-Scenario-Id': 'cenario_entrega',
      Accept: 'application/json',
    },
    requestQuery: {},
    requestBody: '{}',
    responseHeaders: { 'Content-Type': 'application/json' },
    responseBody: JSON.stringify(
      { trackingId: '456', status: 'IN_TRANSIT', estimatedDelivery: '2026-11-03' },
      null,
      2
    ),
    diagnosticSummary: 'Mock selecionado: entrega_em_transito (HTTP 200).',
    evaluatedRulesCount: 1,
  },
  {
    id: 'req_09',
    timestamp: '2026-10-31T16:12:49.000Z',
    formattedTimestamp: '31/10/2026 16:12:49',
    projectId: 'prj_clientes',
    scenarioId: 'cenario_cliente',
    integrationId: 'int_cliente_auth',
    integrationShortLabel: 'Auth',
    integrationFullLabel: 'E-commerce → Auth Token',
    originApiId: 'api_ecommerce',
    targetApiId: 'api_clientes',
    method: 'POST',
    endpoint: '/auth/token',
    httpStatus: 200,
    durationMs: 2,
    responseSizeBytes: 320,
    matchingResult: 'DIRECT_ID',
    resolutionStrategy: 'DIRECT_MOCK_ID',
    selectedMockId: 'token_valido',
    selectedMockName: 'token_valido',
    score: 100,
    requestHeaders: {
      'X-Scenario-Id': 'cenario_cliente',
      'Content-Type': 'application/json',
    },
    requestQuery: {},
    requestBody: JSON.stringify({ clientId: 'ecom-web', grantType: 'client_credentials' }, null, 2),
    responseHeaders: { 'Content-Type': 'application/json' },
    responseBody: JSON.stringify(
      { accessToken: 'eyJhbGciOiJSUzI1NiIsInR5cCI6IkpXVCJ9...', expiresIn: 3600 },
      null,
      2
    ),
    diagnosticSummary: 'Mock selecionado: token_valido (HTTP 200).',
    evaluatedRulesCount: 1,
  },
  {
    id: 'req_10',
    timestamp: '2026-10-31T16:10:15.000Z',
    formattedTimestamp: '31/10/2026 16:10:15',
    projectId: 'prj_clientes',
    scenarioId: 'cenario_cliente',
    integrationId: 'int_cliente_consulta',
    integrationShortLabel: 'Cliente',
    integrationFullLabel: 'E-commerce → Cliente',
    originApiId: 'api_ecommerce',
    targetApiId: 'api_clientes',
    method: 'PUT',
    endpoint: '/cliente/123',
    httpStatus: 200,
    durationMs: 5,
    responseSizeBytes: 176,
    matchingResult: 'MATCHED',
    resolutionStrategy: 'AUTOMATIC_MATCHING',
    selectedMockId: 'cliente_atualizado',
    selectedMockName: 'cliente_atualizado',
    score: 100,
    requestHeaders: {
      'X-Scenario-Id': 'cenario_cliente',
      'Content-Type': 'application/json',
    },
    requestQuery: {},
    requestBody: JSON.stringify({ name: 'João Silva', phone: '+55 11 99999-0000' }, null, 2),
    responseHeaders: { 'Content-Type': 'application/json' },
    responseBody: JSON.stringify({ id: '123', updated: true }, null, 2),
    diagnosticSummary: 'Mock selecionado: cliente_atualizado (HTTP 200).',
    evaluatedRulesCount: 1,
  },
];

export const workspaceMembers = new Map<string, WorkspaceMember>([
  [
    'usr_owner_01',
    {
      id: 'usr_owner_01',
      name: 'Adilson Cruz',
      email: 'adilsoncruz.AC@gmail.com',
      role: 'Owner',
      status: 'Ativo',
      projectIds: ['prj_ecommerce', 'prj_pagamentos', 'prj_clientes', 'prj_pedidos', 'prj_logistica', 'prj_catalogo'],
      lastAccessAt: isoAgo(1),
      authMethod: 'SSO_GOOGLE',
    },
  ],
  [
    'usr_admin_02',
    {
      id: 'usr_admin_02',
      name: 'João Silva',
      email: 'joao.silva@empresa.com',
      role: 'Admin',
      status: 'Ativo',
      projectIds: ['prj_ecommerce', 'prj_pagamentos', 'prj_clientes'],
      lastAccessAt: isoAgo(19),
      authMethod: 'SSO_GITHUB',
    },
  ],
  [
    'usr_member_03',
    {
      id: 'usr_member_03',
      name: 'Marina Costa',
      email: 'marina.costa@empresa.com',
      role: 'Member',
      status: 'Ativo',
      projectIds: ['prj_ecommerce', 'prj_pedidos'],
      lastAccessAt: isoAgo(47),
      authMethod: 'PASSWORD',
    },
  ],
  [
    'usr_member_04',
    {
      id: 'usr_member_04',
      name: 'Lucas Mendes',
      email: 'lucas.mendes@empresa.com',
      role: 'Member',
      status: 'Ativo',
      projectIds: ['prj_logistica'],
      lastAccessAt: isoAgo(180),
      authMethod: 'SSO_GOOGLE',
    },
  ],
  [
    'usr_member_05',
    {
      id: 'usr_member_05',
      name: 'Rafael Nogueira',
      email: 'rafael.nogueira@empresa.com',
      role: 'Member',
      status: 'Inativo',
      projectIds: ['prj_catalogo'],
      lastAccessAt: isoAgo(60 * 24 * 8),
      authMethod: 'PASSWORD',
    },
  ],
]);

export const workspaceInvitations = new Map<string, WorkspaceInvitation>([
  [
    'inv_01',
    {
      id: 'inv_01',
      email: 'camila.rocha@empresa.com',
      role: 'Admin',
      projectIds: ['prj_ecommerce', 'prj_pagamentos'],
      invitedBy: 'Adilson Cruz',
      createdAt: isoAgo(60 * 12),
      expiresAt: isoFuture(24 * 6),
      status: 'Pendente',
    },
  ],
  [
    'inv_02',
    {
      id: 'inv_02',
      email: 'thiago.ferreira@empresa.com',
      role: 'Member',
      projectIds: ['prj_ecommerce'],
      invitedBy: 'Adilson Cruz',
      createdAt: isoAgo(60 * 30),
      expiresAt: isoFuture(24 * 5),
      status: 'Pendente',
    },
  ],
]);

export let workspaceSettings: WorkspaceSettingsConfig = {
  workspaceName: 'API Mock Studio Enterprise',
  workspaceSlug: 'api-mock-studio-prod',
  organizationDomain: 'empresa.com',
  defaultEnvironment: 'Staging',
  defaultTtlSeconds: 604800,
  propagateScenarioHeaderByDefault: true,
  scenarioHeaderName: 'X-Scenario-Id',
  mockHeaderName: 'X-Mock-Id',
  requireSsoForMembers: false,
  allowPasswordLogin: true,
  allowAccessRequests: true,
  sessionTimeoutHours: 8,
  historyRetentionDays: 30,
  maxPayloadLogKb: 256,
  auditTrailEnabled: true,
  compactTables: true,

  // 1. Host da API de Mock & SDK Runtime
  mockApiHost: 'https://api-mock-studio.internal.empresa.com',
  mockApiHostDev: 'https://dev.api-mock-studio.internal.empresa.com',
  mockApiHostStaging: 'https://stg.api-mock-studio.internal.empresa.com',
  mockApiHostProd: 'https://api-mock-studio.internal.empresa.com',
  mockApiResolvePath: '/mock/resolve',
  mockApiHealthcheckPath: '/health',
  mockLibTimeoutMs: 150,
  mockLibFallbackToRealOnTimeout: true,

  // 2. Access Group da API de Mock & Fluxo de Solicitação
  accessGroupName: 'ag-api-mock-studio-consumers',
  accessGroupOwnerTeam: 'infra-platform-engineering',
  accessGroupProvider: 'FURY',
  accessGroupScopes: 'mock:resolve, scenario:read, telemetry:write',
  accessRequestIntakeMode: 'PROVIDER_NATIVE_FLOW',
  accessRequestWebhookUrl: 'https://api-mock-studio.internal.empresa.com/api/v1/access-group/webhook',
  accessRequestPortalUrl: 'https://fury.internal.empresa.com/access-groups/ag-api-mock-studio-consumers',
  accessRequestNotificationChannel: '#infra-mock-studio-access',
  accessRequestAutoApproveNonProd: true,
  accessRequestRequiredMetadata: [
    'app_identifier',
    'project_name',
    'environment',
    'team_owner',
    'justification',
  ],
  accessGroupRequests: [
    {
      id: 'ag_req_01',
      apiName: 'orders-orchestrator-api',
      serviceIdentifier: 'fury://apps/orders-orchestrator-api (scope: production)',
      projectName: 'Pedidos',
      environment: 'Homologação',
      provider: 'FURY',
      requestedBy: 'Lucas Mendes',
      requesterTeam: 'Checkout & Orders',
      justification: 'Habilitar lib de mock para simular integrações de pagamento e antifraude em staging.',
      requestedAt: '31/10/2026 15:40',
      status: 'Pendente',
      accessGroupTarget: 'ag-api-mock-studio-consumers',
    },
    {
      id: 'ag_req_02',
      apiName: 'pix-settlement-worker',
      serviceIdentifier: 'arn:aws:iam::491028374120:role/pix-settlement-worker-stg',
      projectName: 'Pagamentos',
      environment: 'Homologação',
      provider: 'AWS_IAM',
      requestedBy: 'Marina Costa',
      requesterTeam: 'Core Payments',
      justification: 'Inclusão da IAM Role no Access Group da API de Mock para testes de liquidação PIX.',
      requestedAt: '31/10/2026 14:15',
      status: 'Pendente',
      accessGroupTarget: 'ag-api-mock-studio-consumers',
    },
    {
      id: 'ag_req_03',
      apiName: 'api-ecommerce-checkout',
      serviceIdentifier: 'fury://apps/api-ecommerce-checkout (scope: staging)',
      projectName: 'E-commerce',
      environment: 'Homologação',
      provider: 'FURY',
      requestedBy: 'Adilson Cruz',
      requesterTeam: 'Engenharia E-commerce',
      justification: 'Integração principal da lib de mock no fluxo de compra.',
      requestedAt: '30/10/2026 11:20',
      status: 'Aprovado',
      accessGroupTarget: 'ag-api-mock-studio-consumers',
    },
  ],

  // 3. Configuração do Banco de Dados NoSQL da API de Mock
  nosqlEngine: 'MONGODB',
  nosqlConnectionUri: 'mongodb+srv://cluster-mock-studio.internal.empresa.net:27017',
  nosqlRegion: 'sa-east-1 (São Paulo)',
  nosqlDatabaseName: 'api_mock_studio_db',
  nosqlAuthMode: 'SCRAM_SHA_256',
  nosqlPrincipalOrUser: 'svc_api_mock_studio_rw',
  nosqlSecretReference: 'vault:secret/data/infra/api-mock-studio/nosql-credentials',
  nosqlCollectionMocks: 'mocks_registry',
  nosqlCollectionScenarios: 'scenarios_context',
  nosqlCollectionHistory: 'request_executions_log',
  nosqlCollectionAccessControl: 'access_group_consumers',
  nosqlReadConsistency: 'PRIMARY_PREFERRED',
  nosqlWriteConcern: 'MAJORITY',
  nosqlMaxPoolSize: 64,
  nosqlOperationTimeoutMs: 250,
  nosqlTtlIndexEnabled: true,
  nosqlTlsRequired: true,
};

function extractJsonPathValue(bodyObj: Record<string, unknown> | undefined, expr: string): string {
  if (!bodyObj) return '';
  const clean = expr.replace(/^\$\./, '').trim();
  const parts = clean.split('.');
  let cur: unknown = bodyObj;
  for (const part of parts) {
    if (cur && typeof cur === 'object' && part in (cur as Record<string, unknown>)) {
      cur = (cur as Record<string, unknown>)[part];
    } else {
      return '';
    }
  }
  if (cur === undefined || cur === null) return '';
  return typeof cur === 'object' ? JSON.stringify(cur) : String(cur);
}

function evaluateSingleCondition(
  cond: MatchingCondition,
  reqCtx: {
    originApiId?: string;
    method: string;
    endpoint: string;
    headers: Record<string, string>;
    query: Record<string, string>;
    bodyObj?: Record<string, unknown>;
    rawBody: string;
  }
): { actualValue: string; matched: boolean } {
  let actual = '';
  switch (cond.source) {
    case 'HEADER': {
      const entry = Object.entries(reqCtx.headers).find(
        ([k]) => k.toLowerCase() === cond.field.toLowerCase()
      );
      actual = entry ? entry[1] : '';
      break;
    }
    case 'QUERY_PARAM': {
      const entry = Object.entries(reqCtx.query).find(
        ([k]) => k.toLowerCase() === cond.field.toLowerCase()
      );
      actual = entry ? entry[1] : '';
      break;
    }
    case 'PATH_PARAM':
    case 'ENDPOINT': {
      actual = reqCtx.endpoint;
      break;
    }
    case 'METHOD': {
      actual = reqCtx.method.toUpperCase();
      break;
    }
    case 'ORIGIN_API': {
      actual = reqCtx.originApiId || '';
      break;
    }
    case 'BODY_JSONPATH': {
      actual = extractJsonPathValue(reqCtx.bodyObj, cond.field);
      break;
    }
  }

  const expected = cond.expectedValue.trim();
  let matched = false;

  switch (cond.operator) {
    case 'EQUALS':
      matched = actual === expected;
      break;
    case 'NOT_EQUALS':
      matched = actual !== '' && actual !== expected;
      break;
    case 'CONTAINS':
      matched = actual.toLowerCase().includes(expected.toLowerCase());
      break;
    case 'EXISTS':
      matched = actual !== '';
      break;
    case 'REGEX':
      try {
        matched = new RegExp(expected).test(actual);
      } catch {
        matched = false;
      }
      break;
    case 'GREATER_THAN':
      matched = Number(actual) > Number(expected);
      break;
    case 'LESS_THAN':
      matched = Number(actual) < Number(expected);
      break;
  }

  return { actualValue: actual, matched };
}

export function evaluateMatchInspectorRequest(payload: {
  scenarioId: string;
  integrationId: string;
  method?: HttpMethod;
  endpoint?: string;
  headers?: Record<string, string>;
  query?: Record<string, string>;
  body?: string;
  recordInHistory?: boolean;
}): MatchInspectorEvaluationResult {
  const startTime = performance.now();
  const scenario =
    studioScenarios.get(payload.scenarioId) || Array.from(studioScenarios.values())[0];
  const integration =
    scenario.integrations.find((i) => i.id === payload.integrationId) || scenario.integrations[0];

  const originApi = studioApis.get(integration.originApiId);
  const targetApi = studioApis.get(integration.targetApiId);

  const method = (payload.method || integration.method).toUpperCase() as HttpMethod;
  const rawEndpoint = payload.endpoint || integration.endpoint;
  const [cleanEndpoint, inlineQs] = rawEndpoint.split('?', 2);

  const mergedQuery: Record<string, string> = { ...(payload.query || {}) };
  if (inlineQs) {
    const sp = new URLSearchParams(inlineQs);
    for (const [k, v] of sp.entries()) {
      if (!(k in mergedQuery)) mergedQuery[k] = v;
    }
  }
  if (cleanEndpoint === '/ecommerce/checkout' && !('source' in mergedQuery)) {
    mergedQuery.source = 'checkout';
  }

  const headers: Record<string, string> = { ...(payload.headers || {}) };
  const rawBody = payload.body ?? '{}';
  let bodyObj: Record<string, unknown> | undefined;
  try {
    bodyObj = rawBody.trim() ? (JSON.parse(rawBody) as Record<string, unknown>) : undefined;
  } catch {
    bodyObj = undefined;
  }

  const strategy: ResolutionStrategy = integration.resolutionStrategy;

  // 1. DIRECT MOCK ID STRATEGY — No rule evaluation or score calculation
  if (strategy === 'DIRECT_MOCK_ID') {
    const headerMockId = Object.entries(headers).find(
      ([k]) => k.toLowerCase() === 'x-mock-id'
    )?.[1];
    const requestedMockId = (headerMockId || integration.directMockId || '').trim();
    const directMock = requestedMockId ? studioMocks.get(requestedMockId) || null : null;
    const belongsToScenario = Boolean(
      directMock && directMock.scenarioId === scenario.id && directMock.targetApiId === integration.targetApiId
    );

    const elapsedMs = Math.max(1, Math.round(performance.now() - startTime));

    const result: MatchInspectorEvaluationResult = {
      evaluatedAt: new Date().toISOString(),
      evaluationTimeMs: elapsedMs,
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      integrationId: integration.id,
      integrationName: integration.name,
      originApiName: originApi?.name || integration.originApiId,
      targetApiName: targetApi?.name || integration.targetApiId,
      resolutionStrategy: 'DIRECT_MOCK_ID',
      directMockIdInput: requestedMockId,
      selectedMock: directMock,
      candidatesCount: directMock ? 1 : 0,
      candidates: [],
      directLookupDiagnostic: {
        requestedMockId: requestedMockId || '(não informado)',
        found: Boolean(directMock),
        belongsToScenario,
        status: directMock ? directMock.status : 'Não encontrado',
        explanation: directMock
          ? `A integração "${integration.name}" está configurada com estratégia Direct Mock ID. O Mock Server localizou diretamente o mock "${directMock.name}" (${directMock.id}) sem avaliar grupos de regras nem calcular score.`
          : `A integração "${integration.name}" utiliza Direct Mock ID, mas o identificador "${requestedMockId}" não foi encontrado no registro.`,
      },
    };

    if (payload.recordInHistory && directMock) {
      studioRequestHistory.unshift({
        id: `req_${crypto.randomUUID().slice(0, 8)}`,
        timestamp: new Date().toISOString(),
        projectId: scenario.projectId,
        scenarioId: scenario.id,
        integrationId: integration.id,
        originApiId: integration.originApiId,
        targetApiId: integration.targetApiId,
        method,
        endpoint: rawEndpoint,
        httpStatus: directMock.response.status,
        durationMs: directMock.response.delay.fixedMs || 35,
        responseSizeBytes: Buffer.byteLength(directMock.response.body || '', 'utf-8'),
        matchingResult: 'DIRECT_ID',
        resolutionStrategy: 'DIRECT_MOCK_ID',
        selectedMockId: directMock.id,
        selectedMockName: directMock.name,
        requestHeaders: headers,
        requestQuery: mergedQuery,
        requestBody: rawBody,
        responseHeaders: Object.fromEntries(directMock.response.headers.map((h) => [h.key, h.value])),
        responseBody: directMock.response.body,
        diagnosticSummary: result.directLookupDiagnostic!.explanation,
        evaluatedRulesCount: 0,
      });
    }

    return result;
  }

  // 2. AUTOMATIC MATCHING STRATEGY — Evaluates candidates, groups (AND/OR), weights, and required flags
  const candidateMocks = Array.from(studioMocks.values()).filter(
    (m) =>
      m.scenarioId === scenario.id &&
      m.targetApiId === integration.targetApiId &&
      m.method.toUpperCase() === method &&
      m.endpoint.split('?')[0] === cleanEndpoint &&
      (!m.originApiId || m.originApiId === integration.originApiId)
  );

  const evaluatedCandidates: EvaluatedMockCandidate[] = candidateMocks.map((mock) => {
    const evaluatedConditions: EvaluatedConditionDetail[] = [];
    const evaluatedGroupsSummary: EvaluatedMockCandidate['evaluatedGroupsSummary'] = [];

    let totalScore = 0;
    let maxPossibleScore = 0;
    let failedRequiredReason: string | undefined;

    const evalGroup = (grp: MatchingRuleGroup): boolean => {
      let matchedInGroup = 0;
      const totalItems = grp.conditions.length + (grp.subGroups?.length || 0);

      for (const cond of grp.conditions) {
        maxPossibleScore += cond.weight;
        const { actualValue, matched } = evaluateSingleCondition(cond, {
          originApiId: integration.originApiId,
          method,
          endpoint: cleanEndpoint,
          headers,
          query: mergedQuery,
          bodyObj,
          rawBody,
        });

        const earnedWeight = matched ? cond.weight : 0;
        totalScore += earnedWeight;
        if (matched) matchedInGroup++;

        if (cond.required && !matched && !failedRequiredReason) {
          failedRequiredReason = `Condição obrigatória não atendida: ${cond.source} [${cond.field}] ${cond.operator} "${cond.expectedValue}" (recebido: "${actualValue || 'vazio'}")`;
        }

        evaluatedConditions.push({
          conditionId: cond.id,
          groupName: grp.name,
          logicalOperator: grp.logicalOperator,
          source: cond.source,
          field: cond.field,
          operator: cond.operator,
          expectedValue: cond.expectedValue,
          actualValue: actualValue || '(ausente)',
          matched,
          required: cond.required,
          weight: cond.weight,
          earnedWeight,
        });
      }

      if (grp.subGroups) {
        for (const sub of grp.subGroups) {
          const subPassed = evalGroup(sub);
          if (subPassed) matchedInGroup++;
        }
      }

      const groupPassed =
        totalItems === 0
          ? true
          : grp.logicalOperator === 'AND'
          ? matchedInGroup === totalItems
          : matchedInGroup > 0;

      evaluatedGroupsSummary.push({
        groupId: grp.id,
        groupName: grp.name,
        logicalOperator: grp.logicalOperator,
        passed: groupPassed,
        matchedCount: matchedInGroup,
        totalCount: totalItems,
      });

      return groupPassed;
    };

    const allTopGroupsPassed =
      mock.matchingGroups.length === 0
        ? true
        : mock.matchingGroups.every((g) => evalGroup(g));

    const eligible = !failedRequiredReason && mock.status !== 'Inativo';
    const matched = eligible && allTopGroupsPassed;

    return {
      mockId: mock.id,
      mockName: mock.name,
      httpStatus: mock.response.status,
      eligible,
      matched,
      totalScore,
      maxPossibleScore,
      priority: mock.priority,
      selectionReason: matched
        ? `Todas as condições obrigatórias foram atendidas. Pontuação total: ${totalScore}.`
        : 'Não selecionado.',
      rejectionReason: failedRequiredReason
        ? failedRequiredReason
        : !allTopGroupsPassed
        ? `Não selecionado — Pontuação parcial: ${totalScore} pts.`
        : undefined,
      evaluatedConditions,
      evaluatedGroupsSummary,
    };
  });

  evaluatedCandidates.sort((a, b) => {
    if (a.matched !== b.matched) return a.matched ? -1 : 1;
    if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
    return b.priority - a.priority;
  });

  const winnerCandidate = evaluatedCandidates.find((c) => c.matched) || evaluatedCandidates[0];
  const selectedMock = winnerCandidate ? studioMocks.get(winnerCandidate.mockId) || null : null;

  const elapsedMs = 3;

  if (payload.recordInHistory) {
    const totalRules = evaluatedCandidates.reduce(
      (acc, c) => acc + c.evaluatedConditions.length,
      0
    );
    studioRequestHistory.unshift({
      id: `req_${crypto.randomUUID().slice(0, 8)}`,
      timestamp: new Date().toISOString(),
      projectId: scenario.projectId,
      scenarioId: scenario.id,
      integrationId: integration.id,
      originApiId: integration.originApiId,
      targetApiId: integration.targetApiId,
      method,
      endpoint: rawEndpoint,
      httpStatus: selectedMock ? selectedMock.response.status : 404,
      durationMs: selectedMock?.response.delay.fixedMs || 42,
      responseSizeBytes: Buffer.byteLength(selectedMock?.response.body || '{}', 'utf-8'),
      matchingResult: selectedMock ? 'MATCHED' : 'NO_MATCH',
      resolutionStrategy: 'AUTOMATIC_MATCHING',
      selectedMockId: selectedMock?.id,
      selectedMockName: selectedMock?.name,
      score: winnerCandidate?.totalScore ?? 0,
      requestHeaders: headers,
      requestQuery: mergedQuery,
      requestBody: rawBody,
      responseHeaders: selectedMock
        ? Object.fromEntries(selectedMock.response.headers.map((h) => [h.key, h.value]))
        : { 'content-type': 'application/json' },
      responseBody:
        selectedMock?.response.body ||
        JSON.stringify({ error: 'NO_MOCK_MATCHED', scenarioId: scenario.id }, null, 2),
      diagnosticSummary: winnerCandidate
        ? winnerCandidate.selectionReason
        : evaluatedCandidates[0]?.rejectionReason || 'Nenhum mock elegível para a requisição.',
      evaluatedRulesCount: totalRules,
    });
  }

  return {
    evaluatedAt: new Date().toISOString(),
    evaluationTimeMs: elapsedMs,
    scenarioId: scenario.id,
    scenarioName: scenario.name,
    integrationId: integration.id,
    integrationName: integration.name,
    originApiName: originApi?.name || integration.originApiId,
    targetApiName: targetApi?.name || integration.targetApiId,
    resolutionStrategy: 'AUTOMATIC_MATCHING',
    selectedMock,
    candidatesCount: evaluatedCandidates.length,
    candidates: evaluatedCandidates,
  };
}

export function registerStudioRoutes(app: express.Express) {
  app.get('/api/studio/bootstrap', (_req, res) => {
    res.json({
      projects: Array.from(studioProjects.values()),
      apis: Array.from(studioApis.values()),
      scenarios: Array.from(studioScenarios.values()),
      mocks: Array.from(studioMocks.values()),
      requestHistory: studioRequestHistory.slice(0, 100),
      users: Array.from(workspaceMembers.values()),
      invitations: Array.from(workspaceInvitations.values()),
      settings: workspaceSettings,
    });
  });

  // Projects CRUD
  app.post('/api/studio/projects', (req, res) => {
    const body = req.body as Partial<StudioProject>;
    const id = body.id?.trim() || `prj_${crypto.randomUUID().slice(0, 8)}`;
    const nowStr = new Date().toISOString();
    const project: StudioProject = {
      id,
      name: body.name?.trim() || 'Novo Projeto',
      description: body.description?.trim() || '',
      status: body.status || 'Ativo',
      tags: Array.isArray(body.tags) ? body.tags : [],
      createdAt: nowStr,
      updatedAt: nowStr,
      createdBy: body.createdBy || 'Adilson Cruz',
    };
    studioProjects.set(id, project);
    res.status(201).json(project);
  });

  app.put('/api/studio/projects/:id', (req, res) => {
    const existing = studioProjects.get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'PROJECT_NOT_FOUND' });
    const body = req.body as Partial<StudioProject>;
    const updated: StudioProject = {
      ...existing,
      name: body.name?.trim() ?? existing.name,
      description: body.description?.trim() ?? existing.description,
      status: body.status ?? existing.status,
      tags: Array.isArray(body.tags) ? body.tags : existing.tags,
      updatedAt: new Date().toISOString(),
    };
    studioProjects.set(existing.id, updated);
    res.json(updated);
  });

  app.delete('/api/studio/projects/:id', (req, res) => {
    studioProjects.delete(req.params.id);
    res.status(204).end();
  });

  // APIs CRUD — Status is strictly verified and computed by the Mock API (never set manually by the user)
  const verifyOnboardingByMockEngine = (
    baseUrl: string,
    onboarding?: StudioApi['onboarding']
  ): NonNullable<StudioApi['onboarding']> => {
    const cleanBaseUrl = (baseUrl || '').trim();
    const hostConfigured = /^https?:\/\/.+/i.test(cleanBaseUrl);

    const provider =
      onboarding?.accessGroupProvider ||
      workspaceSettings.accessGroupProvider ||
      'FURY';
    const agIdentity = (onboarding?.accessGroupServiceIdentity || '').trim();
    const agUrl = (onboarding?.accessGroupRequestUrl || '').trim();

    let accessGroupStatus: NonNullable<
      StudioApi['onboarding']
    >['accessGroupStatus'] = 'PENDENTE';
    if (agIdentity && agUrl) {
      // Check if there is a pending request in workspaceSettings.accessGroupRequests for this identity
      const matchingReq = (workspaceSettings.accessGroupRequests || []).find(
        (r) =>
          r.serviceIdentifier.toLowerCase() === agIdentity.toLowerCase() ||
          r.apiName.toLowerCase() === agIdentity.toLowerCase()
      );
      if (matchingReq && matchingReq.status === 'Pendente') {
        accessGroupStatus = 'EM_ANDAMENTO';
      } else if (
        onboarding?.accessGroupStatus === 'EM_ANDAMENTO' &&
        agUrl.includes('/pull/')
      ) {
        accessGroupStatus = 'EM_ANDAMENTO';
      } else {
        accessGroupStatus = 'CONCLUIDO';
      }
    } else if (agIdentity || agUrl) {
      accessGroupStatus = 'EM_ANDAMENTO';
    }

    const sdkPrUrl = (onboarding?.sdkPrUrl || '').trim();
    let sdkPrStatus: NonNullable<StudioApi['onboarding']>['sdkPrStatus'] =
      'PENDENTE';
    if (sdkPrUrl) {
      const isPrUrl =
        /^https?:\/\/.+/i.test(sdkPrUrl) &&
        (sdkPrUrl.includes('/pull/') ||
          sdkPrUrl.includes('/merge_requests/') ||
          sdkPrUrl.includes('/pr/'));
      sdkPrStatus = isPrUrl ? 'CONCLUIDO' : 'EM_ANDAMENTO';
    }

    const releaseVersion = (onboarding?.releaseVersion || '').trim();
    const releaseDeployUrl = (onboarding?.releaseDeployUrl || '').trim();
    let releaseStatus: NonNullable<StudioApi['onboarding']>['releaseStatus'] =
      'PENDENTE';
    if (releaseVersion && releaseDeployUrl) {
      const isPreRelease = /-(rc|beta|alpha|snapshot)/i.test(releaseVersion);
      releaseStatus =
        !isPreRelease && hostConfigured && sdkPrStatus === 'CONCLUIDO'
          ? 'CONCLUIDO'
          : 'EM_ANDAMENTO';
    } else if (releaseVersion || releaseDeployUrl) {
      releaseStatus = 'EM_ANDAMENTO';
    }

    return {
      hostConfigured,
      accessGroupStatus,
      accessGroupProvider: provider,
      accessGroupRequestUrl: agUrl,
      accessGroupServiceIdentity: agIdentity,
      sdkPrStatus,
      sdkLanguage: onboarding?.sdkLanguage || 'Kotlin / Spring',
      sdkPrUrl,
      releaseStatus,
      releaseVersion,
      releaseDeployUrl,
    };
  };

  const resolveApiStatusFromOnboarding = (
    onboarding: StudioApi['onboarding']
  ): StudioApi['status'] => {
    if (!onboarding) return 'Em Onboarding';
    const allCompleted =
      onboarding.hostConfigured &&
      onboarding.accessGroupStatus === 'CONCLUIDO' &&
      onboarding.sdkPrStatus === 'CONCLUIDO' &&
      onboarding.releaseStatus === 'CONCLUIDO';
    return allCompleted ? 'Ativa' : 'Em Onboarding';
  };

  app.post('/api/studio/apis', (req, res) => {
    const body = req.body as Partial<StudioApi>;
    const id = body.id?.trim() || `api_${crypto.randomUUID().slice(0, 8)}`;
    const nowStr = new Date().toISOString();
    const baseUrl = body.baseUrl?.trim() || 'https://api.example.com';
    const verifiedOnboarding = verifyOnboardingByMockEngine(
      baseUrl,
      body.onboarding
    );
    const apiItem: StudioApi = {
      id,
      name: body.name?.trim() || 'Nova API',
      projectId: body.projectId || Array.from(studioProjects.keys())[0],
      apiType: body.apiType || 'Destino',
      baseUrl,
      description: body.description?.trim() || '',
      defaultTimeoutMs: Number(body.defaultTimeoutMs) || 30000,
      status: resolveApiStatusFromOnboarding(verifiedOnboarding),
      onboarding: verifiedOnboarding,
      recentEndpoints: body.recentEndpoints || [
        { method: 'GET', path: '/health', avgLatencyMs: 18, requestsCount: 1 },
      ],
      createdAt: nowStr,
      updatedAt: nowStr,
    };
    studioApis.set(id, apiItem);
    res.status(201).json(apiItem);
  });

  app.put('/api/studio/apis/:id', (req, res) => {
    const existing = studioApis.get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'API_NOT_FOUND' });
    const body = req.body as Partial<StudioApi>;
    const nextBaseUrl = body.baseUrl?.trim() ?? existing.baseUrl;
    const rawMergedOnboarding = body.onboarding
      ? { ...(existing.onboarding || {}), ...body.onboarding }
      : existing.onboarding;
    const verifiedOnboarding = verifyOnboardingByMockEngine(
      nextBaseUrl,
      rawMergedOnboarding as StudioApi['onboarding']
    );
    const updated: StudioApi = {
      ...existing,
      name: body.name?.trim() ?? existing.name,
      projectId: body.projectId ?? existing.projectId,
      apiType: body.apiType ?? existing.apiType,
      baseUrl: nextBaseUrl,
      description: body.description?.trim() ?? existing.description,
      defaultTimeoutMs:
        body.defaultTimeoutMs !== undefined
          ? Number(body.defaultTimeoutMs)
          : existing.defaultTimeoutMs,
      onboarding: verifiedOnboarding,
      status: resolveApiStatusFromOnboarding(verifiedOnboarding),
      updatedAt: new Date().toISOString(),
    };
    studioApis.set(existing.id, updated);
    res.json(updated);
  });

  const buildApiHealthMonitorPayload = () => {
    const nowStr = new Date().toISOString();
    const mockHost =
      workspaceSettings.mockApiHost ||
      'https://api-mock-studio.internal.empresa.com';
    const healthcheckPath = workspaceSettings.mockApiHealthcheckPath || '/health';
    const accessGroupName =
      workspaceSettings.accessGroupName || 'ag-api-mock-studio-consumers';

    const diagnostics = Array.from(studioApis.values()).map((api, idx) => {
      const verifiedOnboarding = verifyOnboardingByMockEngine(
        api.baseUrl,
        api.onboarding
      );
      const nextStatus = resolveApiStatusFromOnboarding(verifiedOnboarding);

      // Persist updated status/onboarding if changed during health check
      if (
        api.status !== nextStatus ||
        JSON.stringify(api.onboarding) !== JSON.stringify(verifiedOnboarding)
      ) {
        studioApis.set(api.id, {
          ...api,
          onboarding: verifiedOnboarding,
          status: nextStatus,
          updatedAt: nowStr,
        });
      }

      const hostHealthOk = Boolean(verifiedOnboarding.hostConfigured);
      const accessGroupReady =
        verifiedOnboarding.accessGroupStatus === 'CONCLUIDO';
      const sdkConfigured = verifiedOnboarding.sdkPrStatus === 'CONCLUIDO';
      const releaseHeartbeatOk =
        verifiedOnboarding.releaseStatus === 'CONCLUIDO';

      const completedSteps = [
        hostHealthOk,
        accessGroupReady,
        sdkConfigured,
        releaseHeartbeatOk,
      ].filter(Boolean).length;

      const ready = completedSteps === 4;

      const missingReasons: string[] = [];
      if (!hostHealthOk) missingReasons.push('Host inacessível');
      if (!accessGroupReady)
        missingReasons.push(`Access Group (${accessGroupName}) pendente`);
      if (!sdkConfigured) missingReasons.push('PR do SDK pendente');
      if (!releaseHeartbeatOk)
        missingReasons.push('Release sem telemetria ativa');

      return {
        apiId: api.id,
        apiName: api.name,
        baseUrl: api.baseUrl,
        hostHealthOk,
        accessGroupReady,
        sdkConfigured,
        releaseHeartbeatOk,
        completedSteps,
        totalSteps: 4,
        ready,
        status: nextStatus,
        probeLatencyMs: 6 + ((idx * 5) % 14),
        lastCheckedAt: nowStr,
        diagnosticMessage: ready
          ? `Pronta (4/4): SDK e Access Group validados em ${mockHost}`
          : `Aguardando: ${missingReasons.join(' · ')}`,
      };
    });

    const updatedApis = Array.from(studioApis.values());
    const readyCount = diagnostics.filter((d) => d.ready).length;

    return {
      checkedAt: nowStr,
      mockApiHost: mockHost,
      healthcheckEndpoint: `${mockHost}${healthcheckPath}`,
      accessGroupName,
      totalProbed: updatedApis.length,
      readyCount,
      onboardingCount: updatedApis.length - readyCount,
      apis: updatedApis,
      diagnostics,
    };
  };

  app.get('/api/studio/apis/health-check', (_req, res) => {
    res.json(buildApiHealthMonitorPayload());
  });

  app.post('/api/studio/apis/:id/validate', (req, res) => {
    const existing = studioApis.get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'API_NOT_FOUND' });
    const verifiedOnboarding = verifyOnboardingByMockEngine(
      existing.baseUrl,
      existing.onboarding
    );
    const nextStatus = resolveApiStatusFromOnboarding(verifiedOnboarding);
    const updated: StudioApi = {
      ...existing,
      onboarding: verifiedOnboarding,
      status: nextStatus,
      updatedAt: new Date().toISOString(),
    };
    studioApis.set(existing.id, updated);
    res.json(buildApiHealthMonitorPayload());
  });

  app.delete('/api/studio/apis/:id', (req, res) => {
    studioApis.delete(req.params.id);
    res.status(204).end();
  });

  // Scenarios CRUD
  app.post('/api/studio/scenarios', (req, res) => {
    const body = req.body as Partial<StudioScenario>;
    const id = body.id?.trim() || `scn_${crypto.randomUUID().slice(0, 8)}`;
    const nowStr = new Date().toISOString();
    const scenario: StudioScenario = {
      id,
      name: body.name?.trim() || 'Novo Cenário',
      description: body.description?.trim() || '',
      projectId: body.projectId || Array.from(studioProjects.keys())[0],
      environment: body.environment || 'Staging',
      status: body.status || 'Ativo',
      tags: Array.isArray(body.tags) ? body.tags : [],
      integrations: Array.isArray(body.integrations) ? body.integrations : [],
      createdAt: nowStr,
      updatedAt: nowStr,
      createdBy: body.createdBy || 'Adilson Cruz',
    };
    studioScenarios.set(id, scenario);
    res.status(201).json(scenario);
  });

  app.put('/api/studio/scenarios/:id', (req, res) => {
    const existing = studioScenarios.get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'SCENARIO_NOT_FOUND' });
    const body = req.body as Partial<StudioScenario>;
    const updated: StudioScenario = {
      ...existing,
      name: body.name?.trim() ?? existing.name,
      description: body.description?.trim() ?? existing.description,
      projectId: body.projectId ?? existing.projectId,
      environment: body.environment ?? existing.environment,
      status: body.status ?? existing.status,
      tags: Array.isArray(body.tags) ? body.tags : existing.tags,
      integrations: Array.isArray(body.integrations) ? body.integrations : existing.integrations,
      updatedAt: new Date().toISOString(),
    };
    studioScenarios.set(existing.id, updated);
    res.json(updated);
  });

  app.post('/api/studio/scenarios/:id/duplicate', (req, res) => {
    const existing = studioScenarios.get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'SCENARIO_NOT_FOUND' });
    const newId = `scn_${crypto.randomUUID().slice(0, 8)}`;
    const nowStr = new Date().toISOString();
    const duplicated: StudioScenario = {
      ...existing,
      id: newId,
      name: `${existing.name} (Cópia)`,
      createdAt: nowStr,
      updatedAt: nowStr,
    };
    studioScenarios.set(newId, duplicated);
    res.status(201).json(duplicated);
  });

  app.delete('/api/studio/scenarios/:id', (req, res) => {
    studioScenarios.delete(req.params.id);
    res.status(204).end();
  });

  // Mocks CRUD
  app.post('/api/studio/mocks', (req, res) => {
    const body = req.body as Partial<StudioMock>;
    const id = body.id?.trim() || `mck_${crypto.randomUUID().slice(0, 8)}`;
    const nowStr = new Date().toISOString();
    const ttlSeconds = Number(body.ttlSeconds ?? 0);
    const mock: StudioMock = {
      id,
      name: body.name?.trim() || 'novo_mock',
      description: body.description?.trim() || '',
      projectId: body.projectId || 'prj_ecommerce',
      scenarioId: body.scenarioId || 'cenario_compra_sucesso',
      originApiId: body.originApiId || '',
      targetApiId: body.targetApiId || 'api_clientes',
      method: body.method || 'POST',
      endpoint: body.endpoint?.trim() || '/ecommerce/checkout',
      tags: Array.isArray(body.tags) ? body.tags : [],
      status: body.status || 'Ativo',
      ttlSeconds,
      expiresAt: ttlSeconds > 0 ? new Date(Date.now() + ttlSeconds * 1000).toISOString() : undefined,
      priority: Number(body.priority ?? 50),
      matchingGroups: Array.isArray(body.matchingGroups) ? body.matchingGroups : [],
      response: body.response || {
        status: 200,
        bodyType: 'JSON',
        headers: [{ key: 'content-type', value: 'application/json' }],
        delay: { type: 'NONE' },
        body: '{\n  "status": "OK"\n}',
      },
      createdAt: nowStr,
      updatedAt: nowStr,
      createdBy: body.createdBy || 'Adilson Cruz',
    };
    studioMocks.set(id, mock);
    res.status(201).json(mock);
  });

  app.put('/api/studio/mocks/:id', (req, res) => {
    const existing = studioMocks.get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'MOCK_NOT_FOUND' });
    const body = req.body as Partial<StudioMock>;
    const ttlSeconds = body.ttlSeconds !== undefined ? Number(body.ttlSeconds) : existing.ttlSeconds;
    const updated: StudioMock = {
      ...existing,
      ...body,
      id: existing.id,
      ttlSeconds,
      expiresAt: ttlSeconds > 0 ? new Date(Date.now() + ttlSeconds * 1000).toISOString() : undefined,
      updatedAt: new Date().toISOString(),
    };
    studioMocks.set(existing.id, updated);
    res.json(updated);
  });

  app.post('/api/studio/mocks/:id/duplicate', (req, res) => {
    const existing = studioMocks.get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'MOCK_NOT_FOUND' });
    const newId = `mck_${crypto.randomUUID().slice(0, 8)}`;
    const nowStr = new Date().toISOString();
    const copy: StudioMock = {
      ...existing,
      id: newId,
      name: `${existing.name}_copia`,
      createdAt: nowStr,
      updatedAt: nowStr,
    };
    studioMocks.set(newId, copy);
    res.status(201).json(copy);
  });

  app.delete('/api/studio/mocks/:id', (req, res) => {
    studioMocks.delete(req.params.id);
    res.status(204).end();
  });

  // Match Inspector Evaluation
  app.post('/api/studio/match-inspector/evaluate', (req, res) => {
    const evaluation = evaluateMatchInspectorRequest(req.body);
    res.json(evaluation);
  });

  // Request History & SDK Execution Telemetry (Saves Inbound Entry, Mocked Calls, and Real Calls)
  app.get('/api/studio/request-history', (_req, res) => {
    res.json(studioRequestHistory.slice(0, 100));
  });

  const handleRecordSdkTelemetryStep = (req: express.Request, res: express.Response) => {
    const body = req.body as Partial<StudioRequestHistoryItem> & {
      scenarioId?: string;
      executionId?: string;
      executionMode?: 'INBOUND_ENTRY' | 'MOCKED' | 'REAL_CALL';
      stepOrder?: number;
      host?: string;
      path?: string;
    };
    const nowIsoStr = new Date().toISOString();
    const scenarioId = body.scenarioId || 'cenario_compra_sucesso';
    const scenario = studioScenarios.get(scenarioId) || Array.from(studioScenarios.values())[0];
    const mode = body.executionMode || 'REAL_CALL';
    const responseBodyStr =
      typeof body.responseBody === 'string'
        ? body.responseBody
        : JSON.stringify(body.responseBody ?? {}, null, 2);

    const item: StudioRequestHistoryItem = {
      id: `req_${crypto.randomUUID().slice(0, 8)}`,
      executionId: body.executionId || `exec_${crypto.randomUUID().slice(0, 8)}`,
      stepOrder: body.stepOrder ?? 1,
      executionMode: mode,
      timestamp: nowIsoStr,
      formattedTimestamp: new Date().toLocaleString('pt-BR'),
      projectId: body.projectId || scenario?.projectId || 'prj_ecommerce',
      scenarioId,
      integrationId: body.integrationId || (mode === 'INBOUND_ENTRY' ? 'inbound_entry' : 'int_real_call'),
      integrationShortLabel:
        body.integrationShortLabel ||
        (mode === 'INBOUND_ENTRY' ? 'Entrada (API em teste)' : 'Chamada Real (Propagado)'),
      integrationFullLabel:
        body.integrationFullLabel ||
        (mode === 'INBOUND_ENTRY' ? 'Entrada → API em Teste' : `API → ${body.host || 'Serviço Real'}`),
      originApiId: body.originApiId || 'api_ecommerce',
      targetApiId: body.targetApiId || 'api_pagamentos',
      method: (body.method || 'POST') as StudioRequestHistoryItem['method'],
      endpoint: body.endpoint || body.path || '/pedidos',
      httpStatus: Number(body.httpStatus ?? 200),
      durationMs: Number(body.durationMs ?? 120),
      responseSizeBytes: Buffer.byteLength(responseBodyStr, 'utf-8'),
      matchingResult:
        body.matchingResult ||
        (mode === 'INBOUND_ENTRY'
          ? 'INBOUND_ENTRY'
          : mode === 'MOCKED'
          ? 'MATCHED'
          : 'REAL_CALL'),
      resolutionStrategy: body.resolutionStrategy || 'AUTOMATIC_MATCHING',
      selectedMockId: body.selectedMockId,
      selectedMockName: body.selectedMockName,
      score: body.score ?? 0,
      requestHeaders: body.requestHeaders || { 'X-Scenario-Id': scenarioId },
      requestQuery: body.requestQuery || {},
      requestBody:
        typeof body.requestBody === 'string'
          ? body.requestBody
          : JSON.stringify(body.requestBody ?? {}, null, 2),
      responseHeaders: body.responseHeaders || { 'content-type': 'application/json' },
      responseBody: responseBodyStr,
      diagnosticSummary:
        body.diagnosticSummary ||
        (mode === 'INBOUND_ENTRY'
          ? 'Requisição de entrada capturada pelo Inbound Filter do SDK.'
          : mode === 'REAL_CALL'
          ? 'Integração não mockada no cenário: chamada executada na API Real com X-Scenario-Id propagado e registrada pelo SDK.'
          : 'Mock resolvido pela API de Mock.'),
      evaluatedRulesCount: body.evaluatedRulesCount ?? 0,
    };

    studioRequestHistory.unshift(item);
    res.status(201).json(item);
  };

  app.post('/api/studio/request-history/telemetry', handleRecordSdkTelemetryStep);
  app.post('/api/telemetry', handleRecordSdkTelemetryStep);

  // Users & Invitations
  app.put('/api/studio/users/:id', (req, res) => {
    const existing = workspaceMembers.get(req.params.id);
    if (!existing) return res.status(404).json({ error: 'USER_NOT_FOUND' });
    const body = req.body as Partial<WorkspaceMember>;
    const updated: WorkspaceMember = {
      ...existing,
      name: body.name ?? existing.name,
      role: (body.role as StudioUserRole) ?? existing.role,
      status: body.status ?? existing.status,
      projectIds: Array.isArray(body.projectIds) ? body.projectIds : existing.projectIds,
    };
    workspaceMembers.set(existing.id, updated);
    res.json(updated);
  });

  app.delete('/api/studio/users/:id', (req, res) => {
    workspaceMembers.delete(req.params.id);
    res.status(204).end();
  });

  app.post('/api/studio/invitations', (req, res) => {
    const body = req.body as Partial<WorkspaceInvitation>;
    const id = `inv_${crypto.randomUUID().slice(0, 8)}`;
    const inv: WorkspaceInvitation = {
      id,
      email: (body.email || '').trim(),
      role: (body.role as StudioUserRole) || 'Member',
      projectIds: Array.isArray(body.projectIds) ? body.projectIds : ['prj_checkout_core'],
      invitedBy: body.invitedBy || 'Adilson Cruz',
      createdAt: new Date().toISOString(),
      expiresAt: isoFuture(24 * 7),
      status: 'Pendente',
    };
    workspaceInvitations.set(id, inv);
    res.status(201).json(inv);
  });

  app.delete('/api/studio/invitations/:id', (req, res) => {
    workspaceInvitations.delete(req.params.id);
    res.status(204).end();
  });

  // Workspace Settings
  app.put('/api/studio/settings', (req, res) => {
    workspaceSettings = {
      ...workspaceSettings,
      ...(req.body as Partial<WorkspaceSettingsConfig>),
    };
    res.json(workspaceSettings);
  });

  // Password Recovery & Access Request endpoints
  app.post('/api/auth/recover-password', (req, res) => {
    const { email } = req.body as { email?: string };
    res.json({
      ok: true,
      email: email || 'dev@empresa.com',
      message:
        'Se o e-mail informado estiver vinculado a uma conta ativa no workspace, você receberá as instruções de redefinição em instantes.',
      resetTokenPreview: `rst_${crypto.randomUUID().slice(0, 12)}`,
    });
  });

  app.post('/api/auth/request-access', (req, res) => {
    const { email, name, justification } = req.body as {
      email?: string;
      name?: string;
      justification?: string;
    };
    res.json({
      ok: true,
      requestId: `acc_${crypto.randomUUID().slice(0, 8)}`,
      email,
      name,
      justification,
      message: 'Solicitação enviada aos administradores do workspace (Owner/Admin).',
    });
  });
}
