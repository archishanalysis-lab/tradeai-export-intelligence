import express from "express";

import {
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
} from "../controllers/complianceController.js";
import { protect } from "../middleware/authMiddleware.js";
import { apiRateLimit } from "../middleware/securityMiddleware.js";
import { validate } from "../middleware/validateMiddleware.js";
import { complianceAnswerSchema } from "../utils/validators.js";

const router = express.Router();

const documentsLimiter = apiRateLimit({
    windowMs: 15 * 60 * 1000,
    max: 120,
});
const answerLimiter = apiRateLimit({
    windowMs: 15 * 60 * 1000,
    max: 40,
});

router.post("/answer", protect, answerLimiter, validate(complianceAnswerSchema), answerComplianceQuestion);
router.get("/answers", protect, answerLimiter, getMyComplianceAnswers);
router.get("/answers/:id", protect, answerLimiter, getMyComplianceAnswerById);
router.get("/regulatory-check", protect, answerLimiter, checkRegulatoryCompliance);
router.post("/regulatory-check", protect, answerLimiter, checkRegulatoryCompliance);
router.get("/watches", protect, answerLimiter, getMyComplianceWatches);
router.post("/watches", protect, answerLimiter, saveComplianceWatch);
router.get("/alerts", protect, answerLimiter, getMyComplianceAlerts);
router.get("/documents", documentsLimiter, getDocumentChecklist);
router.get("/country-rules", documentsLimiter, getCountryComplianceRules);
router.get("/focus-country-guidance", documentsLimiter, getFocusCountryGuidance);

export default router;
