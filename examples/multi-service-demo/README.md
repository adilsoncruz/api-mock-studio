# Exemplo Multi-Service: Intercepção de Cenários Ponta a Ponta

Este diretório contém um ambiente completo em **Docker Compose** simulando uma arquitetura de microsserviços encadeados integrados ao **API Mock Studio**:

```
[Cliente / cURL] 
       │ (Porta 4001)
       ▼
┌────────────────── api1 (Container) ───────────────────┐
│ mock-proxy wrap (:8080 ingress, :8085 egress)         │
│  └── app1 (:8081) ────┬─────────────────────────────┐ │
└───────────────────────┼─────────────────────────────┼─┘
                        ▼ (Porta 4002)                ▼ (Porta 4003)
┌────────────────── api2 (Container) ┐   ┌─────── api3 (Container) ──────┐
│ mock-proxy wrap (:8080 ingress)     │   │ mock-proxy wrap (:8080)        │
│  └── app2 (:8081) ────┐             │   │  └── app3 (:8081) [Terminal]  │
└───────────────────────┼─────────────┘   └────────────────────────────────┘
                        ▼
                (chama api3:8080)
```

---

## 1. Componentes do Compose

| Serviço | Porta Host | Função |
| :--- | :--- | :--- |
| **mongodb** | `27017` | Banco de dados NoSQL do Studio |
| **studio-api** | `3001` | Control Plane (REST API + Web UI React) |
| **api1** | `4001` | Inicia o fluxo: chama `api2` e `api3` via rede interna |
| **api2** | `4002` | Intermediário: recebe de `api1` e chama `api3` |
| **api3** | `4003` | Serviço terminal de backend |

Cada serviço (`api1`, `api2`, `api3`) roda com o **`mock-proxy wrap`** configurado no entrypoint do container, interceptando tráfego de entrada e de saída de forma transparente sem que o código da aplicação precise de SDKs proprietários.

---

## 2. Como Subir o Ambiente

Na raiz do projeto ou neste diretório, execute:

```bash
docker compose -f examples/multi-service-demo/docker-compose.yml up -d
```

Aguarde alguns segundos até que todos os containers estejam saudáveis.

---

## 3. Como Testar

Execute o script automatizado de teste:

```bash
./examples/multi-service-demo/test-demo.sh
```

### O que o teste faz:

1. **Chamada Real (Passthrough)**:
   ```bash
   curl -X POST http://localhost:4001/api1/process
   ```
   - Todas as chamadas navegam de verdade: `api1` -> `api2` -> `api3`.
   - O campo `isMocked` retorna `false`.

2. **Criação do Cenário no Studio**:
   - Cria o cenário `cenario_falha_api3` e cadastra um mock de erro 500 para `POST /api3/process`.

3. **Chamada com Cenário**:
   ```bash
   curl -X POST http://localhost:4001/api1/process \
     -H "X-Scenario-Id: cenario_falha_api3" \
     -H "X-Trace-Id: trace-demo-12345"
   ```
   - `api1` chama `api2` normalmente (real).
   - Quando `api2` tenta chamar `api3`, o `mock-proxy` local intercepta a chamada de saída e devolve o erro 500 mockado instantaneamente, **sem que a requisição chegue ao container da API 3**.
   - O campo `isMocked` retorna `true` com o ID do mock resolvido.

---

## 4. Visualização no Studio Web UI

Abra o navegador em:
**[http://localhost:3001](http://localhost:3001)**

Lá você poderá:
- Visualizar e gerenciar o cenário `cenario_falha_api3` e seus mocks.
- Acompanhar a telemetria ponta a ponta e histórico de execuções geradas pelos proxies.
