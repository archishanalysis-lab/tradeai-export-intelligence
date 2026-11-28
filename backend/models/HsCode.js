import mongoose from "mongoose";

const SOURCE_TYPES = ["official-reference", "official-api", "official-document", "curated-rule-engine", "api-backed", "demo-sample"];

const hsCodeSchema = new mongoose.Schema(
    {
        hsCode: { type: String, required: true, trim: true, match: /^\d{2,10}$/ },
        hsVersion: { type: String, required: true, trim: true, default: "HS 2022" },
        jurisdiction: { type: String, required: true, trim: true, uppercase: true, default: "INTL" },
        level: { type: Number, required: true, enum: [2, 4, 6, 8, 10] },
        chapterCode: { type: String, required: true, trim: true, match: /^\d{2}$/ },
        headingCode: { type: String, trim: true, default: "", match: /^$|^\d{4}$/ },
        subheadingCode: { type: String, trim: true, default: "", match: /^$|^\d{6,10}$/ },
        nationalTariffLine: { type: String, trim: true, default: "", match: /^$|^\d{8,10}$/ },
        description: { type: String, required: true, trim: true },
        officialDescription: { type: String, trim: true, default: "" },
        shortName: { type: String, required: true, trim: true },
        productCategory: { type: String, required: true, trim: true },
        keywords: [{ type: String, trim: true, lowercase: true }],
        synonyms: [{ type: String, trim: true, lowercase: true }],
        commonProductNames: [{ type: String, trim: true, lowercase: true }],
        material: [{ type: String, trim: true, lowercase: true }],
        composition: [{ type: String, trim: true, lowercase: true }],
        function: [{ type: String, trim: true, lowercase: true }],
        form: [{ type: String, trim: true, lowercase: true }],
        endUse: [{ type: String, trim: true, lowercase: true }],
        commonIndianExportName: { type: String, required: true, trim: true },
        parentCode: { type: String, trim: true, default: "", match: /^$|^\d{2,8}$/ },
        unitOfQuantity: { type: String, trim: true, uppercase: true, default: "" },
        isPriorityProduct: { type: Boolean, default: false },
        status: { type: String, enum: ["active", "inactive", "deprecated", "pending-review"], default: "active" },
        replacementCode: { type: String, trim: true, default: "", match: /^$|^\d{2,10}$/ },
        effectiveFrom: { type: Date, default: () => new Date("2022-01-01T00:00:00.000Z") },
        effectiveTo: { type: Date },
        sourceId: { type: String, required: true, trim: true, uppercase: true, default: "WCO-HS" },
        sourceType: { type: String, enum: SOURCE_TYPES, required: true },
        sourceLabel: { type: String, required: true, trim: true },
        sourceVersion: { type: String, required: true, trim: true },
        sourceUrl: { type: String, trim: true, default: "" },
        explanatoryNotesRef: { type: String, trim: true, default: "" },
        retrievedAt: { type: Date },
        lastReviewedAt: { type: Date, required: true },
        lastVerifiedAt: { type: Date },
        importBatchId: { type: mongoose.Schema.Types.ObjectId, ref: "MasterDataImportBatch" },
    },
    { timestamps: true },
);

hsCodeSchema.index({ hsVersion: 1, jurisdiction: 1, hsCode: 1 }, { unique: true });
hsCodeSchema.index({ productCategory: 1, status: 1, isPriorityProduct: -1 });
hsCodeSchema.index({ parentCode: 1, hsVersion: 1, jurisdiction: 1, status: 1 });
hsCodeSchema.index({ jurisdiction: 1, nationalTariffLine: 1, hsVersion: 1 });
hsCodeSchema.index({ status: 1, hsVersion: 1, jurisdiction: 1, level: 1 });
hsCodeSchema.index({
    shortName: "text",
    commonIndianExportName: "text",
    description: "text",
    officialDescription: "text",
    keywords: "text",
    synonyms: "text",
    commonProductNames: "text",
    material: "text",
    composition: "text",
    function: "text",
    form: "text",
    endUse: "text",
});

export default mongoose.model("HsCode", hsCodeSchema);
