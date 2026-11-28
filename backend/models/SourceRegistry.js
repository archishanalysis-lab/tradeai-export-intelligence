import mongoose from "mongoose";

const sourceRegistrySchema = new mongoose.Schema(
    {
        sourceId: { type: String, required: true, unique: true, trim: true, uppercase: true },
        authorityName: { type: String, required: true, trim: true },
        sourceType: {
            type: String,
            enum: ["official-reference", "official-api", "official-document", "curated-rule-engine", "api-backed", "demo-sample"],
            required: true,
        },
        jurisdiction: { type: String, trim: true, uppercase: true, default: "GLOBAL" },
        officialEndpoint: { type: String, trim: true, default: "" },
        documentLocation: { type: String, trim: true, default: "" },
        accessMethod: { type: String, enum: ["public-web", "public-api", "restricted-api", "manual-review", "internal-curation"], default: "manual-review" },
        licenceUseRestriction: { type: String, required: true, trim: true },
        updateFrequency: { type: String, enum: ["real-time", "daily", "weekly", "monthly", "quarterly", "annual", "irregular", "manual"], default: "manual" },
        lastSuccessfulSyncAt: { type: Date },
        lastCheckedAt: { type: Date },
        reliability: { type: String, enum: ["official", "official-derived", "curated", "sample", "unknown"], default: "unknown" },
        requiresAuthentication: { type: Boolean, default: false },
        isActive: { type: Boolean, default: true },
        notes: { type: String, trim: true, default: "" },
    },
    { timestamps: true },
);

sourceRegistrySchema.index({ jurisdiction: 1, sourceType: 1, isActive: 1 });
sourceRegistrySchema.index({ reliability: 1, lastCheckedAt: -1 });

export default mongoose.model("SourceRegistry", sourceRegistrySchema);
