# Moesif Integration Setup Guide

This guide explains how to integrate Moesif API analytics and monetization with the MCP OneSearch API server.

## Overview

Moesif provides:
- Usage tracking and analytics
- API monetization and billing
- User behavior insights
- Company-level aggregation
- Custom metadata capture

## Prerequisites

1. Moesif account (sign up at https://www.moesif.com/)
2. Server running in HTTP mode (not stdio)
3. Valid API keys for client authentication

## Setup Steps

### 1. Create Moesif Application

1. Log into Moesif dashboard
2. Click "Create New Application"
3. Name your application (e.g., "MCP OneSearch API")
4. Copy the Application ID

### 2. Configure Environment Variables

Add to your environment or configuration:

```bash
# Required: Moesif Application ID
MOESIF_APPLICATION_ID=your-moesif-application-id-here

# Optional: Enable debug logging
MOESIF_DEBUG=false

# Required: Define valid API user/key pairs (JSON array)
MCP_API_KEYS='[{"apiuser":"client1","apikey":"uuid-1"},{"apiuser":"client2","apikey":"uuid-2"}]'
```

### 3. Generate Client API Keys

Generate secure API user/key pairs for your clients:

```bash
# Example: Generate UUIDs for API keys
uuidgen  # Generates: 85FE9B38-B38E-4B1D-AE9E-2409F076F6B0
uuidgen  # Generates: EAEC5937-AF03-4678-B76A-1A0932846F91
```

Add these to `MCP_API_KEYS` as JSON array:
```bash
export MCP_API_KEYS='[
  {"apiuser":"client1","apikey":"85FE9B38-B38E-4B1D-AE9E-2409F076F6B0"},
  {"apiuser":"client2","apikey":"EAEC5937-AF03-4678-B76A-1A0932846F91"}
]'
```

### 4. Start Server in HTTP Mode

```bash
npm run build
node dist/server-claude.js
# DO NOT use --stdio flag
```

### 5. Test Authentication

**Valid API user/key pair (should succeed):**
```bash
curl -X POST http://localhost:1337/mcp \
  -H "Content-Type: application/json" \
  -H "apiuser: client1" \
  -H "apikey: 85FE9B38-B38E-4B1D-AE9E-2409F076F6B0" \
  -d '{
    "jsonrpc": "2.0",
    "method": "tools/call",
    "params": {
      "name": "simple_query",
      "arguments": {
        "context": "All",
        "query": "diabetes"
      }
    },
    "id": 1
  }'
```

**Invalid API credentials (should return 401):**
```bash
curl -X POST http://localhost:1337/mcp \
  -H "Content-Type: application/json" \
  -H "apiuser: client1" \
  -H "apikey: wrong-key" \
  -d '{"jsonrpc": "2.0", "method": "tools/list", "id": 1}'
```

**Missing API credentials (should return 401):**
```bash
curl -X POST http://localhost:1337/mcp \
  -H "Content-Type: application/json" \
  -d '{"jsonrpc": "2.0", "method": "tools/list", "id": 1}'
```

### 6. Verify Moesif Tracking

1. Open Moesif dashboard
2. Navigate to Live Event Log
3. Make a test request (see above)
4. Confirm event appears in dashboard
5. Check user identification (should show API key)

## Moesif Dashboard

### User Identification

Users are identified by their `apiuser` value. In Moesif dashboard:
- Each apiuser appears as a separate user
- User ID format: apiuser value (e.g., "client1", "counter_metadata")
- Use this for billing and usage tracking per client

### Tracked Metadata

Each request includes:
- `transport`: "StreamableHTTP"
- `service`: "mcp-onesearch-api"
- `mcpMethod`: MCP method name (e.g., "tools/call")
- `toolName`: Tool being called (e.g., "simple_query")

### Filtering Events

Create filters in Moesif:
- By tool name: `metadata.toolName = "simple_query"`
- By MCP method: `metadata.mcpMethod = "tools/call"`
- By user: `user_id = "client1"` or `user_id = "counter_metadata"`

### Setting Up Billing

1. Navigate to Billing Meters in Moesif
2. Create new billing meter
3. Set metric: "Event Count" or "Request Count"
4. Filter by tool name if pricing varies by tool
5. Set price per request
6. Enable billing for specific users

Example billing rules:
- `simple_query`: $0.01 per request
- `fetch_by_doi`: $0.005 per request
- `more_like_this`: $0.02 per request

## Security Considerations

### API Key Management

- Use strong, randomly generated keys (minimum 32 characters)
- Rotate keys periodically
- Don't commit keys to version control
- Use environment variables or secrets manager

### Rate Limiting

Moesif provides rate limiting features:
1. Navigate to Behavioral Emails & Webhooks
2. Create governance rule
3. Set rate limit (e.g., 1000 requests/hour)
4. Configure action (block, throttle, notify)

### Sensitive Data

The integration automatically masks:
- Request headers: `apikey`, `apiuser`, `authorization`
- Response headers: `set-cookie`

## Troubleshooting

### Moesif Not Tracking Events

1. Check `MOESIF_APPLICATION_ID` is set correctly
2. Verify server is running in HTTP mode (not stdio)
3. Enable debug logging: `export MOESIF_DEBUG=true`
4. Check server logs for Moesif errors
5. Ensure Moesif dashboard is showing live data

### Authentication Not Working

1. Verify `MCP_API_KEYS` is set with valid JSON array format
2. Check JSON format: `[{"apiuser":"name","apikey":"uuid"}]`
3. Confirm request includes both `apiuser` and `apikey` headers
4. Verify the apiuser/apikey pair matches a configured pair
5. Check server logs for auth warnings

### Health Check Verification

Check health endpoint:
```bash
curl http://localhost:1337/health
```

Response should include:
```json
{
  "status": "healthy",
  "service": "mcp-onesearch-api-poc",
  "version": "0.1.0",
  "moesif": "enabled",
  "authentication": "enabled"
}
```

## Disabling Features

### Disable Moesif Only
```bash
unset MOESIF_APPLICATION_ID  # Disable Moesif
export MCP_API_KEYS='[{"apiuser":"client1","apikey":"uuid"}]'  # Keep auth enabled
```

### Disable Authentication Only
```bash
export MOESIF_APPLICATION_ID="your-id"  # Keep Moesif
unset MCP_API_KEYS  # Disable auth (not recommended for production)
```

### Disable Both
```bash
unset MOESIF_APPLICATION_ID
unset MCP_API_KEYS
```

## Production Deployment

### Important Limitation

**CRITICAL:** Moesif tracking and authentication do NOT work in stdio mode (`--stdio` flag). These features require HTTP transport. Claude Desktop uses stdio mode and bypasses all HTTP-layer middleware.

### HTTP Deployment (Recommended for Monetization)

**Using PM2:**
```bash
# Install PM2
npm install -g pm2

# Start server
pm2 start dist/server-claude.js \
  --name mcp-onesearch \
  --env PORT=1337 \
  --env MOESIF_APPLICATION_ID=your-id \
  --env MCP_API_KEYS='[{"apiuser":"client1","apikey":"uuid"}]' \
  --env APIHOST=api.example.org \
  --env APIKEY=your-key \
  --env APIUSER=your-user

# Save configuration
pm2 save

# Set to start on boot
pm2 startup
```

**Using Docker:**
```dockerfile
FROM node:18-alpine

WORKDIR /app
COPY package*.json ./
RUN npm ci --production
COPY dist/ ./dist/

ENV PORT=1337
ENV MOESIF_APPLICATION_ID=""
ENV MCP_API_KEYS=""

EXPOSE 1337
CMD ["node", "dist/server-claude.js"]
```

```bash
docker build -t mcp-onesearch-api .

docker run -d \
  -p 1337:1337 \
  -e MOESIF_APPLICATION_ID=your-id \
  -e MCP_API_KEYS='[{"apiuser":"client1","apikey":"uuid"}]' \
  -e APIHOST=api.example.org \
  -e APIKEY=your-key \
  -e APIUSER=your-user \
  mcp-onesearch-api
```

### Claude Desktop (NOT Recommended for Monetization)

Claude Desktop uses stdio mode which bypasses HTTP layer:
```json
{
  "mcpServers": {
    "mcp-onesearch-api-poc": {
      "command": "node",
      "args": ["/path/to/dist/server-claude.js", "--stdio"],
      "env": {
        "APIHOST": "api.example.org",
        "APIKEY": "...",
        "APIUSER": "..."
      }
    }
  }
}
```
**Note:** Moesif and auth are disabled in this mode.

## Further Resources

- Moesif Documentation: https://www.moesif.com/docs/
- Moesif Node.js SDK: https://github.com/Moesif/moesif-nodejs
- API Monetization Guide: https://www.moesif.com/docs/api-monetization/

## Support

For issues with this integration:
- Check server logs: `logs/` directory (if file logging enabled)
- Check Moesif dashboard for error events
- Review this guide's Troubleshooting section
- Contact NEJM Group support with server logs
