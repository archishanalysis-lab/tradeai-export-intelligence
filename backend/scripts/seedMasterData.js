import dotenv from "dotenv";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";

import connectDB from "../config/db.js";
import Country from "../models/Country.js";
import Guidance from "../models/Guidance.js";
import HsCode from "../models/HsCode.js";
import MasterDataImportBatch from "../models/MasterDataImportBatch.js";
import SourceRegistry from "../models/SourceRegistry.js";
import TradeCode from "../models/TradeCode.js";
import TradeCorridor from "../models/TradeCorridor.js";
import { loadAndValidateMasterData } from "./validateMasterData.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const normalizeValue = (value) => {
    if (value instanceof Date) return value.toISOString();
    if (Array.isArray(value)) return value.map(normalizeValue);
    if (value && typeof value === "object") {
        return Object.fromEntries(Object.entries(value).map(([key, item]) => [key, normalizeValue(item)]));
    }
    return value;
};

const existingMatchesSeed = (existing, record) =>
    Object.keys(record).every(
        (key) => JSON.stringify(normalizeValue(existing[key])) === JSON.stringify(normalizeValue(record[key])),
    );

async function upsertRecords({ label, model, records, keyFor, batch }) {
    const summary = { inserted: 0, updated: 0, skipped: 0, errors: 0 };
    const rollbackRecords = [];

    for (const record of records) {
        const filter = keyFor(record);
        const recordWithBatch = batch?._id ? { ...record, importBatchId: batch._id } : record;

        try {
            const existing = await model.findOne(filter).lean();
            if (!existing) {
                await model.create(recordWithBatch);
                summary.inserted += 1;
            } else if (existingMatchesSeed(existing, recordWithBatch)) {
                summary.skipped += 1;
            } else {
                rollbackRecords.push({
                    modelName: model.modelName,
                    filter,
                    previousData: existing,
                });
                await model.updateOne(filter, { $set: recordWithBatch }, { runValidators: true });
                summary.updated += 1;
            }
        } catch (error) {
            summary.errors += 1;
            console.error(`${label} ${JSON.stringify(filter)}: ${error.message}`);
        }
    }

    console.log(`${label}:`, summary);
    return { ...summary, rollbackRecords };
}

const addSummaries = (summaries) =>
    summaries.reduce(
        (total, summary) => ({
            inserted: total.inserted + summary.inserted,
            updated: total.updated + summary.updated,
            skipped: total.skipped + summary.skipped,
            errors: total.errors + summary.errors,
        }),
        { inserted: 0, updated: 0, skipped: 0, errors: 0 },
    );

async function seedMasterData() {
    if (process.env.NODE_ENV === "production" && process.env.ALLOW_MASTER_SEED !== "true") {
        throw new Error("Production master seed blocked. Set ALLOW_MASTER_SEED=true only for an approved deployment run.");
    }

    const { data, sourceRegistry, tradeCodes, errors, duplicateKeys } = await loadAndValidateMasterData();
    if (errors.length) throw new Error(`Master-data validation returned ${errors.length} error(s). Run npm run validate:master.`);

    await connectDB();

    const batch = await MasterDataImportBatch.create({
        batchKey: `master-seed-${new Date().toISOString()}`,
        dataset: "trade-master-data",
        sourceId: "TRADEAI-CURATED",
        sourceVersion: "Phase 1 v1",
        status: "validating",
        mode: "seed",
        duplicateKeys,
    });

    const summaries = await Promise.all([
        upsertRecords({ label: "Sources", model: SourceRegistry, records: sourceRegistry, keyFor: (record) => ({ sourceId: record.sourceId }), batch }),
        upsertRecords({
            label: "Trade codes",
            model: TradeCode,
            records: tradeCodes,
            keyFor: (record) => ({
                directoryType: record.directoryType,
                jurisdiction: record.jurisdiction || "GLOBAL",
                version: record.version,
                code: record.code,
            }),
            batch,
        }),
        upsertRecords({
            label: "Countries",
            model: Country,
            records: data.countries,
            keyFor: (record) => ({ iso3: record.iso3 }),
            batch,
        }),
        upsertRecords({
            label: "HS codes",
            model: HsCode,
            records: data.hsCodes,
            keyFor: (record) => ({
                hsVersion: record.hsVersion || "HS 2022",
                jurisdiction: record.jurisdiction || "INTL",
                hsCode: record.hsCode,
            }),
            batch,
        }),
        upsertRecords({
            label: "Trade corridors",
            model: TradeCorridor,
            records: data.tradeCorridors,
            keyFor: (record) => ({ sourceCountryIso3: record.sourceCountryIso3, targetCountryIso3: record.targetCountryIso3 }),
            batch,
        }),
        upsertRecords({
            label: "Guidance",
            model: Guidance,
            records: data.guidance,
            keyFor: (record) => ({
                guidanceType: record.guidanceType,
                countryIso3: record.countryIso3,
                productCategory: record.productCategory,
                hsCodePrefix: record.hsCodePrefix,
                title: record.title,
            }),
            batch,
        }),
    ]);

    const total = addSummaries(summaries);
    const rollbackRecords = summaries.flatMap((summary) => summary.rollbackRecords || []);
    await MasterDataImportBatch.findByIdAndUpdate(batch._id, {
        status: total.errors ? "failed" : "applied",
        counts: total,
        rollbackRecords,
        appliedAt: total.errors ? undefined : new Date(),
    });
    console.log("Master-data seed summary:", total);
    if (total.errors) process.exitCode = 1;
}

seedMasterData()
    .catch((error) => {
        console.error(`Master-data seed failed: ${error.message}`);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.connection.close();
    });
