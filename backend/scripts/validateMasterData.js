import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const masterDir = path.join(__dirname, "..", "data", "master");

const SOURCE_TYPES = new Set(["official-reference", "official-api", "official-document", "curated-rule-engine", "api-backed", "demo-sample"]);
const GUIDANCE_TYPES = new Set(["compliance", "documents", "payment", "logistics"]);
const GUIDANCE_FILES = [
    "complianceGuidance.seed.json",
    "documentGuidance.seed.json",
    "paymentGuidance.seed.json",
    "logisticsGuidance.seed.json",
];
const SOURCE_REGISTRY_FILE = "sourceRegistry.seed.json";
const TRADE_CODES_FILE = "tradeCodes.seed.json";

const readJson = async (filename) => {
    const content = await fs.readFile(path.join(masterDir, filename), "utf8");
    const records = JSON.parse(content);

    if (!Array.isArray(records)) throw new Error(`${filename}: root value must be an array.`);
    return records;
};

const hasValue = (value) => value !== undefined && value !== null && String(value).trim() !== "";

const findDuplicates = (records, keyBuilder) => {
    const seen = new Set();
    const duplicates = new Set();

    records.forEach((record) => {
        const key = keyBuilder(record);
        if (seen.has(key)) duplicates.add(key);
        seen.add(key);
    });

    return [...duplicates];
};

const validateCommonSourceFields = (records, filename, errors) => {
    records.forEach((record, index) => {
        const label = `${filename}[${index}]`;
        if (!hasValue(record.sourceId)) errors.push(`${label}: missing sourceId.`);
        if (!hasValue(record.sourceType)) errors.push(`${label}: missing sourceType.`);
        else if (!SOURCE_TYPES.has(record.sourceType)) errors.push(`${label}: invalid sourceType '${record.sourceType}'.`);
        if (!hasValue(record.sourceLabel)) errors.push(`${label}: missing sourceLabel.`);
        if (!hasValue(record.lastReviewedAt) || Number.isNaN(Date.parse(record.lastReviewedAt))) {
            errors.push(`${label}: missing or invalid lastReviewedAt.`);
        }
    });
};

const getDefaultSourceId = (record = {}, defaults = {}) => {
    if (record.sourceId) return record.sourceId;
    if (defaults.sourceId) return defaults.sourceId;
    if (record.sourceType === "official-reference") return "ISO-3166";
    return "TRADEAI-CURATED";
};

const normalizeRecord = (record = {}, defaults = {}) => ({
    ...defaults,
    ...record,
    sourceId: getDefaultSourceId(record, defaults),
    sourceVersion: record.sourceVersion || defaults.sourceVersion || "Phase 1 v1",
    effectiveFrom: record.effectiveFrom || defaults.effectiveFrom,
    lastVerifiedAt: record.lastVerifiedAt || record.lastReviewedAt || defaults.lastVerifiedAt,
});

const buildHsParentRecords = (records = []) => {
    const parents = new Map();
    const addParent = (record, level, code) => {
        if (!code || parents.has(code) || records.some((item) => item.hsCode === code && item.jurisdiction === "INTL")) return;
        const isChapter = level === 2;
        parents.set(code, {
            hsCode: code,
            level,
            chapterCode: code.slice(0, 2),
            headingCode: isChapter ? "" : code,
            subheadingCode: "",
            description: isChapter ? `HS chapter ${code}` : `HS heading ${code}`,
            officialDescription: isChapter ? `HS chapter ${code}` : `HS heading ${code}`,
            shortName: isChapter ? `Chapter ${code}` : `Heading ${code}`,
            productCategory: record.productCategory || "General goods",
            keywords: [record.productCategory, code].filter(Boolean),
            synonyms: [record.productCategory].filter(Boolean),
            commonProductNames: [],
            commonIndianExportName: isChapter ? `Chapter ${code}` : `Heading ${code}`,
            parentCode: isChapter ? "" : code.slice(0, 2),
            status: "active",
            sourceType: record.sourceType,
            sourceLabel: record.sourceLabel,
            sourceVersion: record.sourceVersion,
            sourceId: record.sourceId,
            sourceUrl: record.sourceUrl || "",
            hsVersion: record.hsVersion,
            jurisdiction: "INTL",
            effectiveFrom: record.effectiveFrom,
            lastReviewedAt: record.lastReviewedAt,
            lastVerifiedAt: record.lastVerifiedAt,
        });
    };

    records.forEach((record) => {
        if (record.jurisdiction !== "INTL" || Number(record.level) < 4) return;
        addParent(record, 2, String(record.hsCode).slice(0, 2));
        if (Number(record.level) >= 6) addParent(record, 4, String(record.hsCode).slice(0, 4));
    });

    return [...parents.values()];
};

const normalizeHsRecords = (rawHsCodes = []) => {
    const normalizedHsCodes = rawHsCodes.map((record) =>
        normalizeRecord(record, {
            sourceId: "WCO-HS",
            hsVersion: "HS 2022",
            jurisdiction: "INTL",
            officialDescription: record.description,
            synonyms: record.keywords || [],
            commonProductNames: [record.commonIndianExportName, record.shortName].filter(Boolean),
            material: [],
            composition: [],
            function: [],
            form: [],
            endUse: [],
            parentCode: record.level === 2 ? "" : String(record.hsCode || "").slice(0, record.level === 4 ? 2 : record.level === 6 ? 4 : 6),
            unitOfQuantity: "",
            effectiveFrom: "2022-01-01T00:00:00.000Z",
        }),
    );
    return [...buildHsParentRecords(normalizedHsCodes), ...normalizedHsCodes];
};

const validateHsRecords = (rawHsCodes = [], sourceIds = null) => {
    const hsCodes = normalizeHsRecords(rawHsCodes);
    const errors = [];
    const duplicateKeys = [];

    findDuplicates(hsCodes, (record) => `${record.hsVersion || "HS 2022"}:${record.jurisdiction || "INTL"}:${record.hsCode || ""}`).forEach((hsCode) => {
        duplicateKeys.push(`hs:${hsCode}`);
        errors.push(`hsCodes: duplicate HS key '${hsCode}'.`);
    });
    hsCodes.forEach((record, index) => {
        if (!hasValue(record.productCategory)) errors.push(`hsCodes[${index}]: missing productCategory.`);
        if (!/^\d{2,10}$/.test(String(record.hsCode || ""))) errors.push(`hsCodes[${index}]: invalid hsCode.`);
        if (![2, 4, 6, 8, 10].includes(Number(record.level))) errors.push(`hsCodes[${index}]: invalid HS level.`);
        if (String(record.hsCode || "").length !== Number(record.level)) errors.push(`hsCodes[${index}]: hsCode length does not match level.`);
        if (Number(record.level) > 6 && String(record.jurisdiction || "INTL").toUpperCase() === "INTL") {
            errors.push(`hsCodes[${index}]: national tariff lines must have a national jurisdiction.`);
        }
        if (Number(record.level) <= 6 && String(record.jurisdiction || "INTL").toUpperCase() !== "INTL") {
            errors.push(`hsCodes[${index}]: international HS references should use jurisdiction INTL.`);
        }
        if (record.chapterCode !== String(record.hsCode || "").slice(0, 2)) errors.push(`hsCodes[${index}]: chapterCode does not match hsCode.`);
        if (Number(record.level) >= 4 && record.headingCode !== String(record.hsCode || "").slice(0, 4)) errors.push(`hsCodes[${index}]: headingCode does not match hsCode.`);
        if (Number(record.level) >= 6 && record.subheadingCode !== String(record.hsCode || "").slice(0, 6)) errors.push(`hsCodes[${index}]: subheadingCode does not match hsCode.`);
        if (!hasValue(record.hsVersion)) errors.push(`hsCodes[${index}]: missing hsVersion.`);
        if (!hasValue(record.effectiveFrom) || Number.isNaN(Date.parse(record.effectiveFrom))) errors.push(`hsCodes[${index}]: missing or invalid effectiveFrom.`);
        if (record.effectiveTo && Date.parse(record.effectiveTo) <= Date.parse(record.effectiveFrom)) errors.push(`hsCodes[${index}]: effectiveTo must be after effectiveFrom.`);
        if (sourceIds && record.sourceId && !sourceIds.has(String(record.sourceId).toUpperCase())) errors.push(`hsCodes[${index}]: unknown sourceId '${record.sourceId}'.`);
    });

    const hsKeys = new Set(hsCodes.map((record) => `${record.hsVersion || "HS 2022"}:${record.jurisdiction || "INTL"}:${record.hsCode || ""}`));
    hsCodes.forEach((record, index) => {
        if (record.parentCode) {
            const parentJurisdiction = Number(record.level) > 6 ? record.jurisdiction || "INTL" : "INTL";
            const parentKey = `${record.hsVersion || "HS 2022"}:${parentJurisdiction}:${record.parentCode}`;
            const intlParentKey = `${record.hsVersion || "HS 2022"}:INTL:${record.parentCode}`;
            if (!hsKeys.has(parentKey) && !hsKeys.has(intlParentKey)) errors.push(`hsCodes[${index}]: missing parentCode '${record.parentCode}'.`);
        }
        if (record.status === "deprecated" && record.replacementCode) {
            const replacementKey = `${record.hsVersion || "HS 2022"}:${record.jurisdiction || "INTL"}:${record.replacementCode}`;
            if (!hsKeys.has(replacementKey)) errors.push(`hsCodes[${index}]: replacementCode '${record.replacementCode}' not found.`);
        }
    });

    return { normalizedRecords: hsCodes, errors, duplicateKeys };
};

const countryDirectoryDefaults = {
    IND: {
        officialName: "Republic of India",
        commonNames: ["India"],
        customsTerritory: "India",
        timezone: "Asia/Kolkata",
        tradeBlocs: ["WTO", "SAFTA"],
        preferentialAgreements: ["India-UAE CEPA"],
        customsAuthority: "Central Board of Indirect Taxes and Customs",
        tradeAuthority: "Directorate General of Foreign Trade",
        regulatoryAuthorities: [
            { name: "Bureau of Indian Standards", type: "standards", url: "https://www.bis.gov.in/" },
            { name: "Food Safety and Standards Authority of India", type: "food", url: "https://www.fssai.gov.in/" },
        ],
        officialTradePortals: [
            { name: "ICEGATE", url: "https://www.icegate.gov.in/" },
            { name: "DGFT", url: "https://www.dgft.gov.in/" },
        ],
    },
    CHN: {
        officialName: "People's Republic of China",
        commonNames: ["China", "PRC"],
        customsTerritory: "Mainland China",
        timezone: "Asia/Shanghai",
        tradeBlocs: ["WTO", "RCEP"],
        preferentialAgreements: ["RCEP"],
        customsAuthority: "General Administration of Customs of the People's Republic of China",
        tradeAuthority: "Ministry of Commerce of the People's Republic of China",
        regulatoryAuthorities: [{ name: "State Administration for Market Regulation", type: "standards", url: "https://www.samr.gov.cn/" }],
        officialTradePortals: [{ name: "China Customs", url: "http://english.customs.gov.cn/" }],
    },
    ARE: {
        officialName: "United Arab Emirates",
        commonNames: ["UAE", "United Arab Emirates"],
        customsTerritory: "United Arab Emirates",
        timezone: "Asia/Dubai",
        tradeBlocs: ["WTO", "GCC"],
        preferentialAgreements: ["India-UAE CEPA", "GCC customs union"],
        customsAuthority: "Federal Authority for Identity, Citizenship, Customs and Port Security",
        tradeAuthority: "Ministry of Economy",
        regulatoryAuthorities: [{ name: "Ministry of Industry and Advanced Technology", type: "standards", url: "https://moiat.gov.ae/" }],
        officialTradePortals: [{ name: "UAE ICP Customs", url: "https://icp.gov.ae/" }],
    },
    SAU: {
        officialName: "Kingdom of Saudi Arabia",
        commonNames: ["Saudi Arabia", "KSA"],
        customsTerritory: "Saudi Arabia",
        timezone: "Asia/Riyadh",
        tradeBlocs: ["WTO", "GCC"],
        preferentialAgreements: ["GCC customs union"],
        customsAuthority: "Zakat, Tax and Customs Authority",
        tradeAuthority: "Ministry of Commerce",
        regulatoryAuthorities: [
            { name: "Saudi Standards, Metrology and Quality Organization", type: "standards", url: "https://www.saso.gov.sa/" },
            { name: "Saudi Food and Drug Authority", type: "food-drug", url: "https://www.sfda.gov.sa/" },
        ],
        officialTradePortals: [{ name: "Fasah", url: "https://www.fasah.sa/" }],
    },
    OMN: {
        officialName: "Sultanate of Oman",
        commonNames: ["Oman"],
        customsTerritory: "Oman",
        timezone: "Asia/Muscat",
        tradeBlocs: ["WTO", "GCC"],
        preferentialAgreements: ["GCC customs union"],
        customsAuthority: "Royal Oman Police - Directorate General of Customs",
        tradeAuthority: "Ministry of Commerce, Industry and Investment Promotion",
        regulatoryAuthorities: [{ name: "Directorate General for Standards and Metrology", type: "standards", url: "https://www.moci.gov.om/" }],
        officialTradePortals: [{ name: "Bayan Customs", url: "https://www.customs.gov.om/" }],
    },
    QAT: {
        officialName: "State of Qatar",
        commonNames: ["Qatar"],
        customsTerritory: "Qatar",
        timezone: "Asia/Qatar",
        tradeBlocs: ["WTO", "GCC"],
        preferentialAgreements: ["GCC customs union"],
        customsAuthority: "General Authority of Customs",
        tradeAuthority: "Ministry of Commerce and Industry",
        regulatoryAuthorities: [{ name: "Qatar General Organization for Standardization", type: "standards", url: "https://www.moci.gov.qa/" }],
        officialTradePortals: [{ name: "Al Nadeeb", url: "https://www.ecustoms.gov.qa/" }],
    },
    KEN: {
        officialName: "Republic of Kenya",
        commonNames: ["Kenya"],
        customsTerritory: "Kenya",
        timezone: "Africa/Nairobi",
        tradeBlocs: ["WTO", "EAC", "COMESA", "AfCFTA"],
        preferentialAgreements: ["EAC customs union", "AfCFTA"],
        customsAuthority: "Kenya Revenue Authority",
        tradeAuthority: "State Department for Trade",
        regulatoryAuthorities: [{ name: "Kenya Bureau of Standards", type: "standards", url: "https://www.kebs.org/" }],
        officialTradePortals: [{ name: "Kenya Trade Portal", url: "https://www.infotradekenya.go.ke/" }],
    },
    TZA: {
        officialName: "United Republic of Tanzania",
        commonNames: ["Tanzania"],
        customsTerritory: "Tanzania",
        timezone: "Africa/Dar_es_Salaam",
        tradeBlocs: ["WTO", "EAC", "SADC", "AfCFTA"],
        preferentialAgreements: ["EAC customs union", "AfCFTA"],
        customsAuthority: "Tanzania Revenue Authority",
        tradeAuthority: "Ministry of Industry and Trade",
        regulatoryAuthorities: [{ name: "Tanzania Bureau of Standards", type: "standards", url: "https://www.tbs.go.tz/" }],
        officialTradePortals: [{ name: "Tanzania Trade Portal", url: "https://trade.tanzania.go.tz/" }],
    },
    UGA: {
        officialName: "Republic of Uganda",
        commonNames: ["Uganda"],
        customsTerritory: "Uganda",
        timezone: "Africa/Kampala",
        tradeBlocs: ["WTO", "EAC", "COMESA", "AfCFTA"],
        preferentialAgreements: ["EAC customs union", "AfCFTA"],
        customsAuthority: "Uganda Revenue Authority",
        tradeAuthority: "Ministry of Trade, Industry and Cooperatives",
        regulatoryAuthorities: [{ name: "Uganda National Bureau of Standards", type: "standards", url: "https://www.unbs.go.ug/" }],
        officialTradePortals: [{ name: "Uganda Electronic Single Window", url: "https://singlewindow.go.ug/" }],
    },
    RWA: {
        officialName: "Republic of Rwanda",
        commonNames: ["Rwanda"],
        customsTerritory: "Rwanda",
        timezone: "Africa/Kigali",
        tradeBlocs: ["WTO", "EAC", "COMESA", "AfCFTA"],
        preferentialAgreements: ["EAC customs union", "AfCFTA"],
        customsAuthority: "Rwanda Revenue Authority",
        tradeAuthority: "Ministry of Trade and Industry",
        regulatoryAuthorities: [{ name: "Rwanda Standards Board", type: "standards", url: "https://www.rsb.gov.rw/" }],
        officialTradePortals: [{ name: "Rwanda Trade Portal", url: "https://rwandatrade.rw/" }],
    },
};

async function loadAndValidateMasterData() {
    const [sourceRegistry, tradeCodes, rawCountries, rawHsCodes, rawTradeCorridors, ...rawGuidanceGroups] = await Promise.all([
        readJson(SOURCE_REGISTRY_FILE),
        readJson(TRADE_CODES_FILE),
        readJson("countries.seed.json"),
        readJson("hsCodes.seed.json"),
        readJson("tradeCorridors.seed.json"),
        ...GUIDANCE_FILES.map(readJson),
    ]);
    const countries = rawCountries.map((record) => {
        const directoryDefaults = countryDirectoryDefaults[String(record.iso3 || "").toUpperCase()] || {};
        return normalizeRecord(record, {
            ...directoryDefaults,
            sourceId: "ISO-3166",
            sourceVersion: "current",
            effectiveFrom: "1970-01-01T00:00:00.000Z",
        });
    });
    const hsCodes = normalizeHsRecords(rawHsCodes);
    const tradeCorridors = rawTradeCorridors.map((record) =>
        normalizeRecord(record, {
            sourceId: "TRADEAI-CURATED",
            sourceVersion: "Phase 1 v1",
            effectiveFrom: "2026-01-01T00:00:00.000Z",
        }),
    );
    const guidanceGroups = rawGuidanceGroups.map((group) =>
        group.map((record) =>
            normalizeRecord(record, {
                sourceId: "TRADEAI-CURATED",
                sourceVersion: "Phase 1 v1",
                effectiveFrom: "2026-01-01T00:00:00.000Z",
            }),
        ),
    );
    const guidance = guidanceGroups.flat();
    const errors = [];
    const duplicateKeys = [];

    findDuplicates(sourceRegistry, (record) => String(record.sourceId || "").toUpperCase()).forEach((sourceId) => {
        duplicateKeys.push(`sourceRegistry:${sourceId}`);
        errors.push(`${SOURCE_REGISTRY_FILE}: duplicate sourceId '${sourceId}'.`);
    });
    sourceRegistry.forEach((record, index) => {
        if (!hasValue(record.sourceId)) errors.push(`${SOURCE_REGISTRY_FILE}[${index}]: missing sourceId.`);
        if (!hasValue(record.authorityName)) errors.push(`${SOURCE_REGISTRY_FILE}[${index}]: missing authorityName.`);
        if (!hasValue(record.licenceUseRestriction)) errors.push(`${SOURCE_REGISTRY_FILE}[${index}]: missing licenceUseRestriction.`);
    });
    const sourceIds = new Set(sourceRegistry.map((record) => String(record.sourceId || "").toUpperCase()));

    const validateSourceReference = (records, filename) => {
        records.forEach((record, index) => {
            const sourceId = String(record.sourceId || "").toUpperCase();
            if (sourceId && !sourceIds.has(sourceId)) errors.push(`${filename}[${index}]: unknown sourceId '${sourceId}'.`);
        });
    };

    findDuplicates(countries, (record) => String(record.iso3 || "").toUpperCase()).forEach((iso3) => {
        duplicateKeys.push(`country:${iso3}`);
        errors.push(`countries.seed.json: duplicate iso3 '${iso3}'.`);
    });
    countries.forEach((record, index) => {
        if (!hasValue(record.countryName)) errors.push(`countries.seed.json[${index}]: empty countryName.`);
        if (!hasValue(record.comtradeCode)) errors.push(`countries.seed.json[${index}]: missing comtradeCode.`);
    });

    findDuplicates(hsCodes, (record) => `${record.hsVersion || "HS 2022"}:${record.jurisdiction || "INTL"}:${record.hsCode || ""}`).forEach((hsCode) => {
        duplicateKeys.push(`hs:${hsCode}`);
        errors.push(`hsCodes.seed.json: duplicate HS key '${hsCode}'.`);
    });
    hsCodes.forEach((record, index) => {
        if (!hasValue(record.productCategory)) errors.push(`hsCodes.seed.json[${index}]: missing productCategory.`);
        if (!/^\d{2,10}$/.test(String(record.hsCode || ""))) errors.push(`hsCodes.seed.json[${index}]: invalid hsCode.`);
        if (![2, 4, 6, 8, 10].includes(Number(record.level))) errors.push(`hsCodes.seed.json[${index}]: invalid HS level.`);
        if (String(record.hsCode || "").length !== Number(record.level)) errors.push(`hsCodes.seed.json[${index}]: hsCode length does not match level.`);
        if (Number(record.level) > 6 && String(record.jurisdiction || "INTL").toUpperCase() === "INTL") {
            errors.push(`hsCodes.seed.json[${index}]: national tariff lines must have a national jurisdiction.`);
        }
        if (Number(record.level) <= 6 && String(record.jurisdiction || "INTL").toUpperCase() !== "INTL") {
            errors.push(`hsCodes.seed.json[${index}]: international HS references should use jurisdiction INTL.`);
        }
        if (record.chapterCode !== String(record.hsCode || "").slice(0, 2)) errors.push(`hsCodes.seed.json[${index}]: chapterCode does not match hsCode.`);
        if (record.headingCode !== String(record.hsCode || "").slice(0, 4).padEnd(4, "0").slice(0, 4) && Number(record.level) >= 4) {
            errors.push(`hsCodes.seed.json[${index}]: headingCode does not match hsCode.`);
        }
        if (Number(record.level) >= 6 && record.subheadingCode !== String(record.hsCode || "").slice(0, 6)) {
            errors.push(`hsCodes.seed.json[${index}]: subheadingCode does not match hsCode.`);
        }
        if (!hasValue(record.hsVersion)) errors.push(`hsCodes.seed.json[${index}]: missing hsVersion.`);
        if (!hasValue(record.effectiveFrom) || Number.isNaN(Date.parse(record.effectiveFrom))) errors.push(`hsCodes.seed.json[${index}]: missing or invalid effectiveFrom.`);
        if (record.effectiveTo && Date.parse(record.effectiveTo) <= Date.parse(record.effectiveFrom)) errors.push(`hsCodes.seed.json[${index}]: effectiveTo must be after effectiveFrom.`);
    });
    const hsKeys = new Set(hsCodes.map((record) => `${record.hsVersion || "HS 2022"}:${record.jurisdiction || "INTL"}:${record.hsCode || ""}`));
    hsCodes.forEach((record, index) => {
        if (record.parentCode) {
            const parentJurisdiction = Number(record.level) > 6 ? record.jurisdiction || "INTL" : "INTL";
            const parentKey = `${record.hsVersion || "HS 2022"}:${parentJurisdiction}:${record.parentCode}`;
            const intlParentKey = `${record.hsVersion || "HS 2022"}:INTL:${record.parentCode}`;
            if (!hsKeys.has(parentKey) && !hsKeys.has(intlParentKey)) {
                errors.push(`hsCodes.seed.json[${index}]: missing parentCode '${record.parentCode}'.`);
            }
        }
        if (record.status === "deprecated" && record.replacementCode) {
            const replacementKey = `${record.hsVersion || "HS 2022"}:${record.jurisdiction || "INTL"}:${record.replacementCode}`;
            if (!hsKeys.has(replacementKey)) {
                errors.push(`hsCodes.seed.json[${index}]: replacementCode '${record.replacementCode}' not found.`);
            }
        }
    });

    findDuplicates(
        tradeCorridors,
        (record) => `${String(record.sourceCountryIso3 || "").toUpperCase()}:${String(record.targetCountryIso3 || "").toUpperCase()}`,
    ).forEach((key) => {
        duplicateKeys.push(`corridor:${key}`);
        errors.push(`tradeCorridors.seed.json: duplicate corridor '${key}'.`);
    });
    tradeCorridors.forEach((record, index) => {
        if (!hasValue(record.sourceCountryIso3)) errors.push(`tradeCorridors.seed.json[${index}]: empty sourceCountryIso3.`);
        if (!hasValue(record.targetCountryIso3)) errors.push(`tradeCorridors.seed.json[${index}]: empty targetCountryIso3.`);
    });

    guidance.forEach((record, index) => {
        const label = `guidance[${index}]`;
        if (!GUIDANCE_TYPES.has(record.guidanceType)) errors.push(`${label}: invalid guidanceType '${record.guidanceType}'.`);
        if (!hasValue(record.productCategory)) errors.push(`${label}: missing productCategory.`);
        if (!hasValue(record.disclaimer)) errors.push(`${label}: guidance has no disclaimer.`);
    });

    validateCommonSourceFields(countries, "countries.seed.json", errors);
    validateCommonSourceFields(hsCodes, "hsCodes.seed.json", errors);
    validateCommonSourceFields(tradeCorridors, "tradeCorridors.seed.json", errors);
    GUIDANCE_FILES.forEach((filename, index) => validateCommonSourceFields(guidanceGroups[index], filename, errors));
    validateSourceReference(countries, "countries.seed.json");
    validateSourceReference(hsCodes, "hsCodes.seed.json");
    validateSourceReference(tradeCorridors, "tradeCorridors.seed.json");
    validateSourceReference(guidance, "guidance");

    findDuplicates(tradeCodes, (record) => `${record.directoryType}:${record.jurisdiction || "GLOBAL"}:${record.version}:${record.code}`).forEach((key) => {
        duplicateKeys.push(`tradeCode:${key}`);
        errors.push(`${TRADE_CODES_FILE}: duplicate trade-code key '${key}'.`);
    });
    tradeCodes.forEach((record, index) => {
        if (!hasValue(record.directoryType)) errors.push(`${TRADE_CODES_FILE}[${index}]: missing directoryType.`);
        if (!hasValue(record.code)) errors.push(`${TRADE_CODES_FILE}[${index}]: missing code.`);
        if (!hasValue(record.version)) errors.push(`${TRADE_CODES_FILE}[${index}]: missing version.`);
        if (!hasValue(record.effectiveFrom) || Number.isNaN(Date.parse(record.effectiveFrom))) errors.push(`${TRADE_CODES_FILE}[${index}]: missing or invalid effectiveFrom.`);
        if (!hasValue(record.sourceId)) errors.push(`${TRADE_CODES_FILE}[${index}]: missing sourceId.`);
        else if (!sourceIds.has(String(record.sourceId).toUpperCase())) errors.push(`${TRADE_CODES_FILE}[${index}]: unknown sourceId '${record.sourceId}'.`);
    });

    const countryIso3 = new Set(countries.map((record) => record.iso3));
    tradeCorridors.forEach((record, index) => {
        if (!countryIso3.has(record.sourceCountryIso3)) errors.push(`tradeCorridors.seed.json[${index}]: unknown source country.`);
        if (!countryIso3.has(record.targetCountryIso3)) errors.push(`tradeCorridors.seed.json[${index}]: unknown target country.`);
    });
    guidance.forEach((record, index) => {
        if (!countryIso3.has(record.countryIso3)) errors.push(`guidance[${index}]: unknown countryIso3 '${record.countryIso3}'.`);
    });

    return {
        data: { countries, hsCodes, tradeCorridors, guidance, guidanceGroups },
        sourceRegistry,
        tradeCodes,
        errors,
        duplicateKeys,
        counts: {
            sourceRegistry: sourceRegistry.length,
            tradeCodes: tradeCodes.length,
            countries: countries.length,
            hsCodes: hsCodes.length,
            tradeCorridors: tradeCorridors.length,
            complianceGuidance: guidanceGroups[0].length,
            documentGuidance: guidanceGroups[1].length,
            paymentGuidance: guidanceGroups[2].length,
            logisticsGuidance: guidanceGroups[3].length,
        },
    };
}

const isMain = process.argv[1] && path.resolve(process.argv[1]) === __filename;

if (isMain) {
    loadAndValidateMasterData()
        .then(({ counts, errors }) => {
            console.log("Master-data record counts:", counts);
            if (errors.length) {
                errors.forEach((error) => console.error(`- ${error}`));
                process.exitCode = 1;
                return;
            }
            console.log("Master-data validation passed with 0 errors.");
        })
        .catch((error) => {
            console.error(`Master-data validation failed: ${error.message}`);
            process.exitCode = 1;
        });
}

export { GUIDANCE_FILES, SOURCE_TYPES, loadAndValidateMasterData, validateHsRecords };
