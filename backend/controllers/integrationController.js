import AuditLog from "../models/AuditLog.js";
import ExchangeRate from "../models/ExchangeRate.js";
import IntegrationJobRun from "../models/IntegrationJobRun.js";
import TradeStatistic from "../models/TradeStatistic.js";
import { fetchTradeStatistics } from "../services/integrations/comtradeAdapter.js";
import { fetchExchangeRates } from "../services/integrations/exchangeRateAdapter.js";
import { fetchTariffInformation } from "../services/integrations/tariffAdapter.js";
import { importManualRegulatoryUpdate, listRegulatoryUpdates, updateRegulatoryReviewStatus } from "../services/integrations/regulatoryAdapter.js";
import { calculateTariff } from "../services/tariffCalculationService.js";

const recordAudit = async (req, action, metadata = {}) => {
    try {
        await AuditLog.create({
            organizationId: req.user?.organizationId,
            user: req.user?._id,
            actorRole: req.user?.role || "",
            action,
            entityType: "data-integration",
            status: metadata.status || "",
            metadata,
            ipAddress: req.ip || "",
            userAgent: req.get?.("user-agent") || "",
        });
    } catch {
        // Integration audit failures must not break read endpoints.
    }
};

const getTradeStatistics = async (req, res, next) => {
    try {
        const result = await fetchTradeStatistics(req.query);
        if (result.success && Array.isArray(result.records)) {
            await TradeStatistic.bulkWrite(
                result.records.map((record) => ({
                    updateOne: {
                        filter: {
                            sourceId: record.sourceId,
                            reporterCountry: record.reporterCountry,
                            partnerCountry: record.partnerCountry,
                            hsCode: record.hsCode,
                            tradeFlow: record.tradeFlow,
                            sourcePeriod: record.sourcePeriod,
                        },
                        update: { $set: record },
                        upsert: true,
                    },
                })),
                { ordered: false },
            ).catch(() => null);
        }
        await recordAudit(req, "integration.trade_statistics.read", { sourceId: result.sourceId, status: result.success ? "success" : "failed" });
        res.json(result);
    } catch (error) {
        next(error);
    }
};

const getTariffInformation = async (req, res, next) => {
    try {
        const result = await fetchTariffInformation(req.query);
        await recordAudit(req, "integration.tariff.read", { sourceId: result.sourceId, status: result.success ? "success" : "failed" });
        res.json(result);
    } catch (error) {
        next(error);
    }
};

const calculateTariffDuty = async (req, res, next) => {
    try {
        const payload = req.method === "GET" ? req.query : req.body;
        const result = await calculateTariff(payload);
        await recordAudit(req, "integration.tariff.calculate", {
            sourceId: result.source?.sourceId || "TARIFF-STORE",
            status: result.success ? "success" : "failed",
            destination: result.destination,
            origin: result.origin,
            code: result.code,
            classification: result.classification,
            completeness: result.completeness,
        });
        res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

const getExchangeRates = async (req, res, next) => {
    try {
        const result = await fetchExchangeRates(req.query);
        if (result.success && Array.isArray(result.records)) {
            await ExchangeRate.bulkWrite(
                result.records.map((record) => ({
                    updateOne: {
                        filter: {
                            baseCurrency: record.baseCurrency,
                            quoteCurrency: record.quoteCurrency,
                            sourcePeriod: record.sourcePeriod,
                            sourceId: record.sourceId,
                        },
                        update: { $set: record },
                        upsert: true,
                    },
                })),
                { ordered: false },
            ).catch(() => null);
        }
        await recordAudit(req, "integration.exchange_rate.read", { sourceId: result.sourceId, status: result.success ? "success" : "failed" });
        res.json(result);
    } catch (error) {
        next(error);
    }
};

const getRegulatoryUpdates = async (req, res, next) => {
    try {
        const result = await listRegulatoryUpdates(req.query);
        await recordAudit(req, "integration.regulatory.read", { sourceId: result.sourceId, status: result.success ? "success" : "failed" });
        res.json(result);
    } catch (error) {
        next(error);
    }
};

const postManualRegulatoryImport = async (req, res, next) => {
    try {
        const record = await importManualRegulatoryUpdate(req.body);
        await recordAudit(req, "integration.regulatory.manual_import", {
            sourceId: record.sourceId,
            status: "success",
            notificationNumber: record.notificationNumber,
        });
        res.status(201).json({
            success: true,
            dataType: "regulatory-update",
            sourceAuthority: record.sourceAuthority,
            sourceId: record.sourceId,
            retrievedAt: record.retrievedAt,
            sourcePeriod: record.sourcePeriod,
            effectiveDate: record.effectiveDate,
            freshnessState: record.freshnessState,
            classification: record.classification,
            warnings: record.warnings,
            completenessStatus: record.completenessStatus,
            record,
        });
    } catch (error) {
        next(error);
    }
};

const patchRegulatoryReviewStatus = async (req, res, next) => {
    try {
        const record = await updateRegulatoryReviewStatus({
            id: req.params.id,
            reviewStatus: req.body.reviewStatus,
            userId: req.user?._id,
        });
        await recordAudit(req, "integration.regulatory.review_status", {
            sourceId: record.sourceId,
            status: record.reviewStatus,
            notificationNumber: record.notificationNumber,
        });
        res.json({ success: true, record });
    } catch (error) {
        next(error);
    }
};

const getIntegrationJobs = async (req, res, next) => {
    try {
        const jobs = await IntegrationJobRun.find().sort({ createdAt: -1 }).limit(100).lean();
        res.json({
            success: true,
            dataType: "integration-job-status",
            sourceAuthority: "TradeAI integration scheduler",
            sourceId: "TRADEAI-JOBS",
            retrievedAt: new Date().toISOString(),
            sourcePeriod: "",
            freshnessState: "fresh",
            classification: "master",
            warnings: [],
            completenessStatus: "partial",
            jobs,
        });
    } catch (error) {
        next(error);
    }
};

export {
    calculateTariffDuty,
    getExchangeRates,
    getIntegrationJobs,
    getRegulatoryUpdates,
    getTariffInformation,
    getTradeStatistics,
    postManualRegulatoryImport,
    patchRegulatoryReviewStatus,
};
