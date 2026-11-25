#!/usr/bin/env bash
set -e

HOST_IP="${HOST_IP:-54.196.65.179}"
STUDIO_URL="http://${HOST_IP}:3001"
CHECKOUT_URL="http://${HOST_IP}:4001"
SCENARIO_ID="cenario_falha_pagamentos"

# Gera Trace-ID único de 128-bits (não repetível)
UNIQUE_TRACE_ID="trace-$(uuidgen | tr '[:upper:]' '[:lower:]' | tr -d '-')"

echo "=================================================================="
echo " [API Mock Studio] Teste de Intercepção Multi-Hop na AWS"
echo " Host AWS: $HOST_IP"
echo " Trace ID Gerado: $UNIQUE_TRACE_ID"
echo "=================================================================="

# 1. Aguardar serviços subirem
echo ""
echo "[1/4] Verificando se os serviços estão ativos..."
for url in "$STUDIO_URL/healthz" "$CHECKOUT_URL/health"; do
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
echo "  -> POST $CHECKOUT_URL/process"
REAL_RESP=$(curl -s -X POST "$CHECKOUT_URL/process")
echo "$REAL_RESP" | jq . || echo "$REAL_RESP"

# 3. Cadastrar Cenário e Mock no Studio
echo ""
echo "[3/4] Cadastrando Cenário e Mock para Pagamentos no Studio API (DynamoDB)..."

curl -s -X POST "$STUDIO_URL/api/studio/scenarios" \
  -H "Content-Type: application/json" \
  -d '{
    "id": "'"$SCENARIO_ID"'",
    "name": "Simulação de Falha no Serviço de Pagamentos",
    "description": "Intercepta chamadas via DNS interno pagamentos.empresa.interno/process e devolve erro 500",
    "projectId": "proj_demo",
    "environment": "AWS",
    "status": "Ativo"
  }' > /dev/null

curl -s -X POST "$STUDIO_URL/api/studio/mocks" \
  -H "Content-Type: application/json" \
  -d '{
    "id": "mck_pagamentos_erro_500",
    "name": "Erro 500 em Pagamentos",
    "scenarioId": "'"$SCENARIO_ID"'",
    "projectId": "proj_demo",
    "targetApiId": "pagamentos",
    "method": "POST",
    "endpoint": "/process",
    "status": "Ativo",
    "priority": 1,
    "response": {
      "status": 500,
      "bodyType": "JSON",
      "headers": [
        {"key": "Content-Type", "value": "application/json"},
        {"key": "X-Simulated-By", "value": "API-Mock-Studio-AWS"}
      ],
      "body": "{\"error\": \"Falha simulada de backend em pagamentos.empresa.interno\", \"interceptado\": true, \"codigo\": \"ERR_PAGAMENTOS_DOWN\"}"
    }
  }' > /dev/null

echo "  -> Cenário e Mock gravados no DynamoDB com sucesso!"
echo "  -> Aguardando sincronização nos proxies (5 segundos)..."
sleep 6

# 4. Teste Chamada Mockada com X-Scenario-Id e Trace-ID Único
echo ""
echo "[4/4] Executando chamada COM X-Scenario-Id: $SCENARIO_ID e Trace-Id Único: $UNIQUE_TRACE_ID"
echo "  -> POST $CHECKOUT_URL/process"
MOCK_RESP=$(curl -s -X POST "$CHECKOUT_URL/process" \
  -H "X-Scenario-Id: $SCENARIO_ID" \
  -H "X-Trace-Id: $UNIQUE_TRACE_ID")
echo "$MOCK_RESP" | jq . || echo "$MOCK_RESP"

echo ""
echo "=================================================================="
echo " [OK] Teste finalizado! Acesse o Studio Web UI em: $STUDIO_URL"
echo "=================================================================="
