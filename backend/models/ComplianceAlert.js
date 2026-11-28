import mongoose from "mongoose";

const complianceAlertSchema = new mongoose.Schema(
    {
        organizationId: { type: mongoose.Schema.Types.ObjectId, ref: "Organization", index: true },
        userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
        watchId: { type: mongoose.Schema.Types.ObjectId, ref: "ComplianceWatch", required: true, index: true },
        regulatoryUpdateId: { type: mongoose.Schema.Types.ObjectId, ref: "RegulatoryUpdate", required: true },
        alertType: {
            type: String,
            enum: ["new_regulation", "tariff_change", "restriction_introduced", "regulation_expired", "notice_superseded"],
            required: true,
        },
        title: { type: String, trim: true, required: true },
        message: { type: String, trim: true, required: true },
        severity: { type: String, enum: ["info", "medium", "high", "critical"], default: "medium" },
        status: { type: String, enum: ["unread", "read", "dismissed"], default: "unread" },
        sourceId: { type: String, trim: true, uppercase: true, default: "" },
        sourceAuthority: { type: String, trim: true, default: "" },
        effectiveDate: { type: Date },
        detectedAt: { type: Date, default: Date.now },
    },
    { timestamps: true },
);

complianceAlertSchema.index({ userId: 1, status: 1, detectedAt: -1 });
complianceAlertSchema.index({ watchId: 1, regulatoryUpdateId: 1, alertType: 1 }, { unique: true });

export default mongoose.model("ComplianceAlert", complianceAlertSchema);
