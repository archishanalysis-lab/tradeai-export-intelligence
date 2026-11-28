import mongoose from "mongoose";

const tradeCodeSchema = new mongoose.Schema(
    {
        directoryType: {
            type: String,
            required: true,
            enum: [
                "currency",
                "unit-of-quantity",
                "transport-mode",
                "port",
                "customs-location",
                "incoterm",
                "document-type",
                "licensing-authority",
                "certification-authority",
            ],
        },
        code: { type: String, required: true, trim: true, uppercase: true },
        version: { type: String, required: true, trim: true },
        jurisdiction: { type: String, trim: true, uppercase: true, default: "GLOBAL" },
        name: { type: String, required: true, trim: true },
        description: { type: String, trim: true, default: "" },
        parentCode: { type: String, trim: true, uppercase: true, default: "" },
        aliases: [{ type: String, trim: true, lowercase: true }],
        effectiveFrom: { type: Date, required: true },
        effectiveTo: { type: Date },
        status: { type: String, enum: ["active", "inactive", "deprecated", "pending-review"], default: "active" },
        replacementCode: { type: String, trim: true, uppercase: true, default: "" },
        sourceId: { type: String, required: true, trim: true, uppercase: true },
        sourceVersion: { type: String, required: true, trim: true },
        lastVerifiedAt: { type: Date, required: true },
        importBatchId: { type: mongoose.Schema.Types.ObjectId, ref: "MasterDataImportBatch" },
    },
    { timestamps: true },
);

tradeCodeSchema.index({ directoryType: 1, jurisdiction: 1, version: 1, code: 1 }, { unique: true });
tradeCodeSchema.index({ directoryType: 1, status: 1, name: 1 });
tradeCodeSchema.index({ name: "text", description: "text", aliases: "text", code: "text" });

export default mongoose.model("TradeCode", tradeCodeSchema);
