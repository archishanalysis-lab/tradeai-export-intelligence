import ExchangeRate from "../models/ExchangeRate.js";
import IntegrationJobRun from "../models/IntegrationJobRun.js";
import RegulatoryUpdate from "../models/RegulatoryUpdate.js";
import TariffRecord from "../models/TariffRecord.js";
import TradeStatistic from "../models/TradeStatistic.js";
import { fetchExchangeRates } from "./integrations/exchangeRateAdapter.js";
import { listRegulatoryUpdates } from "./integrations/regulatoryAdapter.js";
import { fetchTariffInformation } from "./integrations/tariffAdapter.js";
import { fetchTradeStatistics } from "./integrations/comtradeAdapter.js";
import { generateComplianceAlerts } from "./regulatoryComplianceService.js";

const markStaleByAge = async ({ model, maxAgeMs, label }) => {
    const cutoff = new Date(Date.now() - maxAgeMs);
    const result = await model.updateMany(
        { retrievedAt: { $lt: cutoff }, freshnessState: { $ne: "stale" } },
        { $set: { freshnessState: "stale" } },
    );
    return { label, modified: result.modifiedCount || 0 };
};

const runIntegrationJob = async (jobName, sourceId, handler, metadata = {}) => {
    const job = await IntegrationJobRun.create({
        jobName,
        sourceId,
        status: "running",
        startedAt: new Date(),
        attempts: 1,
        metadata,
    });

    try {
        const result = await handler();
        await IntegrationJobRun.findByIdAndUpdate(job._id, {
            status: "succeeded",
            finishedAt: new Date(),
            recordsProcessed: result.recordsProcessed || result.records?.length || 0,
            recordsChanged: result.recordsChanged || 0,
            freshnessState: result.freshnessState || "fresh",
            metadata: { ...metadata, result },
        });
        return result;
    } catch (error) {
        await IntegrationJobRun.findByIdAndUpdate(job._id, {
            status: "failed",
            finishedAt: new Date(),
            nextRetryAt: new Date(Date.now() + 30 * 60 * 1000),
            errorCode: error.code || "JOB_FAILED",
            errorMessage: error.message,
            freshnessState: "unknown",
        });
        throw error;
    }
};

const runRegulatoryCheckJob = (payload = {}) =>
    runIntegrationJob("daily.regulatory_source_check", "REGULATORY-MANUAL", async () => {
        const result = await listRegulatoryUpdates(payload);
        const alerts = await generateComplianceAlerts({ since: payload.since });
        return {
            ...result,
            recordsProcessed: result.records?.length || 0,
            recordsChanged: alerts.recordsChanged || 0,
            alertsGenerated: alerts.recordsChanged || 0,
        };
    }, payload);

const runExchangeRateUpdateJob = (payload = {}) =>
    runIntegrationJob("daily.exchange_rate_update", "EXCHANGE-RATE-PROVIDER", async () => {
        const result = await fetchExchangeRates(payload);
        return { ...result, recordsProcessed: result.records?.length || 0 };
    }, payload);

const runTariffCheckJob = (payload = {}) =>
    runIntegrationJob("weekly.tariff_check", "WTO-TARIFF", async () => {
        const result = await fetchTariffInformation(payload);
        return { ...result, recordsProcessed: result.records?.length || 0 };
    }, payload);

const runTradeStatisticsSyncJob = (payload = {}) =>
    runIntegrationJob("source.trade_statistics_sync", "UN-COMTRADE", async () => {
        const result = await fetchTradeStatistics(payload);
        return { ...result, recordsProcessed: result.records?.length || 0 };
    }, payload);

const runStaleRecordDetectionJob = () =>
    runIntegrationJob("daily.stale_record_detection", "TRADEAI-JOBS", async () => {
        const results = await Promise.all([
            markStaleByAge({ model: TradeStatistic, maxAgeMs: 45 * 24 * 60 * 60 * 1000, label: "trade-statistics" }),
            markStaleByAge({ model: TariffRecord, maxAgeMs: 30 * 24 * 60 * 60 * 1000, label: "tariffs" }),
            markStaleByAge({ model: ExchangeRate, maxAgeMs: 36 * 60 * 60 * 1000, label: "exchange-rates" }),
            markStaleByAge({ model: RegulatoryUpdate, maxAgeMs: 90 * 24 * 60 * 60 * 1000, label: "regulatory-updates" }),
        ]);
        return {
            freshnessState: "fresh",
            recordsProcessed: results.reduce((sum, item) => sum + item.modified, 0),
            results,
        };
    });

const runFailedJobRetryCheck = async () =>
    runIntegrationJob("daily.failed_job_retry_check", "TRADEAI-JOBS", async () => {
        const failed = await IntegrationJobRun.find({
            status: "failed",
            nextRetryAt: { $lte: new Date() },
        })
            .sort({ createdAt: 1 })
            .limit(20)
            .lean();
        return {
            freshnessState: "fresh",
            recordsProcessed: failed.length,
            failedJobsReadyForRetry: failed.map((job) => ({ id: job._id, jobName: job.jobName, sourceId: job.sourceId })),
            administratorNotification: failed.length
                ? "Failed integration jobs require administrator review or explicit retry."
                : "No failed jobs are ready for retry.",
        };
    });

export {
    runExchangeRateUpdateJob,
    runFailedJobRetryCheck,
    runIntegrationJob,
    runRegulatoryCheckJob,
    runStaleRecordDetectionJob,
    runTariffCheckJob,
    runTradeStatisticsSyncJob,
};
