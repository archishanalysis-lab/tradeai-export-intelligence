import mongoose from "mongoose";

const tariffRecordSchema = new mongoose.Schema(
    {
        destinationJurisdiction: { type: String, required: true, trim: true, uppercase: true },
        originJurisdiction: { type: String, required: true, trim: true, uppercase: true },
        nationalTariffLine: { type: String, required: true, trim: true, match: /^\d{6,10}$/ },
        hsVersion: { type: String, trim: true, default: "HS" },
        mfnRate: { type: String, trim: true, default: "" },
        preferentialRate: { type: String, trim: true, default: "" },
        boundRate: { type: String, trim: true, default: "" },
        basicCustomsDuty: { type: String, trim: true, default: "" },
        surcharge: { type: String, trim: true, default: "" },
        cess: { type: String, trim: true, default: "" },
        vatGstImportTax: { type: String, trim: true, default: "" },
        preferenceProgram: { type: String, trim: true, default: "" },
        additionalDuties: [{ type: String, trim: true }],
        dutyComponents: [
            {
                componentType: {
                    type: String,
                    enum: [
                        "mfn",
                        "preferential",
                        "bound",
                        "basic_customs_duty",
                        "additional_customs_duty",
                        "surcharge",
                        "cess",
                        "vat_gst_import_tax",
                        "anti_dumping",
                        "safeguard",
                        "quota",
                        "specific_duty",
                        "other",
                    ],
                    required: true,
                },
                label: { type: String, trim: true, default: "" },
                rateType: {
                    type: String,
                    enum: ["percentage", "specific", "compound", "fixed", "indicator"],
                    required: true,
                },
                rate: { type: Number, min: 0 },
                amount: { type: Number, min: 0 },
                currency: { type: String, trim: true, uppercase: true, default: "" },
                unit: { type: String, trim: true, default: "" },
                taxBase: {
                    type: String,
                    enum: ["customs_value", "assessable_value", "duty_paid_value", "quantity", "none"],
                    default: "assessable_value",
                },
                appliesWhen: { type: String, trim: true, default: "" },
                isPreferential: { type: Boolean, default: false },
                requiresRulesOfOriginVerification: { type: Boolean, default: false },
                sourceRecord: { type: String, trim: true, default: "" },
                notes: { type: String, trim: true, default: "" },
            },
        ],
        antiDumpingIndicator: { type: Boolean, default: false },
        safeguardIndicator: { type: Boolean, default: false },
        quotaIndicator: { type: Boolean, default: false },
        tradeAgreement: { type: String, trim: true, default: "" },
        effectiveDate: { type: Date },
        expiryDate: { type: Date },
        requiresRulesOfOriginVerification: { type: Boolean, default: true },
        sourceId: { type: String, required: true, trim: true, uppercase: true },
        sourceAuthority: { type: String, required: true, trim: true },
        sourceRecordId: { type: String, trim: true, default: "" },
        sourceUrl: { type: String, trim: true, default: "" },
        retrievedAt: { type: Date, required: true },
        lastVerifiedAt: { type: Date },
        sourcePeriod: { type: String, trim: true, default: "" },
        freshnessState: { type: String, enum: ["fresh", "stale", "expired", "unknown"], default: "unknown" },
        classification: { type: String, enum: ["live", "synchronized", "master", "derived", "sample", "unavailable"], default: "synchronized" },
        completenessStatus: { type: String, enum: ["complete", "partial", "indicative", "unavailable"], default: "indicative" },
        confidence: { type: Number, min: 0, max: 1, default: 0.5 },
        isActive: { type: Boolean, default: true },
        notes: { type: String, trim: true, default: "" },
        warnings: [{ type: String, trim: true }],
        rawArchiveId: { type: mongoose.Schema.Types.ObjectId, ref: "SourceRawArchive" },
        importBatchId: { type: mongoose.Schema.Types.ObjectId, ref: "MasterDataImportBatch" },
    },
    { timestamps: true },
);

tariffRecordSchema.index(
    { destinationJurisdiction: 1, originJurisdiction: 1, nationalTariffLine: 1, sourceId: 1, effectiveDate: -1 },
    { unique: true },
);
tariffRecordSchema.index({ freshnessState: 1, retrievedAt: -1 });
tariffRecordSchema.index({ destinationJurisdiction: 1, nationalTariffLine: 1, effectiveDate: -1, expiryDate: 1, isActive: 1 });
tariffRecordSchema.index({ sourceId: 1, sourceRecordId: 1 });

export default mongoose.model("TariffRecord", tariffRecordSchema);
