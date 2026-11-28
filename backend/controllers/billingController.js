import AuditLog from "../models/AuditLog.js";
import Organization from "../models/Organization.js";
import Payment from "../models/Payment.js";
import Subscription from "../models/Subscription.js";
import User from "../models/User.js";
import { getPlanLimits, normalizePlanName, serializeUsage } from "../services/usageLimitService.js";
import crypto from "crypto";

const parseConfigPrice = (name, fallback = null) => {
    const raw = process.env[name];
    if (!raw?.trim()) return fallback;
    const parsed = Number(raw);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
};

const planCatalog = {
    free: {
        name: "Free Preview",
        betaOffer: "Free Preview",
        buyerUnlocks: 0,
        priceMonthly: 0,
        priceYearly: 0,
        productLimit: 5,
        inquiryLimit: 10,
        aiCredits: 10,
        requiresManualReview: false,
        supportMessage: "Free preview includes limited reports and downloads. Upgrade only after verifying the workflow fits your use case.",
    },
    single_basic_report: {
        name: "Single Basic Report",
        betaOffer: "Single Basic Report",
        buyerUnlocks: 0,
        get priceMonthly() {
            return parseConfigPrice("TRADEAI_BETA_SINGLE_BASIC_REPORT_PRICE_INR");
        },
        priceYearly: null,
        productLimit: 5,
        inquiryLimit: 10,
        aiCredits: 25,
        requiresManualReview: false,
        supportMessage: "One self-serve export opportunity report with saved history and limited download access.",
    },
    detailed_assisted_report: {
        name: "Detailed Assisted Report",
        betaOffer: "Detailed Assisted Report",
        buyerUnlocks: 0,
        get priceMonthly() {
            return parseConfigPrice("TRADEAI_BETA_DETAILED_ASSISTED_REPORT_PRICE_INR");
        },
        priceYearly: null,
        productLimit: 10,
        inquiryLimit: 20,
        aiCredits: 75,
        requiresManualReview: true,
        supportMessage: "Includes a generated report plus assisted review workflow. Delivery and scope must be confirmed with support.",
    },
    monthly_pilot: {
        name: "Monthly Pilot Plan",
        betaOffer: "Monthly Pilot Plan",
        buyerUnlocks: 25,
        get priceMonthly() {
            return parseConfigPrice("TRADEAI_BETA_MONTHLY_PILOT_PRICE_INR");
        },
        priceYearly: null,
        productLimit: 20,
        inquiryLimit: 50,
        aiCredits: 250,
        requiresManualReview: false,
        supportMessage: "Controlled monthly beta for a small pilot group with higher report and comparison limits.",
    },
    growth: {
        name: "Growth",
        buyerUnlocks: 150,
        priceMonthly: 14999,
        priceYearly: 149990,
        productLimit: -1,
        inquiryLimit: -1,
        aiCredits: 500,
    },
    pro: {
        name: "Pro",
        buyerUnlocks: 300,
        priceMonthly: 4999,
        priceYearly: 49990,
        productLimit: -1,
        inquiryLimit: -1,
        aiCredits: 250,
    },
    enterprise: {
        name: "Enterprise",
        buyerUnlocks: 1000,
        priceMonthly: 49999,
        priceYearly: 499990,
        productLimit: -1,
        inquiryLimit: -1,
        aiCredits: 5000,
    },
};

planCatalog.basic_report = planCatalog.single_basic_report;
planCatalog.single_basic = planCatalog.single_basic_report;
planCatalog.assisted_report = planCatalog.detailed_assisted_report;
planCatalog.pilot = planCatalog.monthly_pilot;
planCatalog.premium_exporter = planCatalog.growth;
planCatalog.verified_supplier = planCatalog.growth;
planCatalog.ai_insights = planCatalog.pro;
planCatalog.ai_pro = planCatalog.pro;

const betaPaidPlans = new Set(["single_basic_report", "detailed_assisted_report", "monthly_pilot"]);

const getBillingPlans = (_req, res) => {
    res.json(Array.from(betaPaidPlans, (id) => {
        const { name, priceMonthly } = planCatalog[id];

        return { id, name, priceInr: priceMonthly, currency: "INR", billingType: "one_time" };
    }));
};

const getRequestIp = (req) => req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.ip || "";

const recordAuditLog = async (req, { action, entityType = "", entityId = "", status = "", metadata = {} } = {}) => {
    try {
        await AuditLog.create({
            organizationId: req.user?.organizationId || metadata.organizationId,
            user: req.user?._id || metadata.user,
            actorRole: req.user?.role || "system",
            action,
            entityType,
            entityId: String(entityId || ""),
            status,
            metadata,
            ipAddress: getRequestIp(req),
            userAgent: req.get?.("user-agent") || "",
        });
    } catch {
        // Audit logging should not break payment state transitions.
    }
};

const isRazorpayTestModeAllowed = () =>
    Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET) &&
    (String(process.env.RAZORPAY_KEY_ID).startsWith("rzp_test_") || process.env.RAZORPAY_ALLOW_LIVE === "true");

const getConfiguredAmount = (selectedPlan, billingCycle) => {
    const amount = billingCycle === "yearly" ? selectedPlan.priceYearly : selectedPlan.priceMonthly;
    return Number.isFinite(Number(amount)) ? Number(amount) : null;
};

const getCurrentPeriodEnd = (billingCycle = "monthly", from = new Date()) => {
    const currentPeriodEnd = new Date(from);
    currentPeriodEnd.setMonth(currentPeriodEnd.getMonth() + (billingCycle === "yearly" ? 12 : 1));
    return currentPeriodEnd;
};

const signaturesMatch = (expected, received = "") => {
    const expectedBuffer = Buffer.from(expected);
    const receivedBuffer = Buffer.from(String(received));

    return (
        expectedBuffer.length === receivedBuffer.length &&
        crypto.timingSafeEqual(expectedBuffer, receivedBuffer)
    );
};

const getRazorpayWebhookSignature = (req) => {
    const value = req.headers["x-razorpay-signature"];
    return Array.isArray(value) ? value[0] : value;
};

const verifyRazorpayWebhookSignature = (req) => {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const receivedSignature = getRazorpayWebhookSignature(req);

    if (!webhookSecret) {
        const error = new Error("Razorpay webhook verification is not configured yet");
        error.status = 501;
        throw error;
    }

    if (!req.rawBody || !receivedSignature) {
        const error = new Error("Missing Razorpay webhook signature");
        error.status = 400;
        throw error;
    }

    const expectedSignature = crypto
        .createHmac("sha256", webhookSecret)
        .update(req.rawBody)
        .digest("hex");

    if (!signaturesMatch(expectedSignature, receivedSignature)) {
        const error = new Error("Invalid Razorpay webhook signature");
        error.status = 400;
        throw error;
    }
};

const getBillingStatus = async (req, res, next) => {
    try {
        const organization = await Organization.findById(req.user.organizationId);
        const subscription = await Subscription.findOne({
            organizationId: req.user.organizationId,
        });

        const plan = normalizePlanName(subscription?.plan || organization?.plan || "free");
        const usageStatus = serializeUsage(subscription || { plan });
        const betaOffers = ["free", "single_basic_report", "detailed_assisted_report", "monthly_pilot"].map((key) => ({
            key,
            ...(planCatalog[key] || {}),
            usageLimits: getPlanLimits(key),
            configurablePriceRequired:
                key !== "free" && !Number.isFinite(Number((planCatalog[key] || {}).priceMonthly)),
        }));

        res.json({
            plan,
            planDetails: {
                ...(planCatalog[plan] || planCatalog.free),
                usageLimits: getPlanLimits(plan),
            },
            featureAccess: {
                copilotPromptsPerDay: getPlanLimits(plan).copilotPromptsPerDay,
                reportDownloadsPerMonth: getPlanLimits(plan).reportDownloadsPerMonth,
                hsCodeSearchesPerDay: getPlanLimits(plan).hsCodeSearchesPerDay,
                countryComparisonsPerDay: getPlanLimits(plan).countryComparisonsPerDay,
                savedReportsLimit: getPlanLimits(plan).savedReportsLimit,
            },
            usage: usageStatus.usage,
            limits: usageStatus.limits,
            subscription: subscription || {
                plan,
                status: "inactive",
                billingStatus: plan === "free" ? "not_required" : "pending",
                provider: "manual",
            },
            betaOffers,
            paymentGatewayReady: isRazorpayTestModeAllowed(),
            paymentMode: String(process.env.RAZORPAY_KEY_ID || "").startsWith("rzp_test_") ? "test" : "not_configured_or_live_blocked",
            support: {
                email: process.env.SUPPORT_EMAIL || "support@tradeai.com",
                refundMessage:
                    "Controlled beta payments are reviewed manually. Refund or cancellation requests should be submitted through support with the Razorpay order ID.",
            },
            disclaimers: [
                "TradeAI reports are decision-support, not legal, customs, banking, tax or financial advice.",
                "Live data is shown only when a configured source returns usable data; otherwise outputs are labelled derived, master data, sample or unavailable.",
                "Assisted-report scope and delivery are confirmed manually during controlled beta.",
            ],
        });
    } catch (error) {
        next(error);
    }
};

const createCheckoutSession = async (req, res, next) => {
    try {
        const plan = normalizePlanName(req.body.plan);
        const billingCycle = ["yearly", "annual"].includes(req.body.billingCycle) ? "yearly" : "monthly";

        if (!betaPaidPlans.has(plan)) {
            res.status(400);
            throw new Error("Choose an active controlled-beta paid offer");
        }

        if (!isRazorpayTestModeAllowed()) {
            res.status(501);
            throw new Error("Razorpay test-mode credentials are not configured or live keys are blocked for controlled beta");
        }

        const selectedPlan = planCatalog[plan];
        const amount = getConfiguredAmount(selectedPlan, billingCycle);

        if (!Number.isFinite(Number(amount)) || amount <= 0) {
            res.status(409);
            throw new Error("This beta offer price is not configured yet. Contact support to enable checkout.");
        }

        const receipt = `tradeai_${req.user.organizationId}_${Date.now()}`.slice(0, 40);
        const credentials = Buffer.from(
            `${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`,
        ).toString("base64");

        const response = await fetch("https://api.razorpay.com/v1/orders", {
            method: "POST",
            headers: {
                Authorization: `Basic ${credentials}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                amount: amount * 100,
                currency: "INR",
                receipt,
                notes: {
                    plan,
                    billingCycle,
                    organizationId: req.user.organizationId.toString(),
                    userId: req.user._id.toString(),
                },
            }),
        });

        const order = await response.json();

        if (!response.ok) {
            res.status(response.status);
            throw new Error(order.error?.description || "Unable to create Razorpay order");
        }

        await Subscription.findOneAndUpdate(
            { organizationId: req.user.organizationId },
            {
                organizationId: req.user.organizationId,
                plan,
                status: "inactive",
                billingStatus: "pending",
                billingCycle,
                provider: "razorpay",
                latestOrderId: order.id,
                $push: {
                    paymentHistory: {
                        provider: "razorpay",
                        orderId: order.id,
                        amount,
                        currency: "INR",
                        status: "created",
                        plan,
                    },
                },
            },
            { new: true, upsert: true, runValidators: true },
        );

        await Payment.findOneAndUpdate(
            { orderId: order.id },
            {
                organizationId: req.user.organizationId,
                user: req.user._id,
                provider: "razorpay",
                plan,
                billingCycle,
                orderId: order.id,
                amount,
                currency: "INR",
                status: "created",
                rawPayload: order,
            },
            { new: true, upsert: true, runValidators: true },
        );

        res.json({
            provider: "razorpay",
            plan,
            billingCycle,
            order,
            keyId: process.env.RAZORPAY_KEY_ID,
            amount: amount * 100,
            currency: "INR",
            offer: selectedPlan.betaOffer || selectedPlan.name,
            supportMessage: selectedPlan.supportMessage,
            message: "Razorpay order created",
        });
        await recordAuditLog(req, {
            action: "billing.checkout.created",
            entityType: "payment",
            entityId: order.id,
            status: "created",
            metadata: { plan, billingCycle, amount, provider: "razorpay" },
        });
    } catch (error) {
        await recordAuditLog(req, {
            action: "billing.checkout.failed",
            entityType: "payment",
            status: "failed",
            metadata: { plan: req.body?.plan, billingCycle: req.body?.billingCycle, message: error.message },
        });
        next(error);
    }
};

const activatePaidPlan = async ({
    organizationId,
    userId,
    subscriptionId,
    plan,
    billingCycle = "monthly",
    orderId,
    paymentId,
    amount,
    currency = "INR",
    paidAt = new Date(),
}) => {
    const selectedPlan = planCatalog[plan] || planCatalog.free;
    const currentPeriodEnd = getCurrentPeriodEnd(billingCycle, paidAt);

    const subscription = await Subscription.findOneAndUpdate(
        { organizationId },
        {
            plan,
            status: "active",
            billingStatus: "paid",
            provider: "razorpay",
            latestOrderId: orderId,
            currentPeriodEnd,
            billingCycle,
            productLimit: selectedPlan.productLimit,
            inquiryLimit: selectedPlan.inquiryLimit,
            aiCredits: selectedPlan.aiCredits,
            ...(subscriptionId ? { providerSubscriptionId: String(subscriptionId) } : {}),
            $push: {
                paymentHistory: {
                    provider: "razorpay",
                    orderId,
                    paymentId,
                    amount,
                    currency,
                    status: "paid",
                    plan,
                    paidAt,
                    note: selectedPlan.requiresManualReview
                        ? "Manual assisted-report review required before fulfilment."
                        : "",
                },
            },
        },
        { new: true, upsert: true, runValidators: true },
    );

    await Organization.findByIdAndUpdate(organizationId, { plan });

    if (userId) {
        await User.findByIdAndUpdate(userId, {
            plan,
            subscriptionStatus: "active",
        });
    }

    return subscription;
};

const verifyRazorpayPayment = async (req, res, next) => {
    try {
        const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;
        const plan = normalizePlanName(req.body.plan);

        if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
            res.status(400);
            throw new Error("Missing Razorpay payment verification details");
        }

        if (!process.env.RAZORPAY_KEY_SECRET) {
            res.status(501);
            throw new Error("Razorpay verification is not configured yet");
        }

        if (!betaPaidPlans.has(plan)) {
            res.status(400);
            throw new Error("Choose a valid controlled-beta paid offer");
        }

        const expectedSignature = crypto
            .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
            .update(`${razorpay_order_id}|${razorpay_payment_id}`)
            .digest("hex");

        if (!signaturesMatch(expectedSignature, razorpay_signature)) {
            res.status(400);
            throw new Error("Payment verification failed");
        }

        const existingPayment = await Payment.findOne({
            orderId: razorpay_order_id,
            organizationId: req.user.organizationId,
        });

        if (!existingPayment) {
            res.status(404);
            throw new Error("Payment order not found");
        }

        if (existingPayment.status === "paid") {
            const subscription = await Subscription.findOne({ organizationId: req.user.organizationId });
            return res.json({ subscription, duplicate: true, message: "Payment already verified" });
        }

        if (normalizePlanName(existingPayment.plan) !== plan) {
            res.status(409);
            throw new Error("Payment plan does not match the checkout order");
        }

        const selectedPlan = planCatalog[plan];
        const expectedAmount = getConfiguredAmount(selectedPlan, existingPayment.billingCycle || "monthly");

        if (Number.isFinite(Number(expectedAmount)) && Number(existingPayment.amount) !== Number(expectedAmount)) {
            res.status(409);
            throw new Error("Payment amount does not match the configured beta offer");
        }

        const subscription = await activatePaidPlan({
            organizationId: req.user.organizationId,
            userId: req.user._id,
            plan,
            billingCycle: existingPayment.billingCycle || "monthly",
            orderId: razorpay_order_id,
            paymentId: razorpay_payment_id,
            amount: existingPayment.amount,
            currency: existingPayment.currency,
            paidAt: new Date(),
        });

        await Payment.findOneAndUpdate(
            { orderId: razorpay_order_id },
            {
                subscription: subscription._id,
                paymentId: razorpay_payment_id,
                status: "paid",
                plan,
                paidAt: new Date(),
                rawPayload: req.body,
            },
            { new: true, upsert: true, runValidators: true },
        );

        await recordAuditLog(req, {
            action: "billing.payment.verified",
            entityType: "payment",
            entityId: razorpay_order_id,
            status: "paid",
            metadata: { plan, paymentId: razorpay_payment_id, amount: existingPayment.amount },
        });

        res.json({ subscription, message: "Payment verified and plan activated" });
    } catch (error) {
        await recordAuditLog(req, {
            action: "billing.payment.verification_failed",
            entityType: "payment",
            entityId: req.body?.razorpay_order_id,
            status: "failed",
            metadata: { plan: req.body?.plan, message: error.message },
        });
        next(error);
    }
};

const getPaymentHistory = async (req, res, next) => {
    try {
        const payments = await Payment.find({ organizationId: req.user.organizationId })
            .sort({ createdAt: -1 })
            .limit(50);

        res.json({ payments });
    } catch (error) {
        next(error);
    }
};

const cancelSubscription = async (req, res, next) => {
    try {
        const subscription = await Subscription.findOneAndUpdate(
            { organizationId: req.user.organizationId },
            {
                plan: "free",
                status: "cancelled",
                billingStatus: "cancelled",
                provider: "manual",
                currentPeriodEnd: new Date(),
                productLimit: planCatalog.free.productLimit,
                inquiryLimit: planCatalog.free.inquiryLimit,
                aiCredits: planCatalog.free.aiCredits,
            },
            { new: true, upsert: true, runValidators: true },
        );

        await Organization.findByIdAndUpdate(req.user.organizationId, { plan: "free" });
        await User.findByIdAndUpdate(req.user._id, {
            plan: "free",
            subscriptionStatus: "cancelled",
        });

        await recordAuditLog(req, {
            action: "billing.subscription.cancelled",
            entityType: "subscription",
            entityId: subscription._id,
            status: "cancelled",
            metadata: {
                previousOrderId: subscription.latestOrderId,
                message: "User-requested controlled-beta cancellation; refunds are handled manually through support.",
            },
        });

        res.json({ subscription, message: "Subscription downgraded to free" });
    } catch (error) {
        next(error);
    }
};

const handleRazorpayWebhook = async (req, res, next) => {
    try {
        verifyRazorpayWebhookSignature(req);

        const event = req.body?.event;
        const paymentEntity = req.body?.payload?.payment?.entity;
        const orderId = paymentEntity?.order_id;
        const eventId =
            req.body?.id ||
            req.body?.event_id ||
            req.headers["x-razorpay-event-id"] ||
            `${event}:${paymentEntity?.id || orderId}`;

        if (!event || !orderId) {
            res.status(400);
            throw new Error("Invalid Razorpay webhook payload");
        }

        if (!["payment.captured", "payment.failed"].includes(event)) {
            res.json({ received: true, ignored: true });
            return;
        }

        const status = event === "payment.failed" ? "failed" : event === "payment.captured" ? "paid" : "created";
        const existingPayment = await Payment.findOne({ orderId });

        if (!existingPayment) {
            res.status(404);
            throw new Error("Payment order not found for Razorpay webhook");
        }

        if (
            eventId &&
            existingPayment.webhookEvents?.some((item) => item.eventId === String(eventId))
        ) {
            res.json({ received: true, duplicate: true });
            return;
        }

        if (existingPayment.status === "paid" && status === "paid") {
            res.json({ received: true, duplicate: true });
            return;
        }

        if (existingPayment.status === "paid" && status !== "paid") {
            res.json({ received: true, ignored: true, currentStatus: "paid" });
            return;
        }

        const update = {
            paymentId: paymentEntity?.id || existingPayment.paymentId || "",
            status,
            failureReason: paymentEntity?.error_description || "",
            rawPayload: req.body,
            ...(status === "paid" ? { paidAt: existingPayment.paidAt || new Date() } : {}),
            $push: {
                webhookEvents: {
                    eventId: String(eventId || ""),
                    event,
                    status,
                    processedAt: new Date(),
                },
            },
        };

        const payment = await Payment.findOneAndUpdate({ orderId }, update, { new: true });

        if (status === "paid") {
            const subscription = await activatePaidPlan({
                organizationId: payment.organizationId,
                userId: payment.user,
                subscriptionId: payment.subscription,
                plan: payment.plan,
                billingCycle: payment.billingCycle,
                orderId,
                paymentId: payment.paymentId,
                amount: payment.amount,
                currency: payment.currency,
                paidAt: payment.paidAt || new Date(),
            });

            await Payment.findByIdAndUpdate(payment._id, { subscription: subscription._id });

            await recordAuditLog(
                { user: { organizationId: payment.organizationId, _id: payment.user, role: "system" }, headers: req.headers, ip: req.ip, get: req.get?.bind(req) },
                {
                    action: "billing.webhook.plan_activated",
                    entityType: "payment",
                    entityId: orderId,
                    status: "paid",
                    metadata: {
                        plan: payment.plan,
                        amount: payment.amount,
                        event,
                        eventId,
                    },
                },
            );
        }

        if (status === "failed") {
            await Subscription.findOneAndUpdate(
                { organizationId: payment.organizationId, latestOrderId: orderId },
                {
                    status: "inactive",
                    billingStatus: "failed",
                    $push: {
                        paymentHistory: {
                            provider: "razorpay",
                            orderId,
                            paymentId: payment.paymentId,
                            amount: payment.amount,
                            currency: payment.currency,
                            status: "failed",
                            plan: payment.plan,
                            note: payment.failureReason || "Razorpay reported payment failure.",
                        },
                    },
                },
                { new: true },
            );

            if (payment.user) {
                await User.findByIdAndUpdate(payment.user, { subscriptionStatus: "inactive" });
            }

            await recordAuditLog(
                { user: { organizationId: payment.organizationId, _id: payment.user, role: "system" }, headers: req.headers, ip: req.ip, get: req.get?.bind(req) },
                {
                    action: "billing.webhook.payment_failed",
                    entityType: "payment",
                    entityId: orderId,
                    status: "failed",
                    metadata: {
                        plan: payment.plan,
                        amount: payment.amount,
                        event,
                        eventId,
                        failureReason: payment.failureReason,
                    },
                },
            );
        }

        res.json({ received: true });
    } catch (error) {
        next(error);
    }
};

export {
    cancelSubscription,
    createCheckoutSession,
    getBillingPlans,
    getBillingStatus,
    getPaymentHistory,
    handleRazorpayWebhook,
    verifyRazorpayPayment,
    verifyRazorpayWebhookSignature,
};
