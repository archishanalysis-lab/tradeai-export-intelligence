import crypto from "crypto";
import fs from "fs/promises";
import path from "path";

import HsCode from "../models/HsCode.js";
import MasterDataImportBatch from "../models/MasterDataImportBatch.js";
import RegulatoryUpdate from "../models/RegulatoryUpdate.js";
import SourceRegistry from "../models/SourceRegistry.js";
import TariffRecord from "../models/TariffRecord.js";
import { normalizeManualRegulatoryRecord } from "./integrations/regulatoryAdapter.js";

const SOURCE_CLASSIFICATIONS = {
    "official-api": "official_api",
    "official-document": "official_import",
    "official-reference": "official_import",
    "api-backed": "official_api",
    "curated-rule-engine": "derived",
    "demo-sample": "demo",
};

const sha256 = (value = "") => crypto.createHash("sha256").update(String(value || "")).digest("hex");
const clean = (value = "") => String(value || "").trim();
const upper = (value = "") => clean(value).toUpperCase();
const digits = (value = "") => clean(value).replace(/\D/g, "");
const asArray = (value) => (Array.isArray(value) ? value : clean(value).split("|").map(clean).filter(Boolean));

const parseCsv = (text = "") => {
    const rows = [];
    let row = [];
    let field = "";
    let quoted = false;

    for (let index = 0; index < text.length; index += 1) {
        const char = text[index];
        const next = text[index + 1];
        if (char === '"' && quoted && next === '"') {
            field += '"';
            index += 1;
        } else if (char === '"') {
            quoted = !quoted;
        } else if (char === "," && !quoted) {
            row.push(field);
            field = "";
        } else if ((char === "\n" || char === "\r") && !quoted) {
            if (char === "\r" && next === "\n") index += 1;
            row.push(field);
            if (row.some((item) => clean(item))) rows.push(row);
            row = [];
            field = "";
        } else {
            field += char;
        }
    }

    row.push(field);
    if (row.some((item) => clean(item))) rows.push(row);
    if (!rows.length) return [];
    const headers = rows[0].map((item) => clean(item));
    return rows.slice(1).map((values) =>
        Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""])),
    );
};

const readStructuredFile = async (filePath) => {
    const raw = await fs.readFile(filePath, "utf8");
    const extension = path.extname(filePath).toLowerCase();
    if (extension === ".json") return { raw, records: JSON.parse(raw.replace(/^\uFEFF/, "")) };
    if (extension === ".csv") return { raw, records: parseCsv(raw) };
    throw new Error("Supported import formats are JSON and CSV. Convert XLSX/PDF extraction to reviewed CSV/JSON before import.");
};

const sourceClassificationFor = (record = {}, source = null) => {
    if (record.classification === "sample" || record.sourceType === "demo-sample") return "sample";
    if (record.sourceType === "demo-sample") return "demo";
    if (record.reviewStatus === "reviewed" || record.reviewStatus === "published") return "reviewed_manual";
    return SOURCE_CLASSIFICATIONS[record.sourceType || source?.sourceType] || SOURCE_CLASSIFICATIONS[source?.sourceType] || "unverified";
};

const countByClassification = async (model, records, sourceMap) => {
    const counts = { official_import: 0, official_api: 0, reviewed_manual: 0, sample: 0, demo: 0, derived: 0, unverified: 0 };
    records.forEach((record) => {
        const source = sourceMap.get(upper(record.sourceId));
        counts[sourceClassificationFor(record, source)] += 1;
    });
    return counts;
};

const duplicateCount = (records, keyFn) => {
    const seen = new Set();
    const dupes = new Set();
    records.forEach((record) => {
        const key = keyFn(record);
        if (seen.has(key)) dupes.add(key);
        seen.add(key);
    });
    return dupes.size;
};

const auditOfficialData = async () => {
    const [sources, hsCodes, tariffs, regulations] = await Promise.all([
        SourceRegistry.find().lean(),
        HsCode.find().lean(),
        TariffRecord.find().lean(),
        RegulatoryUpdate.find().lean(),
    ]);
    const sourceMap = new Map(sources.map((source) => [upper(source.sourceId), source]));
    const now = new Date();
    const hsKeys = new Set(hsCodes.map((record) => `${record.hsVersion}:${record.jurisdiction}:${record.hsCode}`));
    const orphanHierarchyRecords = hsCodes.filter((record) => {
        if (!record.parentCode) return false;
        const parentJurisdiction = Number(record.level) > 6 ? record.jurisdiction : "INTL";
        return !hsKeys.has(`${record.hsVersion}:${parentJurisdiction}:${record.parentCode}`) && !hsKeys.has(`${record.hsVersion}:INTL:${record.parentCode}`);
    });

    const missingSourceReferences = [
        ...hsCodes.filter((record) => !record.sourceId || !sourceMap.has(upper(record.sourceId))),
        ...tariffs.filter((record) => !record.sourceId || !sourceMap.has(upper(record.sourceId))),
        ...regulations.filter((record) => !record.sourceId || !sourceMap.has(upper(record.sourceId))),
    ].length;

    return {
        generatedAt: now.toISOString(),
        counts: {
            hsChapters: hsCodes.filter((record) => record.level === 2).length,
            hsHeadings: hsCodes.filter((record) => record.level === 4).length,
            sixDigitHsCodes: hsCodes.filter((record) => record.level === 6).length,
            indiaNationalTariffLines: hsCodes.filter((record) => record.jurisdiction === "IND" && [8, 10].includes(record.level)).length,
            uaeTariffRecords: tariffs.filter((record) => record.destinationJurisdiction === "ARE").length,
            kenyaTariffRecords: tariffs.filter((record) => record.destinationJurisdiction === "KEN").length,
            activeRegulatoryRecords: regulations.filter((record) => record.status === "active" && (!record.expiryDate || new Date(record.expiryDate) >= now)).length,
            reviewedRegulatoryRecords: regulations.filter((record) => ["reviewed", "published"].includes(record.reviewStatus)).length,
            recordsMissingSourceReferences: missingSourceReferences,
            expiredRecords: [
                ...hsCodes.filter((record) => record.effectiveTo && new Date(record.effectiveTo) < now),
                ...tariffs.filter((record) => record.expiryDate && new Date(record.expiryDate) < now),
                ...regulations.filter((record) => record.expiryDate && new Date(record.expiryDate) < now),
            ].length,
            duplicateRecords:
                duplicateCount(hsCodes, (record) => `${record.hsVersion}:${record.jurisdiction}:${record.hsCode}`) +
                duplicateCount(tariffs, (record) => `${record.destinationJurisdiction}:${record.originJurisdiction}:${record.nationalTariffLine}:${record.sourceId}:${record.effectiveDate}`) +
                duplicateCount(regulations, (record) => `${record.sourceId}:${record.notificationNumber}:${record.issuingAuthority}`),
            orphanHierarchyRecords: orphanHierarchyRecords.length,
        },
        classifications: {
            hsCodes: await countByClassification(HsCode, hsCodes, sourceMap),
            tariffRecords: await countByClassification(TariffRecord, tariffs, sourceMap),
            regulatoryRecords: await countByClassification(RegulatoryUpdate, regulations, sourceMap),
        },
        caveat: "Curated/demo/sample records are not official data. Official pilot output requires authorised import batches with source checksums and reviewed status.",
    };
};

const normalizeHsRecord = (row = {}, context = {}) => {
    const hsCode = digits(row.hsCode || row.code || row.nationalTariffLine);
    const level = Number(row.level || hsCode.length);
    return {
        hsCode,
        hsVersion: clean(row.hsVersion || context.hsVersion || "HS 2022"),
        jurisdiction: upper(row.jurisdiction || context.jurisdiction || (level > 6 ? "IND" : "INTL")),
        level,
        chapterCode: hsCode.slice(0, 2),
        headingCode: level >= 4 ? hsCode.slice(0, 4) : "",
        subheadingCode: level >= 6 ? hsCode.slice(0, 6) : "",
        nationalTariffLine: level > 6 ? hsCode : "",
        description: clean(row.description || row.officialDescription),
        officialDescription: clean(row.officialDescription || row.description),
        shortName: clean(row.shortName || row.description || hsCode),
        productCategory: clean(row.productCategory || context.productCategory || "Unclassified official import"),
        keywords: asArray(row.keywords),
        synonyms: asArray(row.synonyms),
        commonProductNames: asArray(row.commonProductNames || row.productName),
        commonIndianExportName: clean(row.commonIndianExportName || row.productName || row.shortName || row.description || hsCode),
        parentCode: clean(row.parentCode || (level === 2 ? "" : hsCode.slice(0, level === 4 ? 2 : level === 6 ? 4 : 6))),
        unitOfQuantity: upper(row.unitOfQuantity || row.unit || ""),
        status: clean(row.status || "active"),
        replacementCode: digits(row.replacementCode),
        effectiveFrom: row.effectiveFrom || context.effectiveFrom,
        effectiveTo: row.effectiveTo || "",
        sourceId: upper(row.sourceId || context.sourceId),
        sourceType: clean(row.sourceType || context.sourceType || "official-document"),
        sourceLabel: clean(row.sourceLabel || context.sourceLabel || context.sourceAuthority),
        sourceVersion: clean(row.sourceVersion || context.sourceVersion || context.sourcePeriod || "official import"),
        sourceUrl: clean(row.sourceUrl || context.sourceUrl || context.sourceDocumentUrl),
        retrievedAt: row.retrievedAt || context.retrievedAt,
        lastReviewedAt: row.lastReviewedAt || context.retrievedAt,
        lastVerifiedAt: row.lastVerifiedAt || context.retrievedAt,
    };
};

const normalizeTariffRecord = (row = {}, context = {}) => ({
    destinationJurisdiction: upper(row.destinationJurisdiction || row.destination || context.destinationJurisdiction),
    originJurisdiction: upper(row.originJurisdiction || row.origin || context.originJurisdiction || "WORLD"),
    nationalTariffLine: digits(row.nationalTariffLine || row.hsCode || row.code),
    hsVersion: clean(row.hsVersion || context.hsVersion || "HS 2022"),
    mfnRate: clean(row.mfnRate),
    preferentialRate: clean(row.preferentialRate),
    boundRate: clean(row.boundRate),
    basicCustomsDuty: clean(row.basicCustomsDuty),
    vatGstImportTax: clean(row.vatGstImportTax),
    preferenceProgram: clean(row.preferenceProgram || row.tradeAgreement),
    dutyComponents: Array.isArray(row.dutyComponents) ? row.dutyComponents : [],
    tradeAgreement: clean(row.tradeAgreement),
    effectiveDate: row.effectiveDate || context.effectiveFrom,
    expiryDate: row.expiryDate || context.effectiveTo || "",
    sourceId: upper(row.sourceId || context.sourceId),
    sourceAuthority: clean(row.sourceAuthority || context.sourceAuthority),
    sourceRecordId: clean(row.sourceRecordId || row.notificationNumber || row.recordId),
    sourceUrl: clean(row.sourceUrl || context.sourceUrl || context.sourceDocumentUrl),
    retrievedAt: row.retrievedAt || context.retrievedAt,
    lastVerifiedAt: row.lastVerifiedAt || context.retrievedAt,
    sourcePeriod: clean(row.sourcePeriod || context.sourcePeriod),
    freshnessState: clean(row.freshnessState || "fresh"),
    classification: clean(row.classification || "synchronized"),
    completenessStatus: clean(row.completenessStatus || "partial"),
    confidence: Number(row.confidence || 0.75),
    warnings: asArray(row.warnings),
});

const validateHs = (records = [], sourceIds = new Set()) => {
    const errors = [];
    const keys = new Set();
    const codeKeys = new Set(records.map((r) => `${r.hsVersion}:${r.jurisdiction}:${r.hsCode}`));
    records.forEach((record, index) => {
        const key = `${record.hsVersion}:${record.jurisdiction}:${record.hsCode}`;
        if (keys.has(key)) errors.push(`hs[${index}]: duplicate ${key}`);
        keys.add(key);
        if (!/^\d{2,10}$/.test(record.hsCode)) errors.push(`hs[${index}]: invalid numeric code`);
        if (![2, 4, 6, 8, 10].includes(record.level)) errors.push(`hs[${index}]: invalid level`);
        if (record.hsCode.length !== record.level) errors.push(`hs[${index}]: code length/level mismatch`);
        if (record.level > 6 && record.jurisdiction === "INTL") errors.push(`hs[${index}]: national tariff line requires national jurisdiction`);
        if (!sourceIds.has(record.sourceId)) errors.push(`hs[${index}]: missing source registry link ${record.sourceId}`);
        if (record.parentCode) {
            const parentJurisdiction = record.level > 6 ? record.jurisdiction : "INTL";
            if (!codeKeys.has(`${record.hsVersion}:${parentJurisdiction}:${record.parentCode}`) && !codeKeys.has(`${record.hsVersion}:INTL:${record.parentCode}`)) {
                errors.push(`hs[${index}]: orphan parent ${record.parentCode}`);
            }
        }
        if (record.status === "deprecated" && record.replacementCode && !records.some((item) => item.hsCode === record.replacementCode)) {
            errors.push(`hs[${index}]: replacement code missing`);
        }
    });
    return errors;
};

const validateTariffs = async (records = [], sourceIds = new Set()) => {
    const errors = [];
    const keys = new Set();
    const hsLines = new Set((await HsCode.find({ jurisdiction: { $ne: "INTL" }, level: { $in: [8, 10] } }).select("jurisdiction hsCode hsVersion").lean()).map((r) => `${r.jurisdiction}:${r.hsVersion}:${r.hsCode}`));
    records.forEach((record, index) => {
        const key = `${record.destinationJurisdiction}:${record.originJurisdiction}:${record.nationalTariffLine}:${record.sourceId}:${record.effectiveDate}`;
        if (keys.has(key)) errors.push(`tariff[${index}]: duplicate active source rate ${key}`);
        keys.add(key);
        if (!/^\d{8,10}$/.test(record.nationalTariffLine)) errors.push(`tariff[${index}]: national tariff line must be 8 or 10 digits`);
        if (!sourceIds.has(record.sourceId)) errors.push(`tariff[${index}]: missing source registry link ${record.sourceId}`);
        if (!hsLines.has(`${record.destinationJurisdiction}:${record.hsVersion}:${record.nationalTariffLine}`)) errors.push(`tariff[${index}]: national tariff line not found in HS directory`);
        for (const component of record.dutyComponents || []) {
            if (["percentage", "compound"].includes(component.rateType) && (Number(component.rate) < 0 || Number(component.rate) > 1000)) errors.push(`tariff[${index}]: invalid percentage rate`);
            if (["specific", "compound"].includes(component.rateType) && !component.unit) errors.push(`tariff[${index}]: specific duty missing unit`);
        }
    });
    return errors;
};

const validateRegulations = (records = [], sourceIds = new Set()) => {
    const errors = [];
    const keys = new Set();
    records.forEach((record, index) => {
        const key = `${record.sourceId}:${record.notificationNumber}:${record.issuingAuthority}`;
        if (keys.has(key)) errors.push(`regulatory[${index}]: duplicate notification ${key}`);
        keys.add(key);
        if (!record.notificationNumber) errors.push(`regulatory[${index}]: notification number required`);
        if (!sourceIds.has(record.sourceId)) errors.push(`regulatory[${index}]: missing source registry link ${record.sourceId}`);
        if (record.reviewStatus === "published" && !["reviewed", "published"].includes(record.reviewStatus)) errors.push(`regulatory[${index}]: cannot publish unreviewed record`);
        if (!record.sourceDocumentChecksum) errors.push(`regulatory[${index}]: source checksum required`);
        if (record.expiryDate && record.effectiveDate && new Date(record.expiryDate) <= new Date(record.effectiveDate)) errors.push(`regulatory[${index}]: invalid effective/expiry dates`);
    });
    return errors;
};

const modelForDataset = (dataset) => {
    if (dataset === "hs") return HsCode;
    if (dataset === "tariff") return TariffRecord;
    if (dataset === "regulatory") return RegulatoryUpdate;
    throw new Error("dataset must be one of: hs, tariff, regulatory");
};

const normalizeDataset = (dataset, rows, context) => {
    if (dataset === "hs") return rows.map((row) => normalizeHsRecord(row, context));
    if (dataset === "tariff") return rows.map((row) => normalizeTariffRecord(row, context));
    if (dataset === "regulatory") return rows.map((row) => normalizeManualRegulatoryRecord({ ...context, ...row }));
    throw new Error("Unsupported dataset");
};

const validateDataset = async (dataset, records, sourceIds) => {
    if (dataset === "hs") return validateHs(records, sourceIds);
    if (dataset === "tariff") return validateTariffs(records, sourceIds);
    if (dataset === "regulatory") return validateRegulations(records, sourceIds);
    return ["Unsupported dataset"];
};

const importOfficialDataset = async ({ dataset, filePath, apply = false, context = {} }) => {
    const resolved = path.resolve(process.cwd(), filePath);
    const { raw, records: parsedRecords } = await readStructuredFile(resolved);
    if (!Array.isArray(parsedRecords)) throw new Error("Official import file must contain an array of records or CSV rows.");

    const sourceIds = new Set((await SourceRegistry.find({ isActive: true }).select("sourceId").lean()).map((source) => source.sourceId));
    const normalizedContext = {
        ...context,
        sourceId: upper(context.sourceId),
        sourceAuthority: clean(context.sourceAuthority),
        retrievedAt: context.retrievedAt || new Date().toISOString(),
        sourceDocumentChecksum: context.sourceDocumentChecksum || sha256(raw),
    };
    const normalizedRecords = normalizeDataset(dataset, parsedRecords, normalizedContext);
    const errors = await validateDataset(dataset, normalizedRecords, sourceIds);
    const batch = await MasterDataImportBatch.create({
        batchKey: `official-${dataset}-${new Date().toISOString()}`,
        dataset: `official-${dataset}`,
        sourceId: normalizedContext.sourceId || normalizedRecords[0]?.sourceId || "",
        sourceVersion: normalizedContext.sourceVersion || normalizedContext.sourcePeriod || "",
        status: errors.length ? "validation_failed" : apply ? "validating" : "staged",
        mode: "manual-import",
        counts: { inserted: 0, updated: 0, skipped: 0, errors: errors.length },
        validationErrors: errors,
        duplicateKeys: errors.filter((error) => error.includes("duplicate")),
    });

    if (errors.length || !apply) {
        return {
            success: errors.length === 0,
            applied: false,
            batchId: String(batch._id),
            dataset,
            sourceId: batch.sourceId,
            recordCount: normalizedRecords.length,
            validationErrors: errors,
            preview: normalizedRecords.slice(0, 3),
        };
    }

    const model = modelForDataset(dataset);
    const summary = { inserted: 0, updated: 0, skipped: 0, errors: 0 };
    const rollbackRecords = [];
    const keyFor = (record) => {
        if (dataset === "hs") return { hsVersion: record.hsVersion, jurisdiction: record.jurisdiction, hsCode: record.hsCode };
        if (dataset === "tariff") return { destinationJurisdiction: record.destinationJurisdiction, originJurisdiction: record.originJurisdiction, nationalTariffLine: record.nationalTariffLine, sourceId: record.sourceId, effectiveDate: new Date(record.effectiveDate) };
        return { sourceId: record.sourceId, notificationNumber: record.notificationNumber, issuingAuthority: record.issuingAuthority };
    };

    for (const record of normalizedRecords) {
        const filter = keyFor(record);
        try {
            const existing = await model.findOne(filter).lean();
            const withBatch = { ...record, importBatchId: batch._id };
            if (!existing) {
                await model.create(withBatch);
                summary.inserted += 1;
            } else {
                rollbackRecords.push({ modelName: model.modelName, filter, previousData: existing });
                await model.updateOne(filter, { $set: withBatch }, { runValidators: true });
                summary.updated += 1;
            }
        } catch (error) {
            summary.errors += 1;
            errors.push(`${JSON.stringify(filter)}: ${error.message}`);
        }
    }

    await MasterDataImportBatch.findByIdAndUpdate(batch._id, {
        status: summary.errors ? "failed" : "applied",
        counts: summary,
        validationErrors: errors,
        rollbackRecords,
        appliedAt: summary.errors ? undefined : new Date(),
    });

    return {
        success: summary.errors === 0,
        applied: true,
        batchId: String(batch._id),
        dataset,
        sourceId: batch.sourceId,
        summary,
        validationErrors: errors,
        rollbackRecords: rollbackRecords.length,
    };
};

export { auditOfficialData, importOfficialDataset, readStructuredFile, validateHs, validateRegulations, validateTariffs };
