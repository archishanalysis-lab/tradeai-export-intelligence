/* =========================================================
   TRADEAI DASHBOARD SYSTEM
   FINAL STABLE VERSION
========================================================= */

/* =========================================================
   ELEMENTS
========================================================= */

const analyticsContainer =
  document.getElementById(
    "analyticsContainer",
  );

const notificationContainer =
  document.getElementById(
    "notificationContainer",
  );

const activityContainer =
  document.getElementById(
    "activityContainer",
  );

const dashboardSearch =
  document.getElementById(
    "dashboardSearch",
  );

const dashboardSearchForm =
  document.getElementById(
    "dashboardSearchForm",
  );

const dashboardClock =
  document.getElementById(
    "dashboardClock",
  );

const dashboardDate =
  document.getElementById(
    "dashboardDate",
  );

const tradeChart =
  document.getElementById(
    "tradeChart",
  );

/* =========================================================
   ANALYTICS DATA
========================================================= */

const analyticsData = [

  {
    title:
      "Demo Preview: Active Corridors",

    value:
      "3",

    growth:
      "Sample Data",
  },

  {
    title:
      "Demo Preview: Buyer Matches",

    value:
      "128",

    growth:
      "Sample Data",
  },

  {
    title:
      "Demo Preview: Supplier Matches",

    value:
      "76",

    growth:
      "Sample Data",
  },

  {
    title:
      "Demo Preview: Market Score",

    value:
      "82/100",

    growth:
      "Sample Data",
  },

];

/* =========================================================
   NOTIFICATION DATA
========================================================= */

const notificationData = [

  {
    title:
      "Backend data will appear after deployment",

    message:
      "Dashboard cards currently use demo preview signals for stakeholder review.",
  },

  {
    title:
      "Demo Preview: Compliance Alert",

    message:
      "Upload GST, IEC and business certificates to improve buyer trust.",
  },

  {
    title:
      "Demo Preview: AI Recommendation",

    message:
      "Premium plans unlock deeper buyer discovery workflows and usage history.",
  },

];

/* =========================================================
   ACTIVITY DATA
========================================================= */

const activityData = [

  "Sample Data: Saved search for UAE importers.",

  "Sample Data: Generated AI market analysis report.",

  "Sample Data: Buyer profile exported successfully.",

  "Sample Data: New HS code intelligence downloaded.",

];

/* =========================================================
   RENDER ANALYTICS
========================================================= */

function renderAnalytics() {

  if (!analyticsContainer)
    return;

  analyticsContainer.innerHTML =
    "";

  analyticsData.forEach(
    (item) => {

      analyticsContainer.innerHTML += `

        <article class="analytics-card">

          <h3>
            ${item.title}
          </h3>

          <div class="summary-card">

            <h2>
              ${item.value}
            </h2>

            <span class="status-badge status-active">
              ${item.growth}
            </span>

          </div>

        </article>

      `;

    },
  );

}

/* =========================================================
   RENDER NOTIFICATIONS
========================================================= */

function renderNotifications() {

  if (
    !notificationContainer
  )
    return;

  notificationContainer.innerHTML =
    "";

  notificationData.forEach(
    (item) => {

      notificationContainer.innerHTML += `

        <article class="notification-card">

          <h4>
            ${item.title}
          </h4>

          <p>
            ${item.message}
          </p>

        </article>

      `;

    },
  );

}

/* =========================================================
   RENDER ACTIVITIES
========================================================= */

function renderActivities() {

  if (!activityContainer)
    return;

  activityContainer.innerHTML =
    "";

  activityData.forEach(
    (activity) => {

      activityContainer.innerHTML += `

        <article class="activity-card">

          <h4>
            ${activity}
          </h4>

          <p>
            AI system updated this activity.
          </p>

        </article>

      `;

    },
  );

}

/* =========================================================
   DASHBOARD PERSONALIZATION
========================================================= */

function renderDashboardPersonalization() {

  if (!dashboardSearchForm)
    return;

  const storageKeys = {
    plan:
      "tradeai_selected_plan",
    billing:
      "tradeai_selected_billing",
    source:
      "tradeai_signup_source",
    intent:
      "tradeai_signup_intent",
    country:
      "tradeai_selected_country",
    product:
      "tradeai_selected_product",
    reportType:
      "tradeai_selected_report_type",
  };

  const values = {};

  Object.keys(storageKeys).forEach((key) => {

    try {

      values[key] =
        localStorage
          .getItem(storageKeys[key])
          ?.trim() || "";

    } catch (error) {

      values[key] =
        "";

    }

  });

  const hasContext =
    Object.values(values).some(Boolean);

  if (!hasContext)
    return;

  const existingCard =
    document.getElementById(
      "dashboardPersonalizationCard",
    );

  if (existingCard) {

    existingCard.remove();

  }

  const escapeHtml = (value) =>
    value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const contextRows = [
    [
      "Country / Corridor",
      values.country,
    ],
    [
      "Product / Category",
      values.product,
    ],
    [
      "Intent",
      values.intent,
    ],
    [
      "Plan",
      values.plan,
    ],
    [
      "Billing",
      values.billing,
    ],
    [
      "Source",
      values.source,
    ],
  ]
    .filter((row) => row[1])
    .map(
      (row) => `
        <div class="summary-card">
          <span>${escapeHtml(row[0])}</span>
          <h3>${escapeHtml(row[1])}</h3>
        </div>
      `,
    )
    .join("");

  const card =
    document.createElement(
      "section",
    );

  card.id =
    "dashboardPersonalizationCard";

  card.className =
    "dashboard-section";

  card.innerHTML = `
    <div class="section-header">
      <h2>Continue your TradeAI journey</h2>
    </div>

    <div class="analytics-grid">
      ${contextRows}
    </div>

    <div class="quick-actions">
      <a class="quick-action" href="export-opportunity-report.html">
        <i class="fa-solid fa-file-lines" aria-hidden="true"></i>
        Generate opportunity report
      </a>

      <a class="quick-action" href="buyer-detail.html">
        <i class="fa-solid fa-users" aria-hidden="true"></i>
        Explore buyer leads
      </a>

      <a class="quick-action" href="hs-code-detail.html">
        <i class="fa-solid fa-barcode" aria-hidden="true"></i>
        Check HS code
      </a>

      <a class="quick-action" href="contact.html">
        <i class="fa-solid fa-clipboard-check" aria-hidden="true"></i>
        Review documents
      </a>
    </div>
  `;

  dashboardSearchForm.insertAdjacentElement(
    "afterend",
    card,
  );

}

/* =========================================================
   MVP REVIEW DASHBOARD PREVIEW
========================================================= */

function renderMvpDashboardPreview() {

  const page =
    window.location.pathname
      .split("/")
      .pop()
      .replace(".html", "");

  const previewMap = {
    "explorer-dashboard": {
      title: "MVP Preview: Explorer intelligence workspace",
      subtitle:
        "Sample data is shown for stakeholder review. Live metrics will appear after backend deployment.",
      cards: [
        ["Active trade corridors", "India to UAE, Kenya and Saudi Arabia are shown as sample discovery lanes."],
        ["Market opportunities", "Agri exports, light engineering and packaged foods are preview opportunity themes."],
        ["Saved searches", "Sample saved filters cover buyers, HS codes and country corridors."],
        ["AI recommendations", "AI guidance will rank country, buyer and product-fit signals when live data is connected."],
        ["Buyer/supplier discovery", "Preview cards connect explorers to importer, supplier and product marketplace flows."],
        ["Export opportunity score", "Sample score: 82/100 based on demand, competition and readiness signals."],
      ],
      actions: [
        ["Explore suppliers", "suppliers.html"],
        ["View product opportunities", "products.html"],
        ["Explore importers", "importers.html"],
        ["Request intro", "companies.html"],
        ["Generate export opportunity report", "export-opportunity-report.html"],
        ["Contact founder", "contact.html?interest=walkthrough&source=explorer-dashboard"],
      ],
      introRequests: [
        ["Sample request status", "Supplier intro request - backend-connected tracking will appear after login/deployment."],
        ["Next useful action", "Open suppliers or importers, choose Request Intro, and submit the marketplace form."],
      ],
    },
    "export-dash": {
      title: "MVP Preview: Exporter operating workspace",
      subtitle:
        "Dashboard is running in MVP preview mode when backend/user data is unavailable. Connect backend to view real exporter activity.",
      cards: [
        ["Product readiness", "Sample products show HS code, MOQ, price and approval readiness."],
        ["Buyer matches", "Preview match cards explain how AI will score buyer fit by product and corridor."],
        ["Inquiry pipeline", "Sample inquiries show quoted, follow-up and documentation statuses."],
        ["Export opportunity reports", "Report CTA helps stakeholders review corridor and product potential."],
        ["Compliance checklist", "GST, IEC, catalog and country-specific documentation reminders are previewed."],
        ["Suggested next actions", "Add product, explore buyers, review report and request walkthrough."],
      ],
      actions: [
        ["View buyer matches", "importers.html"],
        ["Request buyer intro", "importers.html"],
        ["Generate export report", "export-opportunity-report.html"],
        ["Add product", "product-upload.html"],
        ["Review compliance checklist", "contact.html?interest=compliance-checklist&source=export-dashboard"],
      ],
      introRequests: [
        ["Sample request status", "Buyer intro request - admin review states will appear here after backend/login deployment."],
        ["Next useful action", "Explore importers, request buyer intro, then use the export report to prepare outreach."],
      ],
    },
    "importer-dashboard": {
      title: "MVP Preview: Importer sourcing workspace",
      subtitle:
        "Supplier and product discovery are shown with sample data until backend preferences and request history are connected.",
      cards: [
        ["Supplier discovery", "Explore verified supplier profiles, countries, categories and readiness signals."],
        ["Product opportunities", "Review product marketplace cards by category, HS code and origin country."],
        ["Saved company flow", "Saved companies will appear after login/backend deployment; preview links show the intended path."],
        ["Supplier intro requests", "Request-intro actions send supplier/product context to admin review when backend is available."],
        ["Risk and documentation", "Use founder walkthrough and checklist support for supplier verification before outreach."],
        ["Sourcing next actions", "Explore suppliers, compare products, save companies and request intro review."],
      ],
      actions: [
        ["Explore suppliers", "suppliers.html"],
        ["Request supplier intro", "suppliers.html"],
        ["View product opportunities", "products.html"],
        ["Save company", "companies.html"],
        ["Contact founder", "contact.html?interest=walkthrough&source=importer-dashboard"],
      ],
      introRequests: [
        ["Sample request status", "Supplier intro request - backend-connected tracking will appear after login/deployment."],
        ["Next useful action", "Open suppliers, choose a profile, and submit Request Intro for admin review."],
      ],
    },
  };

  const preview =
    previewMap[page];

  if (!preview || document.getElementById("dashboardMvpPreview"))
    return;

  const escapeHtml = (value) =>
    String(value)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");

  const cardMarkup =
    preview.cards
      .map(
        ([title, text]) => `
          <article class="tool-card">
            <span class="status-pill">MVP Preview</span>
            <h3>${escapeHtml(title)}</h3>
            <p>${escapeHtml(text)}</p>
          </article>
        `,
      )
      .join("");

  const actionMarkup =
    preview.actions
      .map(
        ([label, href]) => `
          <a class="quick-action" href="${escapeHtml(href)}">
            <i class="fa-solid fa-arrow-right" aria-hidden="true"></i>
            ${escapeHtml(label)}
          </a>
        `,
      )
      .join("");

  const introMarkup =
    (preview.introRequests || [])
      .map(
        ([title, text]) => `
          <article class="activity-card">
            <h4>${escapeHtml(title)}</h4>
            <p>${escapeHtml(text)}</p>
          </article>
        `,
      )
      .join("");

  const section =
    document.createElement("section");

  section.id =
    "dashboardMvpPreview";

  section.className =
    "dashboard-section";

  section.innerHTML = `
    <div class="section-heading">
      <span class="section-kicker">Demo Preview</span>
      <h2>${escapeHtml(preview.title)}</h2>
      <p>${escapeHtml(preview.subtitle)}</p>
    </div>
    <div class="tool-grid">
      ${cardMarkup}
    </div>
    <div class="quick-actions">
      ${actionMarkup}
    </div>
    <div class="dashboard-section">
      <div class="section-heading">
        <h2>Recent intro requests</h2>
        <p>Backend-connected request tracking will appear after login/deployment.</p>
      </div>
      <div class="activity-grid">
        ${introMarkup}
      </div>
    </div>
  `;

  const insertAfter =
    dashboardSearchForm ||
    document.querySelector(".dashboard-hero");

  insertAfter?.insertAdjacentElement(
    "afterend",
    section,
  );

}

/* =========================================================
   SEARCH FILTER
========================================================= */

function setupSearchFilter() {

  if (!dashboardSearch)
    return;

  if (dashboardSearchForm) {

    dashboardSearchForm.addEventListener(
      "submit",
      (event) => {

        event.preventDefault();

        const query =
          dashboardSearch.value.trim();

        const target =
          query
            ? `search-result.html?q=${encodeURIComponent(query)}`
            : "search-result.html";

        window.location.href =
          target;

      },
    );

  }

  dashboardSearch.addEventListener(
    "keyup",
    (e) => {

      const value =
        e.target.value.toLowerCase();

      const cards =
        document.querySelectorAll(
          `
          .feature-card,
          .analytics-card,
          .notification-card,
          .activity-card
          `,
        );

      cards.forEach((card) => {

        const text =
          card.textContent.toLowerCase();

        if (
          text.includes(value)
        ) {

          card.style.display =
            "block";

        } else {

          card.style.display =
            "none";

        }

      });

    },
  );

}

/* =========================================================
   LIVE CLOCK
========================================================= */

function updateClock() {

  if (!dashboardClock)
    return;

  const now =
    new Date();

  dashboardClock.textContent =
    now.toLocaleTimeString(
      [],
      {
        hour: "2-digit",
        minute: "2-digit",
      },
    );

}

/* =========================================================
   LIVE DATE
========================================================= */

function updateDate() {

  if (!dashboardDate)
    return;

  const now =
    new Date();

  dashboardDate.textContent =
    now.toLocaleDateString(
      [],
      {
        weekday: "long",
        year: "numeric",
        month: "long",
        day: "numeric",
      },
    );

}

/* =========================================================
   COUNTER ANIMATION
========================================================= */

function animateCounters() {

  const counters =
    document.querySelectorAll(
      ".stat-number",
    );

  if (!counters.length)
    return;

  counters.forEach((counter) => {

    const target =
      Number(
        counter.getAttribute(
          "data-target",
        ),
      );

    if (isNaN(target))
      return;

    let count = 0;

    const increment =
      Math.ceil(target / 80);

    function updateCounter() {

      count += increment;

      if (
        count >= target
      ) {

        counter.innerText =
          target;

      } else {

        counter.innerText =
          count;

        requestAnimationFrame(
          updateCounter,
        );

      }

    }

    updateCounter();

  });

}

/* =========================================================
   LIGHTWEIGHT CANVAS CHART
========================================================= */

function renderTradeChart() {

  if (!tradeChart)
    return;

  const chartCard =
    tradeChart.closest(
      ".chart-card",
    );

  tradeChart.setAttribute(
    "aria-busy",
    "true",
  );

  const context =
    tradeChart.getContext("2d");

  if (!context) {

    chartCard
      ?.querySelector(
        ".chart-error",
      )
      ?.remove();

    if (chartCard) {

      chartCard.insertAdjacentHTML(
        "beforeend",
        '<p class="chart-error" role="alert">Chart preview could not load.</p>',
      );

    }

    tradeChart.setAttribute(
      "aria-busy",
      "false",
    );

    return;

  }

  const values =
    [42, 58, 51, 76, 68, 84];

  const labels =
    ["Jan", "Feb", "Mar", "Apr", "May", "Jun"];

  const width =
    tradeChart.width =
      tradeChart.clientWidth || 640;

  const height =
    tradeChart.height =
      260;

  context.clearRect(0, 0, width, height);
  context.strokeStyle = "rgba(148, 163, 184, 0.22)";
  context.lineWidth = 1;

  for (let i = 0; i < 4; i += 1) {
    const y = 30 + i * 52;
    context.beginPath();
    context.moveTo(36, y);
    context.lineTo(width - 24, y);
    context.stroke();
  }

  const max = Math.max(...values);
  const step = (width - 80) / (values.length - 1);

  context.beginPath();
  values.forEach((value, index) => {
    const x = 42 + index * step;
    const y = height - 44 - (value / max) * 172;

    if (index === 0) {
      context.moveTo(x, y);
    } else {
      context.lineTo(x, y);
    }
  });

  context.strokeStyle = "#38bdf8";
  context.lineWidth = 3;
  context.stroke();

  context.fillStyle = "#aeb4bf";
  context.font = "12px Inter, sans-serif";
  labels.forEach((label, index) => {
    context.fillText(label, 34 + index * step, height - 16);
  });

  tradeChart.setAttribute(
    "aria-busy",
    "false",
  );

}

/* =========================================================
   REAL ACCOUNT SUMMARY
========================================================= */

function escapeDashboardHtml(value) {

  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");

}

async function renderAccountSummary() {

  const welcomeTitle =
    document.getElementById("dashboardWelcomeTitle");
  const planSummary =
    document.getElementById("dashboardPlanSummary");
  const recentCountryFit =
    document.getElementById("dashboardRecentCountryFit");

  if (!welcomeTitle && !planSummary && !recentCountryFit)
    return;

  const user =
    window.TradeAI?.auth?.getUser?.() || {};

  if (welcomeTitle) {
    welcomeTitle.textContent =
      `Welcome back${user.name ? `, ${user.name}` : ""}`;
  }

  try {
    const [billingResult, reportsResult] =
      await Promise.allSettled([
        window.TradeAI?.api?.billing?.status?.(),
        window.TradeAI?.api?.reports?.myReports?.(),
      ]);
    const billing =
      billingResult.status === "fulfilled" ? billingResult.value : null;
    const reports =
      reportsResult.status === "fulfilled" ? reportsResult.value : null;

    if (planSummary) {
      if (!billing) {
        planSummary.textContent =
          "Plan usage could not load right now. Your saved workspace is still available below.";
      } else {
        const planName =
          billing?.planDetails?.name || billing?.plan || user.plan || "Free";
        const copilotUsage =
          billing?.usage?.copilot;
        const reportUsage =
          billing?.usage?.reports;
        const downloadUsage =
          billing?.usage?.reportDownloads;
        const formatUsage =
          (item) => item
            ? `${item.used || 0}/${item.limit === -1 ? "unlimited" : item.limit}`
            : "";
        const usageText = [
          copilotUsage ? `Copilot ${formatUsage(copilotUsage)} today` : "",
          reportUsage ? `reports ${formatUsage(reportUsage)} this month` : "",
          downloadUsage ? `downloads ${formatUsage(downloadUsage)} this month` : "",
        ].filter(Boolean).join(", ");

        planSummary.textContent =
          `${planName} plan${usageText ? ` - ${usageText}` : ""}.`;
      }
    }

    if (recentCountryFit) {
      if (reportsResult.status === "rejected") {
        recentCountryFit.innerHTML = `
          <article class="activity-card">
            <h4>Country Fit history is unavailable</h4>
            <p>Your saved results could not load right now. No sample result has been substituted.</p>
            <a class="secondary" href="#reports">Retry in My Reports</a>
          </article>
        `;
        return;
      }

      const savedReports =
        Array.isArray(reports) ? reports : reports?.reports || [];
      const items =
        savedReports.filter((report) =>
          report?.reportType === "country-fit" ||
          report?.reportType === "country-recommendation"
        );

      if (!items.length) {
        recentCountryFit.innerHTML = `
          <article class="activity-card">
            <h4>No saved Country Fit results yet</h4>
            <p>Compare your product across TradeAI's focus countries and save the full ranking here.</p>
            <div class="table-actions">
              <a class="primary" href="country-recommendation.html">Run Country Fit</a>
            </div>
          </article>
        `;
        return;
      }

      recentCountryFit.innerHTML =
        items.slice(0, 3)
          .map((report) => {
            const data = report.reportData || {};
            const source = data.sourceType || data.dataSourceLabel || report.sourceDataType || (report.isDemo ? "Rule Engine" : "TradeAI report");
            const confidence = Number(data.confidenceScore);

            return `
            <article class="activity-card">
              <span class="status-badge ${source === "UN Comtrade" ? "status-active" : "status-pending"}">${escapeDashboardHtml(source)}</span>
              <h4>${escapeDashboardHtml(report.productName || data.productName || "Country Fit result")}</h4>
              <p><strong>Recommended market:</strong> ${escapeDashboardHtml(data.recommendedCountry || data.country || report.targetCountry || "View saved ranking")}</p>
              ${Number.isFinite(confidence) ? `<p><strong>Confidence:</strong> ${confidence}%</p>` : ""}
              <p class="table-subtext">${new Date(report.createdAt).toLocaleDateString()}</p>
              <a class="secondary" href="#reports">Open full saved ranking</a>
            </article>
          `;
          })
          .join("");
    }
  } catch (error) {
    if (planSummary) {
      planSummary.textContent =
        "Dashboard is connected to backend APIs. Account summary could not load right now.";
    }
  }

}

/* =========================================================
   MY REPORTS
========================================================= */

function formatReportDate(value) {

  if (!value) return "";

  const date =
    new Date(value);

  return Number.isNaN(date.getTime()) ? "" : date.toLocaleDateString();

}

function renderSavedReportFields(report) {

  const data =
    report?.reportData || {};

  if (report?.reportType === "country-fit" || report?.reportType === "country-recommendation") {
    const ranking =
      Array.isArray(data.rankedCountries) ? data.rankedCountries : [];
    const source =
      data.sourceType || report?.sourceDataType || (report?.isDemo ? "Rule Engine" : "TradeAI report");

    return `
      <div class="activity-card saved-report-detail">
        <h4>${escapeDashboardHtml(report?.productName || data.productName || "Country Fit result")}</h4>
        <p><strong>Recommended country:</strong> ${escapeDashboardHtml(data.recommendedCountry || data.country || report?.targetCountry || "Not available")}</p>
        <p><strong>HS code:</strong> ${escapeDashboardHtml(report?.hsCode || data.hsCode || "Not provided")}</p>
        ${Number.isFinite(Number(data.confidenceScore)) ? `<p><strong>Confidence:</strong> ${Number(data.confidenceScore)}%</p>` : ""}
        <p><strong>Data source:</strong> ${escapeDashboardHtml(source)}</p>
        ${data.explanation ? `<p><strong>Explanation:</strong> ${escapeDashboardHtml(Array.isArray(data.explanation) ? data.explanation.join(" ") : data.explanation)}</p>` : ""}
        ${ranking.length ? `
          <p><strong>Country ranking:</strong></p>
          <ol>
            ${ranking.map((item) => `
              <li>
                ${escapeDashboardHtml(item.country || "Country")}
                ${Number.isFinite(Number(item.confidenceScore)) ? ` - ${Number(item.confidenceScore)}% confidence` : ""}
                (${escapeDashboardHtml(item.dataSourceLabel || item.sourceLabel || source)})
              </li>
            `).join("")}
          </ol>
        ` : ""}
        <p class="table-subtext">Country Fit is decision-support guidance. Verify commercial, customs and compliance details before acting.</p>
      </div>
    `;
  }

  const listBlock = (title, items) => {
      const safeItems =
        Array.isArray(items) ? items.filter(Boolean) : [];

      return safeItems.length
        ? `<p><strong>${escapeDashboardHtml(title)}:</strong></p><ul>${safeItems.map((item) => `<li>${escapeDashboardHtml(item)}</li>`).join("")}</ul>`
        : "";
  };

  if (report?.reportType === "export-opportunity" || data.reportType === "export-opportunity") {
    const sourceSummary = Array.isArray(data.sourceSummary) ? data.sourceSummary : [];
    const countryRanking = Array.isArray(data.countryRanking) ? data.countryRanking : [];

    return `
      <div class="activity-card saved-report-detail">
        <h4>${escapeDashboardHtml(data.reportTitle || "Export Opportunity Report")}</h4>
        <p><strong>Product:</strong> ${escapeDashboardHtml(data.productName || report?.productName || "")}</p>
        <p><strong>HS code:</strong> ${escapeDashboardHtml(data.hsCode || report?.hsCode || "Not provided")}</p>
        <p><strong>Route:</strong> ${escapeDashboardHtml(data.originCountry || report?.originCountry || "India")} to ${escapeDashboardHtml(data.targetCountry || report?.targetCountry || "")}</p>
        <p><strong>Objective:</strong> ${escapeDashboardHtml(data.objective || "Market discovery")}</p>
        <p><strong>Generated at:</strong> ${escapeDashboardHtml(data.generatedAt ? new Date(data.generatedAt).toLocaleString() : formatReportDate(report?.createdAt))}</p>
        <p><strong>Source date:</strong> ${escapeDashboardHtml(data.sourceDate || "Not provided")}</p>
        <p><strong>Data label:</strong> ${escapeDashboardHtml(data.dataSourceLabel || report?.sourceDataType || "Derived analysis")}</p>
        ${Number.isFinite(Number(data.opportunityScore)) ? `<p><strong>Opportunity score:</strong> ${Number(data.opportunityScore)}/100</p>` : ""}
        ${Number.isFinite(Number(data.confidenceScore)) ? `<p><strong>Confidence:</strong> ${Number(data.confidenceScore)}/100</p>` : ""}
        ${data.confidenceNotice ? `<p><strong>Confidence notice:</strong> ${escapeDashboardHtml(data.confidenceNotice)}</p>` : ""}
        <p><strong>Capacity / MOQ:</strong> ${escapeDashboardHtml(data.monthlyCapacity || data.moq || "Not provided")}</p>
        <p><strong>Price range:</strong> ${escapeDashboardHtml(data.priceRange || "Not provided")}</p>
        ${countryRanking.length ? `<p><strong>Country ranking:</strong></p><ol>${countryRanking.map((item) => `<li>${escapeDashboardHtml(item.country || "")} - ${escapeDashboardHtml(item.opportunityScore || "")}/100 (${escapeDashboardHtml(item.label || item.sourceLabel || "Derived analysis")})</li>`).join("")}</ol>` : ""}
        <p><strong>Market demand:</strong> ${escapeDashboardHtml(data.marketDemand?.tradeValue ? `USD ${Number(data.marketDemand.tradeValue).toLocaleString("en-US")} - ${data.marketDemand.trend || ""}` : "Live market-demand value unavailable.")}</p>
        <p><strong>Market source:</strong> ${escapeDashboardHtml(data.marketDemand?.label || "Sample or unavailable")} - ${escapeDashboardHtml(data.marketDemand?.sourceName || data.marketDemand?.sourceLabel || "Rule Engine")}</p>
        <p><strong>Tariff guidance:</strong> ${escapeDashboardHtml(data.tariffGuidance?.note || "Unavailable")}</p>
        <p><strong>Tariff label:</strong> ${escapeDashboardHtml(data.tariffGuidance?.label || "Sample or unavailable")}</p>
        ${listBlock("Documents", data.documents)}
        ${listBlock("Compliance notes", data.complianceNotes)}
        ${listBlock("Risk flags", data.riskFlags)}
        ${listBlock("Recommended next actions", data.recommendedNextActions || data.suggestedNextActions)}
        ${sourceSummary.length ? `<p><strong>Source summary:</strong></p><ul>${sourceSummary.map((item) => `<li>${escapeDashboardHtml(item.field)}: ${escapeDashboardHtml(item.label)} | ${escapeDashboardHtml(item.sourceName)} | ${escapeDashboardHtml(item.sourceDate)}</li>`).join("")}</ul>` : ""}
        <p class="table-subtext">${escapeDashboardHtml(data.disclaimer || "Verify final HS code, duty and compliance with official authority.")}</p>
      </div>
    `;
  }

  if (data.reportTitle) {

    return `
      <div class="activity-card saved-report-detail">
        <h4>${escapeDashboardHtml(data.reportTitle)}</h4>
        <p><strong>Product:</strong> ${escapeDashboardHtml(data.productName || report?.productName || "")}</p>
        <p><strong>Country:</strong> ${escapeDashboardHtml(data.country || report?.targetCountry || "")}</p>
        <p><strong>Direction:</strong> ${escapeDashboardHtml(String(data.direction || "").replace(/_/g, " "))}</p>
        <p><strong>HS code/category:</strong> ${escapeDashboardHtml(data.hsCodeOrCategory || report?.hsCode || "Verify with CHA/customs expert")}</p>
        <p><strong>Shipment size:</strong> ${escapeDashboardHtml(data.shipmentSize || "Not provided")}</p>
        <p><strong>Buyer/supplier status:</strong> ${escapeDashboardHtml(data.partnerStatus || "Not provided")}</p>
        <p><strong>Summary:</strong> ${escapeDashboardHtml(data.opportunitySummary)}</p>
        ${listBlock("Checklist", data.checklist)}
        ${listBlock("Documents", data.documents)}
        ${listBlock("Compliance notes", data.complianceNotes)}
        <p><strong>Payment risk:</strong> ${escapeDashboardHtml(data.paymentRisk)}</p>
        <p><strong>Incoterms guidance:</strong> ${escapeDashboardHtml(data.incotermsGuidance)}</p>
        <p><strong>Logistics notes:</strong> ${escapeDashboardHtml(data.logisticsNotes)}</p>
        ${listBlock("Customs clearance steps", data.customsSteps)}
        ${listBlock("Recommendations", data.recommendations)}
        <p><strong>Source:</strong> ${escapeDashboardHtml(data.sourceType || "rule-engine")}</p>
        <p class="table-subtext">${escapeDashboardHtml(data.disclaimer || "Verify final HS code, duty and compliance with official authority.")}</p>
      </div>
    `;
  }

  const actions =
    Array.isArray(data.suggestedNextActions) ? data.suggestedNextActions : [];
  const dataLabel =
    data.providerLabel || data.dataSourceLabel || (report?.isDemo ? "Demo intelligence - sample data - coverage expanding" : "TradeAI report");
  const fields = [
    ["Product", report?.productName || data.productName],
    ["HS Code", report?.hsCode || data.hsCode || "Not provided"],
    ["Source Country", report?.originCountry || data.sourceCountry || "India"],
    ["Target Country", report?.targetCountry || data.targetCountry],
    ["Generated Date", formatReportDate(report?.createdAt)],
    ["Data Label", dataLabel],
    ["Opportunity Score", Number.isFinite(Number(data.opportunityScore)) ? `${data.opportunityScore}/100` : ""],
    ["Market Potential", data.marketPotential],
    ["Demand Reason", data.demandReason],
    ["Buyer / Distributor Guidance", data.buyerType],
    ["Risk Level", data.riskLevel],
    ["Compliance Notes", data.complianceNotes],
  ];

  return `
    <div class="activity-card saved-report-detail">
      ${fields
        .filter(([, value]) => value !== undefined && value !== null && String(value).trim())
        .map(([label, value]) => `<p><strong>${escapeDashboardHtml(label)}:</strong> ${escapeDashboardHtml(value)}</p>`)
        .join("")}
      ${
        actions.length
          ? `<p><strong>Suggested Next Actions:</strong></p><ul>${actions.map((item) => `<li>${escapeDashboardHtml(item)}</li>`).join("")}</ul>`
          : ""
      }
    </div>
  `;

}

function renderMyReportsList(list, reports) {

  if (!list)
    return;

  if (!reports.length) {
    list.innerHTML = `
      <li>
        No reports yet.
        <a href="country-recommendation.html">Run Country Fit</a>
        or
        <a href="export-opportunity-report.html">generate an export report</a>.
      </li>
    `;
    return;
  }

  list.innerHTML =
    reports
      .map((report) => {
        const data = report.reportData || {};
        const score = data.reportTitle
          ? escapeDashboardHtml(data.riskLevel || "Trade readiness")
          : Number.isFinite(Number(data.opportunityScore)) ? `${data.opportunityScore}/100` : "Pending";
        const label = data.sourceType || data.providerLabel || data.dataSourceLabel || (report.isDemo ? "Demo intelligence" : "TradeAI report");

        return `
        <li>
          <span>${escapeDashboardHtml(data.reportTitle || report.productName || "Trade report")}</span>
          &mdash;
          <span>${escapeDashboardHtml(report.originCountry || "India")}</span>
          to
          <span>${escapeDashboardHtml(report.targetCountry || "Target market")}</span>
          ${report.isDemo ? '<span class="status-badge status-pending">Sample</span>' : ""}
          <span>${escapeDashboardHtml(score)}</span>
          <span>${escapeDashboardHtml(label)}</span>
          <span>${escapeDashboardHtml(formatReportDate(report.createdAt))}</span>
          <a href="#" data-report-id="${escapeDashboardHtml(report._id)}">View</a>
          <button class="secondary" type="button" data-report-download-id="${escapeDashboardHtml(report._id)}">Download</button>
          <button class="secondary" type="button" data-report-csv-id="${escapeDashboardHtml(report._id)}">Download CSV</button>
          <button class="secondary" type="button" data-report-print-id="${escapeDashboardHtml(report._id)}">Print</button>
          <button class="secondary" type="button" data-report-delete-id="${escapeDashboardHtml(report._id)}">Delete</button>
          <div class="saved-report-detail-container" hidden></div>
        </li>
      `;
      })
      .join("");

}

async function downloadBlobFile(downloadCallback, reportId) {

  const { blob, filename } =
    await downloadCallback(reportId);
  const url =
    URL.createObjectURL(blob);
  const link =
    document.createElement("a");

  link.href =
    url;
  link.download =
    filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);

}

async function downloadMyReport(reportId) {

  if (!window.TradeAI?.api?.reports?.downloadMyReport) {
    window.TradeAI?.toast?.("Report download is not available yet.", "error");
    return;
  }

  await downloadBlobFile(window.TradeAI.api.reports.downloadMyReport, reportId);

}

async function downloadMyReportCsv(reportId) {

  if (!window.TradeAI?.api?.reports?.downloadMyReportCsv) {
    window.TradeAI?.toast?.("CSV export is not available yet.", "error");
    return;
  }

  await downloadBlobFile(window.TradeAI.api.reports.downloadMyReportCsv.bind(window.TradeAI.api.reports), reportId);

}

function printSavedReport(report) {

  const printWindow =
    window.open("", "_blank", "width=900,height=700");

  if (!printWindow) {
    window.print();
    return;
  }

  printWindow.document.write(`
    <!doctype html>
    <html>
      <head>
        <title>TradeAI Report</title>
        <style>
          body { font-family: Arial, sans-serif; color: #111827; line-height: 1.55; padding: 32px; }
          h1 { font-size: 24px; margin-bottom: 8px; }
          .meta { color: #475569; margin-bottom: 24px; }
          p { margin: 8px 0; }
          ul { margin-top: 8px; }
        </style>
      </head>
      <body>
        <h1>Export Opportunity Report</h1>
        <div class="meta">Generated ${escapeDashboardHtml(formatReportDate(report?.createdAt))}</div>
        ${renderSavedReportFields(report)}
      </body>
    </html>
  `);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();

}

async function handleMyReportDelete(event) {

  const button =
    event.target.closest("[data-report-delete-id]");

  if (!button)
    return false;

  event.preventDefault();

  if (!window.TradeAI?.api?.reports?.deleteMyReport) {
    window.TradeAI?.toast?.("Report delete is not available yet.", "error");
    return true;
  }

  const confirmed =
    await window.TradeAI?.confirmDialog?.("Delete this saved report?");

  if (!confirmed)
    return true;

  button.disabled =
    true;
  button.textContent =
    "Deleting...";

  try {
    await window.TradeAI.api.reports.deleteMyReport(button.dataset.reportDeleteId);
    window.TradeAI?.toast?.("Saved report deleted.", "success");
    await renderMyReports();
  } catch (error) {
    button.disabled =
      false;
    button.textContent =
      "Delete";
    window.TradeAI?.toast?.(error?.message || "Failed to delete report.", "error");
  }

  return true;

}

async function handleMyReportDownload(event) {

  const button =
    event.target.closest("[data-report-download-id]");

  if (!button)
    return false;

  event.preventDefault();
  button.disabled =
    true;
  button.textContent =
    "Downloading...";

  try {
    await downloadMyReport(button.dataset.reportDownloadId);
    window.TradeAI?.toast?.("Report download started.", "success");
  } catch (error) {
    window.TradeAI?.toast?.(error?.message || "Report download failed.", "error");
  } finally {
    button.disabled =
      false;
    button.textContent =
      "Download";
  }

  return true;

}

async function handleMyReportCsvDownload(event) {

  const button =
    event.target.closest("[data-report-csv-id]");

  if (!button)
    return false;

  event.preventDefault();
  button.disabled =
    true;
  button.textContent =
    "CSV...";

  try {
    await downloadMyReportCsv(button.dataset.reportCsvId);
    window.TradeAI?.toast?.("CSV download started.", "success");
  } catch (error) {
    window.TradeAI?.toast?.(error?.message || "CSV export failed.", "error");
  } finally {
    button.disabled =
      false;
    button.textContent =
      "Download CSV";
  }

  return true;

}

async function handleMyReportPrint(event) {

  const button =
    event.target.closest("[data-report-print-id]");

  if (!button)
    return false;

  event.preventDefault();
  button.disabled =
    true;
  button.textContent =
    "Opening...";

  try {
    const report =
      await window.TradeAI?.api?.reports?.getMyReport?.(button.dataset.reportPrintId);

    printSavedReport(report);
  } catch (error) {
    window.TradeAI?.toast?.(error?.message || "Report could not be opened for printing.", "error");
  } finally {
    button.disabled =
      false;
    button.textContent =
      "Print";
  }

  return true;

}

async function handleMyReportsClick(event) {

  if (await handleMyReportDelete(event))
    return;

  if (await handleMyReportDownload(event))
    return;

  if (await handleMyReportCsvDownload(event))
    return;

  if (await handleMyReportPrint(event))
    return;

  const link =
    event.target.closest("[data-report-id]");

  if (!link)
    return;

  event.preventDefault();

  const listItem =
    link.closest("li");
  const detailContainer =
    listItem?.querySelector(".saved-report-detail-container");

  if (!detailContainer)
    return;

  if (!detailContainer.hidden && detailContainer.innerHTML.trim()) {
    detailContainer.hidden =
      true;
    link.textContent =
      "View";
    return;
  }

  detailContainer.hidden =
    false;
  detailContainer.innerHTML =
    '<div class="activity-card"><p>Loading report...</p></div>';
  link.textContent =
    "Hide";

  try {
    const report =
      await window.TradeAI?.api?.reports?.getMyReport?.(link.dataset.reportId);

    detailContainer.innerHTML =
      renderSavedReportFields(report);
  } catch (error) {
    detailContainer.innerHTML =
      '<div class="activity-card"><p>Report details could not load right now.</p></div>';
  }

}

async function renderMyReports() {

  const lists = [
    document.getElementById("my-reports-list"),
    document.getElementById("reports-tab-my-reports-list"),
  ].filter(Boolean);

  if (!lists.length)
    return;

  if (!window.TradeAI?.auth?.isLoggedIn?.()) {
    lists.forEach((list) => {
      list.innerHTML =
        "<li>Login required to view reports. Please login again.</li>";
    });
    window.TradeAI?.auth?.requireAuth?.();
    return;
  }

  lists.forEach((list) => {
    list.innerHTML =
      "<li>Loading reports...</li>";
  });

  try {
    const response =
      await window.TradeAI?.api?.reports?.myReports?.();
    const reports =
      Array.isArray(response) ? response : response?.reports || [];

    lists.forEach((list) => renderMyReportsList(list, reports));
  } catch (error) {
    const loginRequired =
      /auth|login|session|token|not authorized/i.test(error?.message || "");
    const message =
      loginRequired
        ? "Login required to view reports."
        : "Failed to load reports. Saved reports could not load right now.";

    lists.forEach((list) => {
      list.innerHTML =
        `<li>${message}</li>`;
    });
  }

  lists.forEach((list) => {
    if (!list.dataset.myReportsBound) {
      list.addEventListener("click", handleMyReportsClick);
      list.dataset.myReportsBound =
        "true";
    }
  });

}

window.TradeAI = {
  ...(window.TradeAI || {}),
  renderMyReports,
};

/* =========================================================
   USER PREFERENCES
========================================================= */

function collectPreferencePayload() {

  return {
    profile: {
      fullName:
        document.getElementById("preferenceFullName")?.value || "",
      email:
        document.getElementById("preferenceEmail")?.value || "",
      company:
        document.getElementById("preferenceCompany")?.value || "",
    },
    notifications: {
      emailNotifications:
        Boolean(document.getElementById("preferenceEmailNotifications")?.checked),
      aiMarketAlerts:
        Boolean(document.getElementById("preferenceAiMarketAlerts")?.checked),
      buyerUpdates:
        Boolean(document.getElementById("preferenceBuyerUpdates")?.checked),
    },
  };

}

function applyPreferences(preferences) {

  const profile =
    preferences?.profile || {};
  const notifications =
    preferences?.notifications || {};

  const fullNameInput =
    document.getElementById("preferenceFullName");
  const emailInput =
    document.getElementById("preferenceEmail");
  const companyInput =
    document.getElementById("preferenceCompany");
  const emailNotificationsInput =
    document.getElementById("preferenceEmailNotifications");
  const aiMarketAlertsInput =
    document.getElementById("preferenceAiMarketAlerts");
  const buyerUpdatesInput =
    document.getElementById("preferenceBuyerUpdates");

  if (fullNameInput) fullNameInput.value = profile.fullName || fullNameInput.value;
  if (emailInput) emailInput.value = profile.email || emailInput.value;
  if (companyInput) companyInput.value = profile.company || companyInput.value;

  if (emailNotificationsInput && typeof notifications.emailNotifications === "boolean") {
    emailNotificationsInput.checked =
      notifications.emailNotifications;
  }

  if (aiMarketAlertsInput && typeof notifications.aiMarketAlerts === "boolean") {
    aiMarketAlertsInput.checked =
      notifications.aiMarketAlerts;
  }

  if (buyerUpdatesInput && typeof notifications.buyerUpdates === "boolean") {
    buyerUpdatesInput.checked =
      notifications.buyerUpdates;
  }

}

async function saveUserPreferences() {

  if (!window.TradeAI?.api?.preferences?.update)
    return;

  const response =
    await window.TradeAI.api.preferences.update(
      collectPreferencePayload(),
    );

  applyPreferences(response?.preferences);
  window.TradeAI?.toast?.("Preferences saved.", "success");

}

async function initializeUserPreferences() {

  const form =
    document.getElementById("profilePreferencesForm");
  const notificationInputs =
    [
      document.getElementById("preferenceEmailNotifications"),
      document.getElementById("preferenceAiMarketAlerts"),
      document.getElementById("preferenceBuyerUpdates"),
    ].filter(Boolean);

  if (!form && !notificationInputs.length)
    return;

  if (!window.TradeAI?.auth?.isLoggedIn?.())
    return;

  try {
    const response =
      await window.TradeAI?.api?.preferences?.get?.();

    applyPreferences(response?.preferences);
  } catch (error) {
    window.TradeAI?.toast?.("Preferences could not load right now.", "error");
  }

  form?.addEventListener("submit", async (event) => {
    event.preventDefault();

    try {
      await saveUserPreferences();
    } catch (error) {
      window.TradeAI?.toast?.(error?.message || "Preferences could not be saved.", "error");
    }
  });

  notificationInputs.forEach((input) => {
    input.addEventListener("change", async () => {
      try {
        await saveUserPreferences();
      } catch (error) {
        window.TradeAI?.toast?.("Notification preferences could not be saved.", "error");
      }
    });
  });

}

/* =========================================================
   DASHBOARD INIT
========================================================= */

let isCompletingPendingCountryFit = false;
let isDashboardInitialized = false;

async function completePendingCountryFit() {
  const storage = window.TradeAI?.storage;
  const raw = storage?.get("tradeai_pending_country_fit");

  if (
    isCompletingPendingCountryFit ||
    !raw ||
    !window.TradeAI?.api?.recommendations?.countryFit ||
    !window.TradeAI?.auth?.isLoggedIn?.()
  ) return;

  isCompletingPendingCountryFit = true;

  try {
    const payload = JSON.parse(raw);
    payload.pendingCountryFitId =
      payload.pendingCountryFitId ||
      window.crypto?.randomUUID?.() ||
      `country-fit-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
    storage.set("tradeai_pending_country_fit", JSON.stringify(payload));

    const result = await window.TradeAI.api.recommendations.countryFit(payload);

    if (result.saved) {
      storage.remove("tradeai_pending_country_fit");
      window.TradeAI?.toast?.("Your full Country Fit result was saved to My Reports.", "success");
      await window.TradeAI?.renderMyReports?.();
    }
  } catch (error) {
    window.TradeAI?.toast?.("Your Country Fit preview is still available. Open Country Fit to retry the full result.", "error");
  } finally {
    isCompletingPendingCountryFit = false;
  }
}

function initializeDashboard() {

  if (isDashboardInitialized) return;
  isDashboardInitialized = true;

  renderDashboardPersonalization();

  renderMvpDashboardPreview();

  renderAccountSummary();

  renderMyReports();

  completePendingCountryFit();

  initializeUserPreferences();

  renderAnalytics();

  renderNotifications();

  renderActivities();

  setupSearchFilter();

  updateClock();

  updateDate();

  animateCounters();

  renderTradeChart();

  setInterval(
    updateClock,
    1000,
  );

  window.addEventListener("resize", renderTradeChart);

}

/* =========================================================
   PAGE CHECK
========================================================= */

window.addEventListener(
  "DOMContentLoaded",
  () => {

    if (

      analyticsContainer ||

      notificationContainer ||

      activityContainer ||

      dashboardSearch ||

      dashboardClock ||

      dashboardDate

    ) {

      initializeDashboard();

    }

  },
);

