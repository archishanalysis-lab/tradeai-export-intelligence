(function () {
  const form = document.getElementById("hsDirectoryForm");
  const results = document.getElementById("hsDirectoryResults");
  const status = document.getElementById("hsDirectoryStatus");
  const submitButton = document.getElementById("hsDirectorySubmit");

  if (!form || !results || !window.TradeAI?.request) return;

  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#039;");
  }

  function setLoading(isLoading) {
    if (!submitButton) return;
    submitButton.disabled = isLoading;
    submitButton.innerHTML = isLoading
      ? '<i class="fa-solid fa-circle-notch fa-spin" aria-hidden="true"></i> Searching...'
      : '<i class="fa-solid fa-magnifying-glass" aria-hidden="true"></i> Search directory';
  }

  function getValue(id) {
    return document.getElementById(id)?.value?.trim() || "";
  }

  function collectFilters() {
    return {
      q: getValue("hsDirectorySearch"),
      hsVersion: getValue("hsDirectoryVersion"),
      jurisdiction: getValue("hsDirectoryJurisdiction"),
      material: getValue("hsDirectoryMaterial"),
      function: getValue("hsDirectoryFunction"),
      endUse: getValue("hsDirectoryEndUse"),
      limit: "12",
    };
  }

  function toQuery(params = {}) {
    const query = new URLSearchParams();
    Object.entries(params).forEach(([key, value]) => {
      if (value) query.set(key, value);
    });
    return query.toString();
  }

  function formatDate(value) {
    if (!value) return "-";
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? String(value) : date.toISOString().slice(0, 10);
  }

  function renderEmpty(message = "No HS code candidates found.") {
    results.innerHTML = `
      <article class="activity-card">
        <h4>${escapeHtml(message)}</h4>
        <p>Try a broader product term, remove jurisdiction filters, or search by 2-, 4- or 6-digit HS prefix.</p>
      </article>
    `;
  }

  function renderClarifications(questions = []) {
    if (!questions.length) return "";
    return `
      <article class="activity-card">
        <h4>Clarification needed</h4>
        <ul>${questions.map((question) => `<li>${escapeHtml(question)}</li>`).join("")}</ul>
      </article>
    `;
  }

  function renderItems(items = [], classification = null) {
    if (!items.length) {
      renderEmpty(classification?.status === "no_match" ? "No HS candidate found in TradeAI master data." : "No HS code candidates found.");
      return;
    }

    const candidateCards = items
      .map((item) => {
        const deprecated = item.status === "deprecated";
        return `
          <article class="activity-card">
            <div class="copilot-answer-header">
              <div>
                <span class="status-badge ${deprecated ? "status-rejected" : "status-active"}">${escapeHtml(String(item.status || "active").toUpperCase())}</span>
                <h4>HS ${escapeHtml(item.hsCode)} - ${escapeHtml(item.shortName || item.description || "HS record")}</h4>
                <p class="table-subtext">${escapeHtml(item.hsVersion || "HS")} | ${escapeHtml(item.jurisdiction || "INTL")} | ${escapeHtml(item.codeType || "international-hs")} | ${escapeHtml(item.level || "")}-digit</p>
              </div>
            </div>
            <p>${escapeHtml(item.description || "")}</p>
            <p><strong>Category:</strong> ${escapeHtml(item.productCategory || "-")}</p>
            <p><strong>Confidence:</strong> ${escapeHtml(item.confidence ?? "-")}%</p>
            <p><strong>Source:</strong> ${escapeHtml(item.sourceLabel || item.sourceId || "-")}</p>
            <p class="table-subtext">Effective ${escapeHtml(formatDate(item.effectiveFrom))} to ${escapeHtml(formatDate(item.effectiveTo) || "current")} | Last verified ${escapeHtml(formatDate(item.lastVerifiedAt))}</p>
            ${
              deprecated
                ? `<p class="form-message form-message-error">Deprecated code. Replacement: ${escapeHtml(item.replacementCode || "not available")}</p>`
                : ""
            }
            ${
              item.isFinalNationalTariff
                ? '<p class="table-subtext">National tariff-line record. Use only for the stated jurisdiction.</p>'
                : '<p class="table-subtext">International HS reference. Do not infer final national duty from this code alone.</p>'
            }
          </article>
        `;
      })
      .join("");

    results.innerHTML = `${renderClarifications(classification?.clarificationQuestions || [])}${candidateCards}`;
  }

  async function loadDirectory(event) {
    event?.preventDefault();
    setLoading(true);
    results.innerHTML = `
      <article class="activity-card skeleton-card">
        <h4>Loading HS master data...</h4>
        <p>Searching code, descriptions, synonyms and product attributes.</p>
      </article>
    `;
    if (status) status.textContent = "Searching HS master data...";

    try {
      const filters = collectFilters();
      const query = toQuery(filters);
      const path = filters.q && !/^\d{2,10}$/.test(filters.q)
        ? `/master/hs-codes/classify?${query}`
        : `/master/hs-codes/search?${query}`;
      const data = await window.TradeAI.request(path, { skipHealthCheck: false });
      const items = data.candidates || data.hsCodes || [];
      renderItems(items, data);
      if (status) {
        status.textContent = `${items.length} HS candidate${items.length === 1 ? "" : "s"} shown. ${data.disclaimer || "Verify final classification with official sources."}`;
      }
    } catch (error) {
      results.innerHTML = `
        <article class="activity-card">
          <h4>Unable to load HS code directory</h4>
          <p>${escapeHtml(error.message || "Please check backend connection and try again.")}</p>
        </article>
      `;
      if (status) status.textContent = "HS code directory could not load right now.";
    } finally {
      setLoading(false);
    }
  }

  form.addEventListener("submit", loadDirectory);
  ["hsDirectoryJurisdiction", "hsDirectoryVersion"].forEach((id) => {
    document.getElementById(id)?.addEventListener("change", loadDirectory);
  });
  window.addEventListener("DOMContentLoaded", loadDirectory);
})();
