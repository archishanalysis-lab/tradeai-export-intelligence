const requiredProductionEnv = ["MONGO_URI", "JWT_SECRET", "FRONTEND_URL"];

const validateEnv = () => {
    const missing = requiredProductionEnv.filter((key) => !process.env[key]);

    if (process.env.NODE_ENV === "production" && missing.length) {
        throw new Error(`Missing required production environment variable(s): ${missing.join(", ")}`);
    }

    if (process.env.NODE_ENV === "production") {
        const frontendOrigins = process.env.FRONTEND_URL.split(",")
            .map((origin) => origin.trim())
            .filter(Boolean);
        const invalidOrigins = frontendOrigins.filter((origin) => {
            try {
                const parsed = new URL(origin);
                return parsed.origin !== origin || !["https:", "http:"].includes(parsed.protocol);
            } catch (error) {
                return true;
            }
        });

        if (invalidOrigins.length) {
            throw new Error("FRONTEND_URL must contain comma-separated exact origins without paths");
        }
    }
};

export { validateEnv };
