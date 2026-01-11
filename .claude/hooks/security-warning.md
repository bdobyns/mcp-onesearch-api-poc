---
name: security-warning
description: Warns when editing files that may contain sensitive data or credentials
hooks:
  - event: PostToolUse
    tools:
      - Write
      - Edit
    pattern: "**/.env*|**/credentials*|**/secrets*|**/*.pem|**/*.key|**/*secret*|**/*password*|**/*token*|claude_desktop_config.json|**/config.json"
---

# Security Warning

You are editing a file that may contain sensitive data.

## Security Checklist

Before proceeding, verify:

### Credentials & Secrets
- [ ] No hardcoded API keys, tokens, or passwords
- [ ] Using environment variables for sensitive data
- [ ] Placeholder values use obvious fake data (e.g., `YOUR_API_KEY_HERE`)

### File Protection
- [ ] File is listed in `.gitignore` (if it contains real secrets)
- [ ] Not logging sensitive values to console/files
- [ ] Environment variables documented in CLAUDE.md

### Best Practices
- [ ] Different credentials per environment (dev/staging/prod)
- [ ] API credentials secured in Claude Desktop config or environment

## Never Commit

These should NEVER be committed to version control:
- API keys (`APIKEY` values)
- API credentials (`APIUSER`, `APIKEY`)
- Private keys (`.pem`, `.key`)
- OAuth client secrets
- Real environment variable values in `.env` files

## Safe Patterns for This Project

**Environment Configuration (TypeScript):**
```typescript
// BAD - Hardcoded in src/config/env.ts
export const config = {
  api: {
    key: "sk-1234567890abcdef",  // NEVER DO THIS
  }
};

// GOOD - Load from environment
export const config = {
  api: {
    key: env.APIKEY,  // Loaded from process.env
  }
};
```

**Claude Desktop Configuration:**
```json
// claude_desktop_config.json
{
  "mcpServers": {
    "mcp-onesearch-api-poc": {
      "env": {
        "APIHOST": "onesearch-api.nejmgroup-dev.org",
        "APIKEY": "your-real-key-here",  // OK here, NOT in git
        "APIUSER": "your-username-here"
      }
    }
  }
}
```

Note: `claude_desktop_config.json` should NOT be committed if it contains real credentials.

## This Project's Environment Variables

Required secrets for this MCP server:
- `APIHOST` - OneSearch API hostname
- `APIKEY` - API authentication key
- `APIUSER` - API username

These must be set in:
- Claude Desktop config (`claude_desktop_config.json`)
- Shell environment (for HTTP mode testing)
- Never in source code files

## If You Must Store Secrets Locally

1. Use `.env.example` with placeholder values (commit this)
2. Use `.env` with real values (ensure `.gitignore` includes `.env`)
3. Document required environment variables in `.claude/CLAUDE.md`

## Current File Context

If editing `claude_desktop_config.json`:
- This file is in `.gitignore` (untracked file)
- Safe to add real credentials for local development
- Never commit this file if it contains real API keys
