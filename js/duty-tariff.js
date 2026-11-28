(function () {
  let lastResult = null;

  const escapeHtml = (value = "") =>
    String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");

  function byId(id) {
    return document.getElementById(id);
  }

  function setStatus(message, type = "info") {
    const status = byId("tariffStatus");
    if (!status) return;

    status.textContent = message;
    status.className = `tariff-status tariff-status-${type}`;
  }

  function formatMoney(value, currency) {
    const number = Number(value);
    if (!Number.isFinite(number)) return "Unavailable";

    try {
      return new Intl.NumberFormat("en-IN", {
        style: "currency",
        currency: currency || "USD",
        maximumFractionDigits: 2,
      }).format(number);
    } catch {
      return `${number.toFixed(2)} ${currency || ""}`.trim();
    }
  }

  function formatPercent(value) {
    const number = Number(value);
    return Number.isFinite(number) ? `${number.toFixed(2)}%` : "Unavailable";
  }

  function buildPayload() {
    return {
      originJurisdiction: byId("originJurisdiction")?.value || "",
      destinationJurisdiction: byId("destinationJurisdiction")?.value || "",
      nationalTariffLine: byId("nationalTariffLine")?.value || "",
      customsValue: byId("customsValue")?.value || "",
      quantity: byId("quantity")?.value || "0",
      currency: byId("currency")?.value || "USD",
      tradeDate: byId("tradeDate")?.value || new Date().toISOString().slice(0, 10),
      claimPreference: byId("claimPreference")?.value === "true",
      rulesOfOriginConfirmed: byId("rulesOfOriginConfirmed")?.value === "true",
    };
  }

  function renderList(items = []) {
    if (!items.length) return "<li>None reported.</li>";
    return items.map((item) => `<li>${escapeHtml(item)}</li>`).join("");
  }

  function renderComponents(components = [], emptyText = "No sourced component available.") {
    if (!components.length) return `<p class="empty-copy">${escapeHtml(emptyText)}</p>`;

    return `
      <dl>
        ${components
          .map(
            (item) => `
              <dt>${escapeHtml(item.label || item.componentType)}</dt>
              <dd>
                ${escapeHtml(item.rateType)}
                ${item.rate !== null && item.rate !== undefined ? ` · ${formatPercent(item.rate)}` : ""}
                ${item.amount !== null && item.amount !== undefined ? ` · ${escapeHtml(item.amount)} ${escapeHtml(item.currency || "")}/${escapeHtml(item.unit || "unit")}` : ""}
                ${item.calculatedAmount ? ` · ${formatMoney(item.calculatedAmount, item.currency)}` : ""}
                ${item.requiresRulesOfOriginVerification ? " · ROO proof required" : ""}
              </dd>
            `,
          )
          .join("")}
      </dl>
    `;
  }

  function renderUnavailable(data) {
    const target = byId("tariffResult");
    if (!target) return;

    target.hidden = false;
    target.innerHTML = `
      <article class="tariff-card">
        <div class="tariff-topline">
          <div>
            <span class="source-pill">${escapeHtml(data.classification || "unavailable")}</span>
            <h2>No sourced tariff calculation available</h2>
            <p>${escapeHtml(data.destination || "Destination")} · ${escapeHtml(data.code || "No national tariff line")}</p>
          </div>
        </div>
        <ul>${renderList(data.warnings || ["No sourced active tariff record was found."])}</ul>
        <div class="tariff-actions">
          <a class="secondary-action" href="dashboard.html#hs-codes">Check HS Code Classification</a>
          <a class="secondary-action" href="export-opportunity-report.html">Generate Trade Report</a>
        </div>
      </article>
      <p class="disclaimer">${escapeHtml(data.legalProfessionalLimitation || "Verify final duty with official customs sources.")}</p>
    `;

    setStatus("No sourced tariff record found. TradeAI did not substitute sample data.", "error");
  }

  function renderCalculation(data) {
    const target = byId("tariffResult");
    const savePanel = byId("savePanel");
    if (!target) return;

    lastResult = data;
    target.hidden = false;

    if (!data.success || !data.calculation) {
      renderUnavailable(data);
      return;
    }

    const calc = data.calculation;
    target.innerHTML = `
      <div class="result-heading">
        <div>
          <span class="source-pill">${escapeHtml(data.classification)} · ${escapeHtml(data.freshness)}</span>
          <h2>Duty Calculation</h2>
          <p>${escapeHtml(data.origin)} to ${escapeHtml(data.destination)} · ${escapeHtml(data.code)} · ${escapeHtml(calc.tradeDate)}</p>
        </div>
      </div>
      <div class="tariff-grid">
        <article class="tariff-card">
          <h3>Calculation Summary</h3>
          <dl>
            <dt>Customs value</dt>
            <dd>${formatMoney(calc.customsValue, calc.currency)}</dd>
            <dt>Assessable value</dt>
            <dd>${formatMoney(calc.assessableValue, calc.currency)}</dd>
            <dt>Total duty</dt>
            <dd>${formatMoney(calc.totalDuty, calc.currency)}</dd>
            <dt>Effective duty rate</dt>
            <dd>${formatPercent(calc.effectiveDutyRate)}</dd>
            <dt>Estimated landed cost</dt>
            <dd>${formatMoney(calc.estimatedLandedCost, calc.currency)}</dd>
            <dt>FX source</dt>
            <dd>${escapeHtml(calc.fx?.sourceAuthority || "Unavailable")} ${calc.fx?.rate ? `(${escapeHtml(calc.fx.rate)})` : ""}</dd>
          </dl>
        </article>
        <article class="tariff-card">
          <h3>Applied Components</h3>
          ${renderComponents(data.rateComponents?.applied || [], "No applied duty component was calculable.")}
        </article>
        <article class="tariff-card">
          <h3>MFN vs Preferential</h3>
          <h4>MFN</h4>
          ${renderComponents(data.rateComponents?.mfn || [], "No sourced MFN component available.")}
          <h4>Preferential</h4>
          ${renderComponents(data.rateComponents?.preferential || [], "No sourced preferential component available.")}
        </article>
        <article class="tariff-card">
          <h3>Source and Freshness</h3>
          <dl>
            <dt>Source</dt>
            <dd>${escapeHtml(data.source?.sourceAuthority || "Unavailable")}</dd>
            <dt>Source ID</dt>
            <dd>${escapeHtml(data.source?.sourceId || "Unavailable")}</dd>
            <dt>Source period</dt>
            <dd>${escapeHtml(data.source?.sourcePeriod || "Unavailable")}</dd>
            <dt>Effective date</dt>
            <dd>${escapeHtml(data.effectiveDate || "Unavailable")}</dd>
            <dt>Retrieved</dt>
            <dd>${escapeHtml(data.retrievedDate || "Unavailable")}</dd>
            <dt>Completeness</dt>
            <dd>${escapeHtml(data.completeness || "Unavailable")}</dd>
          </dl>
        </article>
        <article class="tariff-card">
          <h3>Warnings and Assumptions</h3>
          <h4>Warnings</h4>
          <ul>${renderList(data.warnings || [])}</ul>
          <h4>Assumptions</h4>
          <ul>${renderList(data.assumptions || [])}</ul>
          <h4>Exclusions</h4>
          <ul>${renderList(data.exclusions || [])}</ul>
        </article>
      </div>
      <p class="disclaimer">${escapeHtml(data.legalProfessionalLimitation)}</p>
    `;

    if (savePanel) savePanel.hidden = false;
    setStatus(`Calculated sourced tariff result for ${data.destination} ${data.code}.`, "success");
  }

  function saveSearch() {
    if (!lastResult) {
      setStatus("Generate a tariff calculation before saving.", "error");
      return;
    }

    if (!window.TradeAI?.auth?.isLoggedIn?.()) {
      setStatus("Login is required to save tariff calculation history.", "error");
      byId("loginPrompt")?.focus();
      return;
    }

    const history = window.TradeAI.storage.getJson("tradeai_tariff_history", []);
    history.unshift({
      savedAt: new Date().toISOString(),
      code: lastResult.code,
      origin: lastResult.origin,
      destination: lastResult.destination,
      classification: lastResult.classification,
      completeness: lastResult.completeness,
      totalDuty: lastResult.calculation?.totalDuty,
      currency: lastResult.calculation?.currency,
    });
    window.TradeAI.storage.setJson("tradeai_tariff_history", history.slice(0, 20));
    setStatus("Tariff calculation saved to this browser profile.", "success");
  }

  function downloadReport() {
    setStatus("Downloadable duty calculation records are not enabled until reviewed report export is connected.", "error");
  }

  async function handleSubmit(event) {
    event.preventDefault();

    const payload = buildPayload();
    if (!payload.originJurisdiction || !payload.destinationJurisdiction || !/^\d{8,10}$/.test(String(payload.nationalTariffLine).replace(/\D/g, ""))) {
      setStatus("Select origin/destination and enter an 8 or 10 digit national tariff line.", "error");
      return;
    }

    setStatus("Calculating sourced tariff result...", "info");

    try {
      const data = await window.TradeAI.api.trade.tariffCalculate(payload);
      renderCalculation(data);
    } catch (error) {
      const response = error?.status === 422 ? error : null;
      setStatus(
        response
          ? "No sourced tariff calculation is available for this input."
          : window.TradeAI?.getPreviewMessage?.(error, "Duty/tariff calculator is temporarily unavailable. Please try again after the backend is reachable.") || error.message,
        "error",
      );
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    const today = new Date().toISOString().slice(0, 10);
    if (byId("tradeDate") && !byId("tradeDate").value) byId("tradeDate").value = today;
    byId("tariffForm")?.addEventListener("submit", handleSubmit);
    byId("saveSearch")?.addEventListener("click", saveSearch);
    byId("downloadReport")?.addEventListener("click", downloadReport);
  });
})();
