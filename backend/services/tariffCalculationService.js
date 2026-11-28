import ExchangeRate from "../models/ExchangeRate.js";
import TariffRecord from "../models/TariffRecord.js";

const LEGAL_LIMITATION =
    "TradeAI tariff calculations are decision-support estimates from stored sourced records. They are not legal, customs, tax or professional advice. Verify final classification, value, duty, exemptions, rules of origin and taxes with the official customs authority, importer, CHA/customs broker or qualified professional before shipment.";

const COUNTRY_ALIASES = new Map(
    [
        ["india", "IND"],
        ["in", "IND"],
        ["ind", "IND"],
        ["china", "CHN"],
        ["cn", "CHN"],
        ["chn", "CHN"],
        ["uae", "ARE"],
        ["united arab emirates", "ARE"],
        ["ae", "ARE"],
        ["are", "ARE"],
        ["saudi arabia", "SAU"],
        ["ksa", "SAU"],
        ["sa", "SAU"],
        ["sau", "SAU"],
        ["oman", "OMN"],
        ["om", "OMN"],
        ["omn", "OMN"],
        ["qatar", "QAT"],
        ["qa", "QAT"],
        ["qat", "QAT"],
        ["kenya", "KEN"],
        ["ke", "KEN"],
        ["ken", "KEN"],
        ["tanzania", "TZA"],
        ["tz", "TZA"],
        ["tza", "TZA"],
        ["uganda", "UGA"],
        ["ug", "UGA"],
        ["uga", "UGA"],
        ["rwanda", "RWA"],
        ["rw", "RWA"],
        ["rwa", "RWA"],
        ["world", "WORLD"],
        ["all", "ALL"],
    ].map(([key, value]) => [key, value]),
);

const CURRENCY_BY_JURISDICTION = {
    IND: "INR",
    CHN: "CNY",
    ARE: "AED",
    SAU: "SAR",
    OMN: "OMR",
    QAT: "QAR",
    KEN: "KES",
    TZA: "TZS",
    UGA: "UGX",
    RWA: "RWF",
};

const SOURCE_RANK = {
    live: 5,
    synchronized: 4,
    master: 3,
    derived: 2,
    sample: 1,
    unavailable: 0,
};

const COMPLETENESS_RANK = {
    complete: 4,
    partial: 3,
    indicative: 2,
    unavailable: 0,
};

const normalizeJurisdiction = (value = "") => {
    const clean = String(value || "").trim();
    if (!clean) return "";
    const lower = clean.toLowerCase();
    return COUNTRY_ALIASES.get(lower) || clean.toUpperCase();
};

const normalizeCode = (value = "") => String(value || "").replace(/\D/g, "");

const parseNumber = (value, fallback = 0) => {
    const number = Number(value);
    return Number.isFinite(number) ? number : fallback;
};

const parseRateText = (value = "") => {
    const match = String(value || "").match(/(\d+(?:\.\d+)?)\s*%/);
    return match ? Number(match[1]) : null;
};

const asIso = (value) => (value instanceof Date ? value.toISOString() : value ? new Date(value).toISOString() : null);

const isEffectiveOn = (record, tradeDate) => {
    const effective = record.effectiveDate ? new Date(record.effectiveDate) : null;
    const expiry = record.expiryDate ? new Date(record.expiryDate) : null;
    return (!effective || effective <= tradeDate) && (!expiry || expiry >= tradeDate);
};

const sortAuthoritative = (a, b) => {
    const sourceDelta = (SOURCE_RANK[b.classification] || 0) - (SOURCE_RANK[a.classification] || 0);
    if (sourceDelta) return sourceDelta;
    const completenessDelta = (COMPLETENESS_RANK[b.completenessStatus] || 0) - (COMPLETENESS_RANK[a.completenessStatus] || 0);
    if (completenessDelta) return completenessDelta;
    const confidenceDelta = (b.confidence || 0) - (a.confidence || 0);
    if (confidenceDelta) return confidenceDelta;
    return new Date(b.effectiveDate || 0).getTime() - new Date(a.effectiveDate || 0).getTime();
};

const buildComponentsFromLegacyRates = (record = {}) => {
    const components = [];
    const mfnRate = parseRateText(record.mfnRate || record.basicCustomsDuty);
    const preferentialRate = parseRateText(record.preferentialRate);
    const importTaxRate = parseRateText(record.vatGstImportTax);

    if (mfnRate !== null) {
        components.push({
            componentType: "mfn",
            label: "MFN / basic customs duty",
            rateType: "percentage",
            rate: mfnRate,
            taxBase: "assessable_value",
            isPreferential: false,
        });
    }

    if (preferentialRate !== null) {
        components.push({
            componentType: "preferential",
            label: record.preferenceProgram || record.tradeAgreement || "Preferential duty",
            rateType: "percentage",
            rate: preferentialRate,
            taxBase: "assessable_value",
            isPreferential: true,
            requiresRulesOfOriginVerification: true,
        });
    }

    if (importTaxRate !== null) {
        components.push({
            componentType: "vat_gst_import_tax",
            label: "Import VAT/GST/tax",
            rateType: "percentage",
            rate: importTaxRate,
            taxBase: "duty_paid_value",
            isPreferential: false,
        });
    }

    return components;
};

const selectApplicableDutyComponents = (record, { claimPreference = false, rulesOfOriginConfirmed = false } = {}) => {
    const allComponents = record.dutyComponents?.length ? record.dutyComponents : buildComponentsFromLegacyRates(record);
    const warnings = [];
    const mfnComponents = allComponents.filter((component) => !component.isPreferential && component.componentType !== "bound");
    const preferentialComponents = allComponents.filter((component) => component.isPreferential || component.componentType === "preferential");
    const selected = [];

    if (claimPreference && preferentialComponents.length) {
        if (rulesOfOriginConfirmed) {
            selected.push(...preferentialComponents);
        } else {
            warnings.push("Preferential rate is shown for comparison only. MFN duty is used because rules-of-origin proof was not confirmed.");
            selected.push(...mfnComponents);
        }
    } else {
        selected.push(...mfnComponents);
        if (claimPreference && !preferentialComponents.length) {
            warnings.push("No sourced preferential rate is available for this origin/destination/tariff-line record.");
        }
    }

    return {
        selected,
        allComponents,
        mfnComponents,
        preferentialComponents,
        warnings,
    };
};

const findFxRate = async ({ baseCurrency, quoteCurrency, tradeDate }) => {
    if (baseCurrency === quoteCurrency) {
        return {
            rate: 1,
            source: {
                sourceId: "SAME-CURRENCY",
                sourceAuthority: "No FX conversion required",
                classification: "derived",
                freshnessState: "fresh",
                retrievedAt: new Date().toISOString(),
                sourcePeriod: tradeDate.toISOString().slice(0, 10),
            },
            warnings: [],
        };
    }

    const direct = await ExchangeRate.findOne({
        baseCurrency,
        quoteCurrency,
        effectiveDate: { $lte: tradeDate },
    })
        .sort({ effectiveDate: -1, retrievedAt: -1 })
        .lean();

    if (direct) {
        return {
            rate: direct.rate,
            source: direct,
            warnings: direct.freshnessState === "stale" ? ["Using stale stored FX rate."] : [],
        };
    }

    const inverse = await ExchangeRate.findOne({
        baseCurrency: quoteCurrency,
        quoteCurrency: baseCurrency,
        effectiveDate: { $lte: tradeDate },
    })
        .sort({ effectiveDate: -1, retrievedAt: -1 })
        .lean();

    if (inverse?.rate) {
        return {
            rate: 1 / inverse.rate,
            source: inverse,
            warnings: ["Using inverse stored FX rate."],
        };
    }

    return {
        rate: null,
        source: null,
        warnings: [`No sourced FX rate found for ${baseCurrency}/${quoteCurrency}. Calculation remains in ${baseCurrency}.`],
    };
};

const calculateComponentAmount = (component, { assessableValue, quantity, dutyPaidValue }) => {
    const rate = parseNumber(component.rate, 0);
    const amount = parseNumber(component.amount, 0);
    const base =
        component.taxBase === "customs_value" || component.taxBase === "assessable_value"
            ? assessableValue
            : component.taxBase === "duty_paid_value"
              ? dutyPaidValue
              : component.taxBase === "quantity"
                ? quantity
                : 0;

    if (component.rateType === "percentage") return (base * rate) / 100;
    if (component.rateType === "specific") return quantity * amount;
    if (component.rateType === "compound") return (base * rate) / 100 + quantity * amount;
    if (component.rateType === "fixed") return amount;
    return 0;
};

const componentView = (component, amount, currency) => ({
    componentType: component.componentType,
    label: component.label || component.componentType,
    rateType: component.rateType,
    rate: component.rate ?? null,
    amount: component.amount ?? null,
    unit: component.unit || "",
    currency: component.currency || currency,
    taxBase: component.taxBase,
    isPreferential: Boolean(component.isPreferential),
    requiresRulesOfOriginVerification: Boolean(component.requiresRulesOfOriginVerification),
    calculatedAmount: Number(amount.toFixed(2)),
    notes: component.notes || "",
});

const validateCalculationInput = ({
    originJurisdiction,
    destinationJurisdiction,
    nationalTariffLine,
    customsValue,
    quantity,
    currency,
    tradeDate,
} = {}) => {
    const origin = normalizeJurisdiction(originJurisdiction);
    const destination = normalizeJurisdiction(destinationJurisdiction);
    const code = normalizeCode(nationalTariffLine);
    const parsedDate = tradeDate ? new Date(tradeDate) : new Date();
    const value = parseNumber(customsValue, NaN);
    const parsedQuantity = parseNumber(quantity, 0);
    const normalizedCurrency = String(currency || "").trim().toUpperCase();
    const errors = [];

    if (!origin) errors.push("originJurisdiction is required.");
    if (!destination) errors.push("destinationJurisdiction is required.");
    if (!/^\d{8,10}$/.test(code)) errors.push("A destination national tariff line of 8 or 10 digits is required for duty calculation.");
    if (!Number.isFinite(value) || value <= 0) errors.push("customsValue must be a positive number.");
    if (parsedQuantity < 0) errors.push("quantity cannot be negative.");
    if (!/^[A-Z]{3}$/.test(normalizedCurrency)) errors.push("currency must be a 3-letter code.");
    if (Number.isNaN(parsedDate.getTime())) errors.push("tradeDate must be a valid date.");

    return {
        errors,
        normalized: {
            origin,
            destination,
            code,
            customsValue: value,
            quantity: parsedQuantity,
            currency: normalizedCurrency,
            tradeDate: parsedDate,
        },
    };
};

const lookupTariffRecords = async ({ origin, destination, code, tradeDate }) => {
    const records = await TariffRecord.find({
        destinationJurisdiction: destination,
        nationalTariffLine: code,
        originJurisdiction: { $in: [origin, "WORLD", "ALL", "MFN"] },
        isActive: { $ne: false },
        $or: [{ effectiveDate: { $lte: tradeDate } }, { effectiveDate: null }, { effectiveDate: { $exists: false } }],
    })
        .sort({ effectiveDate: -1, retrievedAt: -1 })
        .lean();

    return records.filter((record) => isEffectiveOn(record, tradeDate)).sort(sortAuthoritative);
};

const buildNoRecordResult = ({ normalized, errors = [], warnings = [] } = {}) => ({
    success: false,
    dataType: "tariff-calculation",
    code: normalized?.code || "",
    jurisdiction: normalized?.destination || "",
    origin: normalized?.origin || "",
    destination: normalized?.destination || "",
    source: null,
    effectiveDate: null,
    retrievedDate: new Date().toISOString(),
    classification: "unavailable",
    freshness: "unknown",
    completeness: "unavailable",
    rateComponents: [],
    calculation: null,
    assumptions: [],
    exclusions: ["Final customs assessment, freight/insurance adjustments, exemptions, licensing fees, port charges and penalties are outside this calculation."],
    warnings: [...errors, ...warnings],
    legalProfessionalLimitation: LEGAL_LIMITATION,
});

const calculateTariff = async (input = {}) => {
    const { errors, normalized } = validateCalculationInput(input);
    if (errors.length) return buildNoRecordResult({ normalized, errors });

    const records = await lookupTariffRecords(normalized);
    if (!records.length) {
        return buildNoRecordResult({
            normalized,
            warnings: [
                "No sourced active tariff record was found for this destination, origin, national tariff line and trade date.",
                "Do not infer national duty from a six-digit international HS code.",
            ],
        });
    }

    const record = records[0];
    const destinationCurrency = CURRENCY_BY_JURISDICTION[normalized.destination] || normalized.currency;
    const fx = await findFxRate({
        baseCurrency: normalized.currency,
        quoteCurrency: destinationCurrency,
        tradeDate: normalized.tradeDate,
    });
    const calculationCurrency = fx.rate ? destinationCurrency : normalized.currency;
    const customsValue = fx.rate ? normalized.customsValue * fx.rate : normalized.customsValue;
    const assessableValue = customsValue;
    let dutyPaidValue = assessableValue;

    const { selected, allComponents, mfnComponents, preferentialComponents, warnings: preferenceWarnings } = selectApplicableDutyComponents(record, {
        claimPreference: input.claimPreference === true || String(input.claimPreference) === "true",
        rulesOfOriginConfirmed: input.rulesOfOriginConfirmed === true || String(input.rulesOfOriginConfirmed) === "true",
    });

    const dutyComponents = [];
    let totalDuty = 0;

    for (const component of selected) {
        const amount = calculateComponentAmount(component, {
            assessableValue,
            quantity: normalized.quantity,
            dutyPaidValue,
        });
        totalDuty += amount;
        dutyPaidValue += amount;
        dutyComponents.push(componentView(component, amount, calculationCurrency));
    }

    const warnings = [
        ...(record.warnings || []),
        ...preferenceWarnings,
        ...fx.warnings,
    ];

    if (!selected.length) warnings.push("No calculable duty components were present in the sourced tariff record.");
    if (record.completenessStatus !== "complete") warnings.push(`Tariff record completeness is ${record.completenessStatus}; result is indicative.`);
    if (record.antiDumpingIndicator) warnings.push("Anti-dumping indicator is present. Amount may require separate official lookup.");
    if (record.safeguardIndicator) warnings.push("Safeguard indicator is present. Amount may require separate official lookup.");
    if (record.quotaIndicator) warnings.push("Quota indicator is present. Confirm quota availability and treatment.");

    const effectiveDutyRate = assessableValue > 0 ? (totalDuty / assessableValue) * 100 : 0;

    return {
        success: true,
        dataType: "tariff-calculation",
        code: record.nationalTariffLine,
        jurisdiction: record.destinationJurisdiction,
        origin: normalized.origin,
        destination: normalized.destination,
        hsVersion: record.hsVersion,
        rateComponents: {
            all: allComponents.map((component) => componentView(component, 0, component.currency || calculationCurrency)),
            applied: dutyComponents,
            mfn: mfnComponents.map((component) => componentView(component, 0, component.currency || calculationCurrency)),
            preferential: preferentialComponents.map((component) => componentView(component, 0, component.currency || calculationCurrency)),
        },
        calculation: {
            inputCustomsValue: normalized.customsValue,
            inputCurrency: normalized.currency,
            customsValue: Number(customsValue.toFixed(2)),
            assessableValue: Number(assessableValue.toFixed(2)),
            taxBase: Number(dutyPaidValue.toFixed(2)),
            totalDuty: Number(totalDuty.toFixed(2)),
            effectiveDutyRate: Number(effectiveDutyRate.toFixed(4)),
            estimatedLandedCost: Number((assessableValue + totalDuty).toFixed(2)),
            currency: calculationCurrency,
            quantity: normalized.quantity,
            tradeDate: normalized.tradeDate.toISOString().slice(0, 10),
            fx: {
                rate: fx.rate,
                sourceId: fx.source?.sourceId || "",
                sourceAuthority: fx.source?.sourceAuthority || "",
                sourcePeriod: fx.source?.sourcePeriod || "",
                retrievedAt: asIso(fx.source?.retrievedAt),
                classification: fx.source?.classification || (fx.rate ? "derived" : "unavailable"),
                freshnessState: fx.source?.freshnessState || "unknown",
            },
        },
        source: {
            sourceId: record.sourceId,
            sourceAuthority: record.sourceAuthority,
            sourceRecordId: record.sourceRecordId || "",
            sourceUrl: record.sourceUrl || "",
            sourcePeriod: record.sourcePeriod || "",
        },
        effectiveDate: asIso(record.effectiveDate),
        effectiveTo: asIso(record.expiryDate),
        retrievedDate: asIso(record.retrievedAt),
        lastVerified: asIso(record.lastVerifiedAt),
        classification: record.classification,
        freshness: record.freshnessState,
        completeness: record.completenessStatus,
        confidence: record.confidence,
        assumptions: [
            "Customs value is used as assessable value unless a sourced component says otherwise.",
            "Preference is applied only when requested and rules-of-origin proof is confirmed.",
            "Missing sourced components are not assumed to be zero.",
        ],
        exclusions: [
            "Freight, insurance, valuation additions, port charges, storage, broker fees and penalties are excluded unless present as sourced duty components.",
            "Regulatory fees and licensing costs are excluded.",
        ],
        warnings,
        legalProfessionalLimitation: LEGAL_LIMITATION,
        candidateRecordCount: records.length,
    };
};

export { calculateTariff, normalizeJurisdiction, validateCalculationInput };
