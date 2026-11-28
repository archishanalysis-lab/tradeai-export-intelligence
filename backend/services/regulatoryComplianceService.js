import ComplianceAlert from "../models/ComplianceAlert.js";
import ComplianceWatch from "../models/ComplianceWatch.js";
import RegulatoryUpdate from "../models/RegulatoryUpdate.js";

const LEGAL_LIMITATION =
    "TradeAI compliance checks are deterministic decision-support based only on stored sourced regulatory records. They are not legal, customs or professional advice. Verify final requirements with the issuing authority, customs authority, importer, CHA/customs broker or qualified professional before shipment.";

const COUNTRY_ALIASES = new Map(
    [
        ["india", "IND"],
        ["ind", "IND"],
        ["china", "CHN"],
        ["chn", "CHN"],
        ["uae", "ARE"],
        ["united arab emirates", "ARE"],
        ["are", "ARE"],
        ["saudi arabia", "SAU"],
        ["ksa", "SAU"],
        ["sau", "SAU"],
        ["oman", "OMN"],
        ["omn", "OMN"],
        ["qatar", "QAT"],
        ["qat", "QAT"],
        ["kenya", "KEN"],
        ["ken", "KEN"],
        ["tanzania", "TZA"],
        ["tza", "TZA"],
        ["uganda", "UGA"],
        ["uga", "UGA"],
        ["rwanda", "RWA"],
        ["rwa", "RWA"],
    ].map(([key, value]) => [key, value]),
);

const POLICY_RANK = {
    prohibited: 5,
    restricted: 4,
    conditional: 3,
    free: 1,
    unknown: 0,
};

const normalizeJurisdiction = (value = "") => {
    const clean = String(value || "").trim();
    if (!clean) return "";
    return COUNTRY_ALIASES.get(clean.toLowerCase()) || clean.toUpperCase();
};

const normalizeHs = (value = "") => String(value || "").replace(/\D/g, "");

const normalizeDirection = (value = "") => {
    const clean = String(value || "").trim().toLowerCase();
    if (["import", "export", "both"].includes(clean)) return clean;
    if (clean.includes("import")) return "import";
    if (clean.includes("export")) return "export";
    return "unknown";
};

const normalizeList = (value) => {
    if (Array.isArray(value)) return value.map((item) => String(item || "").trim()).filter(Boolean);
    return String(value || "")
        .split(",")
        .map((item) => item.trim())
        .filter(Boolean);
};

const lowerSet = (items = []) => new Set(normalizeList(items).map((item) => item.toLowerCase()));

const asIso = (value) => (value ? new Date(value).toISOString() : null);

const isEffectiveOn = (record, date) => {
    const effective = record.effectiveDate ? new Date(record.effectiveDate) : null;
    const expiry = record.expiryDate ? new Date(record.expiryDate) : null;
    return (!effective || effective <= date) && (!expiry || expiry >= date);
};

const computedStatus = (record, date) => {
    if (record.status === "withdrawn" || record.status === "superseded") return record.status;
    if (record.supersededBy) return "superseded";
    if (record.effectiveDate && new Date(record.effectiveDate) > date) return "future";
    if (record.expiryDate && new Date(record.expiryDate) < date) return "expired";
    return record.status || "active";
};

const hsMatches = (record, hsCode) => {
    if (!hsCode) return { matches: true, reason: "No HS filter supplied." };
    const codes = record.affectedHsCodes || [];
    if (codes.some((code) => hsCode === code || hsCode.startsWith(code) || code.startsWith(hsCode))) {
        return { matches: true, reason: "HS exact or prefix match." };
    }

    for (const range of record.affectedHsRanges || []) {
        const from = normalizeHs(range.from);
        const to = normalizeHs(range.to);
        if (from && to) {
            const comparable = hsCode.padEnd(from.length, "0").slice(0, from.length);
            if (comparable >= from && comparable <= to) return { matches: true, reason: "HS range match." };
        }
    }

    return { matches: false, reason: "HS code not covered by this regulation." };
};

const countryMatches = (record, { origin, destination }) => {
    const origins = record.originJurisdictions?.length ? record.originJurisdictions : record.affectedCountries || [];
    const destinations = record.destinationJurisdictions?.length ? record.destinationJurisdictions : [];
    const originOk = !origins.length || origins.includes(origin) || origins.includes("ALL") || origins.includes("WORLD");
    const destinationOk = !destinations.length || destinations.includes(destination) || destinations.includes("ALL") || destinations.includes("WORLD");
    return originOk && destinationOk;
};

const attributesMatch = (record, attributes = {}) => {
    const required = record.productAttributes || {};
    const providedText = [
        attributes.productName,
        attributes.material,
        attributes.composition,
        attributes.function,
        attributes.form,
        attributes.endUse,
        ...(Array.isArray(attributes.keywords) ? attributes.keywords : []),
    ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
    const groups = ["material", "composition", "function", "form", "endUse", "keywords"];
    const missing = [];

    groups.forEach((group) => {
        const values = required[group] || [];
        if (values.length && !values.some((item) => providedText.includes(String(item).toLowerCase()))) {
            missing.push(group);
        }
    });

    return {
        matches: missing.length === 0,
        missing,
    };
};

const exemptionMatches = (exemption, input) => {
    const hsCode = input.hsCode || "";
    const hsOk = !exemption.hsCodes?.length || exemption.hsCodes.some((code) => hsCode.startsWith(code));
    const originOk = !exemption.originJurisdictions?.length || exemption.originJurisdictions.includes(input.origin);
    const destinationOk = !exemption.destinationJurisdictions?.length || exemption.destinationJurisdictions.includes(input.destination);
    const valueOk = !exemption.valueThreshold || Number(input.value || 0) <= exemption.valueThreshold;
    const quantityOk = !exemption.quantityThreshold || Number(input.quantity || 0) <= exemption.quantityThreshold;
    return hsOk && originOk && destinationOk && valueOk && quantityOk;
};

const regulationView = (record, status, matchReasons = []) => ({
    id: String(record._id),
    issuingAuthority: record.issuingAuthority,
    jurisdiction: record.jurisdiction,
    regulationType: record.regulationType,
    notificationNumber: record.notificationNumber,
    title: record.title || record.notificationNumber,
    status,
    policyStatus: record.policyStatus,
    restrictionType: record.restrictionType,
    policyCondition: record.policyCondition,
    licenceRequirement: record.licenceRequirement,
    requiredCertificates: record.certificateRequirements || [],
    requiredDocuments: record.documentRequirements || [],
    inspections: record.inspectionRequirements || [],
    tests: record.testingRequirements || [],
    labelling: record.labellingRequirements || [],
    authorities: record.responsibleAuthorities?.length ? record.responsibleAuthorities : [record.issuingAuthority],
    exemptions: record.exemptions || [],
    publicationDate: asIso(record.publicationDate),
    effectiveDate: asIso(record.effectiveDate),
    expiryDate: asIso(record.expiryDate),
    supersedes: record.supersedes || [],
    supersededBy: record.supersededBy || "",
    reviewStatus: record.reviewStatus,
    confidence: record.confidence,
    source: {
        sourceId: record.sourceId,
        sourceAuthority: record.sourceAuthority,
        sourceDocumentUrl: record.sourceDocumentUrl,
        sourceDocumentChecksum: record.sourceDocumentChecksum,
        retrievedAt: asIso(record.retrievedAt),
        sourcePeriod: record.sourcePeriod,
        freshnessState: record.freshnessState,
        classification: record.classification,
        completenessStatus: record.completenessStatus,
    },
    matchReasons,
    warnings: record.warnings || [],
});

const buildChecklist = (records = []) => ({
    requiredLicence: Array.from(new Set(records.map((record) => record.licenceRequirement).filter(Boolean))),
    requiredCertificates: Array.from(new Set(records.flatMap((record) => record.certificateRequirements || []))),
    requiredDocuments: Array.from(new Set(records.flatMap((record) => record.documentRequirements || []))),
    inspections: Array.from(new Set(records.flatMap((record) => record.inspectionRequirements || []))),
    tests: Array.from(new Set(records.flatMap((record) => record.testingRequirements || []))),
    labelling: Array.from(new Set(records.flatMap((record) => record.labellingRequirements || []))),
    responsibleAuthorities: Array.from(new Set(records.flatMap((record) => record.responsibleAuthorities?.length ? record.responsibleAuthorities : [record.issuingAuthority]))),
});

const evaluateCompliance = async (payload = {}) => {
    const input = {
        productName: String(payload.productName || "").trim(),
        hsCode: normalizeHs(payload.hsCode),
        origin: normalizeJurisdiction(payload.originJurisdiction || payload.origin),
        destination: normalizeJurisdiction(payload.destinationJurisdiction || payload.destination || payload.jurisdiction),
        direction: normalizeDirection(payload.direction),
        tradeDate: payload.tradeDate ? new Date(payload.tradeDate) : new Date(),
        value: Number(payload.value || payload.customsValue || 0),
        quantity: Number(payload.quantity || 0),
        attributes: payload.attributes || payload,
    };
    const warnings = [];
    const unresolvedQuestions = [];

    if (!input.hsCode) unresolvedQuestions.push("Provide an HS code or candidate HS code.");
    if (!input.destination) unresolvedQuestions.push("Provide destination jurisdiction.");
    if (!input.origin) unresolvedQuestions.push("Provide origin jurisdiction.");
    if (Number.isNaN(input.tradeDate.getTime())) {
        input.tradeDate = new Date();
        warnings.push("Invalid trade date supplied; current date used for evaluation.");
    }

    const jurisdictions = Array.from(new Set([input.destination, input.origin].filter(Boolean)));
    const filter = {
        jurisdiction: jurisdictions.length ? { $in: jurisdictions } : "IND",
        reviewStatus: { $in: ["reviewed", "published"] },
    };

    const candidates = await RegulatoryUpdate.find(filter).sort({ effectiveDate: -1, publicationDate: -1 }).limit(250).lean();
    const applicable = [];
    const recentChanges = [];
    const conflicts = new Map();

    for (const record of candidates) {
        const status = computedStatus(record, input.tradeDate);
        const hs = hsMatches(record, input.hsCode);
        const directionOk = record.direction === "both" || record.direction === "unknown" || input.direction === "unknown" || record.direction === input.direction;
        const countriesOk = countryMatches(record, input);
        const attrs = attributesMatch(record, input.attributes);

        if (!hs.matches || !directionOk || !countriesOk || !attrs.matches) continue;

        const matchReasons = [hs.reason, `Direction ${record.direction || "unknown"} matched.`, "Origin/destination condition matched."];
        if (attrs.missing.length) matchReasons.push(`Missing attributes: ${attrs.missing.join(", ")}.`);

        if (status === "future" || status === "expired" || status === "superseded") {
            recentChanges.push(regulationView(record, status, matchReasons));
            continue;
        }

        const matchedExemptions = (record.exemptions || []).filter((exemption) => exemptionMatches(exemption, input));
        const view = regulationView(record, status, matchReasons);
        view.matchedExemptions = matchedExemptions;
        applicable.push({ record, view });
        const conflictKey = `${record.issuingAuthority}:${record.policyStatus}`;
        conflicts.set(conflictKey, (conflicts.get(conflictKey) || 0) + 1);
    }

    const applicableRecords = applicable.map((item) => item.record);
    const applicableViews = applicable.map((item) => item.view);
    const policyStatus = applicableRecords.reduce(
        (selected, record) => (POLICY_RANK[record.policyStatus] > POLICY_RANK[selected] ? record.policyStatus : selected),
        "unknown",
    );
    const authorities = new Set(applicableRecords.map((record) => `${record.issuingAuthority}:${record.policyStatus}`));
    if (authorities.size > 1) warnings.push("Multiple authorities or policy statuses matched. Review source citations before acting.");
    applicableRecords
        .filter((record) => record.reviewStatus !== "published" && record.reviewStatus !== "reviewed")
        .forEach((record) => warnings.push(`${record.notificationNumber} is not reviewed/published and is excluded from authoritative output.`));

    const staleSources = applicableRecords.filter((record) => record.freshnessState === "stale");
    if (staleSources.length) warnings.push("One or more matched regulatory sources are stale.");
    if (!applicableRecords.length) warnings.push("No reviewed sourced regulation matched this query. TradeAI did not infer requirements from AI/general knowledge.");

    return {
        success: true,
        dataType: "compliance-check",
        policyStatus,
        applicableRestrictions: applicableViews,
        requiredLicence: buildChecklist(applicableRecords).requiredLicence,
        requiredCertificates: buildChecklist(applicableRecords).requiredCertificates,
        requiredDocuments: buildChecklist(applicableRecords).requiredDocuments,
        responsibleAuthorities: buildChecklist(applicableRecords).responsibleAuthorities,
        inspections: buildChecklist(applicableRecords).inspections,
        tests: buildChecklist(applicableRecords).tests,
        labelling: buildChecklist(applicableRecords).labelling,
        exemptions: applicableViews.flatMap((item) => item.matchedExemptions || []),
        effectiveDates: applicableViews.map((item) => ({ notificationNumber: item.notificationNumber, effectiveDate: item.effectiveDate, expiryDate: item.expiryDate })),
        recentChanges,
        sourceCitations: applicableViews.map((item) => item.source),
        unresolvedQuestions,
        warnings,
        input: {
            productName: input.productName,
            hsCode: input.hsCode,
            origin: input.origin,
            destination: input.destination,
            direction: input.direction,
            tradeDate: input.tradeDate.toISOString().slice(0, 10),
        },
        aiSafeguard: "AI may summarize only the retrieved cited records. It must not create new legal requirements.",
        legalProfessionalLimitation: LEGAL_LIMITATION,
        generatedAt: new Date().toISOString(),
    };
};

const createComplianceWatch = async (req, payload = {}) => {
    const record = await ComplianceWatch.findOneAndUpdate(
        {
            userId: req.user._id,
            hsCode: normalizeHs(payload.hsCode),
            productName: String(payload.productName || "").trim(),
            originJurisdiction: normalizeJurisdiction(payload.originJurisdiction || payload.origin),
            destinationJurisdiction: normalizeJurisdiction(payload.destinationJurisdiction || payload.destination),
            direction: normalizeDirection(payload.direction),
        },
        {
            organizationId: req.user.organizationId,
            userId: req.user._id,
            hsCode: normalizeHs(payload.hsCode),
            productName: String(payload.productName || "").trim(),
            originJurisdiction: normalizeJurisdiction(payload.originJurisdiction || payload.origin),
            destinationJurisdiction: normalizeJurisdiction(payload.destinationJurisdiction || payload.destination),
            direction: normalizeDirection(payload.direction),
            isActive: true,
        },
        { upsert: true, new: true, runValidators: true },
    );

    return record;
};

const generateComplianceAlerts = async ({ since = null } = {}) => {
    const sinceDate = since ? new Date(since) : new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
    const watches = await ComplianceWatch.find({ isActive: true }).limit(500).lean();
    const created = [];

    for (const watch of watches) {
        const result = await evaluateCompliance({
            hsCode: watch.hsCode,
            productName: watch.productName,
            originJurisdiction: watch.originJurisdiction,
            destinationJurisdiction: watch.destinationJurisdiction,
            direction: watch.direction,
            tradeDate: new Date(),
        });

        const changed = result.applicableRestrictions.filter((item) => {
            const publication = item.publicationDate ? new Date(item.publicationDate) : null;
            const effective = item.effectiveDate ? new Date(item.effectiveDate) : null;
            return (publication && publication >= sinceDate) || (effective && effective >= sinceDate) || item.supersededBy;
        });

        for (const item of changed) {
            const alertType = item.supersededBy ? "notice_superseded" : item.policyStatus === "restricted" || item.policyStatus === "prohibited" ? "restriction_introduced" : "new_regulation";
            const severity = item.policyStatus === "prohibited" ? "critical" : item.policyStatus === "restricted" ? "high" : "medium";
            const alert = await ComplianceAlert.findOneAndUpdate(
                { watchId: watch._id, regulatoryUpdateId: item.id, alertType },
                {
                    organizationId: watch.organizationId,
                    userId: watch.userId,
                    watchId: watch._id,
                    regulatoryUpdateId: item.id,
                    alertType,
                    title: item.title,
                    message: `${item.issuingAuthority} ${item.notificationNumber} may apply to ${watch.hsCode || watch.productName || "your watch"}.`,
                    severity,
                    sourceId: item.source.sourceId,
                    sourceAuthority: item.source.sourceAuthority,
                    effectiveDate: item.effectiveDate ? new Date(item.effectiveDate) : undefined,
                    detectedAt: new Date(),
                },
                { upsert: true, new: true, runValidators: true },
            );
            created.push(alert);
        }

        await ComplianceWatch.findByIdAndUpdate(watch._id, { lastCheckedAt: new Date(), ...(changed.length ? { lastAlertAt: new Date() } : {}) });
    }

    return { recordsProcessed: watches.length, recordsChanged: created.length, alerts: created };
};

export { createComplianceWatch, evaluateCompliance, generateComplianceAlerts, normalizeJurisdiction };
