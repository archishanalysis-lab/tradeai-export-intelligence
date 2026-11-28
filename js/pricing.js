(function () {
  const auth = window.TradeAI?.state?.auth;
  const billingApi = window.TradeAI?.api?.billing;
  const singleBasicReport = "single_basic_report";
  const validPlans = new Set([
    "free",
    singleBasicReport,
    "detailed_assisted_report",
    "monthly_pilot",
    "single_basic",
    "basic_report",
    "assisted_report",
    "pilot",
    "growth",
    "pro",
    "premium_exporter",
    "verified_supplier",
    "ai_insights",
    "ai_pro",
    "enterprise",
  ]);

  function getPlanFromButton(button) {
    const plan = String(button.dataset.plan || "").toLowerCase();

    if (!plan || !validPlans.has(plan)) {
      throw new Error("This pricing button is missing a valid plan.");
    }

    return plan;
  }

  function withTimeout(promise, message, timeoutMs = 15000) {
    let timeoutId;

    const timeout = new Promise((_, reject) => {
      timeoutId = window.setTimeout(() => reject(new Error(message)), timeoutMs);
    });

    return Promise.race([promise, timeout]).finally(() => {
      window.clearTimeout(timeoutId);
    });
  }

  function track(eventName, payload = {}) {
    window.TradeAI?.analytics?.track(eventName, payload);
  }

  function loadRazorpay() {
    return new Promise((resolve, reject) => {
      if (window.Razorpay) {
        resolve();
        return;
      }

      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.dataset.paymentProvider = "razorpay";
      script.onload = resolve;
      script.onerror = () => reject(new Error("Unable to load Razorpay checkout."));
      document.head.appendChild(script);
    });
  }

  async function openRazorpayCheckout(result) {
    await loadRazorpay();

    const user = auth?.getUser?.() || {};
    const checkout = new window.Razorpay({
      key: result.keyId,
      amount: result.amount,
      currency: result.currency,
      name: "TradeAI",
      description: result.plan === singleBasicReport
        ? "Single Basic Report"
        : `${result.plan} subscription`,
      order_id: result.order.id,
      prefill: {
        name: user.name || "",
        email: user.email || "",
      },
      handler: async (response) => {
        try {
          await billingApi.verify({
            ...response,
            plan: result.plan,
          });

          track("payment_verified", {
            plan: result.plan,
            provider: result.provider,
          });
          window.TradeAI?.toast?.("Payment successful. Plan activated.");
          window.setTimeout(() => window.location.reload(), 900);
        } catch (error) {
          track("payment_verification_failed", {
            plan: result.plan,
            provider: result.provider,
            message: error.message,
          });
          window.TradeAI?.toast?.(
            "Payment received but verification failed. Contact support.",
            "error",
          );
        }
      },
      modal: {
        ondismiss: () => {
          track("checkout_cancelled", {
            plan: result.plan,
            provider: result.provider,
          });
          window.TradeAI?.toast?.("Checkout cancelled.", "info");
        },
      },
      theme: {
        color: "#34d399",
      },
    });

    checkout.open();
  }

  async function handleCheckout(event) {
    const button = event.target.closest('button[data-plan]:not([data-plan="free"])');
    if (!button || button.disabled || !billingApi) return;

    event.preventDefault();

    const isSingleBasicReport = button.dataset.plan === singleBasicReport;
    if (!auth?.isLoggedIn?.()) {
      if (isSingleBasicReport) {
        window.location.href = `register.html?plan=${singleBasicReport}`;
        return;
      }

      window.TradeAI?.toast?.("Login first to activate a plan.", "error");
      window.location.href = "login.html";
      return;
    }

    let plan;

    if (button.getAttribute("aria-busy") === "true") {
      return;
    }

    try {
      plan = getPlanFromButton(button);
    } catch (error) {
      window.TradeAI?.toast?.(error.message, "error");
      return;
    }

    const originalHTML = button.innerHTML;
    button.setAttribute("aria-busy", "true");
    button.disabled = true;
    button.innerHTML = "Preparing checkout...";

    try {
      const status = await withTimeout(
        billingApi.status(),
        isSingleBasicReport
          ? "Unable to check Razorpay test checkout. Please try again later."
          : "Unable to verify payment readiness. Please register interest and try again later.",
        10000,
      );

      if (!status?.paymentGatewayReady) {
        if (isSingleBasicReport) {
          throw new Error("Razorpay test checkout is unavailable. Contact support or try again later.");
        }

        window.TradeAI?.toast?.(
          "Payments are not live yet. Register interest and the TradeAI team will follow up.",
          "info",
        );
        window.location.href = `register.html?plan=${encodeURIComponent(plan)}&source=pricing-payment-staged`;
        return;
      }

      const result = await withTimeout(
        billingApi.checkout(plan),
        "Checkout is taking too long. Please try again.",
      );

      track("checkout_started", {
        plan: result.plan,
        provider: result.provider,
      });

      if (result.provider === "razorpay" && result.order && result.keyId) {
        await openRazorpayCheckout(result);
      } else if (isSingleBasicReport) {
        throw new Error(result.message || "Razorpay test checkout is unavailable. Please try again later.");
      } else {
        window.TradeAI?.toast?.(
          result.message || "Checkout is ready for payment gateway integration.",
        );
      }
    } catch (error) {
      track("checkout_failed", {
        plan,
        message: error.message,
      });
      window.TradeAI?.toast?.(error.message, "error");
    } finally {
      button.removeAttribute("aria-busy");
      button.disabled = false;
      button.innerHTML = originalHTML;
    }
  }

  async function hydratePlanPrices() {
    const loadError = "Unable to load the report price. Refresh to try again.";
    const plans = await withTimeout(billingApi?.plans(), loadError).catch(() => null);
    const catalogLoaded = Array.isArray(plans);
    const publishedPrices = new Map();
    if (catalogLoaded) {
      for (const plan of plans) {
        if (Number.isFinite(plan?.priceInr)) publishedPrices.set(plan.id, plan.priceInr);
      }
    }

    const priceNode = document.querySelector("[data-single-basic-price]");
    const reportPrice = publishedPrices.get(singleBasicReport);
    if (priceNode) {
      if (!catalogLoaded) {
        priceNode.textContent = "Price unavailable";
        window.TradeAI?.toast?.(loadError, "error");
      } else if (reportPrice === undefined) {
        priceNode.textContent = "Price not published";
        window.TradeAI?.toast?.("Price not published for Single Basic Report.", "info");
      } else {
        priceNode.textContent = `Rs. ${reportPrice.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
      }
    }

    document.querySelectorAll('button[data-plan]:not([data-plan="free"])').forEach((button) => {
      const plan = button.dataset.plan;
      if (publishedPrices.has(plan)) {
        button.disabled = false;
        return;
      }

      const link = document.createElement("a");
      link.className = button.className;
      link.dataset.plan = plan;
      link.href = `register.html?plan=${encodeURIComponent(plan)}&source=pricing`;
      link.textContent = "Register Interest";
      button.replaceWith(link);
    });
  }

  async function hydrateBillingStatus() {
    const statusNode = document.querySelector("[data-billing-status]");
    if (!statusNode || !billingApi || !auth?.isLoggedIn?.()) return;

    try {
      const status = await billingApi.status();
      statusNode.textContent = `Current plan: ${status.planDetails?.name || status.plan}`;
    } catch (error) {
      statusNode.textContent = "Unable to load plan. Try refreshing.";
    }
  }

  document.addEventListener("click", handleCheckout);
  hydratePlanPrices();
  hydrateBillingStatus();
})();
