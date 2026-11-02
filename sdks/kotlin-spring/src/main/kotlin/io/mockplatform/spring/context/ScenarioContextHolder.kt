package io.mockplatform.spring.context

/**
 * Holds the request-scoped ScenarioContext.
 * Preserves the active Scenario as the single Source of Truth across outbound calls,
 * overriding any downstream attempt to mutate X-Scenario-Id during the execution chain.
 */
data class ScenarioBinding(
    val integrationId: String,
    val resolutionMode: String, // "EXPLICIT" | "MATCH"
    val mockId: String? = null
)

data class ScenarioContext(
    val scenarioId: String,
    val version: Int,
    val bindings: Map<String, ScenarioBinding> = emptyMap(),
    val loadedAtEpochMs: Long = System.currentTimeMillis()
)

object ScenarioContextHolder {
    const val SCENARIO_HEADER = "X-Scenario-Id"
    private val contextHolder = ThreadLocal<ScenarioContext?>()

    fun setContext(context: ScenarioContext) {
        // Source of Truth rule (§7): If an active context already exists in this request scope,
        // preserve the original scenarioId and version.
        if (contextHolder.get() == null) {
            contextHolder.set(context)
        }
    }

    fun getContext(): ScenarioContext? = contextHolder.get()

    fun clear() {
        contextHolder.remove()
    }
}
