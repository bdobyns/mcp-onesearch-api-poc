import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import http from "http";
import { readFileSync } from "fs";
import { fileURLToPath } from "url";
import { dirname, join } from "path";
import { config } from "./config/env.js";
import { tools } from "./tools/index.js";
import { logger } from "./util/Logger.js";
import { authMiddleware, shouldSkipAuth } from "./middleware/auth.js";
import { initMoesifMiddleware, trackWithMoesif, createReplayStream } from "./middleware/moesif.js";

// Read package.json for service metadata
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const pkg = JSON.parse(readFileSync(join(__dirname, "../package.json"), "utf-8"));

// Create MCP server instance
const server = new McpServer({
  name: pkg.name,
  version: pkg.version
});

// Register all tools
tools.forEach(tool => {
  (server as any).registerTool(
    tool.name,
    {
      title: tool.title,
      description: tool.description,
      inputSchema: tool.inputSchema,
      annotations: tool.annotations
    },
    tool.handler
  );
});

// Initialize Moesif middleware (only if application ID configured)
const moesifMiddleware = initMoesifMiddleware();

async function main() {
  const useStdio = process.argv.includes("--stdio");
  
  if (useStdio) {
    // stdio mode for Claude Desktop
    if (config.moesif.applicationId) {
      logger.warn('⚠️  Moesif is configured but disabled in stdio mode');
      logger.warn('⚠️  Run without --stdio flag to enable API tracking');
    }
    if (config.auth.enabled) {
      logger.warn('⚠️  API authentication is configured but disabled in stdio mode');
    }
    const transport = new StdioServerTransport();
    await server.connect(transport);
    logger.info("onesearch-api MCP server running on stdio");
    process.stdin.resume();
  } else {
    // StreamableHTTP mode for MCP Inspector
    const port = config.server.port;
    
    // Create the transport once
    const transport = new StreamableHTTPServerTransport();
    await server.connect(transport);
    
    const httpServer = http.createServer(async (req, res) => {
      // Enable CORS
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
      res.setHeader('Access-Control-Allow-Headers', 'Content-Type, apiuser, apikey');

      // Handle OPTIONS (always allow, no auth needed)
      if (req.method === 'OPTIONS') {
        res.writeHead(200);
        res.end();
        return;
      }

      // Handle health check (no auth needed)
      if (req.method === 'GET' && req.url === '/health') {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          status: 'healthy',
          service: pkg.name,
          version: pkg.version,
          timestamp: new Date().toISOString(),
          moesif: moesifMiddleware ? 'enabled' : 'disabled',
          authentication: config.auth.enabled ? 'enabled' : 'disabled'
        }));
        return;
      }

      try {
        // Authentication (skip for OPTIONS and health)
        let apiUser: string | undefined;
        if (!shouldSkipAuth(req)) {
          const authResult = await authMiddleware(req, res);
          if (!authResult.authenticated) {
            // authMiddleware already sent 401 response
            return;
          }
          apiUser = authResult.apiUser;
        }

        // Process request based on method
        if (req.method === 'GET') {
          const fullUrl = `http://${req.headers.host}${req.url}`;
          logger.info(`GET ${fullUrl}`);

          // No body buffering needed for GET
          await (transport as any).handleRequest(req, res);

        } else if (req.method === 'POST') {
          // Buffer the body once for both Moesif and MCP transport
          const chunks: Buffer[] = [];
          req.on('data', (chunk) => chunks.push(chunk));

          await new Promise<void>((resolve) => {
            req.on('end', () => {
              const body = Buffer.concat(chunks).toString();
              logger.info(`POST ${req.url} - Body: ${body}`);
              resolve();
            });
          });

          const bufferedBody = Buffer.concat(chunks);

          // Track with Moesif (non-blocking)
          if (moesifMiddleware) {
            // Fire and forget - don't await
            trackWithMoesif(req, res, bufferedBody, apiUser).catch(err => {
              logger.error(`Moesif tracking error: ${err.message}`);
            });
          }

          // Create replay stream for MCP transport
          const mcpReq = createReplayStream(req, bufferedBody);

          // Pass to MCP transport
          await (transport as any).handleRequest(mcpReq, res);

        } else {
          // Handle other methods
          logger.info(`${req.method} ${req.url}`);
          await (transport as any).handleRequest(req, res);
        }

      } catch (error: any) {
        logger.error('StreamableHTTP error: ' + error);
        if (!res.headersSent) {
          res.writeHead(500, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: error.message }));
        }
      }
    });
    
    // Graceful shutdown
    const shutdown = () => {
      logger.info('Shutting down gracefully...');
      httpServer.close(() => {
        logger.info('HTTP server closed');
        process.exit(0);
      });
      setTimeout(() => {
        logger.error('Forcing shutdown...');
        process.exit(0);
      }, 2000);
    };
    
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
    
    httpServer.listen(port, () => {
      logger.info(`onesearch-api MCP server running on http://localhost:${port}`);
      logger.info(`Transport: StreamableHTTP`);
      logger.info(`For MCP Inspector, connect to: http://localhost:${port}/mcp`);
      logger.info(`Press Ctrl+C to stop\n`);
    });
    
    httpServer.keepAliveTimeout = 60000;
    httpServer.headersTimeout = 65000;
  }
}

main().catch((error) => {
  logger.error("Fatal server error: " + error);
  process.exit(1);
});
