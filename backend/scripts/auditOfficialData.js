import dotenv from "dotenv";
import mongoose from "mongoose";
import path from "path";
import { fileURLToPath } from "url";

import connectDB from "../config/db.js";
import { auditOfficialData } from "../services/officialDataWorkflowService.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

dotenv.config({ path: path.join(__dirname, "..", ".env") });

const run = async () => {
    await connectDB();
    const result = await auditOfficialData();
    console.log(JSON.stringify(result, null, 2));
};

run()
    .catch((error) => {
        console.error(`Official data audit failed: ${error.message}`);
        process.exitCode = 1;
    })
    .finally(async () => {
        await mongoose.connection.close();
    });
