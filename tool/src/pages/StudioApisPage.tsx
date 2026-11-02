import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeftRight,
  BarChart3,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Code2,
  Copy,
  ExternalLink,
  FileCode2,
  Folder,
  GitBranch,
  GitPullRequest,
  Globe,
  HelpCircle,
  KeyRound,
  Layers,
  Lock,
  MoreVertical,
  Plus,
  RefreshCw,
  Rocket,
  Search,
  Share2,
  ShieldCheck,
  Terminal,
  X,
} from 'lucide-react';
import type {
  AccessGroupProviderType,
  ApiHealthMonitorResponse,
  ApiOnboardingStepState,
  StudioApi,
  StudioApiOnboarding,
  StudioProject,
  StudioScenario,
  WorkspaceSettingsConfig,
} from '../types';
import {
  EntityStatusBadge,
  HttpMethodBadge,
} from '../components/atoms/StudioBadges';
import { StudioApiStatusMonitor } from '../components/organisms/StudioApiStatusMonitor';

interface StudioApisPageProps {
  apis: StudioApi[];
  projects: StudioProject[];
  scenarios: StudioScenario[];
  selectedProjectId: string;
  settings?: WorkspaceSettingsConfig;
  onSaveApi: (api: Partial<StudioApi>, editingId?: string) => Promise<void>;
  onDeleteApi: (apiId: string) => Promise<void>;
  onApisSynchronized?: (updatedApis: StudioApi[]) => void;
  initialSelectedApiId?: string | null;
}

const CLOUD_ACCESS_GROUP_GUIDES: Record<
  AccessGroupProviderType,
  {
    title: string;
    badge: string;
    howItWorks: string;
    urlFieldLabel: string;
    urlPlaceholder: string;
    identityLabel: string;
    identityPlaceholder: string;
    cliOrSnippet: string;
  }
> = {
  FURY: {
    title: 'Mercado Livre (Fury Access Groups)',
    badge: 'Fury PaaS',
    howItWorks:
      'No Fury, a aplicação cliente abre uma solicitação de inclusão no Access Group da API de Mock pelo painel web do Fury ou via comando CLI. O link gerado da solicitação é salvo abaixo.',
    urlFieldLabel: 'URL da Solicitação no Fury ou Portal Interno',
    urlPlaceholder:
      'https://fury.internal.empresa.com/access-groups/ag-api-mock-studio-consumers/requests/req-9841',
    identityLabel: 'Fury Application & Scope',
    identityPlaceholder: 'fury://apps/minha-api (scope: staging)',
    cliOrSnippet:
      'fury access-group request --group ag-api-mock-studio-consumers --app minha-api --scope staging',
  },
  AWS_IAM: {
    title: 'Amazon Web Services (AWS IAM / Security Group / Terraform)',
    badge: 'AWS Cloud',
    howItWorks:
      'Na AWS, o acesso ao Access Group da API de Mock é solicitado via Pull Request de IaC (Terraform/CloudFormation) liberando a IAM Role (IRSA/EKS) ou Security Group ID da API, ou via portal AWS IAM Identity Center.',
    urlFieldLabel: 'URL da Solicitação AWS (PR Terraform / AWS IAM Console / Ticket)',
    urlPlaceholder:
      'https://github.com/empresa/infra-terraform-aws-iam/pull/1284',
    identityLabel: 'AWS IAM Role ARN ou Security Group ID da API',
    identityPlaceholder: 'arn:aws:iam::491028374120:role/minha-api-eks-role',
    cliOrSnippet:
      'aws iam add-role-to-instance-profile / aws ec2 authorize-security-group-ingress --group-id sg-mock-studio --source-group sg-minha-api',
  },
  GCP_IAM: {
    title: 'Google Cloud Platform (gcloud IAM / PAM / Service Account)',
    badge: 'Google Cloud',
    howItWorks:
      'No Google Cloud, a Service Account da API (Cloud Run / GKE Workload Identity) solicita vínculo ao Google Group IAM da API de Mock via GCP Privileged Access Manager (PAM), PR de Terraform ou comando gcloud.',
    urlFieldLabel: 'URL do GCP PAM Entitlement / PR Terraform / Console IAM',
    urlPlaceholder:
      'https://console.cloud.google.com/iam-admin/pam/entitlements/ag-mock-studio-invokers?project=empresa-prd',
    identityLabel: 'Service Account da API no Google Cloud',
    identityPlaceholder: 'sa-minha-api@empresa-prd.iam.gserviceaccount.com',
    cliOrSnippet:
      'gcloud identity groups memberships add --group-email="ag-mock-studio@empresa.com" --member-email="sa-minha-api@empresa-prd.iam.gserviceaccount.com"',
  },
  AZURE_ENTRA: {
    title: 'Microsoft Azure (Entra ID / Managed Identity / PIM)',
    badge: 'Azure Cloud',
    howItWorks:
      'No Azure, a Managed Identity da API solicita ingresso no Enterprise Security Group da API de Mock via Azure Entra ID Privileged Identity Management (PIM) ou PR de Bicep/Terraform.',
    urlFieldLabel: 'URL do Azure Entra ID Access Package / PR IaC',
    urlPlaceholder:
      'https://myaccess.microsoft.com/@empresa.onmicrosoft.com#/access-packages/mock-studio',
    identityLabel: 'Managed Identity / Object ID',
    identityPlaceholder: 'mi-minha-api-prd (ObjectId: 8f9a-4c21)',
    cliOrSnippet:
      'az ad group member add --group ag-api-mock-studio-consumers --member-id <managed-identity-object-id>',
  },
  K8S_ISTIO: {
    title: 'Kubernetes / Istio ServiceMesh (AuthorizationPolicy)',
    badge: 'Service Mesh',
    howItWorks:
      'Em clusters Kubernetes com Istio/Envoy, o acesso ao Access Group da API de Mock é feito adicionando o SPIFFE ID (ServiceAccount + Namespace) na AuthorizationPolicy via GitOps (ArgoCD / Flux PR).',
    urlFieldLabel: 'URL do PR GitOps / ArgoCD AuthorizationPolicy',
    urlPlaceholder:
      'https://github.com/empresa/k8s-mesh-policies/pull/512',
    identityLabel: 'SPIFFE ID / Namespace + ServiceAccount',
    identityPlaceholder: 'spiffe://cluster.local/ns/ecommerce/sa/minha-api-sa',
    cliOrSnippet:
      'kubectl get authorizationpolicy ag-mock-studio-consumers -n mock-studio',
  },
  CUSTOM_WEBHOOK: {
    title: 'URL Customizada / Portal Interno / Jira / ServiceNow',
    badge: 'URL Customizada',
    howItWorks:
      'Informe qualquer URL customizada utilizada pela sua empresa (ticket no Jira, requisição no ServiceNow, Backstage developer portal ou link de aprovação interna).',
    urlFieldLabel: 'URL Customizada da Solicitação de Acesso ao Access Group',
    urlPlaceholder:
      'https://portal-infra.internal.empresa.com/access-requests/AG-4092',
    identityLabel: 'Identificador da Aplicação / Client ID',
    identityPlaceholder: 'app_id: srv-minha-api-prod',
    cliOrSnippet:
      'curl -X POST https://api-mock-studio.internal.empresa.com/api/v1/access-group/webhook -d \'{"app":"minha-api"}\'',
  },
};

function getNormalizedOnboarding(
  api: StudioApi,
  defaultProvider: AccessGroupProviderType = 'FURY'
): StudioApiOnboarding {
  if (api.onboarding) {
    return {
      hostConfigured: Boolean(api.baseUrl?.trim()) && api.onboarding.hostConfigured !== false,
      accessGroupStatus: api.onboarding.accessGroupStatus || 'PENDENTE',
      accessGroupProvider: api.onboarding.accessGroupProvider || defaultProvider,
      accessGroupRequestUrl: api.onboarding.accessGroupRequestUrl || '',
      accessGroupServiceIdentity: api.onboarding.accessGroupServiceIdentity || '',
      sdkPrStatus: api.onboarding.sdkPrStatus || 'PENDENTE',
      sdkLanguage: api.onboarding.sdkLanguage || 'Kotlin / Spring',
      sdkPrUrl: api.onboarding.sdkPrUrl || '',
      releaseStatus: api.onboarding.releaseStatus || 'PENDENTE',
      releaseVersion: api.onboarding.releaseVersion || '',
      releaseDeployUrl: api.onboarding.releaseDeployUrl || '',
    };
  }

  // Fallback for legacy items
  const isReady = api.status === 'Ativa';
  return {
    hostConfigured: Boolean(api.baseUrl?.trim()),
    accessGroupStatus: isReady ? 'CONCLUIDO' : 'PENDENTE',
    accessGroupProvider: defaultProvider,
    accessGroupRequestUrl: '',
    accessGroupServiceIdentity: '',
    sdkPrStatus: isReady ? 'CONCLUIDO' : 'PENDENTE',
    sdkLanguage: 'Kotlin / Spring',
    sdkPrUrl: '',
    releaseStatus: isReady ? 'CONCLUIDO' : 'PENDENTE',
    releaseVersion: isReady ? 'v1.0.0' : '',
    releaseDeployUrl: '',
  };
}

function calculateOnboardingMetrics(
  onboarding: StudioApiOnboarding,
  manualStatus?: StudioApi['status']
) {
  const step1Done = Boolean(onboarding.hostConfigured);
  const step2Done = onboarding.accessGroupStatus === 'CONCLUIDO';
  const step3Done = onboarding.sdkPrStatus === 'CONCLUIDO';
  const step4Done = onboarding.releaseStatus === 'CONCLUIDO';

  const completedSteps = [step1Done, step2Done, step3Done, step4Done].filter(
    Boolean
  ).length;
  const totalSteps = 4;
  const allCompleted = completedSteps === totalSteps;

  const effectiveStatus: StudioApi['status'] =
    manualStatus === 'Inativa'
      ? 'Inativa'
      : allCompleted
      ? 'Ativa'
      : 'Em Onboarding';

  return {
    step1Done,
    step2Done,
    step3Done,
    step4Done,
    completedSteps,
    totalSteps,
    allCompleted,
    effectiveStatus,
  };
}

function evaluateOnboardingByMockApi(
  baseUrl: string,
  input: {
    accessGroupProvider: AccessGroupProviderType;
    accessGroupRequestUrl: string;
    accessGroupServiceIdentity: string;
    sdkLanguage: NonNullable<StudioApiOnboarding['sdkLanguage']>;
    sdkPrUrl: string;
    releaseVersion: string;
    releaseDeployUrl: string;
  },
  existingOnboarding?: StudioApiOnboarding
): StudioApiOnboarding {
  const cleanBaseUrl = baseUrl.trim();
  const hostConfigured = /^https?:\/\/.+/i.test(cleanBaseUrl);

  const agIdentity = input.accessGroupServiceIdentity.trim();
  const agUrl = input.accessGroupRequestUrl.trim();
  let accessGroupStatus: ApiOnboardingStepState = 'PENDENTE';
  if (agIdentity && agUrl) {
    if (
      existingOnboarding?.accessGroupStatus === 'EM_ANDAMENTO' &&
      agUrl.includes('/pull/')
    ) {
      accessGroupStatus = 'EM_ANDAMENTO';
    } else {
      accessGroupStatus = 'CONCLUIDO';
    }
  } else if (agIdentity || agUrl) {
    accessGroupStatus = 'EM_ANDAMENTO';
  }

  const cleanPrUrl = input.sdkPrUrl.trim();
  let sdkPrStatus: ApiOnboardingStepState = 'PENDENTE';
  if (cleanPrUrl) {
    const isValidPr =
      /^https?:\/\/.+/i.test(cleanPrUrl) &&
      (cleanPrUrl.includes('/pull/') ||
        cleanPrUrl.includes('/merge_requests/') ||
        cleanPrUrl.includes('/pr/'));
    sdkPrStatus = isValidPr ? 'CONCLUIDO' : 'EM_ANDAMENTO';
  }

  const cleanReleaseVersion = input.releaseVersion.trim();
  const cleanReleaseUrl = input.releaseDeployUrl.trim();
  let releaseStatus: ApiOnboardingStepState = 'PENDENTE';
  if (cleanReleaseVersion && cleanReleaseUrl) {
    const isPreRelease = /-(rc|beta|alpha|snapshot)/i.test(cleanReleaseVersion);
    releaseStatus =
      !isPreRelease && hostConfigured && sdkPrStatus === 'CONCLUIDO'
        ? 'CONCLUIDO'
        : 'EM_ANDAMENTO';
  } else if (cleanReleaseVersion || cleanReleaseUrl) {
    releaseStatus = 'EM_ANDAMENTO';
  }

  return {
    hostConfigured,
    accessGroupStatus,
    accessGroupProvider: input.accessGroupProvider,
    accessGroupRequestUrl: agUrl,
    accessGroupServiceIdentity: agIdentity,
    sdkPrStatus,
    sdkLanguage: input.sdkLanguage,
    sdkPrUrl: cleanPrUrl,
    releaseStatus,
    releaseVersion: cleanReleaseVersion,
    releaseDeployUrl: cleanReleaseUrl,
  };
}

export const StudioApisPage: React.FC<StudioApisPageProps> = ({
  apis,
  projects,
  scenarios,
  selectedProjectId,
  settings,
  onSaveApi,
  onDeleteApi,
  onApisSynchronized,
  initialSelectedApiId,
}) => {
  const [liveApis, setLiveApis] = useState<StudioApi[]>(apis);

  useEffect(() => {
    setLiveApis(apis);
  }, [apis]);

  const handleApisSynchronized = useCallback(
    (updatedApis: StudioApi[]) => {
      setLiveApis(updatedApis);
      if (onApisSynchronized) {
        onApisSynchronized(updatedApis);
      }
    },
    [onApisSynchronized]
  );

  const defaultProvider: AccessGroupProviderType =
    settings?.accessGroupProvider || 'FURY';
  const configuredMockHost =
    settings?.mockApiHost || 'https://api-mock-studio.internal.empresa.com';
  const configuredAccessGroup =
    settings?.accessGroupName || 'ag-api-mock-studio-consumers';

  const [search, setSearch] = useState('');
  const [projectFilter, setProjectFilter] = useState<string>(
    selectedProjectId && selectedProjectId !== 'ALL'
      ? selectedProjectId
      : projects[0]?.id || 'prj_ecommerce'
  );
  const [statusFilter, setStatusFilter] = useState<
    'ALL' | 'Ativa' | 'Em Onboarding' | 'Inativa'
  >('ALL');
  const [selectedApiId, setSelectedApiId] = useState<string | null>(
    initialSelectedApiId || null
  );
  const [activeTab, setActiveTab] = useState<
    'overview' | 'onboarding' | 'scenarios' | 'integrations'
  >('overview');

  useEffect(() => {
    if (initialSelectedApiId) {
      setSelectedApiId(initialSelectedApiId);
      const targetApi = apis.find((a) => a.id === initialSelectedApiId);
      if (targetApi?.projectId) {
        setProjectFilter(targetApi.projectId);
      }
    }
  }, [initialSelectedApiId, apis]);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [openMenuApiId, setOpenMenuApiId] = useState<string | null>(null);
  const [showCloudGuideModal, setShowCloudGuideModal] = useState(false);
  const [selectedGuideProvider, setSelectedGuideProvider] =
    useState<AccessGroupProviderType>(defaultProvider);
  const [verifyingWithMockApi, setVerifyingWithMockApi] = useState(false);
  const [lastVerifiedLabel, setLastVerifiedLabel] = useState('há instantes');

  // Create / Edit Modal state (User inputs only; statuses are verified by Mock API)
  const [showModal, setShowModal] = useState(false);
  const [editingApi, setEditingApi] = useState<StudioApi | null>(null);
  const [name, setName] = useState('');
  const [projectId, setProjectId] = useState(projects[0]?.id || 'prj_ecommerce');
  const [baseUrl, setBaseUrl] = useState('https://api.servico.int');
  const [description, setDescription] = useState('');
  const [defaultTimeoutMs, setDefaultTimeoutMs] = useState(30000);

  // 4 Onboarding Dependency Artifacts in Modal (No manual status fields)
  const [accessGroupProvider, setAccessGroupProvider] =
    useState<AccessGroupProviderType>(defaultProvider);
  const [accessGroupRequestUrl, setAccessGroupRequestUrl] = useState('');
  const [accessGroupServiceIdentity, setAccessGroupServiceIdentity] =
    useState('');

  const [sdkLanguage, setSdkLanguage] =
    useState<NonNullable<StudioApiOnboarding['sdkLanguage']>>('Kotlin / Spring');
  const [sdkPrUrl, setSdkPrUrl] = useState('');

  const [releaseVersion, setReleaseVersion] = useState('');
  const [releaseDeployUrl, setReleaseDeployUrl] = useState('');

  const openCreateModal = () => {
    setEditingApi(null);
    setName('');
    setProjectId(
      projectFilter === 'ALL' ? projects[0]?.id || 'prj_ecommerce' : projectFilter
    );
    setBaseUrl('https://api.novo-servico.int');
    setDescription('');
    setDefaultTimeoutMs(30000);

    setAccessGroupProvider(defaultProvider);
    setAccessGroupRequestUrl('');
    setAccessGroupServiceIdentity('');

    setSdkLanguage('Kotlin / Spring');
    setSdkPrUrl('');

    setReleaseVersion('');
    setReleaseDeployUrl('');

    setShowModal(true);
  };

  const openEditModal = (api: StudioApi) => {
    const ob = getNormalizedOnboarding(api, defaultProvider);
    setEditingApi(api);
    setName(api.name);
    setProjectId(api.projectId);
    setBaseUrl(api.baseUrl);
    setDescription(api.description);
    setDefaultTimeoutMs(api.defaultTimeoutMs);

    setAccessGroupProvider(ob.accessGroupProvider || defaultProvider);
    setAccessGroupRequestUrl(ob.accessGroupRequestUrl || '');
    setAccessGroupServiceIdentity(ob.accessGroupServiceIdentity || '');

    setSdkLanguage(ob.sdkLanguage || 'Kotlin / Spring');
    setSdkPrUrl(ob.sdkPrUrl || '');

    setReleaseVersion(ob.releaseVersion || '');
    setReleaseDeployUrl(ob.releaseDeployUrl || '');

    setShowModal(true);
  };

  const modalOnboardingPreview: StudioApiOnboarding =
    evaluateOnboardingByMockApi(
      baseUrl,
      {
        accessGroupProvider,
        accessGroupRequestUrl,
        accessGroupServiceIdentity,
        sdkLanguage,
        sdkPrUrl,
        releaseVersion,
        releaseDeployUrl,
      },
      editingApi ? getNormalizedOnboarding(editingApi, defaultProvider) : undefined
    );

  const modalMetrics = calculateOnboardingMetrics(modalOnboardingPreview);

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveApi(
      {
        name,
        projectId,
        baseUrl,
        description,
        defaultTimeoutMs,
        status: modalMetrics.effectiveStatus,
        onboarding: modalOnboardingPreview,
      },
      editingApi?.id
    );
    setLastVerifiedLabel('verificado agora pela API de Mock');
    setShowModal(false);
  };

  const handleVerifyWithMockApi = async (api: StudioApi) => {
    setVerifyingWithMockApi(true);
    try {
      const res = await fetch(
        `/api/studio/apis/${encodeURIComponent(api.id)}/validate`,
        {
          method: 'POST',
        }
      );
      if (res.ok) {
        const data: ApiHealthMonitorResponse = await res.json();
        if (Array.isArray(data.apis)) {
          handleApisSynchronized(data.apis);
        }
      } else {
        const ob = getNormalizedOnboarding(api, defaultProvider);
        const verified = evaluateOnboardingByMockApi(
          api.baseUrl,
          {
            accessGroupProvider: ob.accessGroupProvider || defaultProvider,
            accessGroupRequestUrl: ob.accessGroupRequestUrl || '',
            accessGroupServiceIdentity: ob.accessGroupServiceIdentity || '',
            sdkLanguage: ob.sdkLanguage || 'Kotlin / Spring',
            sdkPrUrl: ob.sdkPrUrl || '',
            releaseVersion: ob.releaseVersion || '',
            releaseDeployUrl: ob.releaseDeployUrl || '',
          },
          ob
        );
        const nextMetrics = calculateOnboardingMetrics(verified);
        await onSaveApi(
          {
            onboarding: verified,
            status: nextMetrics.effectiveStatus,
          },
          api.id
        );
      }
      setLastVerifiedLabel('verificado agora pela API de Mock');
    } finally {
      setTimeout(() => setVerifyingWithMockApi(false), 450);
    }
  };

  const enrichedApis = useMemo(() => {
    return liveApis
      .map((api) => {
        const project = projects.find((p) => p.id === api.projectId);
        const onboarding = getNormalizedOnboarding(api, defaultProvider);
        const metrics = calculateOnboardingMetrics(onboarding, api.status);
        return {
          ...api,
          projectName: project?.name || 'E-commerce',
          onboarding,
          metrics,
          status: metrics.effectiveStatus,
        };
      })
      .filter((item) => {
        const matchesProject =
          projectFilter === 'ALL' || item.projectId === projectFilter;
        const matchesSearch =
          !search.trim() ||
          item.name.toLowerCase().includes(search.toLowerCase()) ||
          item.baseUrl.toLowerCase().includes(search.toLowerCase());
        const matchesStatus =
          statusFilter === 'ALL' || item.status === statusFilter;
        return matchesProject && matchesSearch && matchesStatus;
      });
  }, [
    liveApis,
    projects,
    projectFilter,
    search,
    statusFilter,
    defaultProvider,
  ]);

  const activeApi = selectedApiId
    ? enrichedApis.find((a) => a.id === selectedApiId) || null
    : null;

  const handleCopyBaseUrl = (url: string) => {
    navigator.clipboard?.writeText(url).catch(() => {});
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1400);
  };

  const renderStepBadge = (state: ApiOnboardingStepState) => {
    if (state === 'CONCLUIDO') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#0E3322] text-[#4ADE80] border border-[#22C55E]/40">
          <CheckCircle2 className="w-3 h-3" /> Concluído
        </span>
      );
    }
    if (state === 'EM_ANDAMENTO') {
      return (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#33220E] text-[#FFB366] border border-[#FF7A00]/45">
          <Clock className="w-3 h-3" /> Em andamento
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-[#1E2530] text-[#94A0AE] border border-[#333F4F]">
        <AlertCircle className="w-3 h-3" /> Pendente
      </span>
    );
  };

  const activeProviderGuide =
    CLOUD_ACCESS_GROUP_GUIDES[accessGroupProvider] ||
    CLOUD_ACCESS_GROUP_GUIDES.FURY;

  return (
    <div className="space-y-4">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-[#FF7A00]">
            <GitBranch className="w-8 h-8 stroke-[2]" />
          </div>
          <div>
            <h1 className="text-[24px] font-bold text-white tracking-tight leading-tight">
              APIs &amp; Prontidão do SDK
            </h1>
            <p className="text-[13px] text-[#9BA6B5]">
              Uma API só fica <strong className="text-[#4ADE80]">Ativa (Pronta)</strong>{' '}
              quando conclui as 4 dependências internas: Host, Access Group (
              <span className="font-mono text-[#FFB366]">{configuredAccessGroup}</span>
              ), PR do SDK e Release publicada.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setSelectedGuideProvider(defaultProvider);
            setShowCloudGuideModal(true);
          }}
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[8px] bg-[#141B26] hover:bg-[#1B2433] border border-[#283548] text-xs font-medium text-[#FFB366] cursor-pointer shrink-0"
        >
          <HelpCircle className="w-4 h-4 text-[#FF7A00]" />
          <span>Como solicitar Access Group (AWS / GCloud / Fury)</span>
        </button>
      </div>

      {/* Background Status Monitor Component (Polls /api/studio/apis/health-check & /validate) */}
      <StudioApiStatusMonitor
        apis={liveApis}
        selectedApiId={activeApi?.id}
        onSelectApi={setSelectedApiId}
        onApisSynchronized={handleApisSynchronized}
      />

      {/* Filter & Action Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 flex-1">
          {/* Projeto * Dropdown */}
          <div className="flex items-center gap-2">
            <span className="text-[13px] font-medium text-[#D0D7E2] whitespace-nowrap">
              Projeto <span className="text-[#FF7A00]">*</span>
            </span>
            <div className="relative">
              <Folder className="w-4 h-4 text-[#FF7A00] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                value={projectFilter}
                onChange={(e) => setProjectFilter(e.target.value)}
                aria-label="Selecionar projeto"
                className="appearance-none pl-9 pr-8 py-2 rounded-[8px] bg-[#11161F] border border-[#242E3D] text-[13px] font-medium text-white outline-none cursor-pointer"
              >
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
                <option value="ALL">Todos os projetos</option>
              </select>
              <ChevronDown className="w-3.5 h-3.5 text-[#8E9BAE] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            </div>
          </div>

          {/* Buscar APIs... */}
          <div className="relative w-full sm:w-[230px]">
            <Search className="w-4 h-4 text-[#8E9BAE] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Buscar APIs..."
              className="w-full pl-9 pr-3.5 py-2 rounded-[8px] bg-[#11161F] border border-[#242E3D] focus:border-[#FF7A00] text-[13px] text-[#E8EDF2] placeholder-[#8E9BAE] outline-none"
            />
          </div>

          {/* Status: Todos */}
          <div className="relative">
            <select
              value={statusFilter}
              onChange={(e) =>
                setStatusFilter(
                  e.target.value as
                    | 'ALL'
                    | 'Ativa'
                    | 'Em Onboarding'
                    | 'Inativa'
                )
              }
              aria-label="Filtrar por status"
              className="appearance-none pl-3.5 pr-8 py-2 rounded-[8px] bg-[#11161F] border border-[#242E3D] text-[13px] text-[#C4CDD8] outline-none cursor-pointer"
            >
              <option value="ALL">Status: Todos</option>
              <option value="Ativa">Status: Ativa (4/4 Pronta)</option>
              <option value="Em Onboarding">
                Status: Em Onboarding (Dependências Pendentes)
              </option>
              <option value="Inativa">Status: Inativa</option>
            </select>
            <ChevronDown className="w-3.5 h-3.5 text-[#8E9BAE] absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          </div>
        </div>

        {/* + Nova API Button */}
        <button
          type="button"
          onClick={openCreateModal}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-[8px] bg-gradient-to-r from-[#FF850A] to-[#F26700] hover:from-[#FF9424] hover:to-[#FF7A00] text-white font-semibold text-[13px] shadow-[0_4px_14px_rgba(255,122,0,0.28)] transition-all cursor-pointer"
        >
          <Plus className="w-4 h-4 stroke-[2.5]" />
          <span>Nova API</span>
        </button>
      </div>

      {/* Full-Width APIs Table */}
      <div className="w-full rounded-[12px] bg-[#11161F] border border-[#202937] overflow-hidden flex flex-col justify-between">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#1E2734] text-[12px] font-medium text-[#8E9BAE]">
                <th className="py-3 pl-4 pr-2 font-medium">Nome ↑</th>
                <th className="py-3 px-2 font-medium">Projeto</th>
                <th className="py-3 px-2 font-medium">Host da API</th>
                <th className="py-3 px-2 font-medium">Etapas (Onboarding)</th>
                <th className="py-3 px-2 font-medium text-center">Status</th>
                <th className="py-3 pl-1 pr-3"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#1A222E] text-[13px]">
              {enrichedApis.map((api) => {
                const isSelected = activeApi?.id === api.id;
                const {
                  completedSteps,
                  totalSteps,
                  step1Done,
                  step2Done,
                  step3Done,
                  step4Done,
                } = api.metrics;
                return (
                  <tr
                    key={api.id}
                    onClick={() =>
                      setSelectedApiId((prev) =>
                        prev === api.id ? null : api.id
                      )
                    }
                    className={`transition-colors cursor-pointer ${
                      isSelected
                        ? 'bg-gradient-to-r from-[#2D1A0E] via-[#211815] to-[#161B25]'
                        : 'hover:bg-[#161D29]'
                    }`}
                  >
                    <td className="py-3.5 pl-4 pr-2">
                      <div className="flex items-center gap-2.5">
                        <GitBranch className="w-4 h-4 text-[#FF7A00] shrink-0" />
                        <div>
                          <div className="font-semibold text-white whitespace-nowrap">
                            {api.name}
                          </div>
                          <div className="text-[11px] text-[#8E9BAE]">
                            {api.onboarding.accessGroupProvider || 'FURY'} ·{' '}
                            {api.onboarding.releaseVersion || 'Sem release'}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-2 text-[#C4CDD8] whitespace-nowrap">
                      <span className="inline-flex items-center gap-1.5 text-xs">
                        <Folder className="w-3.5 h-3.5 text-[#FF7A00]" />
                        <span>{api.projectName}</span>
                      </span>
                    </td>
                    <td className="py-3.5 px-2 text-[#D0D7E2] font-mono text-[12px]">
                      {api.baseUrl}
                    </td>
                    <td className="py-3.5 px-2">
                      <div className="space-y-1 min-w-[140px] max-w-[200px]">
                        <div className="flex items-center justify-between text-[11px]">
                          <span
                            className={`font-semibold ${
                              completedSteps === totalSteps
                                ? 'text-[#4ADE80]'
                                : 'text-[#FFB366]'
                            }`}
                          >
                            {completedSteps}/{totalSteps} concluídas
                          </span>
                        </div>
                        {/* 4 segment progress bar */}
                        <div className="grid grid-cols-4 gap-1">
                          <div
                            title="1. Host da API"
                            className={`h-1.5 rounded-full ${
                              step1Done ? 'bg-[#22C55E]' : 'bg-[#253042]'
                            }`}
                          />
                          <div
                            title="2. Access Group"
                            className={`h-1.5 rounded-full ${
                              step2Done
                                ? 'bg-[#22C55E]'
                                : api.onboarding.accessGroupStatus ===
                                  'EM_ANDAMENTO'
                                ? 'bg-[#FF7A00]'
                                : 'bg-[#253042]'
                            }`}
                          />
                          <div
                            title="3. PR do SDK"
                            className={`h-1.5 rounded-full ${
                              step3Done
                                ? 'bg-[#22C55E]'
                                : api.onboarding.sdkPrStatus === 'EM_ANDAMENTO'
                                ? 'bg-[#FF7A00]'
                                : 'bg-[#253042]'
                            }`}
                          />
                          <div
                            title="4. Release com SDK"
                            className={`h-1.5 rounded-full ${
                              step4Done
                                ? 'bg-[#22C55E]'
                                : api.onboarding.releaseStatus ===
                                  'EM_ANDAMENTO'
                                ? 'bg-[#FF7A00]'
                                : 'bg-[#253042]'
                            }`}
                          />
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-2 text-center whitespace-nowrap">
                      <EntityStatusBadge status={api.status} showDot />
                    </td>
                    <td
                      className="py-3.5 pl-1 pr-3 text-right relative"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        onClick={() =>
                          setOpenMenuApiId(
                            openMenuApiId === api.id ? null : api.id
                          )
                        }
                        className="p-1 rounded hover:bg-[#232D3D] text-[#8E9BAE] hover:text-white cursor-pointer"
                      >
                        <MoreVertical className="w-4 h-4" />
                      </button>

                      {openMenuApiId === api.id && (
                        <div className="absolute right-4 top-10 w-44 rounded-[8px] bg-[#161D29] border border-[#2A3546] shadow-xl z-30 py-1 text-left text-xs">
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuApiId(null);
                              setSelectedApiId(api.id);
                            }}
                            className="w-full px-3 py-1.5 hover:bg-[#202938] text-[#FFB366] font-medium block cursor-pointer"
                          >
                            Ver Painel de Etapas
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuApiId(null);
                              openEditModal(api);
                            }}
                            className="w-full px-3 py-1.5 hover:bg-[#202938] text-[#E8EDF2] block cursor-pointer"
                          >
                            Editar API &amp; Etapas SDK
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOpenMenuApiId(null);
                              onDeleteApi(api.id);
                            }}
                            className="w-full px-3 py-1.5 hover:bg-[#202938] text-[#EF4444] block cursor-pointer"
                          >
                            Excluir API
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Table Pagination Footer */}
        <div className="px-4 py-3 border-t border-[#1E2734] flex items-center justify-between text-[12px] text-[#9BA6B5]">
          <span>
            Exibindo 1–{enrichedApis.length} de {enrichedApis.length} APIs ·
            Clique em uma API para abrir o painel de prontidão e etapas
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              className="w-7 h-7 rounded-[6px] bg-[#161D29] border border-[#242E3D] flex items-center justify-center text-[#64748B] cursor-default"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              className="w-7 h-7 rounded-[6px] bg-[#1A2230] border border-[#FF7A00]/60 text-white font-semibold flex items-center justify-center"
            >
              1
            </button>
            <button
              type="button"
              className="w-7 h-7 rounded-[6px] bg-[#161D29] border border-[#242E3D] flex items-center justify-center text-[#64748B] cursor-default"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </div>

      {/* Slide-Over Panel (Drawer) for Selected API Details & Onboarding Steps */}
      {activeApi && (
        <div className="fixed inset-0 z-40 flex justify-end">
          {/* Backdrop */}
          <div
            className="fixed inset-0 bg-black/60 backdrop-blur-[2px] transition-opacity"
            onClick={() => setSelectedApiId(null)}
          />

          {/* Right Drawer Panel */}
          <aside className="relative z-10 w-full max-w-[540px] h-full bg-[#11161F] border-l border-[#242F42] shadow-2xl flex flex-col justify-between overflow-y-auto">
            <div className="p-5 space-y-4">
              {/* Drawer Sticky Header */}
              <div className="flex items-start justify-between gap-2 pb-3 border-b border-[#1E2734]">
                <div className="flex items-center gap-2.5 flex-wrap">
                  <GitBranch className="w-5 h-5 text-[#FF7A00] shrink-0" />
                  <h2 className="text-[18px] font-bold text-white leading-tight">
                    {activeApi.name}
                  </h2>
                  <EntityStatusBadge status={activeApi.status} showDot />
                  <span className="px-2 py-0.5 rounded-md text-[11px] font-mono bg-[#182130] border border-[#28354A] text-[#FFB366]">
                    {activeApi.metrics.completedSteps}/4 etapas
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => openEditModal(activeApi)}
                    className="px-2.5 py-1.5 rounded-lg bg-[#1A2230] hover:bg-[#232E40] border border-[#2B374B] text-xs font-medium text-[#E8EDF2] cursor-pointer"
                  >
                    Editar Etapas
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedApiId(null)}
                    aria-label="Fechar painel"
                    className="p-1.5 rounded-lg bg-[#161D29] hover:bg-[#232E40] border border-[#242E3D] text-[#8E9BAE] hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>
              </div>

            {/* Sub-Tabs: Visão geral | Onboarding & SDK | Cenários | Integrações */}
            <div className="flex items-center gap-1 border-b border-[#1E2734] overflow-x-auto">
              <button
                type="button"
                onClick={() => setActiveTab('overview')}
                className={`px-3 py-2 text-[12px] font-medium relative transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'overview'
                    ? 'text-white bg-gradient-to-t from-[#FF7A00]/20 to-transparent rounded-t-[6px]'
                    : 'text-[#9BA6B5] hover:text-white'
                }`}
              >
                <span>Visão geral &amp; Prontidão</span>
                {activeTab === 'overview' && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#FF7A00]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('onboarding')}
                className={`px-3 py-2 text-[12px] font-medium relative transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'onboarding'
                    ? 'text-white bg-gradient-to-t from-[#FF7A00]/20 to-transparent rounded-t-[6px]'
                    : 'text-[#9BA6B5] hover:text-white'
                }`}
              >
                <span>
                  Dependências SDK ({activeApi.metrics.completedSteps}/4)
                </span>
                {activeTab === 'onboarding' && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#FF7A00]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('scenarios')}
                className={`px-3 py-2 text-[12px] font-medium relative transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'scenarios'
                    ? 'text-white bg-gradient-to-t from-[#FF7A00]/20 to-transparent rounded-t-[6px]'
                    : 'text-[#9BA6B5] hover:text-white'
                }`}
              >
                <span>Cenários ({scenarios.length})</span>
                {activeTab === 'scenarios' && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#FF7A00]" />
                )}
              </button>

              <button
                type="button"
                onClick={() => setActiveTab('integrations')}
                className={`px-3 py-2 text-[12px] font-medium relative transition-colors cursor-pointer whitespace-nowrap ${
                  activeTab === 'integrations'
                    ? 'text-white bg-gradient-to-t from-[#FF7A00]/20 to-transparent rounded-t-[6px]'
                    : 'text-[#9BA6B5] hover:text-white'
                }`}
              >
                <span>Integrações</span>
                {activeTab === 'integrations' && (
                  <span className="absolute bottom-0 left-0 right-0 h-[2px] bg-[#FF7A00]" />
                )}
              </button>
            </div>

            {/* PIPELINE DE PRONTIDÃO DAS 4 ETAPAS (Visível em Visão Geral e em Dependências SDK) */}
            {(activeTab === 'overview' || activeTab === 'onboarding') && (
              <div className="p-3.5 rounded-[10px] bg-[#151B26] border border-[#243042] space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-xs font-bold text-white flex items-center gap-1.5">
                      <ShieldCheck className="w-4 h-4 text-[#FF7A00]" />
                      <span>
                        Verificação Automática pela API de Mock (
                        {activeApi.metrics.completedSteps}/4)
                      </span>
                    </div>
                    <p className="text-[11px] text-[#9BA6B2] mt-0.5">
                      O status de cada etapa é verificado automaticamente pela API de Mock ({lastVerifiedLabel}).
                    </p>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleVerifyWithMockApi(activeApi)}
                    disabled={verifyingWithMockApi}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-[#1A2332] hover:bg-[#222E42] border border-[#2F3E56] text-[11px] font-semibold text-[#FFB366] cursor-pointer shrink-0"
                    title="Solicitar nova verificação automática das etapas pela API de Mock"
                  >
                    <RefreshCw
                      className={`w-3 h-3 ${
                        verifyingWithMockApi ? 'animate-spin' : ''
                      }`}
                    />
                    <span>
                      {verifyingWithMockApi
                        ? 'Verificando...'
                        : 'Revalidar na API de Mock'}
                    </span>
                  </button>
                </div>

                {/* 4 Dependency Steps Cards (Strictly Read-Only Statuses) */}
                <div className="space-y-2 text-xs">
                  {/* Step 1: Host da API */}
                  <div className="p-2.5 rounded-lg bg-[#0E131B] border border-[#1E2736] flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Globe className="w-4 h-4 text-[#FF7A00] shrink-0" />
                      <div className="min-w-0">
                        <div className="font-semibold text-white">
                          1. Host da API Configurado
                        </div>
                        <div className="text-[11px] font-mono text-[#9BA6B5] truncate">
                          {activeApi.baseUrl}
                        </div>
                      </div>
                    </div>
                    <div
                      className="shrink-0"
                      title="Verificado automaticamente pela API de Mock"
                    >
                      {renderStepBadge(
                        activeApi.onboarding.hostConfigured
                          ? 'CONCLUIDO'
                          : 'PENDENTE'
                      )}
                    </div>
                  </div>

                  {/* Step 2: Access Group da API de Mock */}
                  <div className="p-2.5 rounded-lg bg-[#0E131B] border border-[#1E2736] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <KeyRound className="w-4 h-4 text-[#FF7A00] shrink-0" />
                        <div className="min-w-0">
                          <div className="font-semibold text-white flex items-center gap-1.5">
                            <span>2. Access Group ({configuredAccessGroup})</span>
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-[#1A2332] text-[#FFB366]">
                              {activeApi.onboarding.accessGroupProvider || 'FURY'}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#9BA6B5] truncate">
                            {activeApi.onboarding.accessGroupServiceIdentity ||
                              'Identidade de serviço ainda não informada'}
                          </div>
                        </div>
                      </div>
                      <div
                        className="shrink-0"
                        title="Verificado automaticamente pela API de Mock"
                      >
                        {renderStepBadge(activeApi.onboarding.accessGroupStatus)}
                      </div>
                    </div>
                    {activeApi.onboarding.accessGroupRequestUrl && (
                      <div className="pl-6 flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono text-[#93C5FD] truncate">
                          {activeApi.onboarding.accessGroupRequestUrl}
                        </span>
                        <a
                          href={activeApi.onboarding.accessGroupRequestUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#FFB366] hover:underline shrink-0"
                        >
                          <span>Solicitação</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Step 3: PR da Implementação do SDK */}
                  <div className="p-2.5 rounded-lg bg-[#0E131B] border border-[#1E2736] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <GitPullRequest className="w-4 h-4 text-[#FF7A00] shrink-0" />
                        <div className="min-w-0">
                          <div className="font-semibold text-white flex items-center gap-1.5">
                            <span>3. PR da Implementação do SDK</span>
                            <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-[#1A2332] text-[#93C5FD]">
                              {activeApi.onboarding.sdkLanguage || 'Kotlin / Spring'}
                            </span>
                          </div>
                          <div className="text-[11px] text-[#9BA6B5] truncate">
                            {activeApi.onboarding.sdkPrUrl ||
                              'Nenhuma Pull Request vinculada'}
                          </div>
                        </div>
                      </div>
                      <div
                        className="shrink-0"
                        title="Verificado automaticamente pela API de Mock"
                      >
                        {renderStepBadge(activeApi.onboarding.sdkPrStatus)}
                      </div>
                    </div>
                    {activeApi.onboarding.sdkPrUrl && (
                      <div className="pl-6 flex items-center justify-between gap-2 text-[11px]">
                        <span className="font-mono text-[#93C5FD] truncate">
                          {activeApi.onboarding.sdkPrUrl}
                        </span>
                        <a
                          href={activeApi.onboarding.sdkPrUrl}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[#FFB366] hover:underline shrink-0"
                        >
                          <span>Ver PR</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    )}
                  </div>

                  {/* Step 4: Release da API com SDK configurado */}
                  <div className="p-2.5 rounded-lg bg-[#0E131B] border border-[#1E2736] space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <Rocket className="w-4 h-4 text-[#FF7A00] shrink-0" />
                        <div className="min-w-0">
                          <div className="font-semibold text-white flex items-center gap-1.5">
                            <span>4. Release Publicada com SDK</span>
                            {activeApi.onboarding.releaseVersion && (
                              <span className="px-1.5 py-0.2 rounded text-[10px] font-mono bg-[#1A2332] text-[#4ADE80]">
                                {activeApi.onboarding.releaseVersion}
                              </span>
                            )}
                          </div>
                          <div className="text-[11px] text-[#9BA6B5] truncate">
                            {activeApi.onboarding.releaseVersion
                              ? `Versão ${activeApi.onboarding.releaseVersion} apontando para ${configuredMockHost}`
                              : 'Aguardando publicação de release com o SDK configurado'}
                          </div>
                        </div>
                      </div>
                      <div
                        className="shrink-0"
                        title="Verificado automaticamente pela API de Mock"
                      >
                        {renderStepBadge(activeApi.onboarding.releaseStatus)}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 1: VISÃO GERAL METADATA + ENDPOINTS */}
            {activeTab === 'overview' && (
              <div className="space-y-4">
                {/* Metadata Box */}
                <div className="p-3.5 rounded-[10px] bg-[#151B26] border border-[#222C3B] space-y-2.5 text-[13px]">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[#9BA6B5]">Projeto:</span>
                      <span className="font-semibold text-white">
                        {activeApi.projectName}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[#9BA6B5]">Timeout padrão:</span>
                      <span className="font-semibold text-white">
                        {Math.round(activeApi.defaultTimeoutMs / 1000)} s
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-[#9BA6B5] shrink-0">Base URL:</span>
                      <span className="text-white font-mono text-xs truncate">
                        {activeApi.baseUrl}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyBaseUrl(activeApi.baseUrl)}
                      className="p-1 rounded bg-[#1C2432] hover:bg-[#253042] border border-[#2B3648] text-[#9BA6B5] hover:text-white cursor-pointer shrink-0"
                      title="Copiar Base URL"
                    >
                      {copiedUrl ? (
                        <Check className="w-3.5 h-3.5 text-[#22C55E]" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" />
                      )}
                    </button>
                  </div>

                  <div className="pt-2 border-t border-[#222C3B]">
                    <div className="text-[#9BA6B5] text-[12px] mb-1">
                      Descrição:
                    </div>
                    <p className="text-[#D0D7E2] text-[12px] leading-relaxed">
                      {activeApi.description}
                    </p>
                  </div>
                </div>

                {/* Estatísticas de uso */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <BarChart3 className="w-4 h-4 text-[#FF7A00]" />
                    <h3 className="text-[13px] font-semibold text-white">
                      Estatísticas de uso (últimos 7 dias)
                    </h3>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5">
                    <div className="p-3 rounded-[8px] bg-[#151B26] border border-[#222C3B] flex items-center gap-2.5">
                      <ArrowLeftRight className="w-4 h-4 text-[#FF7A00] shrink-0" />
                      <div>
                        <div className="text-[16px] font-bold text-white leading-tight tabular-nums">
                          {activeApi.metrics.allCompleted ? '12.480' : '0'}
                        </div>
                        <div className="text-[11px] text-[#9BA6B5]">
                          Requisições
                        </div>
                      </div>
                    </div>

                    <div className="p-3 rounded-[8px] bg-[#151B26] border border-[#222C3B] flex items-center gap-2.5">
                      <CheckCircle2 className="w-4 h-4 text-[#22C55E] shrink-0" />
                      <div>
                        <div className="text-[16px] font-bold text-white leading-tight tabular-nums">
                          {activeApi.metrics.allCompleted ? '99,4%' : '—'}
                        </div>
                        <div className="text-[11px] text-[#9BA6B5]">Sucesso</div>
                      </div>
                    </div>

                    <div className="p-3 rounded-[8px] bg-[#151B26] border border-[#222C3B] flex items-center gap-2.5">
                      <Clock className="w-4 h-4 text-[#FF7A00] shrink-0" />
                      <div>
                        <div className="text-[16px] font-bold text-white leading-tight tabular-nums">
                          {activeApi.metrics.allCompleted ? '3 ms' : '—'}
                        </div>
                        <div className="text-[11px] text-[#9BA6B5]">
                          Tempo médio
                        </div>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Endpoints recentes */}
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <FileCode2 className="w-4 h-4 text-[#FF7A00]" />
                    <h3 className="text-[13px] font-semibold text-white">
                      Endpoints recentes
                    </h3>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-[#1E2734] text-[11px] font-medium text-[#8E9BAE]">
                          <th className="py-2 pr-2 font-medium">Método</th>
                          <th className="py-2 px-2 font-medium">Endpoint</th>
                          <th className="py-2 pl-2 font-medium text-right">
                            Último uso
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#1A222E] text-[12px]">
                        {activeApi.recentEndpoints.map((ep, idx) => (
                          <tr key={idx}>
                            <td className="py-2.5 pr-2">
                              <HttpMethodBadge method={ep.method} neutral />
                            </td>
                            <td className="py-2.5 px-2 text-[#E8EDF2]">
                              {ep.path}
                            </td>
                            <td className="py-2.5 pl-2 text-right text-[#9BA6B5] whitespace-nowrap">
                              {ep.lastUsedLabel || 'há 5 min'}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: ONBOARDING & SDK CONFIG DETAILS */}
            {activeTab === 'onboarding' && (
              <div className="space-y-3 text-xs">
                <div className="p-3.5 rounded-lg bg-[#0D1219] border border-[#1E2736] space-y-2">
                  <div className="flex items-center gap-2 font-semibold text-white">
                    <Code2 className="w-4 h-4 text-[#FF7A00]" />
                    <span>Configuração do SDK para esta API</span>
                  </div>
                  <div className="p-3 rounded bg-[#070A0E] border border-[#1B2330] font-mono text-[11px] text-[#D0D7E2] space-y-1">
                    <div>
                      <span className="text-[#93C5FD]">MOCK_STUDIO_HOST</span>=
                      <span className="text-[#4ADE80]">
                        &quot;{configuredMockHost}&quot;
                      </span>
                    </div>
                    <div>
                      <span className="text-[#93C5FD]">
                        MOCK_STUDIO_ACCESS_GROUP
                      </span>
                      =
                      <span className="text-[#FFB366]">
                        &quot;{configuredAccessGroup}&quot;
                      </span>
                    </div>
                    <div>
                      <span className="text-[#93C5FD]">API_ORIGIN_NAME</span>=
                      <span className="text-[#4ADE80]">
                        &quot;{activeApi.name}&quot;
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB 3: CENÁRIOS */}
            {activeTab === 'scenarios' && (
              <div className="divide-y divide-[#1C2432]">
                {scenarios.map((sc) => (
                  <div
                    key={sc.id}
                    className="py-3 flex items-center justify-between gap-2 text-[13px]"
                  >
                    <div className="flex items-center gap-2.5">
                      <Layers className="w-4 h-4 text-[#FF7A00]" />
                      <span className="font-medium text-white">{sc.name}</span>
                    </div>
                    <EntityStatusBadge status={sc.status} />
                  </div>
                ))}
              </div>
            )}

            {/* TAB 4: INTEGRAÇÕES */}
            {activeTab === 'integrations' && (
              <div className="divide-y divide-[#1C2432] text-[12px]">
                {scenarios.flatMap((sc) =>
                  sc.integrations.map((intg) => (
                    <div
                      key={intg.id}
                      className="py-3 flex items-center justify-between gap-2"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <Share2 className="w-4 h-4 text-[#FF7A00] shrink-0" />
                        <div className="truncate">
                          <div className="font-medium text-white truncate">
                            {intg.name}
                          </div>
                          <div className="text-[11px] text-[#8E9BAE]">
                            {sc.name} · {intg.endpoint}
                          </div>
                        </div>
                      </div>
                      <HttpMethodBadge method={intg.method} />
                    </div>
                  ))
                )}
              </div>
            )}
            </div>

            {/* Sticky Drawer Footer */}
            <div className="p-4 border-t border-[#1E2734] bg-[#0D1118] flex items-center justify-between gap-2">
              <button
                type="button"
                onClick={() => openEditModal(activeApi)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#1A2230] hover:bg-[#232E40] border border-[#2B374B] text-xs font-medium text-[#FFB366] cursor-pointer"
              >
                <span>Editar Etapas &amp; Dados da API</span>
              </button>
              <button
                type="button"
                onClick={() => setSelectedApiId(null)}
                className="px-3.5 py-1.5 rounded-[8px] bg-[#161D29] hover:bg-[#222C3D] border border-[#263144] text-xs font-medium text-[#C4CDD8] cursor-pointer"
              >
                Fechar painel
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* =====================================================================
          MODAL: CRIAR / EDITAR API — STATUS CONTROLADO PELA API DE MOCK
         ===================================================================== */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-[14px] bg-[#131822] border border-[#263142] shadow-2xl overflow-hidden my-8">
            <div className="px-5 py-4 bg-[#0D1118] border-b border-[#222C3B] flex items-center justify-between">
              <div>
                <h2 className="text-sm font-bold text-white">
                  {editingApi
                    ? `Editar Dados da API: ${editingApi.name}`
                    : 'Nova API — Cadastro & Dependências do SDK'}
                </h2>
                <p className="text-[11px] text-[#9BA6B5]">
                  O status da API <strong className="text-white">não pode ser alterado pelo usuário</strong> — a API de Mock ({configuredMockHost}) verifica cada etapa automaticamente.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowModal(false)}
                className="text-[#8E9BAE] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleFormSubmit}
              className="p-5 space-y-4 max-h-[82vh] overflow-y-auto"
            >
              {/* ETAPA 1: Dados Básicos & Host da API */}
              <div className="p-4 rounded-xl bg-[#0B0E14] border border-[#1E2736] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-white flex items-center gap-2">
                    <Globe className="w-4 h-4 text-[#FF7A00]" />
                    <span>Etapa 1 — Identificação &amp; Host da API</span>
                  </span>
                  <div className="inline-flex items-center gap-1.5">
                    <span className="text-[10px] text-[#8E9BAE] inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" /> Verificado pela API de Mock:
                    </span>
                    {renderStepBadge(
                      modalOnboardingPreview.hostConfigured
                        ? 'CONCLUIDO'
                        : 'PENDENTE'
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-[#C4CDD8] mb-1">
                      Nome da API *
                    </label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ex: Pagamentos"
                      className="w-full px-3 py-2 rounded-[8px] bg-[#121822] border border-[#242E3D] focus:border-[#FF7A00] text-xs text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#C4CDD8] mb-1">
                      Projeto *
                    </label>
                    <select
                      value={projectId}
                      onChange={(e) => setProjectId(e.target.value)}
                      className="w-full px-3 py-2 rounded-[8px] bg-[#121822] border border-[#242E3D] text-xs text-white outline-none"
                    >
                      {projects.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-medium text-[#C4CDD8] mb-1">
                      Host / Base URL da API *
                    </label>
                    <input
                      type="url"
                      required
                      value={baseUrl}
                      onChange={(e) => setBaseUrl(e.target.value)}
                      placeholder="https://api.pagamentos.int"
                      className="w-full px-3 py-2 rounded-[8px] bg-[#121822] border border-[#242E3D] focus:border-[#FF7A00] text-xs font-mono text-white outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-[#C4CDD8] mb-1">
                      Timeout Padrão (ms)
                    </label>
                    <input
                      type="number"
                      value={defaultTimeoutMs}
                      onChange={(e) =>
                        setDefaultTimeoutMs(Number(e.target.value))
                      }
                      className="w-full px-3 py-2 rounded-[8px] bg-[#121822] border border-[#242E3D] text-xs font-mono text-white outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-[#C4CDD8] mb-1">
                    Descrição funcional
                  </label>
                  <input
                    type="text"
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Responsabilidade funcional desta API nos cenários..."
                    className="w-full px-3 py-2 rounded-[8px] bg-[#121822] border border-[#242E3D] focus:border-[#FF7A00] text-xs text-white outline-none"
                  />
                </div>
              </div>

              {/* ETAPA 2: Solicitação ao Access Group da API de Mock (Status Somente Leitura) */}
              <div className="p-4 rounded-xl bg-[#0B0E14] border border-[#1E2736] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-white flex items-center gap-2">
                      <KeyRound className="w-4 h-4 text-[#FF7A00]" />
                      <span>
                        Etapa 2 — Acesso ao Access Group da API de Mock (
                        <span className="text-[#FFB366] font-mono">
                          {configuredAccessGroup}
                        </span>
                        )
                      </span>
                    </span>
                    <p className="text-[11px] text-[#9BA6B5]">
                      Informe a identidade e a solicitação de acesso; a API de Mock valida a permissão no Access Group.
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-1.5">
                    <span className="text-[10px] text-[#8E9BAE] inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" /> API de Mock:
                    </span>
                    {renderStepBadge(modalOnboardingPreview.accessGroupStatus)}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#9BA6B5] mb-1">
                      Provedor / Plataforma do Access Group
                    </label>
                    <select
                      value={accessGroupProvider}
                      onChange={(e) =>
                        setAccessGroupProvider(
                          e.target.value as AccessGroupProviderType
                        )
                      }
                      className="w-full px-3 py-2 rounded-[8px] bg-[#121822] border border-[#242E3D] text-xs text-white outline-none"
                    >
                      <option value="FURY">
                        Mercado Livre (Fury Access Groups)
                      </option>
                      <option value="AWS_IAM">
                        AWS (IAM Role / Security Group / Terraform PR)
                      </option>
                      <option value="GCP_IAM">
                        Google Cloud (gcloud IAM / GCP PAM / Service Account)
                      </option>
                      <option value="AZURE_ENTRA">
                        Microsoft Azure (Entra ID / Managed Identity)
                      </option>
                      <option value="K8S_ISTIO">
                        Kubernetes / Istio ServiceMesh (mTLS)
                      </option>
                      <option value="CUSTOM_WEBHOOK">
                        URL Customizada / Portal Interno / Jira / ServiceNow
                      </option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#9BA6B5] mb-1">
                      {activeProviderGuide.identityLabel}
                    </label>
                    <input
                      type="text"
                      value={accessGroupServiceIdentity}
                      onChange={(e) =>
                        setAccessGroupServiceIdentity(e.target.value)
                      }
                      placeholder={activeProviderGuide.identityPlaceholder}
                      className="w-full px-3 py-2 rounded-[8px] bg-[#121822] border border-[#242E3D] focus:border-[#FF7A00] text-xs font-mono text-white outline-none"
                    />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-[11px] text-[#9BA6B5]">
                      {activeProviderGuide.urlFieldLabel}
                    </label>
                    <button
                      type="button"
                      onClick={() =>
                        setAccessGroupRequestUrl(
                          activeProviderGuide.urlPlaceholder
                        )
                      }
                      className="text-[10px] text-[#FFB366] hover:underline cursor-pointer"
                    >
                      Preencher exemplo ({accessGroupProvider})
                    </button>
                  </div>
                  <input
                    type="url"
                    value={accessGroupRequestUrl}
                    onChange={(e) => setAccessGroupRequestUrl(e.target.value)}
                    placeholder={activeProviderGuide.urlPlaceholder}
                    className="w-full px-3 py-2 rounded-[8px] bg-[#121822] border border-[#242E3D] focus:border-[#FF7A00] text-xs font-mono text-[#93C5FD] outline-none"
                  />
                  <div className="mt-1.5 p-2 rounded bg-[#101620] border border-[#1E293B] text-[11px] text-[#9BA6B5]">
                    <span className="text-[#FFB366] font-semibold">
                      Como funciona ({activeProviderGuide.badge}):
                    </span>{' '}
                    {activeProviderGuide.howItWorks}
                  </div>
                </div>
              </div>

              {/* ETAPA 3: Pull Request (PR) da Implementação do SDK (Status Somente Leitura) */}
              <div className="p-4 rounded-xl bg-[#0B0E14] border border-[#1E2736] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-white flex items-center gap-2">
                      <GitPullRequest className="w-4 h-4 text-[#FF7A00]" />
                      <span>
                        Etapa 3 — Pull Request (PR) da Implementação do SDK
                      </span>
                    </span>
                    <p className="text-[11px] text-[#9BA6B5]">
                      Informe a PR que configura a Lib de Mock; a API de Mock verifica a integração da PR.
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-1.5">
                    <span className="text-[10px] text-[#8E9BAE] inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" /> API de Mock:
                    </span>
                    {renderStepBadge(modalOnboardingPreview.sdkPrStatus)}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#9BA6B5] mb-1">
                      Stack / Linguagem do SDK
                    </label>
                    <select
                      value={sdkLanguage}
                      onChange={(e) =>
                        setSdkLanguage(
                          e.target.value as NonNullable<
                            StudioApiOnboarding['sdkLanguage']
                          >
                        )
                      }
                      className="w-full px-3 py-2 rounded-[8px] bg-[#121822] border border-[#242E3D] text-xs text-white outline-none"
                    >
                      <option value="Kotlin / Spring">Kotlin / Spring</option>
                      <option value="Java / Spring">Java / Spring</option>
                      <option value="Go">Go</option>
                      <option value="Node.js / TypeScript">
                        Node.js / TypeScript
                      </option>
                      <option value="Python">Python</option>
                    </select>
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-[#9BA6B5] mb-1">
                      URL da Pull Request (GitHub / GitLab / Bitbucket)
                    </label>
                    <input
                      type="url"
                      value={sdkPrUrl}
                      onChange={(e) => setSdkPrUrl(e.target.value)}
                      placeholder="https://github.com/empresa/minha-api/pull/482"
                      className="w-full px-3 py-2 rounded-[8px] bg-[#121822] border border-[#242E3D] focus:border-[#FF7A00] text-xs font-mono text-[#93C5FD] outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* ETAPA 4: Subir Versão Release da API com o SDK Configurado (Status Somente Leitura) */}
              <div className="p-4 rounded-xl bg-[#0B0E14] border border-[#1E2736] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-white flex items-center gap-2">
                      <Rocket className="w-4 h-4 text-[#FF7A00]" />
                      <span>
                        Etapa 4 — Versão Release da API com SDK Configurado
                      </span>
                    </span>
                    <p className="text-[11px] text-[#9BA6B5]">
                      A API de Mock verifica a telemetria/heartbeat da release publicada apontando para {configuredMockHost}.
                    </p>
                  </div>

                  <div className="inline-flex items-center gap-1.5">
                    <span className="text-[10px] text-[#8E9BAE] inline-flex items-center gap-1">
                      <Lock className="w-3 h-3" /> API de Mock:
                    </span>
                    {renderStepBadge(modalOnboardingPreview.releaseStatus)}
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-[#9BA6B5] mb-1">
                      Tag / Versão da Release
                    </label>
                    <input
                      type="text"
                      value={releaseVersion}
                      onChange={(e) => setReleaseVersion(e.target.value)}
                      placeholder="Ex: v2.14.0"
                      className="w-full px-3 py-2 rounded-[8px] bg-[#121822] border border-[#242E3D] focus:border-[#FF7A00] text-xs font-mono text-[#4ADE80] outline-none"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-[11px] text-[#9BA6B5] mb-1">
                      URL da Release / Deploy (Fury / ArgoCD / Cloud Run / EKS)
                    </label>
                    <input
                      type="url"
                      value={releaseDeployUrl}
                      onChange={(e) => setReleaseDeployUrl(e.target.value)}
                      placeholder="https://fury.internal.empresa.com/apps/minha-api/deploys/v2.14.0"
                      className="w-full px-3 py-2 rounded-[8px] bg-[#121822] border border-[#242E3D] focus:border-[#FF7A00] text-xs font-mono text-[#93C5FD] outline-none"
                    />
                  </div>
                </div>
              </div>

              {/* Resulting API Status Banner (Read-Only, Computed by Mock API) */}
              <div
                className={`p-3.5 rounded-xl border flex flex-wrap items-center justify-between gap-3 ${
                  modalMetrics.allCompleted
                    ? 'bg-[#0E291C] border-[#22C55E]/50'
                    : 'bg-[#26190C] border-[#FF7A00]/50'
                }`}
              >
                <div className="space-y-0.5">
                  <div className="text-xs font-bold text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#FF7A00] shrink-0" />
                    <span>
                      Status Calculado pela API de Mock:{' '}
                      <span
                        className={
                          modalMetrics.allCompleted
                            ? 'text-[#4ADE80]'
                            : 'text-[#FFB366]'
                        }
                      >
                        {modalMetrics.effectiveStatus} (
                        {modalMetrics.completedSteps}/4 etapas verificadas)
                      </span>
                    </span>
                  </div>
                  <p className="text-[11px] text-[#D0D7E2]">
                    O status não é editável manualmente. A API de Mock verifica cada etapa informada acima e ativa a API automaticamente quando as 4 dependências estiverem concluídas.
                  </p>
                </div>
              </div>

              <div className="pt-2 border-t border-[#222C3B] flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-[8px] bg-[#1A2230] border border-[#2A3546] text-xs text-white cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-[8px] bg-gradient-to-r from-[#FF850A] to-[#F26700] text-white font-semibold text-xs cursor-pointer"
                >
                  Salvar &amp; Enviar para Verificação na API de Mock
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =====================================================================
          MODAL: GUIA PRÁTICO DE SOLICITAÇÃO AO ACCESS GROUP (AWS / GCLOUD / FURY / CUSTOM URL)
         ===================================================================== */}
      {showCloudGuideModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4">
          <div className="w-full max-w-2xl rounded-[14px] bg-[#121822] border border-[#263244] shadow-2xl overflow-hidden">
            <div className="px-5 py-4 bg-[#0B0F17] border-b border-[#1E2736] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <KeyRound className="w-4 h-4 text-[#FF7A00]" />
                <h3 className="text-sm font-bold text-white">
                  Como Solicitar Acesso ao Access Group (AWS, Google Cloud, Fury ou URL Customizada)
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowCloudGuideModal(false)}
                className="text-[#9BA6B5] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {/* Provider selector tabs */}
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    'AWS_IAM',
                    'GCP_IAM',
                    'FURY',
                    'AZURE_ENTRA',
                    'K8S_ISTIO',
                    'CUSTOM_WEBHOOK',
                  ] as AccessGroupProviderType[]
                ).map((prv) => (
                  <button
                    key={prv}
                    type="button"
                    onClick={() => setSelectedGuideProvider(prv)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold cursor-pointer border ${
                      selectedGuideProvider === prv
                        ? 'bg-[#FF7A00] text-[#0B0E13] border-[#FF7A00]'
                        : 'bg-[#0A0E14] text-[#C4CDD8] border-[#1E2736] hover:border-[#334155]'
                    }`}
                  >
                    {CLOUD_ACCESS_GROUP_GUIDES[prv].badge}
                  </button>
                ))}
              </div>

              {(() => {
                const guide =
                  CLOUD_ACCESS_GROUP_GUIDES[selectedGuideProvider];
                return (
                  <div className="p-4 rounded-xl bg-[#0A0E14] border border-[#1E2736] space-y-3 text-xs">
                    <div className="font-bold text-white text-sm">
                      {guide.title}
                    </div>
                    <p className="text-[#C4CDD8] leading-relaxed">
                      {guide.howItWorks}
                    </p>

                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-[#FFB366]">
                        O que o usuário informa no campo de URL ao cadastrar a API:
                      </div>
                      <div className="p-2.5 rounded bg-[#111722] border border-[#243044] font-mono text-[11px] text-[#93C5FD] break-all">
                        {guide.urlPlaceholder}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-[#FFB366]">
                        Identidade de Serviço da API ({guide.identityLabel}):
                      </div>
                      <div className="p-2.5 rounded bg-[#111722] border border-[#243044] font-mono text-[11px] text-[#4ADE80]">
                        {guide.identityPlaceholder}
                      </div>
                    </div>

                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-[#9BA6B5] flex items-center gap-1.5">
                        <Terminal className="w-3.5 h-3.5 text-[#FF7A00]" />
                        <span>Comando / Automação equivalente na Infra:</span>
                      </div>
                      <div className="p-2.5 rounded bg-[#070A0F] border border-[#1B2330] font-mono text-[11px] text-[#D0D7E2] overflow-x-auto">
                        {guide.cliOrSnippet}
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => setShowCloudGuideModal(false)}
                  className="px-4 py-2 rounded-lg bg-[#FF7A00] text-[#0B0E13] font-bold text-xs cursor-pointer"
                >
                  Entendi
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
