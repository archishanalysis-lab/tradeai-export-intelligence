(function () {
  const form = document.getElementById("analyticsForm");
  const analytics = document.getElementById("tradeAnalytics");
  const insights = document.getElementById("tradeInsights");
  const hsCodeInput = document.getElementById("analyticsHsCode");
  const reporterInput = document.getElementById("analyticsReporter");
  const partnerInput = document.getElementById("analyticsPartner");
  const flowInput = document.getElementById("analyticsFlow");
  const periodInput = document.getElementById("analyticsPeriod");
  const submitButton = document.getElementById("analyticsSubmitBtn");
  const submitButtonLabel = submitButton?.querySelector(".button-label");
  const exportButton = document.getElementById("exportAnalyticsBtn");

  if (!form || !analytics || !window.TradeAI) return;

  let lastAnalyticsData = null;

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function setSubmitState(isLoading) {
    if (!submitButton) return;

    submitButton.disabled = isLoading;

    if (submitButtonLabel) {
      submitButtonLabel.textContent = isLoading ? "Searching..." : "Search HS Code";
      return;
    }

    submitButton.textContent = isLoading ? "Searching..." : "Search HS Code";
  }

  function getFirstRecord(data = {}) {
    return Array.isArray(data.records) && data.records.length ? data.records[0] : {};
  }

  function getQueryValue(data = {}, key, fallback = "") {
    return data.requested?.[key] || data.query?.[key] || fallback;
  }

  function getFlowLabel(value = "") {
    const normalized = String(value || "").toUpperCase();
    if (normalized === "X") return "Export";
    if (normalized === "M") return "Import";
    return value || "-";
  }

  function getFallbackLabel(data = {}) {
    if (data.fallback === true || data.isDemo === true) return "true";
    return "false";
  }

  function render(data = {}) {
    const summary = data.analytics || {};
    lastAnalyticsData = data;
    const topCountries = summary.topCountries || [];
    const firstRecord = getFirstRecord(data);
    const recordCount = Number(summary.recordCount ?? data.records?.length ?? 0);
    const totalTradeValue = Number(summary.totalTradeValue ?? firstRecord.tradeValue ?? 0);
    const sourceLabel = data.sourceLabel || data.sourceAuthority || data.source || "UN Comtrade";
    const classification = data.classification || (data.source === "live" ? "live_api" : "unavailable");
    const period = data.period || data.sourcePeriod || getQueryValue(data, "period", periodInput?.value.trim() || "-");
    const reporter = firstRecord.reporter || firstRecord.reporterCountry || getQueryValue(data, "reporterCode", reporterInput?.value.trim() || "-");
    const partner = firstRecord.partner || firstRecord.partnerCountry || topCountries[0]?.country || getQueryValue(data, "partnerCode", partnerInput?.value.trim() || "-");
    const flow = firstRecord.tradeFlow || getFlowLabel(getQueryValue(data, "flowCode", flowInput?.value || ""));
    const hsCode = firstRecord.hsCode || getQueryValue(data, "hsCode", hsCodeInput?.value.trim() || "-");
    const freshness = data.freshnessState || data.retrievedAt || "latest controlled lookup";

    if (!recordCount) {
      analytics.innerHTML = `
        <article class="analytics-card">
          <h3>No records found</h3>
          <p>Try changing the year, partner country or HS-code level.</p>
        </article>
        <article class="analytics-card">
          <h3>Data source</h3>
          <div class="summary-card"><h2>${escapeHtml(sourceLabel)}</h2></div>
          <p class="table-subtext">Period ${escapeHtml(period)} · Classification ${escapeHtml(classification)} · Fallback ${escapeHtml(getFallbackLabel(data))}</p>
        </article>
      `;
      insights.innerHTML = `
        <article class="activity-card">
          <h4>Unavailable for this query</h4>
          <p>${escapeHtml(data.warnings?.[0] || "UN Comtrade accepted the query but returned no rows.")}</p>
          <p class="table-subtext">HS ${escapeHtml(hsCode)} · ${escapeHtml(reporter)} to ${escapeHtml(partner)} · ${escapeHtml(flow)}</p>
        </article>
      `;
      if (exportButton) exportButton.disabled = false;
      return;
    }

    analytics.innerHTML = `
      <article class="analytics-card">
        <h3>Total trade value</h3>
        <div class="summary-card"><h2>$${totalTradeValue.toLocaleString()}</h2></div>
        <p class="table-subtext">Primary trade value reported by UN Comtrade.</p>
      </article>
      <article class="analytics-card">
        <h3>Records</h3>
        <div class="summary-card"><h2>${recordCount.toLocaleString()}</h2></div>
        <p class="table-subtext">HS ${escapeHtml(hsCode)} · ${escapeHtml(flow)}</p>
      </article>
      <article class="analytics-card">
        <h3>Reporter / partner</h3>
        <div class="summary-card"><h2>${escapeHtml(reporter)} to ${escapeHtml(partner)}</h2></div>
        <p class="table-subtext">Period ${escapeHtml(period)}</p>
      </article>
      <article class="analytics-card">
        <h3>Data source</h3>
        <div class="summary-card"><h2>${escapeHtml(sourceLabel)}</h2></div>
        <p class="table-subtext">Classification ${escapeHtml(classification)} · Fallback ${escapeHtml(getFallbackLabel(data))} · ${escapeHtml(freshness)}</p>
      </article>
    `;

    const countryCards = topCountries.length
      ? topCountries
          .slice(0, 5)
          .map(
            (item, index) => `
              <article class="activity-card">
                <h4>${index + 1}. ${escapeHtml(item.country)}</h4>
                <p>$${Number(item.value || 0).toLocaleString()} trade value</p>
                <p class="table-subtext">Ranked from official records returned for this query.</p>
              </article>
            `,
          )
          .join("")
      : "";

    const insightItems = data.insights || [];
    insights.innerHTML = insightItems.length
      ? insightItems
          .map(
            (item) => `
              <article class="activity-card">
                <h4>${escapeHtml(item.title)}</h4>
                <p>${escapeHtml(item.summary)}</p>
                <p class="table-subtext">${escapeHtml(item.confidence || 0)}% confidence - ${escapeHtml(item.type)}</p>
              </article>
            `,
          )
          .join("") + countryCards
      : `
        <article class="activity-card">
          <h4>${topCountries.length ? "Top importing countries" : "No insights found"}</h4>
          <p>${topCountries.length ? "Official country rankings are shown below." : "Try another HS code or reporter code."}</p>
        </article>
        ${countryCards}
      `;

    if (exportButton) {
      exportButton.disabled = false;
    }
  }

  function validateForm() {
    if (!hsCodeInput.value.trim() || !hsCodeInput.checkValidity()) {
      TradeAI.toast("Enter a valid 2-10 digit HS code.", "error");
      hsCodeInput.focus();
      return false;
    }

    if (reporterInput.value.trim() && !reporterInput.checkValidity()) {
      TradeAI.toast("Reporter code must be 1-3 digits.", "error");
      reporterInput.focus();
      return false;
    }

    if (partnerInput?.value.trim() && !partnerInput.checkValidity()) {
      TradeAI.toast("Partner code must be a 1-3 digit UN Comtrade code.", "error");
      partnerInput.focus();
      return false;
    }

    if (periodInput?.value.trim() && !periodInput.checkValidity()) {
      TradeAI.toast("Year must be a 4-digit period.", "error");
      periodInput.focus();
      return false;
    }

    return true;
  }

  async function runAnalytics(event) {
    event?.preventDefault();
    if (!TradeAI.auth.requireAuth()) return;
    if (!validateForm()) return;

    const hsCode = hsCodeInput.value.trim();
    const reporterCode = reporterInput.value.trim();
    const partnerCode = partnerInput?.value.trim();
    const flowCode = flowInput?.value || "X";
    const period = periodInput?.value.trim();
    const params = new URLSearchParams({ hsCode, flowCode, limit: "5" });
    if (reporterCode) params.set("reporterCode", reporterCode);
    if (partnerCode) params.set("partnerCode", partnerCode);
    if (period) params.set("period", period);

    setSubmitState(true);
    if (exportButton) exportButton.disabled = true;

    try {
      analytics.innerHTML = `
        <article class="analytics-card skeleton-card">
          <h3>Loading analytics...</h3>
          <p>Fetching HS code trade intelligence.</p>
        </article>
      `;
      insights.innerHTML = `
        <article class="activity-card skeleton-card">
          <h4>Generating insights...</h4>
          <p>Reviewing country trends and opportunity signals.</p>
        </article>
      `;

      const data = await TradeAI.request(`/trade-data/hs-code-analytics?${params.toString()}`);
      render(data);
    } catch (error) {
      TradeAI.toast(error.message, "error");
      analytics.innerHTML = `
        <article class="analytics-card">
          <h3>Unable to load HS code data</h3>
          <p>${escapeHtml(error.message)}</p>
        </article>
      `;
      insights.innerHTML = `
        <article class="activity-card">
          <h4>No live result shown</h4>
          <p>Check backend connection, COMTRADE_API_KEY, or try a different HS code.</p>
        </article>
      `;
    } finally {
      setSubmitState(false);
    }
  }

  function exportCsv() {
    if (!lastAnalyticsData) return;

    const summary = lastAnalyticsData.analytics || {};
    const topCountries = Array.isArray(summary.topCountries) ? summary.topCountries : [];
    const insightItems = Array.isArray(lastAnalyticsData.insights) ? lastAnalyticsData.insights : [];
    const rows = [
      ["Section", "Name", "Value", "Detail", "Source"],
      ["Query", "HS Code", hsCodeInput.value.trim(), "", lastAnalyticsData.sourceLabel || lastAnalyticsData.source || "Backend/sample data"],
      ["Query", "Reporter Code", reporterInput.value.trim() || "All", "", lastAnalyticsData.period || ""],
      ["Summary", "Total Trade Value", summary.totalTradeValue || 0, "", lastAnalyticsData.sourceLabel || lastAnalyticsData.source || ""],
      ["Summary", "Record Count", summary.recordCount || 0, "", lastAnalyticsData.sourceLabel || lastAnalyticsData.source || ""],
      ["Summary", "Top Country", summary.topCountries?.[0]?.country || "-", "", lastAnalyticsData.sourceLabel || lastAnalyticsData.source || ""],
      ...topCountries.slice(0, 10).map((item, index) => [
        "Top Country",
        `${index + 1}. ${item.country || "-"}`,
        item.value || 0,
        "Trade value",
        lastAnalyticsData.sourceLabel || lastAnalyticsData.source || "",
      ]),
      ...insightItems.map((item) => [
        "AI Insight",
        item.title || "",
        item.confidence ? `${item.confidence}% confidence` : "",
        item.summary || "",
        item.type || "",
      ]),
    ];

    const csv = rows
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(","))
      .join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = `tradeai-analytics-${hsCodeInput.value.trim() || "report"}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  }

  form.addEventListener("submit", runAnalytics);
  exportButton?.addEventListener("click", exportCsv);
  window.addEventListener("DOMContentLoaded", runAnalytics);
})();
