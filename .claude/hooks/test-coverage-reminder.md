---
name: test-coverage-reminder
description: Reminds to check for corresponding test files when editing source modules
hooks:
  - event: PostToolUse
    tools:
      - Write
      - Edit
    pattern: "src/**/*.ts|src/**/*.js"
---

# Test Coverage Reminder

When editing source files, this hook reminds you to check for corresponding tests.

## What This Hook Does

After you create or edit a source file, it will remind you to:
1. Check if a corresponding test file exists
2. Verify the tests cover the functionality you modified
3. Consider edge cases and error paths

## Test File Location Conventions

For this project:

| Source File | Test File Location |
|-------------|-------------------|
| `src/api/client.ts` | `tests/unit/api/client.test.ts` |
| `src/tools/simpleQueryTool.ts` | `tests/unit/tools/simpleQueryTool.test.ts` |
| `src/util/Logger.ts` | `tests/unit/util/Logger.test.ts` |

Tests mirror the source structure under `tests/unit/` with `.test.ts` extension.

## Verification Checklist

When this hook triggers, consider:

- [ ] Does a test file exist for this module in `tests/unit/`?
- [ ] Do tests cover the function/method I just modified?
- [ ] Are both success and failure paths tested?
- [ ] Are edge cases handled (null, empty, boundary values)?
- [ ] If I added new public API, is it tested?
- [ ] Does the test mock external dependencies (axios calls, environment variables)?
- [ ] Will coverage thresholds still pass (85% lines/branches/statements)?

## Running Tests

```bash
npm test                # Run all tests
npm run test:coverage   # Run with coverage report
npm run test:watch      # Run in watch mode
```

## When to Ignore

This reminder can be safely ignored when:
- You're making documentation-only changes
- The file is a configuration or data file (e.g., `tsconfig.json`)
- You plan to write tests in a follow-up commit
- The module is explicitly excluded from coverage in `vitest.config.ts`

## Coverage Requirements

This project enforces coverage thresholds:
- Lines: 85%
- Branches: 85%
- Statements: 85%
- Functions: 75%

Your changes should maintain or improve these thresholds.
