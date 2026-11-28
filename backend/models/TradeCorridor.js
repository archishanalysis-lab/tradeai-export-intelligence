import mongoose from "mongoose";

const SOURCE_TYPES = ["official-reference", "official-api", "official-document", "curated-rule-engine", "api-backed", "demo-sample"];

const tradeCorridorSchema = new mongoose.Schema(
    {
        sourceCountryIso3: { type: String, required: true, trim: true, uppercase: true, minlength: 3, maxlength: 3 },
        targetCountryIso3: { type: String, required: true, trim: true, uppercase: true, minlength: 3, maxlength: 3 },
        corridorName: { type: String, required: true, trim: true },
        regionGroup: { type: String, required: true, trim: true },
        priorityLevel: { type: String, enum: ["low", "medium", "high", "strategic"], default: "medium" },
        mainExportCategories: [{ type: String, trim: true }],
        mainImportCategories: [{ type: String, trim: true }],
        paymentRiskLevel: { type: String, enum: ["low", "medium", "high", "unknown"], default: "unknown" },
        logisticsNote: { type: String, required: true, trim: true },
        complianceNote: { type: String, required: true, trim: true },
        effectiveFrom: { type: Date, default: () => new Date("2026-01-01T00:00:00.000Z") },
        effectiveTo: { type: Date },
        status: { type: String, enum: ["active", "inactive", "deprecated", "pending-review"], default: "active" },
        isActive: { type: Boolean, default: true },
        sourceId: { type: String, required: true, trim: true, uppercase: true, default: "TRADEAI-CURATED" },
        sourceType: { type: String, enum: SOURCE_TYPES, required: true },
        sourceLabel: { type: String, required: true, trim: true },
        sourceVersion: { type: String, trim: true, default: "Phase 1 v1" },
        sourceUrl: { type: String, trim: true, default: "" },
        lastReviewedAt: { type: Date, required: true },
        lastVerifiedAt: { type: Date },
        importBatchId: { type: mongoose.Schema.Types.ObjectId, ref: "MasterDataImportBatch" },
    },
    { timestamps: true },
);

tradeCorridorSchema.index({ sourceCountryIso3: 1, targetCountryIso3: 1 }, { unique: true });
tradeCorridorSchema.index({ regionGroup: 1, priorityLevel: 1, isActive: 1 });
tradeCorridorSchema.index({ sourceId: 1, sourceVersion: 1, status: 1 });

export default mongoose.model("TradeCorridor", tradeCorridorSchema);
