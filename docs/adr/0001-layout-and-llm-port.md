# ADR 0001: Feature folders, and an LLM port so any model provider can be plugged in

Status: accepted · 2026-12-06

## Context

Three callers share the same business functions: the REST API, the agent loop and the MCP server. A separate executor worker runs approved actions. The model provider must be swappable (Anthropic today, OpenAI or another tomorrow) without touching the agent loop, the tools or the business rules.

## Decision 1: folders by feature, layers inside

```
src/
  orders/        routes.ts  service.ts  repo.ts
  sync-events/   service.ts  repo.ts
  actions/       routes.ts  service.ts  repo.ts   state machine + refund rule
  audit/         service.ts
  tools/         the 6 tools, each defined once (name, description, zod schema, handler)
  llm/           the LLM port and one adapter per provider (see Decision 2)
  agent/         loop.ts (talks only to llm/ and tools/), routes.ts (POST /agent/ask)
  mcp/           server.ts registers the same tools from tools/
  worker/        executor.ts, a separate process
  clients/       fake payment and marketplace clients behind an interface
  lib/           db.ts, logger.ts (stderr), config.ts
  app.ts  server.ts
```

Rules:

- Dependencies point inward: routes, agent, mcp and worker call services; services call repos. Nothing imports a route.
- A feature is used by others only through its `service.ts` and its `schemas/*.schema.ts`.
- `routes.ts` is the HTTP edge: it parses params and query with the feature's schemas. `service.ts` takes typed values and throws plain domain errors; `repo.ts` is SQL only. Neither imports `express`, `zod` or HTTP status codes. `src/app.ts` is the one place an error becomes an HTTP answer. zod is imported only in `schemas/*.schema.ts` files (lint rule `no-restricted-imports`, dependency rule `service-repo-no-http`).
- Safety lives in `actions/service.ts` and the database's status check, never in a prompt. MCP clients may skip a human, so the server must not rely on one.

Sources: Fowler, Service Layer (martinfowler.com/eaaCatalog/serviceLayer.html); Node.js Best Practices 1.1 and 1.2 (github.com/goldbergyoni/nodebestpractices).

## Decision 2: the LLM is a port; providers are adapters

Only `src/llm/<provider>.ts` may import a provider SDK (`@anthropic-ai/sdk`, `openai`, …). Everything else uses these types:

```ts
// src/llm/types.ts
export type ToolSpec = {
  name: string;
  description: string;
  inputSchema: Record<string, unknown>; // JSON Schema, generated from the tool's zod schema
};

export type ToolCall = { id: string; name: string; input: unknown };

export type ToolResult = { callId: string; content: string; isError?: boolean };

export type ChatMessage =
  | { role: 'user'; text: string }
  | {
      role: 'assistant';
      text: string;
      toolCalls: ToolCall[];
      providerData?: unknown;
    }
  | { role: 'tool'; results: ToolResult[] };

export type ChatResponse = {
  message: Extract<ChatMessage, { role: 'assistant' }>;
  stop: 'done' | 'tool_calls' | 'max_tokens' | 'refused';
  usage: { inputTokens: number; outputTokens: number };
};

export interface LlmClient {
  readonly provider: string;
  readonly model: string;
  chat(req: {
    system: string;
    messages: ChatMessage[];
    tools: ToolSpec[];
  }): Promise<ChatResponse>;
}
```

```ts
// src/llm/index.ts
export function createLlmClient(cfg: {
  provider: string;
  model: string;
}): LlmClient {
  switch (cfg.provider) {
    case 'anthropic':
      return new AnthropicClient(cfg.model);
    case 'openai':
      return new OpenAiClient(cfg.model);
    default:
      throw new Error(`Unknown LLM_PROVIDER: ${cfg.provider}`);
  }
}
```

Chosen by environment: `LLM_PROVIDER` and `LLM_MODEL`. The app creates one client at startup and passes it to the agent loop (dependency injection by constructor argument, no container).

What each adapter does:

- Converts `ToolSpec[]` and `ChatMessage[]` to the provider's request format, and the response back.
- Maps the provider's stop reason to `stop` (e.g. Anthropic `tool_use` / OpenAI `tool_calls` → `'tool_calls'`; a refusal → `'refused'`).
- Keeps the provider's own assistant content in `providerData` and sends it back unchanged on the next request. Some providers require this (Anthropic thinking blocks must be passed back as they were), and the loop must not need to know.
- Owns provider-specific settings (model id, max tokens, effort, retries, fallbacks).

Two adapters are planned: `anthropic.ts` first (M2), `openai.ts` to prove the port works. A third, `fake.ts`, returns scripted responses for tests, so agent-loop tests and CI run without API keys or cost.

## Alternatives considered

- **Call one provider's SDK directly from the loop.** Least code, but switching provider means rewriting the loop and its tests. Rejected: the requirement is to swap freely.
- **A multi-provider library (for example the Vercel AI SDK).** Removes the adapter code. Not chosen because writing the loop and the two adapters is part of what this project demonstrates (tool calling, human approval), and Anthropic's "Building effective agents" advises starting with the raw APIs. Revisit if a third provider is needed.

## Consequences

- The agent loop, tools, MCP server and eval set never change when the provider changes. Switching is two environment variables plus, the first time, one adapter file.
- The eval set (M5) can compare providers on the same 20 cases: a good README result.
- Cost: one small types file and one adapter per provider, and the neutral types support only what the loop needs (text, tool calls, tool results). Add a field only when the loop needs it.
