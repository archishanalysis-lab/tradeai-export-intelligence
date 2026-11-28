import rateLimit from "express-rate-limit";
import helmet from "helmet";
import mongoSanitize from "express-mongo-sanitize";

const CSRF_COOKIE_NAME = "tradeai_csrf";
const CSRF_HEADER_NAME = "x-csrf-token";
const csrfExemptPaths = new Set([
    "/api/auth/login",
    "/api/auth/register",
    "/api/auth/logout",
    "/api/billing/webhook/razorpay",
]);
const unsafeMethods = new Set(["POST", "PUT", "PATCH", "DELETE"]);

const securityHeaders = helmet({
    contentSecurityPolicy: {
        directives: {
            ...helmet.contentSecurityPolicy.getDefaultDirectives(),
            "img-src": ["'self'", "data:", "blob:", "https://res.cloudinary.com"],
            "media-src": ["'self'", "data:", "blob:", "https://res.cloudinary.com"],
        },
    },
    crossOriginResourcePolicy: { policy: "cross-origin" },
    frameguard: { action: "deny" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
});

const sanitizeObject = (value) => {
    if (!value || typeof value !== "object") {
        return value;
    }

    if (Array.isArray(value)) {
        return value.map(sanitizeObject);
    }

    return Object.keys(value).reduce((acc, key) => {
        const cleanKey = key.replace(/^\$/, "").replace(/\./g, "_");
        const current = value[key];

        acc[cleanKey] =
            typeof current === "string"
                ? current.replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
                : sanitizeObject(current);

        return acc;
    }, {});
};

const sanitizeRequest = (req, res, next) => {
    req.body = mongoSanitize.sanitize(sanitizeObject(req.body), { replaceWith: "_" });
    const cleanQuery = mongoSanitize.sanitize(sanitizeObject(req.query), { replaceWith: "_" });
    const cleanParams = mongoSanitize.sanitize(sanitizeObject(req.params), { replaceWith: "_" });

    Object.defineProperty(req, "query", {
        value: cleanQuery,
        configurable: true,
        enumerable: true,
        writable: true,
    });
    Object.defineProperty(req, "params", {
        value: cleanParams,
        configurable: true,
        enumerable: true,
        writable: true,
    });
    req.cleanQuery = cleanQuery;
    req.cleanParams = cleanParams;
    next();
};

const apiRateLimit = ({ windowMs = 15 * 60 * 1000, max = 300 } = {}) => {
    return rateLimit({
        windowMs,
        max,
        standardHeaders: true,
        legacyHeaders: false,
        message: {
            message: "Too many requests. Please try again later.",
        },
    });
};

const parseCookies = (cookieHeader = "") =>
    cookieHeader
        .split(";")
        .map((cookie) => cookie.trim())
        .filter(Boolean)
        .reduce((acc, cookie) => {
            const [name, ...valueParts] = cookie.split("=");
            acc[name] = decodeURIComponent(valueParts.join("=") || "");
            return acc;
        }, {});

const csrfProtection = (req, res, next) => {
    if (!unsafeMethods.has(req.method) || csrfExemptPaths.has(req.path)) {
        next();
        return;
    }

    const hasSessionCookie = Boolean(parseCookies(req.headers.cookie || "").tradeai_token);

    if (!hasSessionCookie) {
        next();
        return;
    }

    const csrfCookie = parseCookies(req.headers.cookie || "")[CSRF_COOKIE_NAME];
    const csrfHeader = req.headers[CSRF_HEADER_NAME];
    const csrfValue = Array.isArray(csrfHeader) ? csrfHeader[0] : csrfHeader;

    if (!csrfCookie || !csrfValue || csrfCookie !== csrfValue) {
        const error = new Error("Invalid CSRF token");
        error.status = 403;
        next(error);
        return;
    }

    next();
};

export { apiRateLimit, csrfProtection, CSRF_COOKIE_NAME, sanitizeRequest, securityHeaders };
