import mongoose from "mongoose";

const SOURCE_TYPES = ["official-reference", "official-api", "official-document", "curated-rule-engine", "api-backed", "demo-sample"];

const guidanceSchema = new mongoose.Schema(
    {
        guidanceType: { type: String, required: true, enum: ["compliance", "documents", "payment", "logistics"] },
        countryIso3: { type: String, required: true, trim: true, uppercase: true, minlength: 3, maxlength: 3 },
        productCategory: { type: String, required: true, trim: true },
        hsCodePrefix: { type: String, trim: true, default: "", match: /^$|^\d{2,10}$/ },
        title: { type: String, required: true, trim: true },
        notes: [{ type: String, required: true, trim: true }],
        riskLevel: { type: String, enum: ["low", "medium", "high", "unknown"], default: "unknown" },
        requiredDocuments: [{ type: String, trim: true }],
        possibleCertificates: [{ type: String, trim: true }],
        disclaimer: { type: String, required: true, trim: true },
        effectiveFrom: { type: Date, default: () => new Date("2026-01-01T00:00:00.000Z") },
        effectiveTo: { type: Date },
        status: { type: String, enum: ["active", "inactive", "deprecated", "pending-review"], default: "active" },
        sourceId: { type: String, required: true, trim: true, uppercase: true, default: "TRADEAI-CURATED" },
        sourceType: { type: String, enum: SOURCE_TYPES, required: true },
        sourceLabel: { type: String, required: true, trim: true },
        sourceVersion: { type: String, trim: true, default: "Phase 1 v1" },
        sourceUrl: { type: String, trim: true, default: "" },
        lastReviewedAt: { type: Date, required: true },
        lastVerifiedAt: { type: Date },
        isActive: { type: Boolean, default: true },
        importBatchId: { type: mongoose.Schema.Types.ObjectId, ref: "MasterDataImportBatch" },
    },
    { timestamps: true },
);

guidanceSchema.index({ guidanceType: 1, countryIso3: 1, productCategory: 1, hsCodePrefix: 1 });
guidanceSchema.index(
    { guidanceType: 1, countryIso3: 1, productCategory: 1, hsCodePrefix: 1, title: 1 },
    { unique: true },
);
guidanceSchema.index({ sourceId: 1, sourceVersion: 1, status: 1 });

export default mongoose.model("Guidance", guidanceSchema);
