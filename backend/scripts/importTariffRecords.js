import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

import dotenv from "dotenv";
import mongoose from "mongoose";

import connectDB from "../config/db.js";
import MasterDataImportBatch from "../models/MasterDataImportBatch.js";
import SourceRegistry from "../models/SourceRegistry.js";
import TariffRecord from "../models/TariffRecord.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const hasValue = (value) => value !== undefined && value !== null && String(value).trim() !== "";
const asArray = (value) => (Array.isArray(value) ? value : []);

const validateTariffRecords = async (records = []) => {
    const errors = [];
    const duplicateKeys = [];
    const seen = new Set();
    const sourceIds = new Set(
        (await SourceRegistry.find({ isActive: true }).select("sourceId").lean()).map((record) => String(record.sourceId || "").toUpperCase()),
    );

    records.forEach((record, index) => {
        const label = `tariffRecords[${index}]`;
        const destination = String(record.destinationJurisdiction || "").toUpperCase();
        const origin = String(record.originJurisdiction || "").toUpperCase();
        const code = String(record.nationalTariffLine || "");
        const sourceId = String(record.sourceId || "").toUpperCase();
        const effective = record.effectiveDate ? Date.parse(record.effectiveDate) : NaN;
        const expiry = record.expiryDate ? Date.parse(record.expiryDate) : null;
        const key = `${destination}:${origin}:${code}:${sourceId}:${record.effectiveDate || ""}`;

        if (seen.has(key)) {
            duplicateKeys.push(key);
            errors.push(`${label}: duplicate source tariff key '${key}'.`);
        }
        seen.add(key);

        if (!/^[A-Z]{3}$/.test(destination)) errors.push(`${label}: destinationJurisdiction must be ISO alpha-3.`);
        if (!/^[A-Z]{3}$|^WORLD$|^ALL$|^MFN$/.test(origin)) errors.push(`${label}: originJurisdiction must be ISO alpha-3, WORLD, ALL or MFN.`);
        if (!/^\d{8,10}$/.test(code)) errors.push(`${label}: nationalTariffLine must be 8 or 10 digits.`);
        if (!hasValue(record.hsVersion)) errors.push(`${label}: missing hsVersion.`);
        if (!sourceId) errors.push(`${label}: missing sourceId.`);
        else if (!sourceIds.has(sourceId)) errors.push(`${label}: unknown sourceId '${sourceId}'.`);
        if (!hasValue(record.sourceAuthority)) errors.push(`${label}: missing sourceAuthority.`);
        if (Number.isNaN(effective)) errors.push(`${label}: missing or invalid effectiveDate.`);
        if (expiry && expiry <= effective) errors.push(`${label}: expiryDate must be after effectiveDate.`);
        if (!hasValue(record.retrievedAt) || Number.isNaN(Date.parse(record.retrievedAt))) errors.push(`${label}: missing or invalid retrievedAt.`);
        if (!["complete", "partial", "indicative", "unavailable"].includes(record.completenessStatus || "indicative")) {
            errors.push(`${label}: invalid completenessStatus.`);
        }

        asArray(record.dutyComponents).forEach((component, componentIndex) => {
            const componentLabel = `${label}.dutyComponents[${componentIndex}]`;
            if (!hasValue(component.componentType)) errors.push(`${componentLabel}: missing componentType.`);
            if (!["percentage", "specific", "compound", "fixed", "indicator"].includes(component.rateType)) {
                errors.push(`${componentLabel}: invalid rateType.`);
            }
            if (["percentage", "compound"].includes(component.rateType) && !Number.isFinite(Number(component.rate))) {
                errors.push(`${componentLabel}: percentage or compound component requires numeric rate.`);
            }
            if (["specific", "compound", "fixed"].includes(component.rateType) && !Number.isFinite(Number(component.amount))) {
                errors.push(`${componentLabel}: specific, compound or fixed component requires numeric amount.`);
            }
            if (["specific", "compound"].includes(component.rateType) && !hasValue(component.unit)) {
                errors.push(`${componentLabel}: specific or compound component requires unit.`);
            }
        });
    });

    return { errors, duplicateKeys };
};

const importTariffRecords = async () => {
    const filePath = process.argv[2];
    const shouldApply = process.argv.includes("--apply");

    if (!filePath) {
        throw new Error("Usage: node scripts/importTariffRecords.js <file.json> [--apply]");
    }

    const raw = await fs.readFile(path.resolve(filePath), "utf8");
    const records = JSON.parse(raw);
    if (!Array.isArray(records)) throw new Error("Tariff import file must contain a JSON array.");

    await connectDB();

    const { errors, duplicateKeys } = await validateTariffRecords(records);
    const batch = await MasterDataImportBatch.create({
        batchKey: `tariff-import-${new Date().toISOString()}`,
        dataset: "tariff-records",
        sourceId: records[0]?.sourceId || "TARIFF-MANUAL",
        sourceVersion: records[0]?.sourcePeriod || records[0]?.sourceVersion || "",
        status: errors.length ? "validation_failed" : shouldApply ? "validating" : "staged",
        mode: "manual-import",
        counts: { inserted: 0, updated: 0, skipped: 0, errors: errors.length },
        validationErrors: errors,
        duplicateKeys,
    });

    if (errors.length || !shouldApply) {
        console.log(
            JSON.stringify(
                {
                    success: errors.length === 0,
                    applied: false,
                    batchId: batch._id,
                    status: batch.status,
                    count: records.length,
                    errors,
                    duplicateKeys,
                },
                null,
                2,
            ),
        );
        return;
    }

    const summary = { inserted: 0, updated: 0, skipped: 0, errors: 0 };
    const rollbackRecords = [];

    for (const record of records) {
        const filter = {
            destinationJurisdiction: String(record.destinationJurisdiction || "").toUpperCase(),
            originJurisdiction: String(record.originJurisdiction || "").toUpperCase(),
            nationalTariffLine: String(record.nationalTariffLine || ""),
            sourceId: String(record.sourceId || "").toUpperCase(),
            effectiveDate: new Date(record.effectiveDate),
        };

        try {
            const existing = await TariffRecord.findOne(filter).lean();
            const recordWithBatch = { ...record, importBatchId: batch._id };
            if (!existing) {
                await TariffRecord.create(recordWithBatch);
                summary.inserted += 1;
            } else {
                rollbackRecords.push({ modelName: "TariffRecord", filter, previousData: existing });
                await TariffRecord.updateOne(filter, { $set: recordWithBatch }, { runValidators: true });
                summary.updated += 1;
            }
        } catch (error) {
            summary.errors += 1;
            errors.push(`${filter.destinationJurisdiction}:${filter.nationalTariffLine}: ${error.message}`);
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

importTariffRecords()
    .catch((error) => {
        console.error(`Tariff import failed: ${error.message}`);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.connection.close();
    });

export { validateTariffRecords };
