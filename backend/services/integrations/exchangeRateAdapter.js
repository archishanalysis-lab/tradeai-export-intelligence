import ExchangeRate from "../../models/ExchangeRate.js";
import mongoose from "mongoose";
import { archiveRawResponse, buildEnvelope, fetchJsonWithTimeout, runAdapter } from "./integrationRuntime.js";

const SOURCE_ID = "EXCHANGE-RATE-PROVIDER";
const SOURCE_AUTHORITY = "Configured exchange-rate provider";

const providerUrl = () => process.env.EXCHANGE_RATE_API_URL || "";
const providerKey = () => process.env.EXCHANGE_RATE_API_KEY || "";

const fetchExchangeRates = async ({ baseCurrency = "USD", quoteCurrencies = [] } = {}) => {
    const quotes = Array.isArray(quoteCurrencies) ? quoteCurrencies : String(quoteCurrencies || "").split(",");
    const normalizedQuotes = quotes.map((item) => String(item).trim().toUpperCase()).filter(Boolean);
    const base = String(baseCurrency || "USD").toUpperCase();
    const cacheKey = `${SOURCE_ID}:${base}:${normalizedQuotes.join(",")}`;

    return runAdapter({
        sourceId: SOURCE_ID,
        cacheKey,
        ttlMs: 6 * 60 * 60 * 1000,
        operation: async () => {
            if (!providerUrl()) {
                const error = new Error("Exchange-rate provider URL is not configured");
                error.code = "PROVIDER_NOT_CONFIGURED";
                throw error;
            }

            const url = new URL(providerUrl());
            url.searchParams.set("base", base);
            if (normalizedQuotes.length) url.searchParams.set("symbols", normalizedQuotes.join(","));
            if (providerKey()) url.searchParams.set("access_key", providerKey());

            const raw = await fetchJsonWithTimeout(url.href, { timeoutMs: 7000 });
            const rates = raw.rates && typeof raw.rates === "object" ? raw.rates : null;
            if (!rates) {
                const error = new Error("Exchange-rate provider response is missing rates");
                error.code = "MALFORMED_UPSTREAM_RESPONSE";
                throw error;
            }

            const archive = await archiveRawResponse({
                sourceId: SOURCE_ID,
                sourceAuthority: SOURCE_AUTHORITY,
                requestMetadata: { baseCurrency: base, quoteCurrencies: normalizedQuotes },
                rawJson: raw,
                retentionNote: "Exchange-rate response archived where provider terms permit.",
            });
            const retrievedAt = new Date();
            const sourcePeriod = raw.date || retrievedAt.toISOString().slice(0, 10);
            const records = Object.entries(rates).map(([quoteCurrency, rate]) => ({
                baseCurrency: base,
                quoteCurrency,
                rate: Number(rate),
                sourcePeriod,
                effectiveDate: new Date(sourcePeriod),
                retrievedAt: retrievedAt.toISOString(),
                sourceId: SOURCE_ID,
                sourceAuthority: SOURCE_AUTHORITY,
                freshnessState: "fresh",
                classification: "live",
                completenessStatus: "complete",
                warnings: [],
                rawArchiveId: archive?._id || null,
            }));

            return buildEnvelope({
                dataType: "exchange-rate",
                sourceAuthority: SOURCE_AUTHORITY,
                sourceId: SOURCE_ID,
                retrievedAt,
                sourcePeriod,
                effectiveDate: new Date(sourcePeriod),
                freshnessState: "fresh",
                classification: "live",
                completenessStatus: "complete",
                records,
            });
        },
        fallbackEnvelope: async (error) => {
            if (mongoose.connection.readyState !== 1) {
                return buildEnvelope({
                    dataType: "exchange-rate",
                    sourceAuthority: SOURCE_AUTHORITY,
                    sourceId: SOURCE_ID,
                    freshnessState: "unknown",
                    classification: "unavailable",
                    completenessStatus: "unavailable",
                    warnings: ["Exchange-rate provider is unavailable and the local rate store is not connected."],
                    error,
                });
            }

            const cachedRecords = await ExchangeRate.find({ baseCurrency: base, quoteCurrency: { $in: normalizedQuotes } })
                .sort({ effectiveDate: -1 })
                .limit(normalizedQuotes.length || 20)
                .lean();

            return buildEnvelope({
                dataType: "exchange-rate",
                sourceAuthority: SOURCE_AUTHORITY,
                sourceId: SOURCE_ID,
                freshnessState: cachedRecords.length ? "stale" : "unknown",
                classification: cachedRecords.length ? "synchronized" : "unavailable",
                completenessStatus: cachedRecords.length ? "partial" : "unavailable",
                warnings: cachedRecords.length
                    ? ["Serving latest stored exchange rates because provider is unavailable."]
                    : ["Exchange-rate provider is unavailable and no stored rate exists."],
                records: cachedRecords,
                error,
            });
        },
    });
};

export { fetchExchangeRates };
