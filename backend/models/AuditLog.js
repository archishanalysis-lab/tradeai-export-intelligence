import mongoose from "mongoose";

const auditLogSchema = new mongoose.Schema(
    {
        organizationId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Organization",
            index: true,
        },
        user: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },
        actorRole: {
            type: String,
            trim: true,
            default: "",
        },
        action: {
            type: String,
            trim: true,
            required: true,
            index: true,
        },
        entityType: {
            type: String,
            trim: true,
            default: "",
        },
        entityId: {
            type: String,
            trim: true,
            default: "",
        },
        status: {
            type: String,
            trim: true,
            default: "",
        },
        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {},
        },
        ipAddress: {
            type: String,
            trim: true,
            default: "",
        },
        userAgent: {
            type: String,
            trim: true,
            default: "",
        },
    },
    {
        timestamps: true,
    },
);

auditLogSchema.index({ organizationId: 1, createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });

const AuditLog = mongoose.model("AuditLog", auditLogSchema);

export default AuditLog;
