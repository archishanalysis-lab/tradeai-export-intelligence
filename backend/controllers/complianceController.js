import { documentRules, focusCountries, productProfiles } from "../data/documentRules.js";
import {
    complianceCountries,
    complianceProductCategories,
    countryComplianceRules,
} from "../data/countryComplianceRules.js";
import { focusCountryNames, getCuratedGuidance } from "../data/focusCountryGuidance.js";
import AuditLog from "../models/AuditLog.js";
import ComplianceAnswer from "../models/ComplianceAnswer.js";
import ComplianceAlert from "../models/ComplianceAlert.js";
import ComplianceWatch from "../models/ComplianceWatch.js";
import { buildComplianceAnswer, extractSignals } from "../services/complianceAnswerService.js";
import { createComplianceWatch, evaluateCompliance } from "../services/regulatoryComplianceService.js";
import { consumeUsageLimit } from "../services/usageLimitService.js";

const normalize = (value = "") => String(value || "").trim().toLowerCase();

const normalizeCountry = (value = "") => {
    const country = normalize(value);

    if (country === "saudi") return "saudi arabia";

    return country;
};

const normalizeDirection = (value = "") => {
    const direction = normalize(value);

    if (direction === "export") return "export from india";
    if (direction === "import") return "import into india";

    return direction;
};

const splitPrefixes = (value = "") =>
    String(value)
        .split(",")
        .map((prefix) => prefix.trim())
        .filter(Boolean);

const unique = (items = []) => Array.from(new Set(items.filter(Boolean)));

const matchesHsCode = (rule, hsCode) => {
    if (!hsCode) return true;

    const cleanHsCode = String(hsCode).replace(/\D/g, "");
    if (!cleanHsCode) return true;

    return splitPrefixes(rule.hsCodePrefix).some((prefix) => cleanHsCode.startsWith(prefix.replace(/\D/g, "")));
};

const scoreRule = (rule, filters) => {
    let score = 0;

    if (filters.country && normalize(rule.country) === filters.country) score += 3;
    if (filters.direction && normalize(rule.direction) === filters.direction) score += 3;
    if (filters.productCategory && normalize(rule.productCategory) === filters.productCategory) score += 2;
    if (filters.hsCode && matchesHsCode(rule, filters.hsCode)) score += 1;

    return score;
};

const getDocumentChecklist = (req, res) => {
    const query = req.cleanQuery || req.query;
    const filters = {
        country: normalizeCountry(query.country),
        direction: normalizeDirection(query.direction),
        productCategory: normalize(query.productCategory),
        hsCode: String(query.hsCode || "").trim(),
    };

    const matchedRules = documentRules
        .filter((rule) => !filters.country || normalize(rule.country) === filters.country)
        .filter((rule) => !filters.direction || normalize(rule.direction) === filters.direction)
        .filter((rule) => !filters.productCategory || normalize(rule.productCategory) === filters.productCategory)
        .filter((rule) => matchesHsCode(rule, filters.hsCode))
        .sort((a, b) => scoreRule(b, filters) - scoreRule(a, filters));

    const selectedRules = matchedRules.slice(0, 12);
    const highestRisk = selectedRules.some((rule) => rule.riskLevel === "high")
        ? "high"
        : selectedRules.some((rule) => rule.riskLevel === "medium")
            ? "medium"
            : "low";

    res.json({
        success: true,
        sourceType: "sample/manual",
        dataType: "sample",
        filters: {
            countries: focusCountries,
            directions: ["export from India", "import into India"],
            productCategories: productProfiles.map((profile) => profile.productCategory),
            selected: {
                country: query.country || "",
                direction: query.direction || "",
                productCategory: query.productCategory || "",
                hsCode: filters.hsCode,
            },
        },
        count: selectedRules.length,
        mandatoryDocuments: unique(selectedRules.flatMap((rule) => rule.requiredDocuments)),
        conditionalDocuments: unique(selectedRules.flatMap((rule) => rule.conditionalDocuments)),
        productSpecificDocuments: unique(selectedRules.flatMap((rule) => rule.productSpecificDocuments)),
        authorityOrDepartment: unique(selectedRules.flatMap((rule) => rule.authorityOrDepartment)),
        countrySpecificNotes: unique(selectedRules.map((rule) => rule.notes)),
        riskLevel: selectedRules.length ? highestRisk : "medium",
        rules: selectedRules,
        disclaimer:
            "This document checklist is sample/manual guidance for TradeAI preview. Verify final documents, licences, HS classification, duty and compliance with a CHA, customs broker, customs authority, DGFT, product regulator or qualified professional before shipment.",
    });
};

const getCountryComplianceRules = (req, res) => {
    const query = req.cleanQuery || req.query;
    const filters = {
        country: normalizeCountry(query.country),
        direction: normalizeDirection(query.direction),
        productCategory: normalize(query.productCategory),
        riskLevel: normalize(query.riskLevel),
    };

    const rules = countryComplianceRules
        .filter((rule) => !filters.country || normalize(rule.country) === filters.country)
        .filter((rule) => !filters.direction || normalize(rule.exportImportDirection) === filters.direction)
        .filter((rule) => !filters.riskLevel || normalize(rule.riskLevel) === filters.riskLevel)
        .filter(
            (rule) =>
                !filters.productCategory ||
                rule.applicableProductCategories.some(
                    (category) => normalize(category) === filters.productCategory || normalize(category) === "general goods",
                ),
        );

    res.json({
        success: true,
        sourceType: "sample/manual",
        dataType: "sample",
        label: "Sample compliance intelligence — verify with official authority.",
        filters: {
            countries: complianceCountries,
            directions: ["export from India", "import into India"],
            productCategories: complianceProductCategories,
            riskLevels: ["low", "medium", "high"],
            selected: {
                country: query.country || "",
                direction: query.direction || "",
                productCategory: query.productCategory || "",
                riskLevel: query.riskLevel || "",
            },
        },
        count: rules.length,
        rules,
        disclaimer:
            "This is sample compliance intelligence, not live official regulatory data. Verify requirements, documents, restrictions, certifications and authority guidance with the official authority, CHA/customs broker, importer, bank or qualified professional before shipment.",
    });
};

const getFocusCountryGuidance = (req, res) => {
    const query = req.cleanQuery || req.query;
    const guidance = getCuratedGuidance(query.country);

    res.json({
        success: true,
        sourceType: "curated-guidance",
        dataType: "curated",
        label: "Curated compliance and tariff guidance - not live official data.",
        filters: {
            countries: focusCountryNames,
            selected: {
                country: query.country || "",
            },
        },
        guidance: guidance ? [guidance] : focusCountryNames.map((country) => getCuratedGuidance(country)),
        disclaimer:
            "This is curated country guidance for TradeAI MVP screening. It is not live customs, tariff, legal, banking or compliance data. Verify exact requirements with official authorities, importer, bank, CHA/customs broker or qualified professional.",
    });
};

const recordComplianceAudit = async (req, metadata = {}) => {
    try {
        await AuditLog.create({
            organizationId: req.user?.organizationId,
            user: req.user?._id,
            actorRole: req.user?.role || "",
            action: "compliance.answer",
            entityType: "compliance-answer",
            entityId: metadata.answerId || "",
            status: metadata.status || "completed",
            metadata,
            ipAddress: req.ip || "",
            userAgent: req.get?.("user-agent") || "",
        });
    } catch {
        // Audit-write failure must not hide a generated compliance answer.
    }
};

const answerComplianceQuestion = async (req, res, next) => {
    try {
        const usage = await consumeUsageLimit(req, "copilot");
        const signals = extractSignals(req.body);
        const answer = await buildComplianceAnswer(req.body);

        const saved = await ComplianceAnswer.create({
            organizationId: req.user?.organizationId,
            userId: req.user._id,
            question: signals.question,
            interpretedQuestion: answer.interpretedQuestion,
            intent: signals.intent,
            originCountry: answer.applicableCountryPair?.origin || "",
            destinationCountry: answer.applicableCountryPair?.destination || "",
            hsCode: signals.hsCode || answer.productHsCandidates?.[0]?.hsCode || "",
            productName: signals.productName,
            answer,
            sources: answer.sources || [],
            confidence: answer.confidence || "low",
            warnings: answer.risks || [],
            usage,
            modelProvider: answer.modelProvider || "deterministic",
            status: answer.confidence === "low" ? "partial" : "completed",
        });

        await recordComplianceAudit(req, {
            answerId: String(saved._id),
            status: saved.status,
            intent: signals.intent,
            hsCode: saved.hsCode,
            originCountry: saved.originCountry,
            destinationCountry: saved.destinationCountry,
            confidence: saved.confidence,
            sourceCount: saved.sources?.length || 0,
            usage,
        });

        res.status(201).json({
            success: true,
            answerId: saved._id,
            usage,
            ...answer,
        });
    } catch (error) {
        next(error);
    }
};

const getMyComplianceAnswers = async (req, res, next) => {
    try {
        const limit = Math.min(Number(req.query.limit) || 20, 50);
        const answers = await ComplianceAnswer.find({
            userId: req.user._id,
            organizationId: req.user.organizationId,
        })
            .select("_id question interpretedQuestion intent originCountry destinationCountry hsCode productName confidence status modelProvider createdAt")
            .sort({ createdAt: -1 })
            .limit(limit)
            .lean();

        res.json({ success: true, answers, count: answers.length });
    } catch (error) {
        next(error);
    }
};

const getMyComplianceAnswerById = async (req, res, next) => {
    try {
        const answer = await ComplianceAnswer.findOne({
            _id: req.params.id,
            userId: req.user._id,
            organizationId: req.user.organizationId,
        }).lean();

        if (!answer) {
            return res.status(404).json({ success: false, message: "Compliance answer not found." });
        }

        return res.json({ success: true, answer });
    } catch (error) {
        return next(error);
    }
};

const checkRegulatoryCompliance = async (req, res, next) => {
    try {
        const payload = req.method === "GET" ? req.query : req.body;
        const result = await evaluateCompliance(payload);

        await AuditLog.create({
            organizationId: req.user?.organizationId,
            user: req.user?._id,
            actorRole: req.user?.role || "",
            action: "compliance.regulatory_check",
            entityType: "regulatory-compliance",
            status: result.policyStatus,
            metadata: {
                hsCode: result.input.hsCode,
                origin: result.input.origin,
                destination: result.input.destination,
                direction: result.input.direction,
                matchedCount: result.applicableRestrictions.length,
                warningCount: result.warnings.length,
            },
            ipAddress: req.ip || "",
            userAgent: req.get?.("user-agent") || "",
        }).catch(() => null);

        res.json(result);
    } catch (error) {
        next(error);
    }
};

const saveComplianceWatch = async (req, res, next) => {
    try {
        const watch = await createComplianceWatch(req, req.body);
        res.status(201).json({ success: true, watch });
    } catch (error) {
        next(error);
    }
};

const getMyComplianceWatches = async (req, res, next) => {
    try {
        const watches = await ComplianceWatch.find({
            userId: req.user._id,
            organizationId: req.user.organizationId,
            isActive: true,
        })
            .sort({ updatedAt: -1 })
            .limit(100)
            .lean();
        res.json({ success: true, watches, count: watches.length });
    } catch (error) {
        next(error);
    }
};

const getMyComplianceAlerts = async (req, res, next) => {
    try {
        const alerts = await ComplianceAlert.find({
            userId: req.user._id,
            organizationId: req.user.organizationId,
        })
            .sort({ detectedAt: -1 })
            .limit(Math.min(Number(req.query.limit) || 50, 100))
            .lean();
        res.json({ success: true, alerts, count: alerts.length });
    } catch (error) {
        next(error);
    }
};

export {
    answerComplianceQuestion,
    checkRegulatoryCompliance,
    getCountryComplianceRules,
    getDocumentChecklist,
    getFocusCountryGuidance,
    getMyComplianceAlerts,
    getMyComplianceAnswerById,
    getMyComplianceAnswers,
    getMyComplianceWatches,
    saveComplianceWatch,
};
