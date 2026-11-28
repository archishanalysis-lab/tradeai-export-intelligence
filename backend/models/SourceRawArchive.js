import mongoose from "mongoose";

const sourceRawArchiveSchema = new mongoose.Schema(
    {
        sourceId: { type: String, required: true, trim: true, uppercase: true },
        sourceAuthority: { type: String, required: true, trim: true },
        requestHash: { type: String, required: true, trim: true },
        responseChecksum: { type: String, trim: true, default: "" },
        storageMode: { type: String, enum: ["metadata-only", "inline-json", "document-reference"], default: "metadata-only" },
        requestMetadata: { type: mongoose.Schema.Types.Mixed, default: {} },
        responseMetadata: { type: mongoose.Schema.Types.Mixed, default: {} },
        rawJson: { type: mongoose.Schema.Types.Mixed },
        documentUrl: { type: String, trim: true, default: "" },
        retrievedAt: { type: Date, required: true },
        retentionNote: { type: String, required: true, trim: true },
    },
    { timestamps: true },
);

sourceRawArchiveSchema.index({ sourceId: 1, requestHash: 1 }, { unique: true });
sourceRawArchiveSchema.index({ retrievedAt: -1 });

export default mongoose.model("SourceRawArchive", sourceRawArchiveSchema);
