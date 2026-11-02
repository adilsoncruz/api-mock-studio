package io.mockplatform.spring.inbound

import io.mockplatform.spring.context.ScenarioContext
import io.mockplatform.spring.context.ScenarioContextHolder
import jakarta.servlet.FilterChain
import jakarta.servlet.http.HttpServletRequest
import jakarta.servlet.http.HttpServletResponse
import org.springframework.web.filter.OncePerRequestFilter
import java.util.concurrent.ConcurrentHashMap

/**
 * Spring Inbound Filter that intercepts incoming HTTP requests, extracts X-Scenario-Id,
 * loads Scenario + Integration bindings from L1 Local Cache (or Mock Platform API),
 * and binds the ScenarioContext to the execution thread.
 */
class ScenarioInboundFilter(
    private val scenarioLoader: (String) -> ScenarioContext?
) : OncePerRequestFilter() {

    private val localScenarioCache = ConcurrentHashMap<String, ScenarioContext>()
    private val cacheTtlMs = 30_000L

    override fun doFilterInternal(
        request: HttpServletRequest,
        response: HttpServletResponse,
        filterChain: FilterChain
    ) {
        val scenarioId = request.getHeader(ScenarioContextHolder.SCENARIO_HEADER)?.trim()

        try {
            if (!scenarioId.isNullOrEmpty()) {
                val context = resolveScenarioWithCache(scenarioId)
                if (context != null) {
                    ScenarioContextHolder.setContext(context)
                } else {
                    // Fallback minimal context so X-Scenario-Id is still propagated downstream
                    ScenarioContextHolder.setContext(
                        ScenarioContext(scenarioId = scenarioId, version = 1)
                    )
                }
            }
            filterChain.doFilter(request, response)
        } finally {
            ScenarioContextHolder.clear()
        }
    }

    private fun resolveScenarioWithCache(scenarioId: String): ScenarioContext? {
        val now = System.currentTimeMillis()
        val cached = localScenarioCache[scenarioId]
        if (cached != null && (now - cached.loadedAtEpochMs) < cacheTtlMs) {
            return cached
        }
        return runCatching {
            scenarioLoader(scenarioId)?.also { loaded ->
                localScenarioCache[scenarioId] = loaded
            }
        }.getOrNull()
    }
}
