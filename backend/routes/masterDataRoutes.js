import express from "express";

import {
    classifyHsProduct,
    getCorridorByCountries,
    getCorridors,
    getCountries,
    getCountryByIso3,
    getDeprecatedHsReplacement,
    getFocusCountries,
    getHsChildren,
    getHsCodeByCode,
    getNationalTariffLines,
    getSourceById,
    listRegulatoryAuthorities,
    listGuidance,
    listHsCodes,
    listSources,
    listTradeCodes,
    searchHsCodes,
    searchCountries,
} from "../controllers/masterDataController.js";
import { apiRateLimit } from "../middleware/securityMiddleware.js";

const router = express.Router();
const masterReadLimiter = apiRateLimit({ windowMs: 15 * 60 * 1000, max: 240 });

router.use(masterReadLimiter);
router.get("/countries", getCountries);
router.get("/countries/focus", getFocusCountries);
router.get("/countries/search", searchCountries);
router.get("/countries/:iso3", getCountryByIso3);
router.get("/countries/:iso3/authorities", listRegulatoryAuthorities);
router.get("/hs-codes", listHsCodes);
router.get("/hs-codes/search", searchHsCodes);
router.get("/hs-codes/classify", classifyHsProduct);
router.post("/hs-codes/classify", classifyHsProduct);
router.get("/hs-codes/:hsCode/deprecated-replacement", getDeprecatedHsReplacement);
router.get("/hs-codes/:hsCode/children", getHsChildren);
router.get("/hs-codes/:jurisdiction/:hsCode/tariff-lines", getNationalTariffLines);
router.get("/hs-codes/:hsCode", getHsCodeByCode);
router.get("/tariff-lines/:jurisdiction/:hsCode", getNationalTariffLines);
router.get("/corridors", getCorridors);
router.get("/corridors/:sourceIso3/:targetIso3", getCorridorByCountries);
router.get("/guidance", listGuidance);
router.get("/guidance/search", listGuidance);
router.get("/trade-codes", listTradeCodes);
router.get("/sources", listSources);
router.get("/sources/:sourceId", getSourceById);
router.get("/authorities", listRegulatoryAuthorities);

export default router;
