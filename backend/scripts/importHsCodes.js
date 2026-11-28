import dotenv from "dotenv";
import fs from "fs/promises";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";

import connectDB from "../config/db.js";
import HsCode from "../models/HsCode.js";
import MasterDataImportBatch from "../models/MasterDataImportBatch.js";
import { validateHsRecords } from "./validateMasterData.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const inputFile = process.argv[2];
const apply = process.argv.includes("--apply");

const readInput = async () => {
    if (!inputFile) throw new Error("Usage: node scripts/importHsCodes.js <file.json> [--apply]");
    const resolved = path.resolve(process.cwd(), inputFile);
    const records = JSON.parse(await fs.readFile(resolved, "utf8"));
    if (!Array.isArray(records)) throw new Error("HS import file must contain an array of records.");
    return { resolved, records };
};

const keyFor = (record = {}) => ({
    hsVersion: record.hsVersion || "HS 2022",
    jurisdiction: record.jurisdiction || "INTL",
    hsCode: record.hsCode,
});

const importHsCodes = async () => {
    const { resolved, records } = await readInput();
    const { normalizedRecords, errors, duplicateKeys } = validateHsRecords(records);

    await connectDB();
    const batch = await MasterDataImportBatch.create({
        batchKey: `hs-import-${new Date().toISOString()}`,
        dataset: "hs-codes",
        sourceId: normalizedRecords[0]?.sourceId || "WCO-HS",
        sourceVersion: normalizedRecords[0]?.sourceVersion || "import",
        status: errors.length ? "validation_failed" : "staged",
        mode: "manual-import",
        validationErrors: errors,
        duplicateKeys,
        counts: { inserted: 0, updated: 0, skipped: 0, errors: errors.length },
    });

    if (errors.length || !apply) {
        console.log(JSON.stringify({
            success: !errors.length,
            applied: false,
            inputFile: resolved,
            batchId: batch._id,
            duplicateKeys,
            validationErrors: errors,
            recordCount: normalizedRecords.length,
        }, null, 2));
        return;
    }

    const summary = { inserted: 0, updated: 0, skipped: 0, errors: 0 };
    const rollbackRecords = [];

    for (const record of normalizedRecords) {
        const filter = keyFor(record);
        try {
            const existing = await HsCode.findOne(filter).lean();
            if (!existing) {
                await HsCode.create({ ...record, importBatchId: batch._id });
                summary.inserted += 1;
            } else {
                rollbackRecords.push({ modelName: HsCode.modelName, filter, previousData: existing });
                await HsCode.updateOne(filter, { $set: { ...record, importBatchId: batch._id } }, { runValidators: true });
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

    console.log(JSON.stringify({
        success: summary.errors === 0,
        applied: true,
        batchId: batch._id,
        summary,
        rollbackRecords: rollbackRecords.length,
    }, null, 2));
};

importHsCodes()
    .catch((error) => {
        console.error(`HS import failed: ${error.message}`);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.connection.close();
    });
