import crypto from "crypto";

import SourceRawArchive from "../../models/SourceRawArchive.js";

const cache = new Map();
const circuits = new Map();

const nowIso = () => new Date().toISOString();
const sha256 = (value) => crypto.createHash("sha256").update(String(value)).digest("hex");

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

const buildEnvelope = ({
    dataType,
    sourceAuthority,
    sourceId,
    retrievedAt = new Date(),
    sourcePeriod = "",
    effectiveDate = null,
    freshnessState = "unknown",
    classification = "unavailable",
    warnings = [],
    completenessStatus = "unavailable",
    records = [],
    error = null,
    stale = false,
} = {}) => ({
    success: !error,
    dataType,
    sourceAuthority,
    sourceId,
    retrievedAt: retrievedAt instanceof Date ? retrievedAt.toISOString() : retrievedAt,
    sourcePeriod,
    effectiveDate: effectiveDate instanceof Date ? effectiveDate.toISOString() : effectiveDate,
    freshnessState,
    classification,
    warnings,
    completenessStatus,
    stale,
    records,
    error: error ? { code: error.code || "UPSTREAM_ERROR", message: error.message } : null,
});

const getCircuit = (sourceId) =>
    circuits.get(sourceId) || {
        failures: 0,
        openedUntil: 0,
        lastError: "",
    };

const setCircuit = (sourceId, circuit) => {
    circuits.set(sourceId, circuit);
};

const assertCircuitClosed = (sourceId) => {
    const circuit = getCircuit(sourceId);
    if (circuit.openedUntil > Date.now()) {
        const error = new Error(`Source ${sourceId} is temporarily unavailable`);
        error.code = "CIRCUIT_OPEN";
        error.status = 503;
        throw error;
    }
};

const recordSuccess = (sourceId) => {
    setCircuit(sourceId, { failures: 0, openedUntil: 0, lastError: "" });
};

const recordFailure = (sourceId, error, { threshold = 3, cooldownMs = 60_000 } = {}) => {
    const circuit = getCircuit(sourceId);
    const failures = circuit.failures + 1;
    setCircuit(sourceId, {
        failures,
        openedUntil: failures >= threshold ? Date.now() + cooldownMs : 0,
        lastError: error.message,
    });
};

const getCached = (key) => {
    const item = cache.get(key);
    if (!item) return null;
    if (item.expiresAt <= Date.now()) return { ...item.value, stale: true, freshnessState: "stale" };
    return item.value;
};

const setCached = (key, value, ttlMs) => {
    cache.set(key, { value, expiresAt: Date.now() + ttlMs });
};

const fetchJsonWithTimeout = async (url, { headers = {}, timeoutMs = 8000 } = {}) => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), timeoutMs);

    try {
        const response = await fetch(url, { headers, signal: controller.signal });
        const text = await response.text();

        if (!response.ok) {
            const error = new Error(response.status === 429 ? "Upstream quota or rate limit reached" : `Upstream returned ${response.status}`);
            error.status = response.status;
            error.code = response.status === 401 || response.status === 403 ? "INVALID_OR_UNAUTHORIZED_API_KEY" : response.status === 429 ? "QUOTA_EXHAUSTED" : "UPSTREAM_HTTP_ERROR";
            error.retryAfter = response.headers.get("retry-after") || "";
            throw error;
        }

        try {
            return JSON.parse(text);
        } catch (error) {
            const malformed = new Error("Upstream returned malformed JSON");
            malformed.code = "MALFORMED_UPSTREAM_RESPONSE";
            throw malformed;
        }
    } catch (error) {
        if (error.name === "AbortError") {
            const timeoutError = new Error("Upstream request timed out");
            timeoutError.code = "UPSTREAM_TIMEOUT";
            timeoutError.status = 504;
            throw timeoutError;
        }

        throw error;
    } finally {
        clearTimeout(timeout);
    }
};

const withRetry = async (operation, { attempts = 2, baseDelayMs = 350 } = {}) => {
    let lastError;

    for (let attempt = 1; attempt <= attempts; attempt += 1) {
        try {
            return await operation(attempt);
        } catch (error) {
            lastError = error;
            if (["INVALID_OR_UNAUTHORIZED_API_KEY", "QUOTA_EXHAUSTED", "MALFORMED_UPSTREAM_RESPONSE"].includes(error.code) || attempt === attempts) {
                throw error;
            }
            await sleep(baseDelayMs * attempt);
        }
    }

    throw lastError;
};

const archiveRawResponse = async ({
    sourceId,
    sourceAuthority,
    requestMetadata,
    rawJson,
    retentionNote = "Raw response retained where permitted by source terms.",
    storageMode = "inline-json",
} = {}) => {
    const requestHash = sha256(JSON.stringify(requestMetadata || {}));
    const responseChecksum = sha256(JSON.stringify(rawJson || {}));

    try {
        return await SourceRawArchive.findOneAndUpdate(
            { sourceId, requestHash },
            {
                sourceId,
                sourceAuthority,
                requestHash,
                responseChecksum,
                storageMode,
                requestMetadata,
                responseMetadata: { archivedAt: nowIso() },
                ...(storageMode === "inline-json" ? { rawJson } : {}),
                retrievedAt: new Date(),
                retentionNote,
            },
            { new: true, upsert: true, runValidators: true },
        );
    } catch {
        return null;
    }
};

const runAdapter = async ({
    sourceId,
    cacheKey,
    ttlMs = 15 * 60 * 1000,
    staleTtlMs = 24 * 60 * 60 * 1000,
    operation,
    fallbackEnvelope,
} = {}) => {
    const cached = getCached(cacheKey);
    if (cached && !cached.stale) return { ...cached, cache: "hit" };

    try {
        assertCircuitClosed(sourceId);
        const result = await withRetry(operation);
        recordSuccess(sourceId);
        setCached(cacheKey, result, ttlMs);
        return { ...result, cache: "miss" };
    } catch (error) {
        recordFailure(sourceId, error);
        if (cached && Date.now() - new Date(cached.retrievedAt || 0).getTime() <= staleTtlMs) {
            return {
                ...cached,
                cache: "stale",
                stale: true,
                freshnessState: "stale",
                warnings: [...(cached.warnings || []), `Serving stale cache because ${sourceId} failed: ${error.message}`],
            };
        }

        return fallbackEnvelope(error);
    }
};

export {
    archiveRawResponse,
    buildEnvelope,
    fetchJsonWithTimeout,
    runAdapter,
    sha256,
};
