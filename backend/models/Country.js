import mongoose from "mongoose";

const SOURCE_TYPES = ["official-reference", "official-api", "official-document", "curated-rule-engine", "api-backed", "demo-sample"];

const countrySchema = new mongoose.Schema(
    {
        countryName: { type: String, required: true, trim: true },
        officialName: { type: String, trim: true, default: "" },
        commonNames: [{ type: String, trim: true }],
        iso2: { type: String, required: true, trim: true, uppercase: true, minlength: 2, maxlength: 2 },
        iso3: { type: String, required: true, unique: true, trim: true, uppercase: true, minlength: 3, maxlength: 3 },
        numericCode: { type: String, required: true, trim: true, match: /^\d{3}$/ },
        comtradeCode: { type: String, required: true, trim: true, match: /^\d{1,3}$/ },
        customsTerritory: { type: String, trim: true, default: "" },
        region: { type: String, required: true, trim: true },
        subRegion: { type: String, required: true, trim: true },
        currency: { type: String, required: true, trim: true, uppercase: true, minlength: 3, maxlength: 3 },
        timezone: { type: String, trim: true, default: "" },
        tradeBlocs: [{ type: String, trim: true }],
        preferentialAgreements: [{ type: String, trim: true }],
        customsAuthority: { type: String, trim: true, default: "" },
        tradeAuthority: { type: String, trim: true, default: "" },
        regulatoryAuthorities: [
            {
                name: { type: String, trim: true },
                type: { type: String, trim: true },
                url: { type: String, trim: true },
            },
        ],
        officialTradePortals: [
            {
                name: { type: String, trim: true },
                url: { type: String, trim: true },
            },
        ],
        focusMarket: { type: Boolean, default: false },
        corridorType: { type: String, enum: ["source", "target", "both", "none"], default: "target" },
        status: { type: String, enum: ["active", "inactive", "deprecated", "pending-review"], default: "active" },
        isActive: { type: Boolean, default: true },
        sourceId: { type: String, required: true, trim: true, uppercase: true, default: "ISO-3166" },
        sourceType: { type: String, enum: SOURCE_TYPES, required: true },
        sourceLabel: { type: String, required: true, trim: true },
        sourceVersion: { type: String, trim: true, default: "current" },
        sourceUrl: { type: String, trim: true, default: "" },
        effectiveFrom: { type: Date, default: () => new Date("1970-01-01T00:00:00.000Z") },
        effectiveTo: { type: Date },
        lastReviewedAt: { type: Date, required: true },
        lastVerifiedAt: { type: Date },
        importBatchId: { type: mongoose.Schema.Types.ObjectId, ref: "MasterDataImportBatch" },
    },
    { timestamps: true },
);

countrySchema.index({ focusMarket: 1, isActive: 1, countryName: 1 });
countrySchema.index({ iso2: 1 });
countrySchema.index({ iso3: 1, status: 1, effectiveFrom: -1 });
countrySchema.index({ countryName: "text", officialName: "text", commonNames: "text", customsAuthority: "text", tradeAuthority: "text" });

export default mongoose.model("Country", countrySchema);
