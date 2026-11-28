# Report Controller Refactor Plan

## Current Problem

`backend/controllers/reportController.js` is oversized and mixes too many responsibilities in one HTTP controller. It currently includes AI report generation, rule-engine/demo fallback output, saved-report quota checks, CSV/plain-text export formatting, response shaping and error handling. That makes the report flow harder to test and riskier to change.

## Proposed Service Split

### `services/reportGenerator.js`

Owns OpenAI calls, prompt construction, response normalization and rule-engine fallback generation.

### `services/reportExporter.js`

Owns CSV and plain-text export formatting, filename-safe formatting and export payload construction.

### `services/reportLimiter.js`

Owns saved-report quota checks, report-download quota checks and plan-limit helper calls for report workflows.

### `reportController.js`

Stays as the slim HTTP layer. It should read request data, call the appropriate service, send responses and delegate errors to Express middleware without owning generation/export/limit internals.

## Migration Approach

1. Extract one service at a time.
2. Keep controller behavior identical after each extraction.
3. Add a focused test for the extracted service before moving to the next service.
4. Start with pure formatting/export helpers, then move limit checks, then move AI/rule-engine generation.
5. Keep route paths, response shapes, status codes and saved-report behavior unchanged throughout the migration.
