import HsCode from "../models/HsCode.js";

const normalizeHsCode = (value = "") => String(value).replace(/\D/g, "").slice(0, 10);
const normalizeText = (value = "") => String(value || "").trim().toLowerCase();
const escapeRegex = (value = "") => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const ATTRIBUTE_FIELDS = ["material", "composition", "function", "form", "endUse"];
const CLARIFICATION_FIELDS = [
    "material",
    "composition",
    "primary function",
    "product form",
    "processing level",
    "intended use",
    "packaging",
    "species or grade",
];

const tokenize = (value = "") =>
    normalizeText(value)
        .split(/[^a-z0-9]+/)
        .filter((token) => token.length >= 2);

const arrayText = (value) => (Array.isArray(value) ? value.join(" ") : String(value || ""));

const getSearchCorpus = (record = {}) =>
    [
        record.hsCode,
        record.shortName,
        record.commonIndianExportName,
        record.description,
        record.officialDescription,
        record.productCategory,
        arrayText(record.keywords),
        arrayText(record.synonyms),
        arrayText(record.commonProductNames),
        arrayText(record.material),
        arrayText(record.composition),
        arrayText(record.function),
        arrayText(record.form),
        arrayText(record.endUse),
    ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();

const getCodeType = (record = {}) => (Number(record.level) > 6 ? "national-tariff-line" : "international-hs");

const formatCandidate = (record = {}, score = 0, matchedSignals = []) => ({
    _id: record._id,
    hsCode: record.hsCode,
    hsVersion: record.hsVersion,
    jurisdiction: record.jurisdiction,
    level: record.level,
    codeType: getCodeType(record),
    isFinalNationalTariff: Number(record.level) > 6,
    description: record.officialDescription || record.description,
    shortName: record.shortName,
    productCategory: record.productCategory,
    parentCode: record.parentCode || "",
    unitOfQuantity: record.unitOfQuantity || "",
    status: record.status,
    replacementCode: record.replacementCode || "",
    sourceId: record.sourceId,
    sourceLabel: record.sourceLabel,
    sourceVersion: record.sourceVersion,
    sourceUrl: record.sourceUrl || "",
    effectiveFrom: record.effectiveFrom,
    effectiveTo: record.effectiveTo,
    lastVerifiedAt: record.lastVerifiedAt || record.lastReviewedAt,
    confidence: Math.min(Math.round(score), 95),
    score,
    matchedSignals,
    distinguishingFactors: [
        record.material?.length ? `Material: ${record.material.join(", ")}` : "",
        record.function?.length ? `Function: ${record.function.join(", ")}` : "",
        record.form?.length ? `Form: ${record.form.join(", ")}` : "",
        record.endUse?.length ? `End use: ${record.endUse.join(", ")}` : "",
        Number(record.level) > 6 ? `Jurisdiction-specific tariff line for ${record.jurisdiction}` : "International HS reference; verify national tariff line before duty lookup.",
    ].filter(Boolean),
});

const scoreRecord = (record, { q = "", hsCode = "", jurisdiction = "", hsVersion = "", attributes = {} } = {}) => {
    const corpus = getSearchCorpus(record);
    const query = normalizeText(q);
    const code = normalizeHsCode(hsCode || q);
    const terms = tokenize(query);
    let score = 0;
    const matchedSignals = [];

    if (code) {
        if (record.hsCode === code) {
            score += 120;
            matchedSignals.push("exact-code");
        } else if (record.hsCode?.startsWith(code)) {
            score += 80;
            matchedSignals.push("code-prefix");
        } else if (code.startsWith(record.hsCode)) {
            score += 35;
            matchedSignals.push("parent-code");
        }
    }

    if (query) {
        if (normalizeText(record.shortName) === query || normalizeText(record.commonIndianExportName) === query) {
            score += 70;
            matchedSignals.push("exact-phrase");
        } else if (corpus.includes(query)) {
            score += 45;
            matchedSignals.push("phrase");
        }

        terms.forEach((term) => {
            if (corpus.includes(term)) score += 8;
        });
    }

    ATTRIBUTE_FIELDS.forEach((field) => {
        const value = normalizeText(attributes[field]);
        if (!value) return;
        const fieldText = arrayText(record[field]).toLowerCase();
        if (fieldText.includes(value) || corpus.includes(value)) {
            score += 20;
            matchedSignals.push(field);
        }
    });

    if (jurisdiction && record.jurisdiction === jurisdiction) score += 18;
    if (!jurisdiction && record.jurisdiction === "INTL") score += 8;
    if (hsVersion && record.hsVersion === hsVersion) score += 10;
    if (record.status === "active") score += 10;
    if (record.status === "deprecated") score -= 20;

    return { score, matchedSignals: [...new Set(matchedSignals)] };
};

const buildSearchFilter = ({ q = "", hsCode = "", jurisdiction = "", hsVersion = "", status = "" } = {}) => {
    const code = normalizeHsCode(hsCode || q);
    const query = normalizeText(q);
    const filter = {};
    const or = [];

    if (jurisdiction) filter.jurisdiction = jurisdiction;
    if (hsVersion) filter.hsVersion = hsVersion;
    if (status) filter.status = status;
    if (code) or.push({ hsCode: new RegExp(`^${escapeRegex(code)}`) }, { parentCode: code });
    if (query && !code) {
        const regex = new RegExp(escapeRegex(query), "i");
        or.push(
            { shortName: regex },
            { commonIndianExportName: regex },
            { description: regex },
            { officialDescription: regex },
            { keywords: regex },
            { synonyms: regex },
            { commonProductNames: regex },
            { material: regex },
            { composition: regex },
            { function: regex },
            { form: regex },
            { endUse: regex },
            { productCategory: regex },
        );
    }
    if (or.length) filter.$or = or;
    return filter;
};

const searchHsCandidates = async ({
    q = "",
    hsCode = "",
    jurisdiction = "",
    hsVersion = "",
    status = "",
    attributes = {},
    limit = 25,
} = {}) => {
    const normalizedJurisdiction = jurisdiction ? String(jurisdiction).trim().toUpperCase() : "";
    const normalizedVersion = hsVersion ? String(hsVersion).trim().toUpperCase().replace(/^HS\s*/, "HS ") : "";
    const filter = buildSearchFilter({
        q,
        hsCode,
        jurisdiction: normalizedJurisdiction,
        hsVersion: normalizedVersion,
        status: status ? normalizeText(status) : "",
    });

    const records = await HsCode.find(filter)
        .sort({ hsCode: 1 })
        .limit(Math.min(Math.max(Number(limit) || 25, 1), 100))
        .lean();

    return records
        .map((record) => {
            const { score, matchedSignals } = scoreRecord(record, {
                q,
                hsCode,
                jurisdiction: normalizedJurisdiction,
                hsVersion: normalizedVersion,
                attributes,
            });
            return formatCandidate(record, score, matchedSignals);
        })
        .filter((candidate) => candidate.score > 0 || !q)
        .sort((a, b) => b.score - a.score || a.hsCode.localeCompare(b.hsCode));
};

const classifyProduct = async ({
    description = "",
    jurisdiction = "",
    hsVersion = "",
    material = "",
    composition = "",
    function: primaryFunction = "",
    form = "",
    endUse = "",
    limit = 5,
} = {}) => {
    const candidates = await searchHsCandidates({
        q: description,
        jurisdiction,
        hsVersion,
        attributes: { material, composition, function: primaryFunction, form, endUse },
        limit: Math.max(Number(limit) || 5, 10),
    });
    const top = candidates.slice(0, Number(limit) || 5);
    const best = top[0];
    const second = top[1];
    const confidence = best ? Math.max(15, Math.min(best.confidence, 90)) : 0;
    const ambiguous = !best || top.length > 1 && Math.abs((best.score || 0) - (second?.score || 0)) < 20;
    const missingClarifications = CLARIFICATION_FIELDS.filter((field) => {
        if (field === "material") return !material;
        if (field === "composition") return !composition;
        if (field === "primary function") return !primaryFunction;
        if (field === "product form") return !form;
        if (field === "intended use") return !endUse;
        return ambiguous;
    }).slice(0, 5);

    return {
        success: true,
        query: { description, jurisdiction, hsVersion },
        candidates: top,
        count: top.length,
        confidence,
        status: best ? (ambiguous ? "ambiguous" : "candidate_found") : "no_match",
        explanation: best
            ? "TradeAI matched the product against curated HS descriptions, synonyms and product attributes. This is classification support, not a final customs ruling."
            : "No HS candidate was found in the current TradeAI master data. TradeAI will not fabricate a code.",
        clarificationQuestions: missingClarifications.map((field) => `Clarify ${field} to improve HS classification confidence.`),
        disclaimer: "HS classification is decision-support only. Verify final classification with official tariff schedules, explanatory notes and a qualified customs professional.",
    };
};

export { classifyProduct, searchHsCandidates };
