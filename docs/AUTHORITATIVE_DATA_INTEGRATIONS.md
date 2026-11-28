# TradeAI Authoritative Data Integrations

TradeAI uses a controlled adapter layer for official trade-data sources. Adapters must return normalized envelopes with source ID, authority, retrieved date, source period, freshness, classification, warnings, and completeness status.

## Source modes

- `live`: response came directly from an approved upstream API during the request.
- `synchronized`: data was imported or synchronized earlier from an official or authorised source.
- `master`: master-data reference record.
- `derived`: computed from source-linked records.
- `sample`: demonstration-only data.
- `unavailable`: source could not provide data; TradeAI must not fabricate a replacement.

## Integrated adapters

- UN Comtrade: `UN-COMTRADE`, protected by `COMTRADE_API_KEY` or `COMTRADE_PRIMARY_KEY`.
- Tariff records: `WTO-TARIFF`, reads verified stored tariff records until WTO/API credentials and endpoint agreement are configured.
- Regulatory updates: `REGULATORY-MANUAL`, manual authorised import with source document URL/text checksum and review status.
- Exchange rates: `EXCHANGE-RATE-PROVIDER`, configured by `EXCHANGE_RATE_API_URL` and optional `EXCHANGE_RATE_API_KEY`.

## Manual regulatory import

When DGFT, CBIC, ICEGATE, or a national authority does not provide a permitted API, admins may import a source-linked record through the backend. Preserve:

- notification number
- issuing authority
- publication/effective/expiry dates
- affected HS codes and countries
- source document URL or source text
- checksum
- review status
- superseded-by relationship

AI summaries must remain non-authoritative until `reviewStatus` is `reviewed`.

## Jobs

Run from `backend/`:

```bash
npm run job:regulatory
npm run job:exchange-rates
npm run job:tariffs -- '{"destinationJurisdiction":"ARE","originJurisdiction":"IND","nationalTariffLine":"09041100"}'
npm run job:trade-statistics -- '{"reporterCode":"699","partnerCode":"784","hsCode":"090411","flowCode":"X","period":"2025"}'
npm run job:stale-records
npm run job:failed-retry
```

Schedule these through Render Cron, GitHub Actions, or another approved scheduler. Do not run them inside API startup.

## Failure policy

Adapters use timeout, retry/backoff, cache, circuit breaker state, validation, and safe failure envelopes. Upstream API failures must not crash authentication, dashboard access, reports, or billing.
