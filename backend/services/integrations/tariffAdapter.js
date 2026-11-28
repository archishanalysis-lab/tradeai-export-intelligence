import TariffRecord from "../../models/TariffRecord.js";
import mongoose from "mongoose";
import { buildEnvelope, runAdapter } from "./integrationRuntime.js";

const SOURCE_ID = "WTO-TARIFF";
const SOURCE_AUTHORITY = "WTO / official tariff source";

const normalizeJurisdiction = (value = "") => String(value || "").trim().toUpperCase();
const normalizeCode = (value = "") => String(value || "").replace(/\D/g, "");

const fetchTariffInformation = async ({ destinationJurisdiction, originJurisdiction, nationalTariffLine, tradeDate } = {}) => {
    const destination = normalizeJurisdiction(destinationJurisdiction);
    const origin = normalizeJurisdiction(originJurisdiction);
    const code = normalizeCode(nationalTariffLine);
    const parsedDate = tradeDate ? new Date(tradeDate) : new Date();
    const date = Number.isNaN(parsedDate.getTime()) ? new Date() : parsedDate;
    const cacheKey = `${SOURCE_ID}:${destination}:${origin}:${code}:${date.toISOString().slice(0, 10)}`;

    return runAdapter({
        sourceId: SOURCE_ID,
        cacheKey,
        ttlMs: 24 * 60 * 60 * 1000,
        operation: async () => {
            if (mongoose.connection.readyState !== 1) {
                const error = new Error("Tariff store is not connected");
                error.code = "STORE_UNAVAILABLE";
                throw error;
            }

            const record = await TariffRecord.findOne({
                destinationJurisdiction: destination,
                originJurisdiction: { $in: [origin, "WORLD", "ALL", "MFN"] },
                nationalTariffLine: code,
                isActive: { $ne: false },
                $or: [{ effectiveDate: { $lte: date } }, { effectiveDate: null }, { effectiveDate: { $exists: false } }],
                $and: [{ $or: [{ expiryDate: { $gte: date } }, { expiryDate: null }, { expiryDate: { $exists: false } }] }],
            })
                .sort({ effectiveDate: -1 })
                .lean();

            if (!record) {
                const error = new Error("No verified tariff-line record is available");
                error.code = "TARIFF_LINE_UNAVAILABLE";
                throw error;
            }

            return buildEnvelope({
                dataType: "tariff-information",
                sourceAuthority: record.sourceAuthority,
                sourceId: record.sourceId,
                retrievedAt: record.retrievedAt,
                sourcePeriod: record.sourcePeriod,
                effectiveDate: record.effectiveDate,
                freshnessState: record.freshnessState,
                classification: record.classification,
                completenessStatus: record.completenessStatus,
                warnings: record.warnings,
                records: [record],
            });
        },
        fallbackEnvelope: (error) =>
            buildEnvelope({
                dataType: "tariff-information",
                sourceAuthority: SOURCE_AUTHORITY,
                sourceId: SOURCE_ID,
                freshnessState: "unknown",
                classification: "unavailable",
                completenessStatus: "unavailable",
                warnings: ["Tariff data must come from official or authorised sources. Do not infer duty from six-digit HS code."],
                error,
            }),
    });
};

export { fetchTariffInformation };
