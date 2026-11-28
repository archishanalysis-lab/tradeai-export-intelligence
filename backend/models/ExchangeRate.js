import mongoose from "mongoose";

const exchangeRateSchema = new mongoose.Schema(
    {
        baseCurrency: { type: String, required: true, trim: true, uppercase: true },
        quoteCurrency: { type: String, required: true, trim: true, uppercase: true },
        rate: { type: Number, required: true, min: 0 },
        sourcePeriod: { type: String, required: true, trim: true },
        effectiveDate: { type: Date, required: true },
        retrievedAt: { type: Date, required: true },
        sourceId: { type: String, required: true, trim: true, uppercase: true },
        sourceAuthority: { type: String, required: true, trim: true },
        freshnessState: { type: String, enum: ["fresh", "stale", "expired", "unknown"], default: "unknown" },
        classification: { type: String, enum: ["live", "synchronized", "master", "derived", "sample", "unavailable"], default: "synchronized" },
        completenessStatus: { type: String, enum: ["complete", "partial", "indicative", "unavailable"], default: "complete" },
        warnings: [{ type: String, trim: true }],
        rawArchiveId: { type: mongoose.Schema.Types.ObjectId, ref: "SourceRawArchive" },
    },
    { timestamps: true },
);

exchangeRateSchema.index({ baseCurrency: 1, quoteCurrency: 1, sourcePeriod: 1, sourceId: 1 }, { unique: true });
exchangeRateSchema.index({ freshnessState: 1, retrievedAt: -1 });

export default mongoose.model("ExchangeRate", exchangeRateSchema);
