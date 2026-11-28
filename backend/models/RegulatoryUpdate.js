import mongoose from "mongoose";

const regulatoryUpdateSchema = new mongoose.Schema(
    {
        notificationNumber: { type: String, required: true, trim: true },
        issuingAuthority: { type: String, required: true, trim: true },
        jurisdiction: { type: String, required: true, trim: true, uppercase: true },
        regulationType: {
            type: String,
            enum: ["notification", "public_notice", "trade_notice", "circular", "order", "standard", "advisory", "other"],
            default: "notification",
        },
        title: { type: String, trim: true, default: "" },
        publicationDate: { type: Date },
        effectiveDate: { type: Date },
        expiryDate: { type: Date },
        status: { type: String, enum: ["draft", "active", "future", "expired", "superseded", "withdrawn"], default: "active" },
        supersedes: [{ type: String, trim: true }],
        affectedHsCodes: [{ type: String, trim: true, match: /^\d{2,10}$/ }],
        affectedHsRanges: [
            {
                from: { type: String, trim: true, match: /^\d{2,10}$/ },
                to: { type: String, trim: true, match: /^\d{2,10}$/ },
            },
        ],
        affectedCountries: [{ type: String, trim: true, uppercase: true }],
        originJurisdictions: [{ type: String, trim: true, uppercase: true }],
        destinationJurisdictions: [{ type: String, trim: true, uppercase: true }],
        direction: { type: String, enum: ["import", "export", "both", "unknown"], default: "unknown" },
        productAttributes: {
            material: [{ type: String, trim: true, lowercase: true }],
            composition: [{ type: String, trim: true, lowercase: true }],
            function: [{ type: String, trim: true, lowercase: true }],
            form: [{ type: String, trim: true, lowercase: true }],
            endUse: [{ type: String, trim: true, lowercase: true }],
            keywords: [{ type: String, trim: true, lowercase: true }],
        },
        restrictionType: { type: String, trim: true, default: "" },
        policyStatus: { type: String, enum: ["free", "restricted", "prohibited", "conditional", "unknown"], default: "unknown" },
        policyCondition: { type: String, trim: true, default: "" },
        licenceRequirement: { type: String, trim: true, default: "" },
        certificateRequirements: [{ type: String, trim: true }],
        inspectionRequirements: [{ type: String, trim: true }],
        testingRequirements: [{ type: String, trim: true }],
        labellingRequirements: [{ type: String, trim: true }],
        documentRequirements: [{ type: String, trim: true }],
        responsibleAuthorities: [{ type: String, trim: true }],
        exemptions: [
            {
                condition: { type: String, trim: true, default: "" },
                hsCodes: [{ type: String, trim: true, match: /^\d{2,10}$/ }],
                originJurisdictions: [{ type: String, trim: true, uppercase: true }],
                destinationJurisdictions: [{ type: String, trim: true, uppercase: true }],
                valueThreshold: { type: Number, min: 0 },
                quantityThreshold: { type: Number, min: 0 },
                notes: { type: String, trim: true, default: "" },
            },
        ],
        thresholds: {
            minValue: { type: Number, min: 0 },
            maxValue: { type: Number, min: 0 },
            minQuantity: { type: Number, min: 0 },
            maxQuantity: { type: Number, min: 0 },
            currency: { type: String, trim: true, uppercase: true, default: "" },
            unit: { type: String, trim: true, default: "" },
        },
        sourceDocumentUrl: { type: String, trim: true, default: "" },
        sourceDocumentChecksum: { type: String, trim: true, default: "" },
        sourceDocumentText: { type: String, trim: true, default: "" },
        extractedSummary: { type: String, trim: true, default: "" },
        aiDraftSummary: { type: String, trim: true, default: "" },
        reviewStatus: { type: String, enum: ["unreviewed", "source-linked", "reviewed", "published", "rejected", "unpublished"], default: "source-linked" },
        reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
        reviewedAt: { type: Date },
        supersededBy: { type: String, trim: true, default: "" },
        publishedAt: { type: Date },
        unpublishedAt: { type: Date },
        confidence: { type: Number, min: 0, max: 1, default: 0.5 },
        sourceId: { type: String, required: true, trim: true, uppercase: true },
        sourceAuthority: { type: String, required: true, trim: true },
        retrievedAt: { type: Date, required: true },
        sourcePeriod: { type: String, trim: true, default: "" },
        freshnessState: { type: String, enum: ["fresh", "stale", "expired", "unknown"], default: "unknown" },
        classification: { type: String, enum: ["live", "synchronized", "master", "derived", "sample", "unavailable"], default: "synchronized" },
        completenessStatus: { type: String, enum: ["complete", "partial", "indicative", "unavailable"], default: "partial" },
        warnings: [{ type: String, trim: true }],
        rawArchiveId: { type: mongoose.Schema.Types.ObjectId, ref: "SourceRawArchive" },
        importBatchId: { type: mongoose.Schema.Types.ObjectId, ref: "MasterDataImportBatch" },
    },
    { timestamps: true },
);

regulatoryUpdateSchema.index({ sourceId: 1, notificationNumber: 1, issuingAuthority: 1 }, { unique: true });
regulatoryUpdateSchema.index({ jurisdiction: 1, publicationDate: -1 });
regulatoryUpdateSchema.index({ affectedHsCodes: 1, effectiveDate: -1 });
regulatoryUpdateSchema.index({ jurisdiction: 1, status: 1, reviewStatus: 1, effectiveDate: -1 });
regulatoryUpdateSchema.index({ direction: 1, originJurisdictions: 1 });
regulatoryUpdateSchema.index({ direction: 1, destinationJurisdictions: 1 });
regulatoryUpdateSchema.index({ sourceDocumentChecksum: 1 });

export default mongoose.model("RegulatoryUpdate", regulatoryUpdateSchema);
