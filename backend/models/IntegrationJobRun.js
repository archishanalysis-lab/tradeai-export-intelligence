import mongoose from "mongoose";

const integrationJobRunSchema = new mongoose.Schema(
    {
        jobName: { type: String, required: true, trim: true },
        sourceId: { type: String, trim: true, uppercase: true, default: "" },
        status: { type: String, enum: ["queued", "running", "succeeded", "failed", "skipped"], default: "queued" },
        startedAt: { type: Date },
        finishedAt: { type: Date },
        nextRetryAt: { type: Date },
        attempts: { type: Number, default: 0 },
        recordsProcessed: { type: Number, default: 0 },
        recordsChanged: { type: Number, default: 0 },
        errorCode: { type: String, trim: true, default: "" },
        errorMessage: { type: String, trim: true, default: "" },
        freshnessState: { type: String, enum: ["fresh", "stale", "expired", "unknown"], default: "unknown" },
        metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
    },
    { timestamps: true },
);

integrationJobRunSchema.index({ jobName: 1, status: 1, createdAt: -1 });
integrationJobRunSchema.index({ sourceId: 1, createdAt: -1 });

export default mongoose.model("IntegrationJobRun", integrationJobRunSchema);
