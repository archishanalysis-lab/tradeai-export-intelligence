import Country from "../models/Country.js";
import Guidance from "../models/Guidance.js";
import HsCode from "../models/HsCode.js";
import SourceRegistry from "../models/SourceRegistry.js";
import TradeCode from "../models/TradeCode.js";
import TradeCorridor from "../models/TradeCorridor.js";
import { classifyProduct, searchHsCandidates } from "../services/hsClassificationService.js";

const escapeRegex = (value = "") => String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const normalizeIso3 = (value = "") => String(value).trim().toUpperCase().replace(/[^A-Z]/g, "").slice(0, 3);
const normalizeHsCode = (value = "") => String(value).replace(/\D/g, "").slice(0, 10);
const normalizeText = (value = "", max = 120) => String(value).trim().slice(0, max);

const getPagination = (query = {}) => {
    const page = Math.max(Number.parseInt(query.page, 10) || 1, 1);
    const limit = Math.min(Math.max(Number.parseInt(query.limit, 10) || 25, 1), 100);
    return { page, limit, skip: (page - 1) * limit };
};

const listResponse = (res, key, records, total, page, limit) =>
    res.json({
        success: true,
        [key]: records,
        count: records.length,
        total,
        page,
        pages: total ? Math.ceil(total / limit) : 0,
    });

const getCountries = async (req, res, next) => {
    try {
        const { page, limit, skip } = getPagination(req.query);
        const filter = {};
        if (req.query.active !== undefined) filter.isActive = String(req.query.active) !== "false";
        if (req.query.region) filter.region = new RegExp(`^${escapeRegex(normalizeText(req.query.region))}$`, "i");

        const [countries, total] = await Promise.all([
            Country.find(filter).sort({ countryName: 1 }).skip(skip).limit(limit).lean(),
            Country.countDocuments(filter),
        ]);
        return listResponse(res, "countries", countries, total, page, limit);
    } catch (error) {
        return next(error);
    }
};

const getFocusCountries = async (req, res, next) => {
    try {
        const countries = await Country.find({ focusMarket: true, isActive: true }).sort({ countryName: 1 }).lean();
        return res.json({ success: true, countries, count: countries.length });
    } catch (error) {
        return next(error);
    }
};

const getCountryByIso3 = async (req, res, next) => {
    try {
        const country = await Country.findOne({ iso3: normalizeIso3(req.params.iso3) }).lean();
        if (!country) return res.status(404).json({ success: false, message: "Country master record not found." });
        return res.json({ success: true, country });
    } catch (error) {
        return next(error);
    }
};

const searchCountries = async (req, res, next) => {
    try {
        const { page, limit, skip } = getPagination(req.query);
        const search = normalizeText(req.query.q || req.query.search);
        const regex = search ? new RegExp(escapeRegex(search), "i") : null;
        const filter = regex
            ? {
                  $or: [
                      { iso2: regex },
                      { iso3: regex },
                      { countryName: regex },
                      { officialName: regex },
                      { commonNames: regex },
                      { customsAuthority: regex },
                      { tradeAuthority: regex },
                      { "regulatoryAuthorities.name": regex },
                  ],
              }
            : {};

        const [countries, total] = await Promise.all([
            Country.find(filter).sort({ countryName: 1 }).skip(skip).limit(limit).lean(),
            Country.countDocuments(filter),
        ]);
        return listResponse(res, "countries", countries, total, page, limit);
    } catch (error) {
        return next(error);
    }
};

const buildHsCodeFilter = (query = {}) => {
    const filter = {};
    const search = normalizeText(query.q);
    const category = normalizeText(query.productCategory || query.category);
    const status = normalizeText(query.status);
    const exactHsCode = normalizeHsCode(query.hsCode);

    if (category) filter.productCategory = new RegExp(`^${escapeRegex(category)}$`, "i");
    if (status) filter.status = status.toLowerCase();
    if (query.priority !== undefined) filter.isPriorityProduct = String(query.priority) === "true";
    if (exactHsCode) filter.hsCode = new RegExp(`^${escapeRegex(exactHsCode)}`);
    if (query.hsVersion) filter.hsVersion = normalizeText(query.hsVersion, 20).toUpperCase().replace(/^HS\s*/, "HS ");
    if (query.jurisdiction) filter.jurisdiction = normalizeText(query.jurisdiction, 12).toUpperCase();
    if (search) {
        const regex = new RegExp(escapeRegex(search), "i");
        const numericSearch = normalizeHsCode(search);
        filter.$or = [
            ...(numericSearch ? [{ hsCode: new RegExp(`^${numericSearch}`) }] : []),
            { shortName: regex },
            { commonIndianExportName: regex },
            { description: regex },
            { officialDescription: regex },
            { keywords: regex },
            { synonyms: regex },
            { productCategory: regex },
        ];
    }
    return filter;
};

const listHsCodes = async (req, res, next) => {
    try {
        const { page, limit, skip } = getPagination(req.query);
        const filter = buildHsCodeFilter(req.query);
        const exactCode = normalizeHsCode(req.query.q || req.query.hsCode);
        const [records, total] = await Promise.all([
            HsCode.find(filter).lean(),
            HsCode.countDocuments(filter),
        ]);
        const hsCodes = records
            .map((record) => ({
                ...record,
                matchRank:
                    exactCode && record.hsCode === exactCode
                        ? 0
                        : exactCode && record.hsCode?.startsWith(exactCode)
                          ? 1
                          : 2,
                codeType: record.level > 6 ? "national-tariff-line" : "international-hs",
                isFinalNationalTariff: record.level > 6,
            }))
            .sort((a, b) => a.matchRank - b.matchRank || a.hsCode.localeCompare(b.hsCode))
            .slice(skip, skip + limit);
        return listResponse(res, "hsCodes", hsCodes, total, page, limit);
    } catch (error) {
        return next(error);
    }
};

const searchHsCodes = async (req, res, next) => {
    try {
        const q = normalizeText(req.query.q || req.query.search || req.query.product || "", 180);
        const hsCode = normalizeHsCode(req.query.hsCode || q);
        const candidates = await searchHsCandidates({
            q,
            hsCode,
            jurisdiction: normalizeText(req.query.jurisdiction, 12).toUpperCase(),
            hsVersion: normalizeText(req.query.hsVersion, 20),
            status: normalizeText(req.query.status),
            attributes: {
                material: normalizeText(req.query.material, 120),
                composition: normalizeText(req.query.composition, 120),
                function: normalizeText(req.query.function || req.query.primaryFunction, 120),
                form: normalizeText(req.query.form, 120),
                endUse: normalizeText(req.query.endUse, 120),
            },
            limit: req.query.limit,
        });

        return res.json({
            success: true,
            hsCodes: candidates,
            candidates,
            count: candidates.length,
            classification: "master",
            disclaimer: "TradeAI HS results are decision-support. Verify final classification and national tariff-line treatment with official sources.",
        });
    } catch (error) {
        return next(error);
    }
};

const classifyHsProduct = async (req, res, next) => {
    try {
        const payload = { ...(req.query || {}), ...(req.body || {}) };
        const description = normalizeText(payload.description || payload.q || payload.productName || payload.product, 240);
        if (!description) {
            return res.status(400).json({ success: false, message: "Product description is required." });
        }

        const result = await classifyProduct({
            description,
            jurisdiction: normalizeText(payload.jurisdiction, 12).toUpperCase(),
            hsVersion: normalizeText(payload.hsVersion, 20),
            material: normalizeText(payload.material, 120),
            composition: normalizeText(payload.composition, 120),
            function: normalizeText(payload.function || payload.primaryFunction, 120),
            form: normalizeText(payload.form, 120),
            endUse: normalizeText(payload.endUse, 120),
            limit: payload.limit,
        });

        return res.json(result);
    } catch (error) {
        return next(error);
    }
};

const getDeprecatedHsReplacement = async (req, res, next) => {
    try {
        const hsCode = normalizeHsCode(req.params.hsCode);
        const filter = { hsCode, status: "deprecated" };
        if (req.query.hsVersion) filter.hsVersion = normalizeText(req.query.hsVersion, 20).toUpperCase().replace(/^HS\s*/, "HS ");
        if (req.query.jurisdiction) filter.jurisdiction = normalizeText(req.query.jurisdiction, 12).toUpperCase();

        const deprecated = await HsCode.findOne(filter).lean();
        if (!deprecated) return res.status(404).json({ success: false, message: "Deprecated HS code record not found." });

        const replacement = deprecated.replacementCode
            ? await HsCode.findOne({
                  hsCode: deprecated.replacementCode,
                  jurisdiction: deprecated.jurisdiction,
                  hsVersion: deprecated.hsVersion,
              }).lean()
            : null;

        return res.json({
            success: true,
            deprecated,
            replacement,
            message: replacement
                ? "Replacement HS record found. Verify effective dates and national tariff-line treatment."
                : "Deprecated record has no replacement in TradeAI master data.",
        });
    } catch (error) {
        return next(error);
    }
};

const getHsCodeByCode = async (req, res, next) => {
    try {
        const filter = { hsCode: normalizeHsCode(req.params.hsCode) };
        if (req.query.hsVersion) filter.hsVersion = normalizeText(req.query.hsVersion, 20).toUpperCase().replace(/^HS\s*/, "HS ");
        if (req.query.jurisdiction) filter.jurisdiction = normalizeText(req.query.jurisdiction, 12).toUpperCase();
        const hsCode = await HsCode.findOne(filter).lean();
        if (!hsCode) return res.status(404).json({ success: false, message: "HS code master record not found." });
        return res.json({
            success: true,
            hsCode: {
                ...hsCode,
                codeType: hsCode.level > 6 ? "national-tariff-line" : "international-hs",
                isFinalNationalTariff: hsCode.level > 6,
            },
        });
    } catch (error) {
        return next(error);
    }
};

const getHsChildren = async (req, res, next) => {
    try {
        const parentCode = normalizeHsCode(req.params.hsCode);
        const filter = { parentCode };
        if (req.query.hsVersion) filter.hsVersion = normalizeText(req.query.hsVersion, 20).toUpperCase().replace(/^HS\s*/, "HS ");
        if (req.query.jurisdiction) filter.jurisdiction = normalizeText(req.query.jurisdiction, 12).toUpperCase();

        const children = await HsCode.find(filter).sort({ hsCode: 1 }).lean();
        return res.json({ success: true, parentCode, children, count: children.length });
    } catch (error) {
        return next(error);
    }
};

const getNationalTariffLines = async (req, res, next) => {
    try {
        const hsCode = normalizeHsCode(req.params.hsCode || req.query.hsCode);
        const jurisdiction = normalizeIso3(req.params.jurisdiction || req.query.jurisdiction);

        if (!hsCode || !jurisdiction) {
            return res.status(400).json({ success: false, message: "HS code and jurisdiction are required." });
        }

        const tariffLines = await HsCode.find({
            jurisdiction,
            status: "active",
            level: { $in: [8, 10] },
            $or: [{ hsCode: new RegExp(`^${escapeRegex(hsCode)}`) }, { subheadingCode: new RegExp(`^${escapeRegex(hsCode)}`) }],
        })
            .sort({ hsCode: 1 })
            .lean();

        return res.json({
            success: true,
            hsCode,
            jurisdiction,
            tariffLines,
            count: tariffLines.length,
            message: tariffLines.length
                ? "National tariff-line matches found."
                : "No national tariff-line record is available in TradeAI master data for this jurisdiction. Do not infer duties from six-digit HS alone.",
        });
    } catch (error) {
        return next(error);
    }
};

const getCorridors = async (req, res, next) => {
    try {
        const { page, limit, skip } = getPagination(req.query);
        const filter = {};
        if (req.query.sourceIso3) filter.sourceCountryIso3 = normalizeIso3(req.query.sourceIso3);
        if (req.query.targetIso3) filter.targetCountryIso3 = normalizeIso3(req.query.targetIso3);
        if (req.query.active !== undefined) filter.isActive = String(req.query.active) !== "false";

        const [corridors, total] = await Promise.all([
            TradeCorridor.find(filter).sort({ priorityLevel: 1, corridorName: 1 }).skip(skip).limit(limit).lean(),
            TradeCorridor.countDocuments(filter),
        ]);
        return listResponse(res, "corridors", corridors, total, page, limit);
    } catch (error) {
        return next(error);
    }
};

const getCorridorByCountries = async (req, res, next) => {
    try {
        const corridor = await TradeCorridor.findOne({
            sourceCountryIso3: normalizeIso3(req.params.sourceIso3),
            targetCountryIso3: normalizeIso3(req.params.targetIso3),
        }).lean();
        if (!corridor) return res.status(404).json({ success: false, message: "Trade corridor master record not found." });
        return res.json({ success: true, corridor });
    } catch (error) {
        return next(error);
    }
};

const buildGuidanceFilter = (query = {}) => {
    const filter = {};
    const countryIso3 = normalizeIso3(query.countryIso3);
    const productCategory = normalizeText(query.productCategory);
    const guidanceType = normalizeText(query.guidanceType || query.type).toLowerCase();
    const hsCode = normalizeHsCode(query.hsCode);

    if (countryIso3) filter.countryIso3 = countryIso3;
    if (productCategory) filter.productCategory = new RegExp(`^${escapeRegex(productCategory)}$`, "i");
    if (guidanceType) filter.guidanceType = guidanceType;
    if (query.active !== undefined) filter.isActive = String(query.active) !== "false";
    if (hsCode) {
        const prefixes = [""];
        for (let length = 2; length <= hsCode.length; length += 1) prefixes.push(hsCode.slice(0, length));
        filter.hsCodePrefix = { $in: prefixes };
    }
    return filter;
};

const listGuidance = async (req, res, next) => {
    try {
        const { page, limit, skip } = getPagination(req.query);
        const filter = buildGuidanceFilter(req.query);
        const [guidance, total] = await Promise.all([
            Guidance.find(filter).sort({ guidanceType: 1, countryIso3: 1, title: 1 }).skip(skip).limit(limit).lean(),
            Guidance.countDocuments(filter),
        ]);
        return listResponse(res, "guidance", guidance, total, page, limit);
    } catch (error) {
        return next(error);
    }
};

const listTradeCodes = async (req, res, next) => {
    try {
        const { page, limit, skip } = getPagination(req.query);
        const filter = {};
        if (req.query.directoryType) filter.directoryType = normalizeText(req.query.directoryType, 40);
        if (req.query.jurisdiction) filter.jurisdiction = normalizeText(req.query.jurisdiction, 12).toUpperCase();
        if (req.query.status) filter.status = normalizeText(req.query.status, 30);
        const search = normalizeText(req.query.q || req.query.search);
        if (search) {
            const regex = new RegExp(escapeRegex(search), "i");
            filter.$or = [{ code: regex }, { name: regex }, { description: regex }, { aliases: regex }];
        }

        const [tradeCodes, total] = await Promise.all([
            TradeCode.find(filter).sort({ directoryType: 1, jurisdiction: 1, code: 1 }).skip(skip).limit(limit).lean(),
            TradeCode.countDocuments(filter),
        ]);
        return listResponse(res, "tradeCodes", tradeCodes, total, page, limit);
    } catch (error) {
        return next(error);
    }
};

const listSources = async (req, res, next) => {
    try {
        const { page, limit, skip } = getPagination(req.query);
        const filter = {};
        if (req.query.jurisdiction) filter.jurisdiction = normalizeText(req.query.jurisdiction, 12).toUpperCase();
        if (req.query.sourceType) filter.sourceType = normalizeText(req.query.sourceType, 40);
        if (req.query.active !== undefined) filter.isActive = String(req.query.active) !== "false";

        const [sources, total] = await Promise.all([
            SourceRegistry.find(filter).sort({ jurisdiction: 1, sourceId: 1 }).skip(skip).limit(limit).lean(),
            SourceRegistry.countDocuments(filter),
        ]);
        return listResponse(res, "sources", sources, total, page, limit);
    } catch (error) {
        return next(error);
    }
};

const getSourceById = async (req, res, next) => {
    try {
        const source = await SourceRegistry.findOne({ sourceId: normalizeText(req.params.sourceId, 80).toUpperCase() }).lean();
        if (!source) return res.status(404).json({ success: false, message: "Source registry record not found." });
        return res.json({ success: true, source });
    } catch (error) {
        return next(error);
    }
};

const listRegulatoryAuthorities = async (req, res, next) => {
    try {
        const countryIso3 = normalizeIso3(req.query.countryIso3 || req.params.iso3);
        const filter = countryIso3 ? { iso3: countryIso3 } : {};
        const countries = await Country.find(filter)
            .select("countryName iso3 customsAuthority tradeAuthority regulatoryAuthorities officialTradePortals sourceId lastVerifiedAt lastReviewedAt")
            .sort({ countryName: 1 })
            .lean();
        const authorities = countries.flatMap((country) => [
            ...(country.customsAuthority ? [{ countryIso3: country.iso3, countryName: country.countryName, type: "customs", name: country.customsAuthority }] : []),
            ...(country.tradeAuthority ? [{ countryIso3: country.iso3, countryName: country.countryName, type: "trade", name: country.tradeAuthority }] : []),
            ...(country.regulatoryAuthorities || []).map((authority) => ({
                countryIso3: country.iso3,
                countryName: country.countryName,
                ...authority,
            })),
        ]);

        return res.json({ success: true, authorities, count: authorities.length });
    } catch (error) {
        return next(error);
    }
};

export {
    getCorridorByCountries,
    getCorridors,
    getCountries,
    getCountryByIso3,
    getFocusCountries,
    getHsChildren,
    getHsCodeByCode,
    classifyHsProduct,
    getDeprecatedHsReplacement,
    getNationalTariffLines,
    getSourceById,
    listRegulatoryAuthorities,
    listGuidance,
    listHsCodes,
    searchHsCodes,
    listSources,
    listTradeCodes,
    searchCountries,
};
