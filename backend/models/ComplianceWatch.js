import mongoose from "mongoose";

const complianceWatchSchema = new mongoose.Schema(
    {
        organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", index: true },
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        hsCode: { type: String, trim: true, match: /^\d{2,10}$/ },
        productName: { type: String, trim: true, default: "" },
        originJurisdiction: { type: String, trim: true, uppercase: true, default: "" },
        destinationJurisdiction: { type: String, trim: true, uppercase: true, default: "" },
        direction: { type: String, enum: ["import", "export", "both", "unknown"], default: "unknown" },
        isActive: { type: Boolean, default: true },
        lastCheckedAt: { type: Date },
        lastAlertAt: { type: Date },
    },
    { timestamps: true },
);

complianceWatchSchema.index(
    { userId: 1, hsCode: 1, productName: 1, originJurisdiction: 1, destinationJurisdiction: 1, direction: 1 },
    { unique: true },
);
complianceWatchSchema.index({ isActive: 1, lastCheckedAt: 1 });

export default mongoose.model("ComplianceWatch", complianceWatchSchema);
