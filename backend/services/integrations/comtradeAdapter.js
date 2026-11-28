import { archiveRawResponse, buildEnvelope, fetchJsonWithTimeout, runAdapter } from "./integrationRuntime.js";
import { updateComtradeOperationalStatus } from "../comtradeOperationalStatus.js";

const SOURCE_ID = "UN-COMTRADE";
const SOURCE_AUTHORITY = "United Nations Comtrade";
const COMTRADE_API_ROOT = "https://comtradeapi.un.org";

const getApiKey = () => process.env.COMTRADE_API_KEY || process.env.COMTRADE_PRIMARY_KEY || "";

const normalizeRecord = (record = {}, query = {}) => ({
    reporterCountry: String(record.reporterCode || query.reporterCode || ""),
    partnerCountry: String(record.partnerCode || query.partnerCode || ""),
    hsVersion: "HS",
    hsCode: String(record.cmdCode || query.hsCode || ""),
    tradeFlow: String(record.flowCode || record.flowDesc || query.flowCode || ""),
    year: Number(record.refYear || record.period || query.period || 0),
    month: /^\d{6}$/.test(String(record.period || "")) ? Number(String(record.period).slice(4, 6)) : null,
    value: Number(record.primaryValue || record.tradeValue || 0),
    quantity: Number(record.qty || 0),
    quantityUnit: String(record.qtyUnitAbbr || ""),
    netWeight: Number(record.netWgt || record.netWeight || 0),
    sourcePeriod: String(record.period || query.period || ""),
    revisionStatus: record.isReported ? "final" : "unknown",
});

const buildUrl = ({ reporterCode = "699", partnerCode = "0", hsCode, flowCode = "X", period, limit = 100 } = {}) => {
    const frequency = /^\d{6}$/.test(String(period || "")) ? "M" : "A";
    const endpoint = [COMTRADE_API_ROOT, "data/v1/get", "C", frequency, "HS"].join("/");
    const params = new URLSearchParams({
        reporterCode: String(reporterCode),
        partnerCode: String(partnerCode),
        cmdCode: String(hsCode || ""),
        flowCode: String(flowCode),
        period: String(period || new Date().getFullYear() - 1),
        maxRecords: String(Math.min(Number(limit) || 100, 500)),
        format: "json",
        breakdownMode: "classic",
        includeDesc: "true",
    });
    return `${endpoint}?${params.toString()}`;
};

const fetchTradeStatistics = async (query = {}) => {
    const cacheKey = `${SOURCE_ID}:${JSON.stringify(query)}`;

    return runAdapter({
        sourceId: SOURCE_ID,
        cacheKey,
        ttlMs: 60 * 60 * 1000,
        operation: async () => {
            if (!getApiKey()) {
                const error = new Error("UN Comtrade API key is not configured");
                error.code = "INVALID_OR_UNAUTHORIZED_API_KEY";
                throw error;
            }
            if (!query.hsCode) {
                const error = new Error("HS code is required for Comtrade lookup");
                error.code = "VALIDATION_FAILED";
                throw error;
            }

            const raw = await fetchJsonWithTimeout(buildUrl(query), {
                headers: {
                    Accept: "application/json",
                    "Ocp-Apim-Subscription-Key": getApiKey(),
                },
                timeoutMs: 9000,
            });
            const rows = Array.isArray(raw.data) ? raw.data : Array.isArray(raw.dataset) ? raw.dataset : [];
            if (!Array.isArray(rows)) {
                const error = new Error("UN Comtrade response is missing data array");
                error.code = "MALFORMED_UPSTREAM_RESPONSE";
                throw error;
            }
            updateComtradeOperationalStatus({
                operational: true,
                lastStatus: rows.length ? "ok" : "empty_result",
                lastErrorCategory: rows.length ? "" : "NO_DATA_FOR_QUERY",
            });

            const archive = await archiveRawResponse({
                sourceId: SOURCE_ID,
                sourceAuthority: SOURCE_AUTHORITY,
                requestMetadata: query,
                rawJson: raw,
                retentionNote: "UN Comtrade response archived for audit where permitted by API terms.",
            });

            return buildEnvelope({
                dataType: "trade-statistics",
                sourceAuthority: SOURCE_AUTHORITY,
                sourceId: SOURCE_ID,
                retrievedAt: new Date(),
                sourcePeriod: String(query.period || ""),
                freshnessState: "fresh",
                classification: "live",
                completenessStatus: rows.length ? "partial" : "unavailable",
                warnings: rows.length ? [] : ["UN Comtrade returned no rows for this query."],
                records: rows.map((record) => ({
                    ...normalizeRecord(record, query),
                    sourceId: SOURCE_ID,
                    sourceAuthority: SOURCE_AUTHORITY,
                    retrievedAt: new Date().toISOString(),
                    freshnessState: "fresh",
                    classification: "live",
                    completenessStatus: "partial",
                    rawArchiveId: archive?._id || null,
                })),
            });
        },
        fallbackEnvelope: (error) =>
            (updateComtradeOperationalStatus({
                operational: false,
                lastStatus: "upstream_error",
                lastErrorCategory: error.code || "UPSTREAM_ERROR",
            }),
            buildEnvelope({
                dataType: "trade-statistics",
                sourceAuthority: SOURCE_AUTHORITY,
                sourceId: SOURCE_ID,
                sourcePeriod: String(query.period || ""),
                freshnessState: "unknown",
                classification: "unavailable",
                warnings: ["Live UN Comtrade data unavailable. No sample data returned from authoritative endpoint."],
                completenessStatus: "unavailable",
                error,
            })),
    });
};

export { SOURCE_ID as COMTRADE_SOURCE_ID, fetchTradeStatistics };
