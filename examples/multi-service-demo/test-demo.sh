#!/usr/bin/env bash
set -e

STUDIO_URL="http://localhost:3001"
API1_URL="http://localhost:4001"
API2_URL="http://localhost:4002"
API3_URL="http://localhost:4003"
SCENARIO_ID="cenario_falha_api3"

echo "=================================================================="
echo " [API Mock Studio] Teste de Intercepção Multi-Hop Local"
echo "=================================================================="

# 1. Aguardar serviços subirem
echo ""
echo "[1/4] Verificando se os serviços estão ativos..."
for url in "$STUDIO_URL/healthz" "$API1_URL/health" "$API2_URL/health" "$API3_URL/health"; do
  echo -n "  -> Checando $url ... "
  until curl -s -f "$url" > /dev/null 2>&1; do
    echo -n "."
    sleep 1
  done
  echo " OK!"
done

# 2. Teste Chamada Real (sem cenário)
echo ""
echo "[2/4] Executando chamada REAL (sem X-Scenario-Id):"
echo "  -> POST $API1_URL/api1/process"
REAL_RESP=$(curl -s -X POST "$API1_URL/api1/process")
echo "$REAL_RESP" | jq . || echo "$REAL_RESP"

# 3. Cadastrar Cenário e Mock no Studio
echo ""
echo "[3/4] Cadastrando Cenário e Mock para a API 3 no Studio API..."

curl -s -X POST "$STUDIO_URL/api/studio/scenarios" \
  -H "Content-Type: application/json" \
  -d '{
    "id": "'"$SCENARIO_ID"'",
    "name": "Simulação de Falha na API 3",
    "description": "Intercepta chamadas direcionadas à API 3 e devolve erro 500 controlado",
    "projectId": "proj_demo",
    "environment": "Local",
    "status": "Ativo"
  }' > /dev/null

curl -s -X POST "$STUDIO_URL/api/studio/mocks" \
  -H "Content-Type: application/json" \
  -d '{
    "id": "mck_api3_erro_500",
    "name": "Erro 500 em API 3",
    "scenarioId": "'"$SCENARIO_ID"'",
    "projectId": "proj_demo",
    "targetApiId": "api3",
    "method": "POST",
    "endpoint": "/api3/process",
    "status": "Ativo",
    "priority": 1,
    "response": {
      "status": 500,
      "bodyType": "JSON",
      "headers": [
        {"key": "Content-Type", "value": "application/json"},
        {"key": "X-Simulated-By", "value": "API-Mock-Studio"}
      ],
      "body": "{\"error\": \"Falha simulada de backend na API 3\", \"interceptado\": true, \"codigo\": \"ERR_API3_DOWN\"}"
    }
  }' > /dev/null

echo "  -> Cenário e Mock criados com sucesso!"
echo "  -> Aguardando sincronização de snapshot nos proxies (5 segundos)..."
sleep 6

# 4. Teste Chamada Mockada com X-Scenario-Id
echo ""
echo "[4/4] Executando chamada COM X-Scenario-Id: $SCENARIO_ID"
echo "  -> POST $API1_URL/api1/process com header X-Scenario-Id: $SCENARIO_ID"
MOCK_RESP=$(curl -s -X POST "$API1_URL/api1/process" \
  -H "X-Scenario-Id: $SCENARIO_ID" \
  -H "X-Trace-Id: trace-demo-12345")
echo "$MOCK_RESP" | jq . || echo "$MOCK_RESP"

echo ""
echo "=================================================================="
echo " [OK] Teste finalizado! Acesse o Studio Web UI em: $STUDIO_URL"
echo "=================================================================="
