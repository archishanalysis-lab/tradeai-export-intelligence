import mongoose from "mongoose";

const masterDataImportBatchSchema = new mongoose.Schema(
    {
        batchKey: { type: String, required: true, unique: true, trim: true },
        dataset: { type: String, required: true, trim: true },
        sourceId: { type: String, trim: true, uppercase: true, default: "" },
        sourceVersion: { type: String, trim: true, default: "" },
        status: {
            type: String,
            enum: ["staged", "validating", "validation_failed", "applied", "failed", "rolled_back"],
            default: "staged",
        },
        mode: { type: String, enum: ["seed", "manual-import", "api-sync"], default: "seed" },
        counts: {
            inserted: { type: Number, default: 0 },
            updated: { type: Number, default: 0 },
            skipped: { type: Number, default: 0 },
            errors: { type: Number, default: 0 },
        },
        validationErrors: [{ type: String, trim: true }],
        duplicateKeys: [{ type: String, trim: true }],
        rollbackRecords: [
            {
                modelName: { type: String, trim: true },
                filter: { type: mongoose.Schema.Types.Mixed },
                previousData: { type: mongoose.Schema.Types.Mixed },
            },
        ],
        appliedAt: { type: Date },
        rolledBackAt: { type: Date },
    },
    { timestamps: true },
);

masterDataImportBatchSchema.index({ dataset: 1, status: 1, createdAt: -1 });
masterDataImportBatchSchema.index({ sourceId: 1, sourceVersion: 1 });

export default mongoose.model("MasterDataImportBatch", masterDataImportBatchSchema);
