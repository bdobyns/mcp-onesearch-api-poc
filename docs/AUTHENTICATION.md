# API Authentication Guide

## Overview

The MCP OneSearch API server uses **apiuser/apikey pair authentication** to secure API access and enable Moesif tracking for monetization.

## Authentication Model

Clients must provide BOTH headers in every request:
- `apiuser`: The API username
- `apikey`: The corresponding API key (UUID format)

These credentials are validated as matching pairs against the configured list.

## Configuration

### AWS Secret Format

Your API credentials are stored as a JSON array in AWS Secrets Manager:

```json
[
    { "apiuser": "counter_metadata", "apikey":"85FE9B38-B38E-4B1D-AE9E-2409F076F6B0" },
    { "apiuser": "onepub_site_map", "apikey":"EAEC5937-AF03-4678-B76A-1A0932846F91" },
    { "apiuser": "mulesoft_api", "apikey":"1883A80C-CD80-42F4-B6B7-D9312F578E7D" },
    { "apiuser": "onesearch_tests_run", "apikey": "ZB030CF6-83C8-4F9C-AB69-D158B39C1983" },
    { "apiuser": "barry", "apikey": "2DFF8ED6-BE42-48FD-9167-51D4BA016D59" }
]

Set this entire JSON array as the `MCP_API_KEYS` environment variable:

```bash
export MCP_API_KEYS='[{"apiuser":"counter_metadata","apikey":"85FE9B38-B38E-4B1D-AE9E-2409F076F6B0"},{"apiuser":"onepub_site_map","apikey":"EAEC5937-AF03-4678-B76A-1A0932846F91"},{"apiuser":"mulesoft_api","apikey":"1883A80C-CD80-42F4-B6B7-D9312F578E7D"},{"apiuser":"onesearch_tests_run","apikey":"ZB030CF6-83C8-4F9C-AB69-D158B39C1983"},{"apiuser":"barry","apikey":"2DFF8ED6-BE42-48FD-9167-51D4BA016D59"}]'
```

Perfect! All tests are passing. Let me create a quick summary document showing how to use the updated authentication:

## Summary of Changes

I've successfully updated the Moesif integration to support **apiuser/apikey pair authentication** as you requested. Here's what changed:

### ✅ Authentication Changes

**Previous model**: Single `apikey` header
**New model**: `apiuser` + `apikey` pair validation

### Updated Files

1. **[src/config/env.ts](src/config/env.ts:26-39)**
   - Changed `MCP_API_KEYS` to accept JSON array of `{apiuser, apikey}` pairs
   - Example: `'[{"apiuser":"barry","apikey":"2DFF8ED6-BE42-48FD-9167-51D4BA016D59"}]'`

2. **[src/middleware/auth.ts](src/middleware/auth.ts:22-58)**
   - Now validates both `apiuser` and `apikey` headers
   - Checks that both headers are present
   - Validates that the apiuser/apikey pair matches configured credentials
   - Returns `apiUser` in AuthResult for user tracking

3. **[src/middleware/moesif.ts](src/middleware/moesif.ts:14-17,117-143)**
   - Updated to identify users by `apiUser` instead of `apiKey`
   - Updated function signature to accept `apiUser` parameter

4. **[src/server-claude.ts](src/server-claude.ts:70,95-102,131)**
   - Updated CORS headers to include `apiuser`
   - Changed to track `apiUser` instead of `apiKey`
   - Passes `apiUser` to Moesif for user identification

5. **Tests updated** - All 15 auth tests passing with new user/key pair model

## Updated Authentication Flow

**Before (simple API keys):**
```bash
curl -H "apikey: some-key" ...
```

**Now (API user/key pairs):**
```bash
curl -X POST http://localhost:1337/mcp \
  -H "Content-Type: application/json" \
  -H "apiuser: counter_metadata" \
  -H "apikey: 85FE9B38-B38E-4B1D-AE9E-2409F076F6B0" \
  -d '{"jsonrpc": "2.0", "method": "tools/list", "id": 1}'
```

## Configuration Example

Set your AWS secret JSON directly as the `MCP_API_KEYS` environment variable:

```bash
export MCP_API_KEYS='[
  { "apiuser": "counter_metadata", "apikey":"85FE9B38-B38E-4B1D-AE9E-2409F076F6B0" },
  { "apiuser": "onepub_site_map", "apikey":"EAEC5937-AF03-4678-B76A-1A0932846F91" },
  { "apiuser": "mulesoft_api", "apikey":"1883A80C-CD80-42F4-B6B7-D9312F578E7D" },
  { "apiuser": "onesearch_tests_run", "apikey": "ZB030CF6-83C8-4F9C-AB69-D158B39C1983" },
  { "apiuser": "barry", "apikey": "2DFF8ED6-BE42-48FD-9167-51D4BA016D59" }
]'
```

Or in your AWS Secrets Manager, store the same JSON structure and load it into the `MCP_API_KEYS` environment variable.

Now your authentication will work with the apiuser/apikey pair model! Clients will need to send both headers:
```bash
curl -X POST http://localhost:1337/mcp \
  -H "Content-Type: application/json" \
  -H "apiuser: counter_metadata" \
  -H "apikey: 85FE9B38-B38E-4B1D-AE9E-2409F076F6B0" \
  -d '{"jsonrpc": "2.0", "method": "tools/list", "id": 1}'
```

Moesif will track users by their `apiuser` value (e.g., "counter_metadata", "barry", etc.).