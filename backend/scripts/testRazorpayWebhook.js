import { createHmac, randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";

async function main() {
    const [orderId, ...extraArgs] = process.argv.slice(2);
    if (!/^order_[A-Za-z0-9]+$/.test(orderId || "") || extraArgs.length) {
        console.error("Usage: npm run test:webhook -- <orderId>");
        return 1;
    }

    dotenv.config({ path: fileURLToPath(new URL("../.env", import.meta.url)), quiet: true });
    const secret = process.env.RAZORPAY_WEBHOOK_SECRET;
    if (!secret) {
        console.error("RAZORPAY_WEBHOOK_SECRET is missing. Use the same test secret as the local backend.");
        return 1;
    }

    const port = process.env.PORT || "5000";
    if (!/^\d+$/.test(port) || Number(port) < 1 || Number(port) > 65535) {
        console.error("PORT must be a number from 1 to 65535.");
        return 1;
    }

    const url = `http://localhost:${port}/api/billing/webhook/razorpay`;
    const cases = [
        { label: "Wrong signature", event: "payment.failed", signed: false },
        { label: "payment.failed", event: "payment.failed", signed: true },
        { label: "payment.captured", event: "payment.captured", signed: true },
    ];
    let allPassed = true;
    let alreadyPaid = false;

    for (const { label, event, signed } of cases) {
        const eventId = `evt_${randomUUID()}`;
        const body = JSON.stringify({
            id: eventId,
            event,
            payload: {
                payment: {
                    entity: {
                        id: `pay_${randomUUID().replaceAll("-", "")}`,
                        order_id: orderId,
                    },
                },
            },
        });
        const signature = createHmac("sha256", secret).update(body).digest("hex");
        const wrongSignature = (signature[0] === "0" ? "1" : "0") + signature.slice(1);

        try {
            const response = await fetch(url, {
                method: "POST",
                headers: {
                    "content-type": "application/json",
                    "x-razorpay-event-id": eventId,
                    "x-razorpay-signature": signed ? signature : wrongSignature,
                },
                body,
                redirect: "error",
                signal: AbortSignal.timeout(10000),
            });
            const result = await response.json().catch(() => null);
            const passed = signed ? response.ok : response.status >= 400 && response.status < 500;
            const message = typeof result?.message === "string" && result.message
                ? result.message
                : result?.duplicate ? "Duplicate event"
                : result?.ignored ? "Event ignored"
                : result?.received ? "Event received"
                : response.statusText || "No response message";
            console.log(`${passed ? "PASS" : "FAIL"} ${label} (HTTP ${response.status}) — ${message.replaceAll(secret, "[redacted]").replace(/\s+/g, " ")}`);
            allPassed &&= passed;

            if (signed && passed && (result?.currentStatus === "paid" || result?.duplicate === true)) {
                alreadyPaid = true;
            }
        } catch {
            console.error(`FAIL ${label} (no HTTP response) — Could not reach the webhook at ${url}.`);
            allPassed = false;
        }
    }

    if (alreadyPaid) {
        console.log("This order was already paid. Captured and failed events are idempotent no-ops for a paid order. This is expected.");
    }

    return allPassed ? 0 : 1;
}

process.exitCode = await main();
