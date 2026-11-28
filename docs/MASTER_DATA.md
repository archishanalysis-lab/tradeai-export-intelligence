# TradeAI Phase 1 Master Data

TradeAI master data provides a small, reviewable backend foundation for countries, HS codes, trade-code directories, source registry records, trade corridors, and curated guidance. It is separate from user, buyer, report, payment, and demo-seed data.

## Data categories

- Countries: ISO identifiers, separate ISO numeric and UN Comtrade codes, customs territory, currency, timezone, region, trade blocs, authorities, official portals, source references, and focus-market flags.
- HS codes: versioned HS references with hierarchy fields, search keywords/synonyms, category, provenance, validity dates, status, replacement-code support, and review date.
- Trade codes: versioned directories for currencies, units of quantity, transport modes, Incoterms references, document types, and authority codes.
- Source registry: central authority/source records used by master data through `sourceId`.
- Trade corridors: India-to-focus-market summaries used as curated planning context, not live trade statistics.
- Guidance: compliance, documents, payment, and logistics records with explicit disclaimers and provenance.

Seed JSON files are stored in `backend/data/master/`. Guidance is deliberately small and non-exhaustive.

## Source labels

- `official-reference`: an identifier or reference checked against an official standard. It does not make TradeAI guidance official.
- `curated-rule-engine`: TradeAI-reviewed decision-support content based on general trade practice and declared assumptions.
- `api-backed`: data returned from a configured API and labelled with that provider and retrieval context.
- `demo-sample`: demonstration-only content that must not be represented as verified or live.

Every master record requires or receives `sourceId`, `sourceType`, `sourceLabel`/source metadata, source version, effective-date fields, and review/verification dates. Source names should come from `sourceRegistry.seed.json`, not ad hoc free text.

## Versioning and governance

- HS code uniqueness is scoped by `hsVersion + jurisdiction + hsCode`.
- Trade-code uniqueness is scoped by `directoryType + jurisdiction + version + code`.
- Effective dates are represented by `effectiveFrom` and optional `effectiveTo`.
- Deprecated records should use `status: "deprecated"` and `replacementCode` where known.
- Seed/import runs create `MasterDataImportBatch` records with validation status, duplicate keys, counts, and rollback snapshots for updated records.
- The seed validates all JSON before any MongoDB write. Do not bypass validation for external data loads.

## Validate data

From `backend/` run:

```bash
npm run validate:master
```

Validation checks duplicate keys, required provenance, country and corridor identifiers, HS formatting, guidance types, and disclaimers. Validation does not connect to MongoDB.

## Seed MongoDB

From `backend/` run:

```bash
npm run seed:master
```

The seed performs key-based, non-destructive upserts and prints inserted, updated, skipped, and error counts. Re-running it is safe. In production, it is blocked unless `ALLOW_MASTER_SEED=true` is explicitly set for an approved deployment run.

The master seed is independent of `seed:demo`; do not use the destructive demo seed to manage master data.

## Read-only API

The public read-only router is mounted at `/api/master`. It contains no write endpoints and applies backend rate limiting.

- `GET /api/master/countries`
- `GET /api/master/countries/focus`
- `GET /api/master/countries/search?q=`
- `GET /api/master/countries/:iso3`
- `GET /api/master/countries/:iso3/authorities`
- `GET /api/master/hs-codes`
- `GET /api/master/hs-codes/search?q=`
- `GET /api/master/hs-codes/:hsCode/children`
- `GET /api/master/hs-codes/:jurisdiction/:hsCode/tariff-lines`
- `GET /api/master/hs-codes/:hsCode`
- `GET /api/master/tariff-lines/:jurisdiction/:hsCode`
- `GET /api/master/corridors`
- `GET /api/master/corridors/:sourceIso3/:targetIso3`
- `GET /api/master/guidance`
- `GET /api/master/guidance/search?countryIso3=&productCategory=&hsCode=`
- `GET /api/master/trade-codes?directoryType=&jurisdiction=`
- `GET /api/master/sources`
- `GET /api/master/sources/:sourceId`
- `GET /api/master/authorities?countryIso3=`

List endpoints support `page` and `limit`; `limit` is capped at 100. Empty matches return an empty array.

HS search ranks exact code matches first, then prefix code matches, then text/synonym matches. Results include whether the record is an international six-digit HS reference or a national tariff line. TradeAI must not infer a national duty from a six-digit HS code alone.

## Adding HS codes

1. Add a unique record to `hsCodes.seed.json`.
2. Use a numeric HS code and populate chapter, heading, and subheading fields consistently.
3. Set `hsVersion`, `jurisdiction`, `level`, parent/child fields, unit where known, effective dates, status, source ID, source version, source URL/reference where permitted, and review date.
4. Use `level: 8` or `level: 10` only for verified national tariff lines. Do not treat a six-digit HS code as final national tariff determination.
5. Do not copy restricted commercial datasets. Verify classification against an official tariff source or qualified customs professional.
6. Run `npm run validate:master` before seeding.

## Adding countries

1. Add a unique ISO3 record to `countries.seed.json`.
2. Keep `numericCode` separate from `comtradeCode`; they may differ.
3. Verify ISO identifiers and currency against authoritative references.
4. Confirm the current UN Comtrade reporter/partner code using UN Comtrade metadata or official API documentation.
5. Run validation before seeding.

## Adding corridors

1. Add a unique `sourceCountryIso3` and `targetCountryIso3` pair.
2. Both countries must already exist in the country seed.
3. Keep categories and risk/logistics/compliance notes explicitly curated and non-live.
4. Do not put buyer contacts, private company information, tariff rates, or unverified regulatory claims in corridor data.

## Legal and accuracy boundary

Tariff, customs, compliance, document, payment, and logistics guidance is decision-support only. It is not legal, customs, banking, credit, insurance, or financial advice. Requirements change by product, HS classification, country, authority, transaction, and date.

All guidance must retain this disclaimer:

> Verify with official customs, DGFT, authorized consultant, or destination-country authority before shipment.
