import express from "express";

import {
    calculateTariffDuty,
    getExchangeRates,
    getIntegrationJobs,
    getRegulatoryUpdates,
    getTariffInformation,
    getTradeStatistics,
    patchRegulatoryReviewStatus,
    postManualRegulatoryImport,
} from "../controllers/integrationController.js";
import { adminOnly, protect } from "../middleware/authMiddleware.js";
import { apiRateLimit } from "../middleware/securityMiddleware.js";

const router = express.Router();
const integrationLimiter = apiRateLimit({ windowMs: 15 * 60 * 1000, max: 80 });

router.use(protect, integrationLimiter);

router.get("/trade-statistics", getTradeStatistics);
router.get("/tariffs", getTariffInformation);
router.get("/tariff-calculate", calculateTariffDuty);
router.post("/tariff-calculate", calculateTariffDuty);
router.get("/exchange-rates", getExchangeRates);
router.get("/regulatory-updates", getRegulatoryUpdates);
router.get("/jobs", adminOnly, getIntegrationJobs);
router.post("/regulatory-updates/manual-import", adminOnly, postManualRegulatoryImport);
router.patch("/regulatory-updates/:id/review-status", adminOnly, patchRegulatoryReviewStatus);

export default router;
