import mongoose from "mongoose";

const complianceAnswerSchema = new mongoose.Schema(
    {
        organizationId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Organization",
            index: true,
        },
        userId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
            index: true,
        },
        question: { type: String, required: true, trim: true },
        interpretedQuestion: { type: String, trim: true, default: "" },
        intent: { type: String, trim: true, default: "general_trade_compliance" },
        originCountry: { type: String, trim: true, uppercase: true, default: "" },
        destinationCountry: { type: String, trim: true, uppercase: true, default: "" },
        hsCode: { type: String, trim: true, default: "" },
        productName: { type: String, trim: true, default: "" },
        answer: { type: mongoose.Schema.Types.Mixed, required: true },
        sources: [{ type: mongoose.Schema.Types.Mixed }],
        confidence: { type: String, enum: ["high", "medium", "low"], default: "low" },
        warnings: [{ type: String, trim: true }],
        usage: { type: mongoose.Schema.Types.Mixed, default: {} },
        modelProvider: { type: String, trim: true, default: "deterministic" },
        status: { type: String, enum: ["completed", "partial", "failed"], default: "completed" },
    },
    { timestamps: true },
);

complianceAnswerSchema.index({ organizationId: 1, createdAt: -1 });
complianceAnswerSchema.index({ userId: 1, createdAt: -1 });
complianceAnswerSchema.index({ hsCode: 1, originCountry: 1, destinationCountry: 1, createdAt: -1 });

export default mongoose.model("ComplianceAnswer", complianceAnswerSchema);
