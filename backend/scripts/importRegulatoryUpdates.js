import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

import dotenv from "dotenv";
import mongoose from "mongoose";

import connectDB from "../config/db.js";
import MasterDataImportBatch from "../models/MasterDataImportBatch.js";
import RegulatoryUpdate from "../models/RegulatoryUpdate.js";
import SourceRegistry from "../models/SourceRegistry.js";
import { normalizeManualRegulatoryRecord } from "../services/integrations/regulatoryAdapter.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const hasValue = (value) => value !== undefined && value !== null && String(value).trim() !== "";

const validateRecords = async (records = []) => {
    const sourceIds = new Set((await SourceRegistry.find({ isActive: true }).select("sourceId").lean()).map((item) => item.sourceId));
    const errors = [];
    const duplicateKeys = [];
    const checksums = new Set();
    const keys = new Set();

    records.forEach((record, index) => {
        const label = `regulatoryUpdates[${index}]`;
        const key = `${record.sourceId}:${record.issuingAuthority}:${record.notificationNumber}`;
        if (keys.has(key)) {
            duplicateKeys.push(key);
            errors.push(`${label}: duplicate notification key '${key}'.`);
        }
        keys.add(key);

        if (!hasValue(record.notificationNumber)) errors.push(`${label}: missing notificationNumber.`);
        if (!hasValue(record.issuingAuthority)) errors.push(`${label}: missing issuingAuthority.`);
        if (!/^[A-Z]{3}$/.test(record.jurisdiction)) errors.push(`${label}: jurisdiction must be ISO alpha-3.`);
        if (!sourceIds.has(record.sourceId)) errors.push(`${label}: unknown sourceId '${record.sourceId}'.`);
        if (!record.sourceDocumentUrl && !record.sourceDocumentText) errors.push(`${label}: sourceDocumentUrl or sourceDocumentText is required.`);
        if (!record.sourceDocumentChecksum) errors.push(`${label}: sourceDocumentChecksum is required.`);
        if (record.sourceDocumentChecksum && checksums.has(record.sourceDocumentChecksum)) {
            duplicateKeys.push(`checksum:${record.sourceDocumentChecksum}`);
            errors.push(`${label}: duplicate source checksum.`);
        }
        checksums.add(record.sourceDocumentChecksum);
        if (record.effectiveDate && Number.isNaN(Date.parse(record.effectiveDate))) errors.push(`${label}: invalid effectiveDate.`);
        if (record.expiryDate && Number.isNaN(Date.parse(record.expiryDate))) errors.push(`${label}: invalid expiryDate.`);
        if (record.expiryDate && record.effectiveDate && Date.parse(record.expiryDate) <= Date.parse(record.effectiveDate)) {
            errors.push(`${label}: expiryDate must be after effectiveDate.`);
        }
        if (!["unreviewed", "source-linked", "reviewed", "published", "rejected", "unpublished"].includes(record.reviewStatus)) {
            errors.push(`${label}: invalid reviewStatus.`);
        }
        if (record.aiDraftSummary && !record.sourceDocumentUrl && !record.sourceDocumentText) {
            errors.push(`${label}: AI draft summary requires source document linkage.`);
        }
    });

    return { errors, duplicateKeys };
};

const run = async () => {
    const filePath = process.argv[2];
    const shouldApply = process.argv.includes("--apply");

    if (!filePath) throw new Error("Usage: node scripts/importRegulatoryUpdates.js <file.json> [--apply]");

    const raw = await fs.readFile(path.resolve(filePath), "utf8");
    const payload = JSON.parse(raw);
    if (!Array.isArray(payload)) throw new Error("Regulatory import file must be a JSON array.");

    await connectDB();

    const records = payload.map(normalizeManualRegulatoryRecord);
    const { errors, duplicateKeys } = await validateRecords(records);
    const batch = await MasterDataImportBatch.create({
        batchKey: `regulatory-import-${new Date().toISOString()}`,
        dataset: "regulatory-updates",
        sourceId: records[0]?.sourceId || "REGULATORY-MANUAL",
        sourceVersion: records[0]?.sourcePeriod || "",
        status: errors.length ? "validation_failed" : shouldApply ? "validating" : "staged",
        mode: "manual-import",
        counts: { inserted: 0, updated: 0, skipped: 0, errors: errors.length },
        validationErrors: errors,
        duplicateKeys,
    });

    if (errors.length || !shouldApply) {
        console.log(JSON.stringify({ success: errors.length === 0, applied: false, batchId: batch._id, errors, duplicateKeys }, null, 2));
        return;
    }

    const summary = { inserted: 0, updated: 0, skipped: 0, errors: 0 };
    const rollbackRecords = [];

    for (const record of records) {
        const filter = {
            sourceId: record.sourceId,
            notificationNumber: record.notificationNumber,
            issuingAuthority: record.issuingAuthority,
        };

        try {
            const existing = await RegulatoryUpdate.findOne(filter).lean();
            const recordWithBatch = { ...record, importBatchId: batch._id };
            if (!existing) {
                await RegulatoryUpdate.create(recordWithBatch);
                summary.inserted += 1;
            } else {
                rollbackRecords.push({ modelName: "RegulatoryUpdate", filter, previousData: existing });
                await RegulatoryUpdate.updateOne(filter, { $set: recordWithBatch }, { runValidators: true });
                summary.updated += 1;
            }
        } catch (error) {
            summary.errors += 1;
            errors.push(`${record.notificationNumber}: ${error.message}`);
        }
    }

    await MasterDataImportBatch.findByIdAndUpdate(batch._id, {
        status: summary.errors ? "failed" : "applied",
        counts: summary,
        validationErrors: errors,
        rollbackRecords,
        appliedAt: summary.errors ? undefined : new Date(),
    });

    console.log(JSON.stringify({ success: summary.errors === 0, applied: true, batchId: batch._id, summary, errors }, null, 2));
};

run()
    .catch((error) => {
        console.error(`Regulatory import failed: ${error.message}`);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.connection.close();
    });
