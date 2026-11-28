import dotenv from "dotenv";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";

import connectDB from "../config/db.js";
import {
    runExchangeRateUpdateJob,
    runFailedJobRetryCheck,
    runRegulatoryCheckJob,
    runStaleRecordDetectionJob,
    runTariffCheckJob,
    runTradeStatisticsSyncJob,
} from "../services/integrationJobService.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const jobName = process.argv[2] || "";
const payload = process.argv[3] ? JSON.parse(process.argv[3]) : {};

const jobs = {
    "daily-regulatory": runRegulatoryCheckJob,
    "daily-exchange-rates": runExchangeRateUpdateJob,
    "weekly-tariffs": runTariffCheckJob,
    "trade-statistics": runTradeStatisticsSyncJob,
    "stale-records": runStaleRecordDetectionJob,
    "failed-job-retry": runFailedJobRetryCheck,
};

const run = async () => {
    if (!jobs[jobName]) {
        throw new Error(`Unknown integration job '${jobName}'.`);
    }

    await connectDB();
    const result = await jobs[jobName](payload);
    console.log(JSON.stringify({ jobName, result }, null, 2));
};

run()
    .catch((error) => {
        console.error(`Integration job failed: ${error.message}`);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.connection.close();
    });
