# TradeAI Official Data Ingestion Workflow

This workflow is India-first and supports UAE/Kenya pilot imports without claiming source access that has not been approved.

## Supported Datasets

- `hs`: international HS and national tariff-line records.
- `tariff`: sourced duty/tariff component records.
- `regulatory`: reviewed structured regulatory records.

## Import Flow

1. Save the official file or reviewed extraction in JSON or CSV.
2. Create a context JSON containing source ID, authority, HS version, jurisdiction, source URL, publication/effective dates and retrieval date.
3. Run preview validation:

```bash
npm run import:official-data -- --dataset=hs --file=path/to/file.csv --context=path/to/context.json
```

4. Review the validation report and preview rows.
5. Apply only after approval:

```bash
npm run import:official-data -- --dataset=hs --file=path/to/file.csv --context=path/to/context.json --apply
```

## Required Context Fields

- `sourceId`
- `sourceAuthority`
- `sourceUrl` or `sourceDocumentUrl`
- `sourcePeriod`
- `sourceVersion`
- `hsVersion`
- `jurisdiction`
- `effectiveFrom`
- `effectiveTo` when applicable
- `retrievedAt`

## Governance Rules

- Sample/demo/curated records are not official.
- Regulatory AI summaries remain drafts until source-linked and reviewed.
- Missing tariff components are not treated as zero.
- Regulatory changes must not auto-publish without review.
- Rollback data is stored in `MasterDataImportBatch.rollbackRecords`.

## Inventory

Run:

```bash
npm run audit:official-data
```

The audit reports HS hierarchy counts, tariff counts for UAE/Kenya, regulatory counts, missing source links, expired records, duplicates, orphan hierarchy records and classification buckets.
