# mcp-onesearch-api-poc

MCP (Model Context Protocol) server providing access to NEJM Group academic research queries via the OneSearch API.

## Quick Reference
- Build: `npm run build`
- Test: `npm test`
- Test with coverage: `npm run test:coverage`
- Run (stdio mode): `npm start`
- Run (HTTP mode): `node dist/server-claude.js`
- Watch mode: `npm run dev`

## Architecture Overview

This is a TypeScript-based MCP server that exposes NEJM Group's OneSearch API through the Model Context Protocol. It supports dual transport modes: stdio (for Claude Desktop) and StreamableHTTP (for MCP Inspector). The server uses Zod for runtime schema validation and includes comprehensive error handling and logging.

## Project Structure

- `src/` - Source TypeScript files
  - `server-claude.ts` - Main MCP server with dual transport support
  - `api/` - API client and response handling
    - `client.ts` - Axios-based API client with authentication
    - `simplequery.ts`, `morelikethis.ts`, `fetchByDoi.ts` - API endpoints
    - `onesearchresponse.ts` - Response type definitions
  - `tools/` - MCP tool definitions
    - `simpleQueryTool.ts`, `moreLikeThisTool.ts`, `fetchByDoiTool.ts` - Tool implementations
    - `types.ts` - Tool type definitions
    - `index.ts` - Tool registry
  - `config/` - Configuration and environment validation
    - `env.ts` - Centralized environment variable validation with Zod
  - `util/` - Utility modules
    - `Logger.ts` - Logging service with file/console support
    - `contextUtils.ts` - Context normalization utilities
  - `resources/` - MCP resources (if any)
  - `templates/` - Template files (if any)
- `tests/` - Test files organized by type
  - `unit/` - Unit tests mirroring src/ structure
  - `integration/` - Integration tests
  - `helpers/` - Test helper utilities
- `dist/` - Compiled JavaScript output (not committed)
- `deprecated/` - Legacy code (not in active use)

## Key Conventions

### File Organization
- Each API endpoint has a corresponding file in `src/api/`
- Each MCP tool has a corresponding file in `src/tools/` ending with `Tool.ts`
- Test files mirror the source structure: `tests/unit/api/client.test.ts` tests `src/api/client.ts`
- Use `.js` extensions in imports (ES modules): `import { config } from './config/env.js'`

### Naming Conventions
- Tool names use snake_case: `simple_query`, `more_like_this`, `fetch_by_doi`
- File names use camelCase: `simpleQueryTool.ts`, `moreLikeThisTool.ts`
- TypeScript interfaces use PascalCase: `ToolDefinition`, `OneSearchResponse`
- Configuration uses dot notation: `config.api.baseUrl`, `config.logging.enableFileLogging`

### Code Style
- Strict TypeScript with all compiler checks enabled
- Zod schemas for runtime validation at boundaries (API inputs, environment vars)
- Comprehensive error handling with descriptive messages
- Logging via centralized Logger utility
- Test coverage thresholds: 85% lines/branches/statements, 75% functions

## Key Patterns

### Tool Definition Pattern

All MCP tools follow this structure:

```typescript
import { z } from "zod";
import { ToolDefinition } from "./types.js";

const MyToolSchema = z.object({
  param: z.string().describe("Parameter description")
});

export const myTool: ToolDefinition = {
  name: "my_tool",
  title: "Tool Title",
  description: "Detailed description for LLM",
  inputSchema: MyToolSchema,
  annotations: {
    readOnlyHint: true,
    destructiveHint: false,
    idempotentHint: true,
    openWorldHint: true
  },
  handler: async (params: any) => {
    try {
      // Implementation
      return {
        content: [{ type: "text", text: result }]
      };
    } catch (error: any) {
      return {
        content: [{ type: "text", text: `Error: ${error.message}` }],
        isError: true
      };
    }
  }
};
```

### Environment Validation Pattern

Environment variables are validated once at startup using Zod:

```typescript
const envSchema = z.object({
  APIHOST: z.string().min(1, 'APIHOST cannot be empty'),
  PORT: z.string().regex(/^\d+$/).transform(Number).default('1337'),
});

const env = validateEnv(); // Throws on failure with detailed error message

export const config = {
  api: { host: env.APIHOST },
  server: { port: env.PORT }
} as const;
```

This ensures fail-fast behavior with clear error messages if configuration is missing.

### Dual Transport Pattern

The server supports two transport modes without code changes:

```typescript
const useStdio = process.argv.includes("--stdio");

if (useStdio) {
  // stdio mode for Claude Desktop
  const transport = new StdioServerTransport();
  await server.connect(transport);
} else {
  // StreamableHTTP mode for MCP Inspector
  const transport = new StreamableHTTPServerTransport();
  await server.connect(transport);
  // ... HTTP server setup
}
```

Run with `--stdio` flag for Claude Desktop, without flag for HTTP mode.

## Important Context

### Required Environment Variables

The server requires these environment variables to function:

- `APIHOST` - OneSearch API hostname (e.g., "onesearch-api.nejmgroup-dev.org")
- `APIKEY` - API authentication key for OneSearch API
- `APIUSER` - API username for OneSearch API

Optional variables:

- `PORT` - HTTP server port (default: 1337)
- `MCP_ENABLE_FILE_LOGGING` - Enable file logging ("true"/"false", default: "false")
- `MCP_LOG_DIRECTORY` - Log file directory (default: "logs")
- `MCP_DEBUG_CONSOLE` - Enable console debug logging ("true"/"false", default: "false")

**Moesif API Analytics (Optional)**

- `MOESIF_APPLICATION_ID` - Moesif application ID for API tracking and monetization
- `MOESIF_DEBUG` - Enable Moesif debug logging ("true"/"false", default: "false")

**API Key Authentication (Optional)**

- `MCP_API_KEYS` - JSON array of apiuser/apikey pairs for client authentication
  - Example: `'[{"apiuser":"client1","apikey":"uuid-1"},{"apiuser":"client2","apikey":"uuid-2"}]'`
  - Each pair validates both apiuser and apikey headers together
  - If not set or empty, authentication is disabled
  - Only applies to HTTP mode; stdio mode bypasses authentication

**IMPORTANT:** Moesif tracking and API key authentication ONLY work in HTTP mode.
When running with `--stdio` flag (Claude Desktop), these features are unavailable
because stdio mode doesn't use HTTP transport.

Set these in `claude_desktop_config.json` for Claude Desktop or as environment variables for HTTP mode.

### Journal Context Values

The `simple_query` tool accepts these context values:
- "New England Journal of Medicine"
- "NEJM Catalyst"
- "NEJM Evidence"
- "NEJM AI"
- "NEJM Journal Watch"
- "NEJM Clinician"
- "All" (queries all journals)

These are normalized by `contextUtils.ts` to match API expectations.

### API Monetization with Moesif

This server supports API monetization and analytics through Moesif integration.
Moesif tracks all HTTP API calls, enabling:

- Usage-based billing
- API analytics and insights
- User behavior tracking
- Company-level aggregation
- Custom metadata capture

**User Identification:** Moesif identifies users by their `apiuser` value passed in the `apiuser` header.
Each apiuser is tracked as a separate user for billing and analytics purposes.

**Tracked Metadata:**
- MCP method name (e.g., "tools/call")
- Tool name (e.g., "simple_query", "fetch_by_doi")
- Request/response bodies (for debugging)
- HTTP method, URL, headers
- Response status and timing

**Excluded from Tracking:**
- OPTIONS requests (CORS preflight)
- Health check endpoint (`/health`)

**Authentication Flow:**
1. Client sends request with `apiuser` and `apikey` headers
2. Server validates the apiuser/apikey pair against `MCP_API_KEYS` JSON array
3. If valid, request proceeds and is tracked by Moesif
4. If invalid or missing, returns 401 Unauthorized
5. Moesif associates request with apiuser for billing

**Setup:** See [docs/MOESIF_SETUP.md](../docs/MOESIF_SETUP.md) for complete setup guide.

**Stdio Mode Limitation:** Moesif tracking and API key authentication do NOT work in stdio mode
(`--stdio` flag). These features require HTTP transport. When using Claude Desktop,
the server runs in stdio mode and bypasses all HTTP-layer middleware including
authentication and Moesif tracking.

### MCP SDK Type Casting

The MCP SDK's TypeScript types are incomplete. You'll see `(server as any).registerTool()` and `(transport as any).handleRequest()` - these type assertions are intentional to work around SDK limitations.

### Request Body Buffering

For StreamableHTTP POST requests, the body must be buffered and replayed because the SDK consumes the stream. This is why you see the Readable stream reconstruction in `src/server-claude.ts:78-96`.

## Common Tasks

### How to add a new MCP tool

1. Create API function in `src/api/myNewEndpoint.ts`:
```typescript
export async function fetchMyNewData(params: MyParams): Promise<MyResult[]> {
  const response = await apiClient.get('/my-endpoint', { params });
  return response.data;
}
```

2. Create tool definition in `src/tools/myNewTool.ts`:
```typescript
import { z } from "zod";
import { fetchMyNewData } from "../api/myNewEndpoint.js";
import { ToolDefinition } from "./types.js";

const MyNewSchema = z.object({
  param1: z.string().describe("Description"),
});

export const myNewTool: ToolDefinition = {
  name: "my_new_tool",
  title: "My New Tool",
  description: "What it does",
  inputSchema: MyNewSchema,
  annotations: { /* ... */ },
  handler: async (params: any) => {
    const results = await fetchMyNewData(params);
    return {
      content: results.map(item => ({
        type: "text",
        text: JSON.stringify(item, null, 2)
      }))
    };
  }
};
```

3. Register in `src/tools/index.ts`:
```typescript
import { myNewTool } from "./myNewTool.js";

export const tools = [
  simpleQueryTool,
  moreLikeThisTool,
  fetchByDoiTool,
  myNewTool, // Add here
];
```

4. Create unit tests in `tests/unit/api/myNewEndpoint.test.ts` and `tests/unit/tools/myNewTool.test.ts`

5. Run `npm run build` and test

### How to modify the API client configuration

The API client is configured in `src/api/client.ts`. To change base URL, timeout, or add interceptors:

```typescript
export const apiClient = axios.create({
  baseURL: config.api.baseUrl,
  timeout: 30000, // Modify timeout here
  headers: {
    'x-api-key': config.api.key,
    'x-api-user': config.api.user
  }
});

// Add request/response interceptors
apiClient.interceptors.request.use(/* ... */);
```

The base URL is automatically constructed from `APIHOST` environment variable.

### How to add new environment variables

1. Update the schema in `src/config/env.ts`:
```typescript
const envSchema = z.object({
  // Existing vars...
  MY_NEW_VAR: z.string().min(1, 'MY_NEW_VAR cannot be empty'),
});
```

2. Add to config object:
```typescript
export const config = {
  myFeature: {
    newSetting: env.MY_NEW_VAR,
  },
} as const;
```

3. Update the example error message in `validateEnv()` to show the new variable

4. Document in CLAUDE.md (this file) under "Required Environment Variables"

### How to debug transport issues

Enable debug logging:

```bash
export MCP_DEBUG_CONSOLE=true
export MCP_ENABLE_FILE_LOGGING=true
npm run build && node dist/server-claude.js
```

For stdio mode issues, check Claude Desktop logs:
- MacOS: `~/Library/Logs/Claude/mcp*.log`
- Windows: `%APPDATA%\Claude\logs\mcp*.log`

For HTTP mode issues, use MCP Inspector at `http://localhost:1337/mcp` or check the server logs.

### How to enable API monetization

1. Sign up for Moesif and get Application ID from https://www.moesif.com/

2. Update environment variables:
```bash
export MOESIF_APPLICATION_ID="your-moesif-app-id"
export MCP_API_KEYS='[{"apiuser":"client1","apikey":"uuid-1"},{"apiuser":"client2","apikey":"uuid-2"}]'
```

3. Build and run in HTTP mode:
```bash
npm run build
node dist/server-claude.js  # Must run without --stdio
```

4. Test with valid API credentials:
```bash
curl -X POST http://localhost:1337/mcp \
  -H "Content-Type: application/json" \
  -H "apiuser: client1" \
  -H "apikey: uuid-1" \
  -d '{"jsonrpc": "2.0", "method": "tools/list", "id": 1}'
```

5. Test authentication rejection:
```bash
curl -X POST http://localhost:1337/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc": "2.0", "method": "tools/list", "id": 1}'
# Returns 401 Unauthorized
```

6. View analytics in Moesif dashboard:
   - User segments by apiuser (client1, client2, etc.)
   - Usage by tool (simple_query, fetch_by_doi, etc.)
   - Request/response patterns
   - Billing metrics

For complete setup guide, see [docs/MOESIF_SETUP.md](../docs/MOESIF_SETUP.md).

## Testing

- Test command: `npm test` (run all tests)
- Test with coverage: `npm run test:coverage`
- Test in watch mode: `npm run test:watch`
- Test with UI: `npm run test:ui`
- Test location: `tests/` directory
- Framework: Vitest with V8 coverage provider
- Coverage thresholds enforced: 85% lines/branches/statements, 75% functions

### Testing Conventions

- Use `vitest` for all testing
- Use `axios-mock-adapter` for mocking HTTP requests in unit tests
- Test files end with `.test.ts` (not `.spec.ts`)
- Mirror source structure: `src/api/client.ts` → `tests/unit/api/client.test.ts`
- Integration tests in `tests/integration/` test full request/response cycles
- Test helpers in `tests/helpers/` for shared utilities

Example unit test structure:

```typescript
import { describe, it, expect, beforeEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import { apiClient } from '../../../src/api/client';

describe('MyFeature', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(apiClient);
  });

  it('should handle success case', async () => {
    mock.onGet('/endpoint').reply(200, { data: 'result' });
    const result = await myFunction();
    expect(result).toEqual('result');
  });
});
```

## Do Not

- **Do not commit `dist/` directory** - it's generated by `npm run build`
- **Do not commit `.env` files** - environment variables go in Claude Desktop config or shell environment
- **Do not commit API keys or Moesif credentials** - these are sensitive configuration
- **Do not use stdio mode for monetization** - Moesif requires HTTP mode
- **Do not skip environment validation** - always let `config/env.ts` validate on startup
- **Do not use console.log** - use the Logger utility (`logger.info()`, `logger.error()`, etc.)
- **Do not modify the `deprecated/` folder** - it contains legacy code for reference only
- **Do not use different import extensions** - always use `.js` in imports even for TypeScript files (ES modules requirement)
- **Do not create tools that modify data** - OneSearch API is read-only; all tools should have `destructiveHint: false`
- **Do not hardcode API credentials** - always use environment variables through the config object
- **Do not add npm dependencies without updating tests** - ensure new dependencies are properly mocked in tests

## Additional Notes

### OneSearch API Context

This server wraps the NEJM Group OneSearch API, which provides access to medical journal articles across multiple NEJM publications. The API supports:

- Simple keyword queries (`simple_query` tool)
- Finding related articles (`more_like_this` tool)
- Fetching articles by DOI (`fetch_by_doi` tool)

All queries return article metadata including title, authors, abstract, publication date, and DOI.

### Claude Desktop Integration

To use with Claude Desktop, add to `claude_desktop_config.json`:

```json
{
  "mcpServers": {
    "mcp-onesearch-api-poc": {
      "command": "node",
      "args": [
        "/absolute/path/to/mcp-onesearch-api-poc/dist/server-claude.js",
        "--stdio"
      ],
      "env": {
        "APIHOST": "onesearch-api.nejmgroup-dev.org",
        "APIKEY": "your-api-key",
        "APIUSER": "your-api-user"
      }
    }
  }
}
```

### MCP Inspector Testing

To test with MCP Inspector:

1. Run: `npm run build && node dist/server-claude.js` (no `--stdio` flag)
2. Open MCP Inspector: http://localhost:1337/mcp
3. Test tools interactively

### Future Planned Tools

See `ReadMe.md` for roadmap of additional tools planned:
- More Like This tool (partially implemented)
- Advanced search with exact phrase matching
- Logical OR queries
- Browse by Specialty/Topic/ArticleType
- Content fetch tool
