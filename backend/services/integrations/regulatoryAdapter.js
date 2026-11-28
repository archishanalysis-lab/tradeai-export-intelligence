import crypto from "crypto";

import RegulatoryUpdate from "../../models/RegulatoryUpdate.js";
import mongoose from "mongoose";
import { buildEnvelope, runAdapter } from "./integrationRuntime.js";

const checksum = (value) => crypto.createHash("sha256").update(String(value || "")).digest("hex");

const listRegulatoryUpdates = async ({ jurisdiction = "IND", authority = "", hsCode = "" } = {}) => {
    const normalizedJurisdiction = String(jurisdiction || "IND").toUpperCase();
    const cacheKey = `REGULATORY:${normalizedJurisdiction}:${authority}:${hsCode}`;

    return runAdapter({
        sourceId: "REGULATORY-MANUAL",
        cacheKey,
        ttlMs: 60 * 60 * 1000,
        operation: async () => {
            if (mongoose.connection.readyState !== 1) {
                const error = new Error("Regulatory update store is not connected");
                error.code = "STORE_UNAVAILABLE";
                throw error;
            }

            const filter = { jurisdiction: normalizedJurisdiction };
            if (authority) filter.issuingAuthority = new RegExp(String(authority), "i");
            if (hsCode) filter.affectedHsCodes = new RegExp(`^${String(hsCode).replace(/\D/g, "")}`);
            const records = await RegulatoryUpdate.find(filter).sort({ publicationDate: -1 }).limit(100).lean();

            return buildEnvelope({
                dataType: "regulatory-update",
                sourceAuthority: authority || "DGFT / CBIC / authorised source",
                sourceId: "REGULATORY-MANUAL",
                retrievedAt: new Date(),
                freshnessState: records.length ? "fresh" : "unknown",
                classification: records.length ? "synchronized" : "unavailable",
                completenessStatus: records.length ? "partial" : "unavailable",
                warnings: records.length
                    ? ["Regulatory records are synchronized/manual-imported and require review status checks."]
                    : ["No regulatory update is available in the authorised import store."],
                records,
            });
        },
        fallbackEnvelope: (error) =>
            buildEnvelope({
                dataType: "regulatory-update",
                sourceAuthority: "DGFT / CBIC / authorised source",
                sourceId: "REGULATORY-MANUAL",
                freshnessState: "unknown",
                classification: "unavailable",
                completenessStatus: "unavailable",
                warnings: ["Regulatory source unavailable. Do not invent notifications."],
                error,
            }),
    });
};

const normalizeManualRegulatoryRecord = (payload = {}) => ({
    notificationNumber: String(payload.notificationNumber || "").trim(),
    issuingAuthority: String(payload.issuingAuthority || "").trim(),
    jurisdiction: String(payload.jurisdiction || "IND").trim().toUpperCase(),
    regulationType: payload.regulationType || "notification",
    title: String(payload.title || payload.notificationNumber || "").trim(),
    publicationDate: payload.publicationDate ? new Date(payload.publicationDate) : undefined,
    effectiveDate: payload.effectiveDate ? new Date(payload.effectiveDate) : undefined,
    expiryDate: payload.expiryDate ? new Date(payload.expiryDate) : undefined,
    status: payload.status || "active",
    supersedes: Array.isArray(payload.supersedes) ? payload.supersedes.map((item) => String(item).trim()).filter(Boolean) : [],
    affectedHsCodes: Array.isArray(payload.affectedHsCodes) ? payload.affectedHsCodes.map((item) => String(item).replace(/\D/g, "")).filter(Boolean) : [],
    affectedHsRanges: Array.isArray(payload.affectedHsRanges)
        ? payload.affectedHsRanges.map((range) => ({ from: String(range.from || "").replace(/\D/g, ""), to: String(range.to || "").replace(/\D/g, "") })).filter((range) => range.from && range.to)
        : [],
    affectedCountries: Array.isArray(payload.affectedCountries) ? payload.affectedCountries.map((item) => String(item).toUpperCase()) : [],
    originJurisdictions: Array.isArray(payload.originJurisdictions) ? payload.originJurisdictions.map((item) => String(item).toUpperCase()) : [],
    destinationJurisdictions: Array.isArray(payload.destinationJurisdictions) ? payload.destinationJurisdictions.map((item) => String(item).toUpperCase()) : [],
    direction: ["import", "export", "both"].includes(payload.direction) ? payload.direction : "unknown",
    productAttributes: payload.productAttributes || {},
    restrictionType: String(payload.restrictionType || "").trim(),
    policyStatus: ["free", "restricted", "prohibited", "conditional", "unknown"].includes(payload.policyStatus) ? payload.policyStatus : "unknown",
    policyCondition: String(payload.policyCondition || "").trim(),
    licenceRequirement: String(payload.licenceRequirement || "").trim(),
    certificateRequirements: Array.isArray(payload.certificateRequirements) ? payload.certificateRequirements.map(String) : [],
    inspectionRequirements: Array.isArray(payload.inspectionRequirements) ? payload.inspectionRequirements.map(String) : [],
    testingRequirements: Array.isArray(payload.testingRequirements) ? payload.testingRequirements.map(String) : [],
    labellingRequirements: Array.isArray(payload.labellingRequirements) ? payload.labellingRequirements.map(String) : [],
    documentRequirements: Array.isArray(payload.documentRequirements) ? payload.documentRequirements.map(String) : [],
    responsibleAuthorities: Array.isArray(payload.responsibleAuthorities) ? payload.responsibleAuthorities.map(String) : [],
    exemptions: Array.isArray(payload.exemptions) ? payload.exemptions : [],
    thresholds: payload.thresholds || {},
    sourceDocumentUrl: String(payload.sourceDocumentUrl || "").trim(),
    sourceDocumentChecksum: payload.sourceDocumentChecksum || checksum(payload.sourceDocumentText || payload.sourceDocumentUrl || payload.notificationNumber),
    sourceDocumentText: String(payload.sourceDocumentText || "").trim(),
    extractedSummary: String(payload.extractedSummary || "").trim(),
    aiDraftSummary: String(payload.aiDraftSummary || "").trim(),
    reviewStatus: payload.reviewStatus || "source-linked",
    reviewedBy: payload.reviewedBy || undefined,
    reviewedAt: payload.reviewedAt ? new Date(payload.reviewedAt) : undefined,
    supersededBy: String(payload.supersededBy || "").trim(),
    publishedAt: payload.reviewStatus === "published" ? new Date() : undefined,
    confidence: Number.isFinite(Number(payload.confidence)) ? Number(payload.confidence) : 0.5,
    sourceId: String(payload.sourceId || "REGULATORY-MANUAL").toUpperCase(),
    sourceAuthority: String(payload.sourceAuthority || payload.issuingAuthority || "Authorised regulatory source").trim(),
    retrievedAt: payload.retrievedAt ? new Date(payload.retrievedAt) : new Date(),
    sourcePeriod: String(payload.sourcePeriod || "").trim(),
    freshnessState: "fresh",
    classification: "synchronized",
    completenessStatus: payload.sourceDocumentUrl || payload.sourceDocumentText ? "partial" : "indicative",
    warnings: ["Manual authorised import. AI/draft summary is not authoritative until source-linked fields are reviewed."],
});

const importManualRegulatoryUpdate = async (payload = {}) => {
    const record = normalizeManualRegulatoryRecord(payload);
    if (!record.notificationNumber || !record.issuingAuthority) {
        const error = new Error("notificationNumber and issuingAuthority are required");
        error.code = "VALIDATION_FAILED";
        throw error;
    }

    const saved = await RegulatoryUpdate.findOneAndUpdate(
        {
            sourceId: record.sourceId,
            notificationNumber: record.notificationNumber,
            issuingAuthority: record.issuingAuthority,
        },
        record,
        { new: true, upsert: true, runValidators: true },
    );

    if (record.supersededBy) {
        await RegulatoryUpdate.updateMany(
            {
                sourceId: record.sourceId,
                supersededBy: "",
                notificationNumber: { $ne: record.notificationNumber },
                affectedHsCodes: { $in: record.affectedHsCodes },
            },
            { $set: { supersededBy: record.notificationNumber } },
        );
    }

    if (record.supersedes.length) {
        await RegulatoryUpdate.updateMany(
            {
                sourceId: record.sourceId,
                notificationNumber: { $in: record.supersedes },
            },
            { $set: { status: "superseded", supersededBy: record.notificationNumber } },
        );
    }

    return saved;
};

const updateRegulatoryReviewStatus = async ({ id, reviewStatus, userId }) => {
    const allowed = ["unreviewed", "source-linked", "reviewed", "published", "rejected", "unpublished"];
    if (!allowed.includes(reviewStatus)) {
        const error = new Error("Invalid reviewStatus");
        error.code = "VALIDATION_FAILED";
        throw error;
    }

    const update = {
        reviewStatus,
        reviewedBy: userId,
        reviewedAt: new Date(),
        ...(reviewStatus === "published" ? { publishedAt: new Date(), status: "active" } : {}),
        ...(reviewStatus === "unpublished" ? { unpublishedAt: new Date() } : {}),
    };

    const record = await RegulatoryUpdate.findByIdAndUpdate(id, update, { new: true, runValidators: true });
    if (!record) {
        const error = new Error("Regulatory update not found");
        error.status = 404;
        throw error;
    }
    return record;
};

export { importManualRegulatoryUpdate, listRegulatoryUpdates, normalizeManualRegulatoryRecord, updateRegulatoryReviewStatus };
