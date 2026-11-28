import dotenv from "dotenv";
import fs from "fs/promises";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";

import connectDB from "../config/db.js";
import { importOfficialDataset } from "../services/officialDataWorkflowService.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const args = process.argv.slice(2);
const getArg = (name) => {
    const prefix = `--${name}=`;
    const match = args.find((arg) => arg.startsWith(prefix));
    return match ? match.slice(prefix.length) : "";
};

const run = async () => {
    const dataset = getArg("dataset");
    const file = getArg("file");
    const contextFile = getArg("context");
    const apply = args.includes("--apply");

    if (!dataset || !file) {
        throw new Error("Usage: node scripts/importOfficialData.js --dataset=hs|tariff|regulatory --file=path.json|path.csv [--context=context.json] [--apply]");
    }

    const context = contextFile ? JSON.parse((await fs.readFile(path.resolve(process.cwd(), contextFile), "utf8")).replace(/^\uFEFF/, "")) : {};
    await connectDB();
    const result = await importOfficialDataset({ dataset, filePath: file, apply, context });
    console.log(JSON.stringify(result, null, 2));
};

run()
    .catch((error) => {
        console.error(`Official data import failed: ${error.message}`);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.connection.close();
    });
