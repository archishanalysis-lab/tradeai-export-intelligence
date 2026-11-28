import mongoose from "mongoose";

const tradeStatisticSchema = new mongoose.Schema(
    {
        reporterCountry: { type: String, required: true, trim: true, uppercase: true },
        partnerCountry: { type: String, required: true, trim: true, uppercase: true },
        hsVersion: { type: String, trim: true, default: "HS" },
        hsCode: { type: String, required: true, trim: true, match: /^\d{2,10}$/ },
        tradeFlow: { type: String, required: true, trim: true, uppercase: true },
        year: { type: Number, required: true, min: 1900 },
        month: { type: Number, min: 1, max: 12 },
        value: { type: Number, default: 0 },
        currency: { type: String, trim: true, uppercase: true, default: "USD" },
        quantity: { type: Number, default: 0 },
        quantityUnit: { type: String, trim: true, uppercase: true, default: "" },
        netWeight: { type: Number, default: 0 },
        sourcePeriod: { type: String, required: true, trim: true },
        revisionStatus: { type: String, enum: ["final", "provisional", "revised", "unknown"], default: "unknown" },
        retrievedAt: { type: Date, required: true },
        sourceId: { type: String, required: true, trim: true, uppercase: true },
        sourceAuthority: { type: String, required: true, trim: true },
        freshnessState: { type: String, enum: ["fresh", "stale", "expired", "unknown"], default: "unknown" },
        classification: { type: String, enum: ["live", "synchronized", "master", "derived", "sample", "unavailable"], default: "synchronized" },
        completenessStatus: { type: String, enum: ["complete", "partial", "indicative", "unavailable"], default: "partial" },
        warnings: [{ type: String, trim: true }],
        importBatchId: { type: mongoose.Schema.Types.ObjectId, ref: "MasterDataImportBatch" },
        rawArchiveId: { type: mongoose.Schema.Types.ObjectId, ref: "SourceRawArchive" },
    },
    { timestamps: true },
);

tradeStatisticSchema.index(
    { sourceId: 1, reporterCountry: 1, partnerCountry: 1, hsCode: 1, tradeFlow: 1, sourcePeriod: 1 },
    { unique: true },
);
tradeStatisticSchema.index({ reporterCountry: 1, partnerCountry: 1, hsCode: 1, year: -1 });
tradeStatisticSchema.index({ freshnessState: 1, retrievedAt: -1 });

export default mongoose.model("TradeStatistic", tradeStatisticSchema);
