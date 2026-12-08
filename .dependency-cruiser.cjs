/* Architecture boundaries, see docs/adr/0001-layout-and-llm-port.md
 *
 * DOORS:   src/app.ts, src/server.ts, src/agent/, src/mcp/, src/worker/
 * TOOLS:   src/tools/
 * KITCHEN: src/orders/, src/sync-events/, src/actions/, src/audit/
 * BASICS:  src/lib/, src/llm/, src/clients/
 */
const ADR = '(see docs/adr/0001-layout-and-llm-port.md)';

const FEATURES = 'orders|sync-events|actions|audit';
const DOORS_FILES = '^src/(app|server)\\.ts$';
// A feature's schemas are a public contract like its service: they are plain
// zod objects and derived types, importable by callers that parse input.
const FEATURE_PUBLIC = '(service\\.ts|schemas/[^/]+\\.schema\\.ts)$';
const DOORS_DIRS = '^src/(agent|mcp|worker)/';

/** @type {import('dependency-cruiser').IConfiguration} */
module.exports = {
  forbidden: [
    {
      name: 'no-circular',
      severity: 'error',
      comment: `No circular dependencies. ${ADR}`,
      from: {},
      to: { circular: true },
    },
    {
      name: 'not-to-unresolvable',
      severity: 'error',
      comment: `Every import must resolve. ${ADR}`,
      from: {},
      to: { couldNotResolve: true },
    },
    {
      name: 'kitchen-not-to-doors-or-tools',
      severity: 'error',
      comment: `Features (orders, sync-events, actions, audit) must not import doors (app, server, agent, mcp, worker) or tools. ${ADR}`,
      from: { path: `^src/(${FEATURES})/` },
      to: {
        path: [DOORS_FILES, '^src/(agent|mcp|worker|tools)/'],
      },
    },
    {
      name: 'basics-not-up',
      severity: 'error',
      comment: `Basics (lib, llm, clients) must not import doors, tools or features. ${ADR}`,
      from: { path: '^src/(lib|llm|clients)/' },
      to: {
        path: [DOORS_FILES, `^src/(agent|mcp|worker|tools|${FEATURES})/`],
      },
    },
    {
      name: 'tools-not-to-doors',
      severity: 'error',
      comment: `Tools must not import doors. ${ADR}`,
      from: { path: '^src/tools/' },
      to: { path: [DOORS_FILES, DOORS_DIRS] },
    },
    {
      name: 'only-service-is-public',
      severity: 'error',
      comment: `A feature may import another feature only through its service.ts or schemas/*.schema.ts. ${ADR}`,
      from: { path: '^src/([^/]+)/', pathNot: `^src/(?!(${FEATURES})/)` },
      to: {
        path: `^src/(${FEATURES})/(?!${FEATURE_PUBLIC})`,
        pathNot: '^src/$1/',
      },
    },
    {
      name: 'only-service-is-public-outside-features',
      severity: 'error',
      comment: `Doors and tools reach a feature only through its service.ts or schemas/*.schema.ts; a feature's routes.ts is imported only by src/app.ts. ${ADR}`,
      from: {
        path: '^src/',
        pathNot: [`^src/(${FEATURES})/`, '^src/app\\.ts$'],
      },
      to: { path: `^src/(${FEATURES})/(?!${FEATURE_PUBLIC})` },
    },
    {
      name: 'service-repo-no-http',
      severity: 'error',
      comment: `service.ts and repo.ts hold business rules and SQL only: no express, no zod, no HTTP status codes and no schemas from src/lib/schemas/. Parsing happens at the HTTP edge (routes.ts) and the error handler in src/app.ts is the one HTTP mapping. ${ADR}`,
      from: { path: '^src/[^/]+/(service|repo)\\.ts$' },
      to: {
        path: [
          '(^|node_modules/)(@types/)?(express|zod)(/|$)',
          '^src/lib/(http-status|schemas/)',
        ],
      },
    },
    {
      name: 'routes-through-service',
      severity: 'error',
      comment: `A feature's routes.ts calls its service.ts, never its repo.ts, so business rules cannot be skipped. ${ADR}`,
      from: { path: `^src/(${FEATURES})/routes\\.ts$` },
      to: { path: `^src/(${FEATURES})/repo\\.ts$` },
    },
    {
      name: 'only-app-imports-feature-routes',
      severity: 'error',
      comment: `src/app.ts may import a feature's routes.ts and service.ts, never repo.ts or other files. ${ADR}`,
      from: { path: '^src/app\\.ts$' },
      to: { path: `^src/(${FEATURES})/(?!(service|routes)\\.ts$)` },
    },
    {
      name: 'no-sql-outside-repos',
      severity: 'error',
      comment: `Only repo.ts files, src/lib/, src/app.ts (/ready), src/server.ts (closePool), script *.repository.ts files and script cli.ts entry points (closePool) may import src/lib/db.ts. ${ADR}`,
      from: {
        pathNot: [
          '^src/[^/]+/repo\\.ts$',
          '^src/lib/',
          '^src/app\\.ts$',
          '^src/server\\.ts$',
          '^scripts/[^/]+/[^/]+\\.repository\\.ts$',
          '^scripts/[^/]+/cli\\.ts$',
        ],
      },
      to: { path: '^src/lib/db\\.ts$' },
    },
    {
      name: 'sdk-only-in-llm',
      severity: 'error',
      comment: `Only src/llm/ may import a provider SDK (@anthropic-ai/sdk, openai). ${ADR}`,
      from: { pathNot: '^src/llm/' },
      to: {
        path: '(^|node_modules/)(@anthropic-ai/sdk|openai)(/|$)',
      },
    },
    {
      name: 'only-worker-executes',
      severity: 'error',
      comment: `Only src/worker/ may import src/clients/ (payment and marketplace). Everyone else can only propose actions; the worker executes approved ones. ${ADR}`,
      from: { pathNot: '^src/(worker|clients)/' },
      to: { path: '^src/clients/' },
    },
    {
      name: 'tools-only-from-ai-doors',
      severity: 'error',
      comment: `Only src/agent/ and src/mcp/ may import src/tools/. ${ADR}`,
      from: { pathNot: '^src/(agent|mcp|tools)/' },
      to: { path: '^src/tools/' },
    },
  ],
  options: {
    doNotFollow: { path: 'node_modules' },
    tsConfig: { fileName: 'tsconfig.json' },
    tsPreCompilationDeps: true,
    enhancedResolveOptions: {
      exportsFields: ['exports'],
      conditionNames: ['import', 'require', 'node', 'default', 'types'],
      mainFields: ['module', 'main', 'types', 'typings'],
      extensions: ['.ts', '.tsx', '.js', '.mjs', '.cjs', '.json'],
    },
    reporterOptions: {
      text: { highlightFocused: true },
    },
  },
};
