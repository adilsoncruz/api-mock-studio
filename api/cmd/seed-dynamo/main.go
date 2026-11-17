package main

import (
	"context"
	"fmt"
	"log"
	"os"
	"time"

	"github.com/aws/aws-sdk-go-v2/aws"
	awsconfig "github.com/aws/aws-sdk-go-v2/config"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb"
	"github.com/aws/aws-sdk-go-v2/service/dynamodb/types"
	"github.com/org/scenario-mock-platform/api/internal/domain"
	"github.com/org/scenario-mock-platform/api/internal/storage"
)

func main() {
	ctx := context.Background()
	tableName := os.Getenv("DYNAMODB_TABLE")
	if tableName == "" {
		tableName = "scenario_mock_platform"
	}

	awsCfg, err := awsconfig.LoadDefaultConfig(ctx, awsconfig.WithRegion("us-east-1"))
	if err != nil {
		log.Fatalf("Falha ao carregar credenciais AWS: %v", err)
	}

	client := dynamodb.NewFromConfig(awsCfg)
	store := storage.NewDynamoDBStore(client, tableName)

	fmt.Printf("[1/3] Limpando tabela DynamoDB: %s...\n", tableName)
	// Scan and delete all items
	out, err := client.Scan(ctx, &dynamodb.ScanInput{
		TableName:            aws.String(tableName),
		ProjectionExpression: aws.String("PK, SK"),
	})
	if err != nil {
		log.Fatalf("Erro ao escanear tabela: %v", err)
	}

	for _, it := range out.Items {
		pk := it["PK"].(*types.AttributeValueMemberS).Value
		sk := it["SK"].(*types.AttributeValueMemberS).Value
		_, err := client.DeleteItem(ctx, &dynamodb.DeleteItemInput{
			TableName: aws.String(tableName),
			Key: map[string]types.AttributeValue{
				"PK": &types.AttributeValueMemberS{Value: pk},
				"SK": &types.AttributeValueMemberS{Value: sk},
			},
		})
		if err != nil {
			log.Printf("Aviso ao deletar %s / %s: %v", pk, sk, err)
		} else {
			fmt.Printf("  - Item deletado: PK=%s SK=%s\n", pk, sk)
		}
	}

	nowStr := time.Now().UTC().Format(time.RFC3339)
	fmt.Printf("[2/3] Criando projeto e APIs com DNS interno limpo...\n")

	// 1. Projeto Demo
	proj := domain.StudioProject{
		ID:          "proj_demo",
		Name:        "E-Commerce Checkout & Pagamentos",
		Description: "Microsserviços de checkout, estoque e pagamentos integrados via Mock Proxy",
		Status:      "Ativo",
		Tags:        []string{"checkout", "estoque", "pagamentos"},
		CreatedAt:   nowStr,
		UpdatedAt:   nowStr,
		CreatedBy:   "Adilson Cruz",
	}
	if _, err := store.CreateProject(ctx, proj); err != nil {
		log.Fatalf("Erro ao criar projeto: %v", err)
	}
	fmt.Printf("  + Projeto criado: %s (%s)\n", proj.Name, proj.ID)

	// 2. APIs com DNS
	apis := []domain.StudioApi{
		{
			ID:               "api_checkout",
			Name:             "Serviço de Checkout",
			ProjectId:        "proj_demo",
			ApiType:          "Origem",
			BaseUrl:          "http://checkout.empresa.interno",
			Description:      "Orquestrador de checkout e pedidos (porta externa 4001).",
			DefaultTimeoutMs: 5000,
			Status:           "Ativa",
			RecentEndpoints:  []domain.StudioApiEndpointSummary{{Method: "POST", Path: "/process", AvgLatencyMs: 25, RequestsCount: 15}},
			CreatedAt:        nowStr,
			UpdatedAt:        nowStr,
		},
		{
			ID:               "api_estoque",
			Name:             "Serviço de Estoque",
			ProjectId:        "proj_demo",
			ApiType:          "Destino",
			BaseUrl:          "http://estoque.empresa.interno",
			Description:      "Serviço de consulta e reserva de produtos em estoque (porta externa 4002).",
			DefaultTimeoutMs: 3000,
			Status:           "Ativa",
			RecentEndpoints:  []domain.StudioApiEndpointSummary{{Method: "POST", Path: "/process", AvgLatencyMs: 12, RequestsCount: 15}},
			CreatedAt:        nowStr,
			UpdatedAt:        nowStr,
		},
		{
			ID:               "api_pagamentos",
			Name:             "Serviço de Pagamentos",
			ProjectId:        "proj_demo",
			ApiType:          "Destino",
			BaseUrl:          "http://pagamentos.empresa.interno",
			Description:      "Gateway e autorização de transações financeiras (porta externa 4003).",
			DefaultTimeoutMs: 4000,
			Status:           "Ativa",
			RecentEndpoints:  []domain.StudioApiEndpointSummary{{Method: "POST", Path: "/process", AvgLatencyMs: 18, RequestsCount: 15}},
			CreatedAt:        nowStr,
			UpdatedAt:        nowStr,
		},
	}

	for _, a := range apis {
		if _, err := store.CreateApi(ctx, a); err != nil {
			log.Fatalf("Erro ao criar api %s: %v", a.ID, err)
		}
		fmt.Printf("  + API criada: %s -> %s\n", a.Name, a.BaseUrl)
	}

	fmt.Printf("[3/3] Criando cenários e mocks associados aos DNS...\n")

	// 3. Cenário 1: Falha 503 em Pagamentos
	sc1 := domain.StudioScenario{
		ID:          "cenario_falha_pagamentos",
		Name:        "Simulação de Indisponibilidade de Pagamentos",
		Description: "Simula falha 503 no gateway de pagamentos durante o fluxo de checkout",
		ProjectId:   "proj_demo",
		Environment: "AWS",
		Status:      "Ativo",
		Tags:        []string{"pagamentos", "resiliencia", "503"},
		Integrations: []domain.ScenarioIntegrationConfig{
			{
				ID:           "int_pagamentos_503",
				Name:         "Pagamentos Indisponível",
				TargetApiId:  "api_pagamentos",
				Endpoint:     "/process",
				Method:       "POST",
				DirectMockId: "mck_pagamentos_503",
				Mode:         "MOCK",
			},
		},
		CreatedAt: nowStr,
		UpdatedAt: nowStr,
		CreatedBy: "Adilson Cruz",
	}
	if _, err := store.CreateScenario(ctx, sc1); err != nil {
		log.Fatalf("Erro ao criar cenário %s: %v", sc1.ID, err)
	}
	fmt.Printf("  + Cenário criado: %s (%s)\n", sc1.Name, sc1.ID)

	mck1 := domain.StudioMock{
		ID:          "mck_pagamentos_503",
		Name:        "Simulação de Erro 503 no Pagamento",
		Description: "Retorna 503 quando qualquer serviço chama o serviço de pagamentos (com regra opcional de document.type == CUSTOMER)",
		ProjectId:   "proj_demo",
		ScenarioId:  "cenario_falha_pagamentos",
		OriginApiId: "", // Qualquer origem
		TargetApiId: "api_pagamentos",
		Method:      "POST",
		Endpoint:    "/process",
		Status:      "Ativo",
		MatchingGroups: []domain.MatchingRuleGroup{
			{
				ID:              "grp_cliente_falha",
				Name:            "Filtro de Documento Cliente",
				LogicalOperator: "AND",
				Conditions: []domain.MatchingCondition{
					{
						ID:            "cond_customer",
						Source:        "BODY_JSONPATH",
						Field:         "document.type",
						Operator:      "EQUALS",
						ExpectedValue: "CUSTOMER",
						Weight:        30,
						Required:      false,
					},
				},
			},
		},
		Response: domain.StudioMockResponse{
			Status:   503,
			BodyType: "JSON",
			Headers: []domain.HeaderKeyValue{
				{Key: "Content-Type", Value: "application/json"},
			},
			Body: `{"status":"MOCKED_ERROR","service":"pagamentos.empresa.interno","nature":"MOCKED_SERVICE_DOWN","error":"Gateway de pagamento temporariamente fora do ar na AWS","codigo":"ERR_PAYMENT_UNAVAILABLE","timestamp":"` + nowStr + `"}`,
		},
		Priority:  1,
		Tags:      []string{"pagamentos", "503", "aws"},
		CreatedAt: nowStr,
		UpdatedAt: nowStr,
		CreatedBy: "Adilson Cruz",
	}
	if _, err := store.CreateMock(ctx, mck1); err != nil {
		log.Fatalf("Erro ao criar mock %s: %v", mck1.ID, err)
	}
	fmt.Printf("  + Mock criado: %s -> %s /process (503)\n", mck1.Name, mck1.TargetApiId)

	mck1VIP := domain.StudioMock{
		ID:          "mck_pagamentos_vip_aprovado",
		Name:        "Bypass VIP de Pagamentos (Aprovação Especial)",
		Description: "Regra dinâmica de alta prioridade: clientes VIP não sofrem a falha 503 e recebem 200 OK",
		ProjectId:   "proj_demo",
		ScenarioId:  "cenario_falha_pagamentos",
		OriginApiId: "",
		TargetApiId: "api_pagamentos",
		Method:      "POST",
		Endpoint:    "/process",
		Status:      "Ativo",
		MatchingGroups: []domain.MatchingRuleGroup{
			{
				ID:              "grp_vip_bypass",
				Name:            "Regra Cliente VIP",
				LogicalOperator: "AND",
				Conditions: []domain.MatchingCondition{
					{
						ID:            "cond_vip",
						Source:        "BODY_JSONPATH",
						Field:         "document.type",
						Operator:      "EQUALS",
						ExpectedValue: "VIP",
						Weight:        50,
						Required:      true,
					},
				},
			},
		},
		Response: domain.StudioMockResponse{
			Status:   200,
			BodyType: "JSON",
			Headers: []domain.HeaderKeyValue{
				{Key: "Content-Type", Value: "application/json"},
			},
			Body: `{"status":"APROVADO_VIP","service":"pagamentos.empresa.interno","nature":"MOCKED_VIP_BYPASS","autorizacao":"VIP-AUTH-9999","mensagem":"Pagamento VIP aprovado com bypass de resiliência via matching dinâmico!","timestamp":"` + nowStr + `"}`,
		},
		Priority:  10,
		Tags:      []string{"pagamentos", "vip", "200", "matching"},
		CreatedAt: nowStr,
		UpdatedAt: nowStr,
		CreatedBy: "Adilson Cruz",
	}
	if _, err := store.CreateMock(ctx, mck1VIP); err != nil {
		log.Fatalf("Erro ao criar mock %s: %v", mck1VIP.ID, err)
	}
	fmt.Printf("  + Mock criado: %s -> %s /process (200 VIP)\n", mck1VIP.Name, mck1VIP.TargetApiId)

	// 4. Cenário 2: Falha 409 em Estoque
	sc2 := domain.StudioScenario{
		ID:          "cenario_falha_estoque",
		Name:        "Simulação de Falta de Estoque (409)",
		Description: "Simula recusa 409 por produto esgotado ao processar o pedido",
		ProjectId:   "proj_demo",
		Environment: "AWS",
		Status:      "Ativo",
		Tags:        []string{"estoque", "409", "esgotado"},
		Integrations: []domain.ScenarioIntegrationConfig{
			{
				ID:           "int_estoque_esgotado",
				Name:         "Estoque Esgotado",
				TargetApiId:  "api_estoque",
				Endpoint:     "/process",
				Method:       "POST",
				DirectMockId: "mck_estoque_esgotado",
				Mode:         "MOCK",
			},
		},
		CreatedAt: nowStr,
		UpdatedAt: nowStr,
		CreatedBy: "Adilson Cruz",
	}
	if _, err := store.CreateScenario(ctx, sc2); err != nil {
		log.Fatalf("Erro ao criar cenário %s: %v", sc2.ID, err)
	}
	fmt.Printf("  + Cenário criado: %s (%s)\n", sc2.Name, sc2.ID)

	mck2 := domain.StudioMock{
		ID:          "mck_estoque_esgotado",
		Name:        "Simulação de Produto Esgotado (409)",
		Description: "Retorna 409 quando o checkout tenta reservar itens sem saldo",
		ProjectId:   "proj_demo",
		ScenarioId:  "cenario_falha_estoque",
		OriginApiId: "api_checkout",
		TargetApiId: "api_estoque",
		Method:      "POST",
		Endpoint:    "/process",
		Status:      "Ativo",
		Response: domain.StudioMockResponse{
			Status:   409,
			BodyType: "JSON",
			Headers: []domain.HeaderKeyValue{
				{Key: "Content-Type", Value: "application/json"},
			},
			Body: `{"status":"MOCKED_OUT_OF_STOCK","service":"estoque.empresa.interno","nature":"MOCKED_STOCK_ERROR","error":"Item esgotado no centro de distribuição","saldo":0,"timestamp":"` + nowStr + `"}`,
		},
		Priority:  1,
		Tags:      []string{"estoque", "409", "aws"},
		CreatedAt: nowStr,
		UpdatedAt: nowStr,
		CreatedBy: "Adilson Cruz",
	}
	if _, err := store.CreateMock(ctx, mck2); err != nil {
		log.Fatalf("Erro ao criar mock %s: %v", mck2.ID, err)
	}
	fmt.Printf("  + Mock criado: %s -> %s /process (409)\n", mck2.Name, mck2.TargetApiId)

	// 5. Cenário 3: Complexo Multi-Hop (API 1 chama API 2 Real e API 3 Mock, e API 2 chama API 3 Mock)
	sc3 := domain.StudioScenario{
		ID:          "cenario_complexo_multihop",
		Name:        "Multi-Hop Complexo: Checkout -> Estoque (Real) & Pagamentos (Mock)",
		Description: "O checkout chama estoque real e mocka pagamentos. O estoque por sua vez executa código real e sua chamada a pagamentos também é mockada.",
		ProjectId:   "proj_demo",
		Environment: "AWS",
		Status:      "Ativo",
		Tags:        []string{"multihop", "complexo", "aws", "estoque-real", "pagamento-mock"},
		Integrations: []domain.ScenarioIntegrationConfig{
			{
				ID:           "int_multihop_pagamentos",
				Name:         "Pagamentos Interceptado pelo Mock",
				TargetApiId:  "api_pagamentos",
				Endpoint:     "/process",
				Method:       "POST",
				DirectMockId: "mck_pagamentos_multihop",
				Mode:         "MOCK",
			},
			{
				ID:           "int_multihop_estoque",
				Name:         "Estoque em Modo Real (Pass-Through)",
				TargetApiId:  "api_estoque",
				Endpoint:     "/process",
				Method:       "POST",
				DirectMockId: "",
				Mode:         "REAL_CALL",
			},
		},
		CreatedAt: nowStr,
		UpdatedAt: nowStr,
		CreatedBy: "Adilson Cruz",
	}
	if _, err := store.CreateScenario(ctx, sc3); err != nil {
		log.Fatalf("Erro ao criar cenário %s: %v", sc3.ID, err)
	}
	fmt.Printf("  + Cenário criado: %s (%s)\n", sc3.Name, sc3.ID)

	mck3 := domain.StudioMock{
		ID:          "mck_pagamentos_multihop",
		Name:        "Mock de Aprovação Instantânea em Pagamentos",
		Description: "Intercepta qualquer chamada para a API de Pagamentos no cenário complexo e devolve autorização mockada",
		ProjectId:   "proj_demo",
		ScenarioId:  "cenario_complexo_multihop",
		OriginApiId: "", // Qualquer origem (Checkout e Estoque recebem este mock)
		TargetApiId: "api_pagamentos",
		Method:      "POST",
		Endpoint:    "/process",
		Status:      "Ativo",
		Response: domain.StudioMockResponse{
			Status:   200,
			BodyType: "JSON",
			Headers: []domain.HeaderKeyValue{
				{Key: "Content-Type", Value: "application/json"},
			},
			Body: `{"service":"pagamentos.empresa.interno","status":"MOCKED_SUCCESS","nature":"MOCKED_SERVICE_RESPONSE","autorizacao":"AUTH-MOCK-MULTI-HOP-8849","mensagem":"Pagamento interceptado e mockado com sucesso pelo Mock Proxy","timestamp":"` + nowStr + `"}`,
		},
		Priority:  1,
		Tags:      []string{"multihop", "200", "aws"},
		CreatedAt: nowStr,
		UpdatedAt: nowStr,
		CreatedBy: "Adilson Cruz",
	}
	if _, err := store.CreateMock(ctx, mck3); err != nil {
		log.Fatalf("Erro ao criar mock %s: %v", mck3.ID, err)
	}
	fmt.Printf("  + Mock criado: %s -> %s /process (200)\n", mck3.Name, mck3.TargetApiId)

	// 6. Cenário 4: Mock Estrito em Sub-API (API 1 chama API 2 Real, e API 2 mocka integração com API 3)
	sc4 := domain.StudioScenario{
		ID:          "cenario_sub_api_mock",
		Name:        "Mock Estrito em Sub-API: API 1 chama API 2 (Real), e API 2 mocka API 3",
		Description: "O checkout chama estoque de forma 100% real. O estoque por sua vez executa código real e apenas a sua chamada downstream para pagamentos é mockada.",
		ProjectId:   "proj_demo",
		Environment: "AWS",
		Status:      "Ativo",
		Tags:        []string{"sub-api", "estoque-real", "pagamento-mock", "aws"},
		Integrations: []domain.ScenarioIntegrationConfig{
			{
				ID:           "int_sub_estoque_real",
				Name:         "Estoque Real (Checkout -> Estoque)",
				OriginApiId:  "api_checkout",
				TargetApiId:  "api_estoque",
				Endpoint:     "/process",
				Method:       "POST",
				DirectMockId: "",
				Mode:         "REAL_CALL",
			},
			{
				ID:           "int_sub_pagamentos_mock",
				Name:         "Mock em Sub-API (Estoque -> Pagamentos)",
				OriginApiId:  "api_estoque",
				TargetApiId:  "api_pagamentos",
				Endpoint:     "/process",
				Method:       "POST",
				DirectMockId: "mck_sub_api_pagamentos",
				Mode:         "MOCK",
			},
		},
		CreatedAt: nowStr,
		UpdatedAt: nowStr,
		CreatedBy: "Adilson Cruz",
	}
	if _, err := store.CreateScenario(ctx, sc4); err != nil {
		log.Fatalf("Erro ao criar cenário %s: %v", sc4.ID, err)
	}
	fmt.Printf("  + Cenário criado: %s (%s)\n", sc4.Name, sc4.ID)

	mck4 := domain.StudioMock{
		ID:          "mck_sub_api_pagamentos",
		Name:        "Mock Estrito na Sub-API de Pagamentos (via Estoque)",
		Description: "Mock disparado exclusivamente quando o serviço de Estoque chama Pagamentos",
		ProjectId:   "proj_demo",
		ScenarioId:  "cenario_sub_api_mock",
		OriginApiId: "api_estoque", // ESTRITAMENTE quando a origem for Estoque
		TargetApiId: "api_pagamentos",
		Method:      "POST",
		Endpoint:    "/process",
		Status:      "Ativo",
		Response: domain.StudioMockResponse{
			Status:   200,
			BodyType: "JSON",
			Headers: []domain.HeaderKeyValue{
				{Key: "Content-Type", Value: "application/json"},
			},
			Body: `{"service":"pagamentos.empresa.interno","nature":"MOCKED_SUB_API_CALL","status":"MOCKED_SUCCESS","mockId":"mck_sub_api_pagamentos","mensagem":"Chamada downstream originada pela sub-API (Estoque) interceptada e mockada com sucesso!","origemIdentificada":"estoque.empresa.interno","timestamp":"` + nowStr + `"}`,
		},
		Priority:  1,
		Tags:      []string{"sub-api", "estoque", "pagamentos", "aws"},
		CreatedAt: nowStr,
		UpdatedAt: nowStr,
		CreatedBy: "Adilson Cruz",
	}
	if _, err := store.CreateMock(ctx, mck4); err != nil {
		log.Fatalf("Erro ao criar mock %s: %v", mck4.ID, err)
	}
	fmt.Printf("  + Mock criado: %s -> %s /process (origem: %s)\n", mck4.Name, mck4.TargetApiId, mck4.OriginApiId)

	// 7. Cenário 5: Teste de Matching Dinâmico por Payload (Regras de Body JSONPath)
	sc5 := domain.StudioScenario{
		ID:          "cenario_matching_dinamico",
		Name:        "Simulação de Matching Dinâmico por Payload (Regras JSON)",
		Description: "Avalia dinamicamente o body da requisição ($.document.type) para selecionar entre PIX, Cartão PJ, Risco/Bloqueio ou Fallback Geral.",
		ProjectId:   "proj_demo",
		Environment: "AWS",
		Status:      "Ativo",
		Tags:        []string{"matching", "rules", "jsonpath", "dynamic"},
		Integrations: []domain.ScenarioIntegrationConfig{
			{
				ID:                  "int_matching_pagamentos",
				Name:                "Integração com Motor de Matching",
				OriginApiId:         "api_checkout",
				TargetApiId:         "api_pagamentos",
				Endpoint:            "/process",
				Method:              "POST",
				ResolutionStrategy:  "AUTOMATIC_MATCHING",
				Mode:                "MOCK",
			},
		},
		CreatedAt: nowStr,
		UpdatedAt: nowStr,
		CreatedBy: "Adilson Cruz",
	}
	if _, err := store.CreateScenario(ctx, sc5); err != nil {
		log.Fatalf("Erro ao criar cenário %s: %v", sc5.ID, err)
	}
	fmt.Printf("  + Cenário criado: %s (%s)\n", sc5.Name, sc5.ID)

	// Mock A: document.type == "CUSTOMER"
	mck5Customer := domain.StudioMock{
		ID:          "mck_dinamico_pix_cliente",
		Name:        "Pagamento Aprovado - Cliente Final (PIX)",
		Description: "Regra dinâmica: dispara quando $.document.type == 'CUSTOMER'",
		ProjectId:   "proj_demo",
		ScenarioId:  "cenario_matching_dinamico",
		OriginApiId: "",
		TargetApiId: "api_pagamentos",
		Method:      "POST",
		Endpoint:    "/process",
		Status:      "Ativo",
		MatchingGroups: []domain.MatchingRuleGroup{
			{
				ID:              "grp_match_customer",
				Name:            "Validação Tipo Cliente Final",
				LogicalOperator: "AND",
				Conditions: []domain.MatchingCondition{
					{
						ID:            "cond_cust",
						Source:        "BODY_JSONPATH",
						Field:         "document.type",
						Operator:      "EQUALS",
						ExpectedValue: "CUSTOMER",
						Weight:        30,
						Required:      true,
					},
				},
			},
		},
		Response: domain.StudioMockResponse{
			Status:   200,
			BodyType: "JSON",
			Headers: []domain.HeaderKeyValue{
				{Key: "Content-Type", Value: "application/json"},
			},
			Body: `{"status":"APROVADO_PIX","service":"pagamentos.empresa.interno","nature":"MOCKED_MATCH_CUSTOMER","mockId":"mck_dinamico_pix_cliente","matchedRule":"document.type==CUSTOMER","mensagem":"Match dinâmico por payload validado com sucesso!","score":30,"timestamp":"` + nowStr + `"}`,
		},
		Priority:  10,
		Tags:      []string{"matching", "customer", "pix"},
		CreatedAt: nowStr,
		UpdatedAt: nowStr,
		CreatedBy: "Adilson Cruz",
	}
	if _, err := store.CreateMock(ctx, mck5Customer); err != nil {
		log.Fatalf("Erro ao criar mock %s: %v", mck5Customer.ID, err)
	}
	fmt.Printf("  + Mock criado: %s (document.type=CUSTOMER)\n", mck5Customer.Name)

	// Mock B: document.type == "CORPORATE"
	mck5Corporate := domain.StudioMock{
		ID:          "mck_dinamico_cartao_corp",
		Name:        "Pagamento Aprovado - Conta Corporativa (PJ)",
		Description: "Regra dinâmica: dispara quando $.document.type == 'CORPORATE'",
		ProjectId:   "proj_demo",
		ScenarioId:  "cenario_matching_dinamico",
		OriginApiId: "",
		TargetApiId: "api_pagamentos",
		Method:      "POST",
		Endpoint:    "/process",
		Status:      "Ativo",
		MatchingGroups: []domain.MatchingRuleGroup{
			{
				ID:              "grp_match_corporate",
				Name:            "Validação Conta PJ",
				LogicalOperator: "AND",
				Conditions: []domain.MatchingCondition{
					{
						ID:            "cond_corp",
						Source:        "BODY_JSONPATH",
						Field:         "document.type",
						Operator:      "EQUALS",
						ExpectedValue: "CORPORATE",
						Weight:        30,
						Required:      true,
					},
				},
			},
		},
		Response: domain.StudioMockResponse{
			Status:   200,
			BodyType: "JSON",
			Headers: []domain.HeaderKeyValue{
				{Key: "Content-Type", Value: "application/json"},
			},
			Body: `{"status":"APROVADO_CORPORATIVO","service":"pagamentos.empresa.interno","nature":"MOCKED_MATCH_CORPORATE","mockId":"mck_dinamico_cartao_corp","matchedRule":"document.type==CORPORATE","mensagem":"Match dinâmico corporativo aprovado via invoice PJ!","score":30,"timestamp":"` + nowStr + `"}`,
		},
		Priority:  10,
		Tags:      []string{"matching", "corporate", "invoice"},
		CreatedAt: nowStr,
		UpdatedAt: nowStr,
		CreatedBy: "Adilson Cruz",
	}
	if _, err := store.CreateMock(ctx, mck5Corporate); err != nil {
		log.Fatalf("Erro ao criar mock %s: %v", mck5Corporate.ID, err)
	}
	fmt.Printf("  + Mock criado: %s (document.type=CORPORATE)\n", mck5Corporate.Name)

	// Mock C: document.type == "BLOCKED"
	mck5Blocked := domain.StudioMock{
		ID:          "mck_dinamico_recusado_risco",
		Name:        "Recusa por Análise de Fraude / Risco",
		Description: "Regra dinâmica de alta prioridade: dispara 422 quando $.document.type == 'BLOCKED'",
		ProjectId:   "proj_demo",
		ScenarioId:  "cenario_matching_dinamico",
		OriginApiId: "",
		TargetApiId: "api_pagamentos",
		Method:      "POST",
		Endpoint:    "/process",
		Status:      "Ativo",
		MatchingGroups: []domain.MatchingRuleGroup{
			{
				ID:              "grp_match_blocked",
				Name:            "Filtro de Fraude e Documento Bloqueado",
				LogicalOperator: "AND",
				Conditions: []domain.MatchingCondition{
					{
						ID:            "cond_blocked",
						Source:        "BODY_JSONPATH",
						Field:         "document.type",
						Operator:      "EQUALS",
						ExpectedValue: "BLOCKED",
						Weight:        50,
						Required:      true,
					},
				},
			},
		},
		Response: domain.StudioMockResponse{
			Status:   422,
			BodyType: "JSON",
			Headers: []domain.HeaderKeyValue{
				{Key: "Content-Type", Value: "application/json"},
			},
			Body: `{"status":"RECUSADO_RISCO","service":"pagamentos.empresa.interno","nature":"MOCKED_MATCH_BLOCKED","mockId":"mck_dinamico_recusado_risco","error":"Transação bloqueada por regra antifraude","score":50,"timestamp":"` + nowStr + `"}`,
		},
		Priority:  20,
		Tags:      []string{"matching", "antifraude", "422"},
		CreatedAt: nowStr,
		UpdatedAt: nowStr,
		CreatedBy: "Adilson Cruz",
	}
	if _, err := store.CreateMock(ctx, mck5Blocked); err != nil {
		log.Fatalf("Erro ao criar mock %s: %v", mck5Blocked.ID, err)
	}
	fmt.Printf("  + Mock criado: %s (document.type=BLOCKED)\n", mck5Blocked.Name)

	// Mock D: Fallback Geral
	mck5Fallback := domain.StudioMock{
		ID:          "mck_dinamico_fallback",
		Name:        "Fallback Padrão de Pagamentos",
		Description: "Mock padrão executado quando nenhuma das regras específicas de document.type é atendida",
		ProjectId:   "proj_demo",
		ScenarioId:  "cenario_matching_dinamico",
		OriginApiId: "",
		TargetApiId: "api_pagamentos",
		Method:      "POST",
		Endpoint:    "/process",
		Status:      "Ativo",
		Response: domain.StudioMockResponse{
			Status:   200,
			BodyType: "JSON",
			Headers: []domain.HeaderKeyValue{
				{Key: "Content-Type", Value: "application/json"},
			},
			Body: `{"status":"APROVADO_PADRAO","service":"pagamentos.empresa.interno","nature":"MOCKED_FALLBACK_DEFAULT","mockId":"mck_dinamico_fallback","mensagem":"Nenhuma regra de documento bateu; fallback padrão assumiu o mock.","score":0,"timestamp":"` + nowStr + `"}`,
		},
		Priority:  1,
		Tags:      []string{"matching", "fallback", "default"},
		CreatedAt: nowStr,
		UpdatedAt: nowStr,
		CreatedBy: "Adilson Cruz",
	}
	if _, err := store.CreateMock(ctx, mck5Fallback); err != nil {
		log.Fatalf("Erro ao criar mock %s: %v", mck5Fallback.ID, err)
	}
	fmt.Printf("  + Mock criado: %s (Fallback Geral)\n", mck5Fallback.Name)

	fmt.Println("\n[SUCESSO] Base DynamoDB limpa e populada com os DNS e rotas internas oficiais.")
}
