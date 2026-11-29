/* =========================================================
   TRADEAI AUTH SYSTEM
========================================================= */

// OWNS: cookie-backed session UI state, login redirect, session expiry handling
// OVERLAPS WITH: authGuard.js (token parsing), access-control.js (dashboard path logic)
// FUTURE: consolidate shared logic into js/state/authState.js

const normalizeBackendBaseUrl = (url) => {
  const cleanUrl = String(url || "").replace(/\/$/, "");
  return cleanUrl.endsWith("/api") ? cleanUrl.slice(0, -4) : cleanUrl;
};
const authHostname = String(window.location.hostname || "").toLowerCase();
const authConfiguredBaseUrl = window.TradeAI?.config?.API_BASE_URL || window.TRADEAI_API_URL;
const localAuthBackendUrl = authHostname === "127.0.0.1"
  ? "http://127.0.0.1:5000"
  : "http://localhost:5000";
const backendBaseUrl = normalizeBackendBaseUrl(
  window.TradeAI?.config?.API_BASE_URL ||
    window.TRADEAI_API_URL ||
    (authHostname === "localhost" || authHostname === "127.0.0.1" ? localAuthBackendUrl : authConfiguredBaseUrl),
);
if (!backendBaseUrl) {
  throw new Error("TradeAI API configuration must load before auth.js in production.");
}
const API_BASE_URL = window.TradeAI?.config?.API_URL || `${backendBaseUrl}/api`;
const AUTH_BACKEND_UNAVAILABLE_MESSAGE =
  "Server is temporarily unavailable. Please try again.";
const AUTH_HEALTH_CACHE_KEY = "tradeai_backend_health";
const AUTH_HEALTH_CACHE_MS = 2 * 60 * 1000;
const AUTH_HEALTH_FAILURE_CACHE_MS = 15 * 1000;
let authHealthPromise = null;
let authHealthNoticeAt = 0;

const AUTH_KEY = "tradeai_logged_in";
const USER_KEY = "tradeai_user";
const TOKEN_KEY = "tradeai_token";
const TOKEN_EXPIRY_KEY = "tradeai_token_expiry";
const CSRF_KEY = "tradeai_csrf_token";
const PRIVACY_PENDING_KEY = "tradeai_privacy_pending";
const authState = window.TradeAI?.state?.auth;
const storage = window.TradeAI?.storage || {
  get(key) {
    try {
      return localStorage.getItem(key);
    } catch (error) {
      return null;
    }
  },
  set(key, value) {
    try {
      localStorage.setItem(key, value);
    } catch (error) {
      // Browser storage can be unavailable in private browsing.
    }
  },
  remove(key) {
    try {
      localStorage.removeItem(key);
    } catch (error) {
      // Browser storage can be unavailable in private browsing.
    }
  },
  getJson(key) {
    try {
      const value = this.get(key);
      return value ? JSON.parse(value) : null;
    } catch (error) {
      return null;
    }
  },
  setJson(key, value) {
    this.set(key, JSON.stringify(value));
  },
};

function readAuthHealthCache() {
  try {
    return JSON.parse(sessionStorage.getItem(AUTH_HEALTH_CACHE_KEY) || "null");
  } catch (error) {
    return null;
  }
}

function writeAuthHealthCache(payload) {
  try {
    sessionStorage.setItem(
      AUTH_HEALTH_CACHE_KEY,
      JSON.stringify({
        ...payload,
        checkedAt: Date.now(),
      }),
    );
  } catch (error) {
    // Health cache is optional.
  }
}

function getAuthHealthCache() {
  const cached = readAuthHealthCache();

  if (!cached?.checkedAt) return null;

  const maxAge = cached.ok ? AUTH_HEALTH_CACHE_MS : AUTH_HEALTH_FAILURE_CACHE_MS;
  return Date.now() - cached.checkedAt < maxAge ? cached : null;
}

function showAuthConnectingNotice() {
  const now = Date.now();

  if (now - authHealthNoticeAt < 10000) return;

  authHealthNoticeAt = now;
  window.TradeAI?.toast?.("Connecting to TradeAI server...");
}

async function ensureAuthBackendReady() {
  if (window.TradeAI?.ensureBackendReady) {
    return window.TradeAI.ensureBackendReady();
  }

  const cached = getAuthHealthCache();

  if (cached?.ok) return cached.data || cached;

  if (cached && !cached.ok) {
    throw new Error(AUTH_BACKEND_UNAVAILABLE_MESSAGE);
  }

  if (authHealthPromise) {
    return authHealthPromise;
  }

  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), 65000);
  const statusTimer = setTimeout(showAuthConnectingNotice, 650);

  authHealthPromise = fetch(`${backendBaseUrl}/health`, {
    method: "GET",
    cache: "no-store",
    signal: controller.signal,
  })
    .then(async (response) => {
      if (!response.ok) {
        throw new Error(AUTH_BACKEND_UNAVAILABLE_MESSAGE);
      }

      const data = await response.json().catch(() => ({}));
      writeAuthHealthCache({ ok: true, data });
      return data;
    })
    .catch(() => {
      writeAuthHealthCache({ ok: false });
      throw new Error(AUTH_BACKEND_UNAVAILABLE_MESSAGE);
    })
    .finally(() => {
      clearTimeout(timeoutId);
      clearTimeout(statusTimer);
      authHealthPromise = null;
    });

  return authHealthPromise;
}

const DASHBOARD_PATHS = {
  explorer: "dashboard.html",
  exporter: "dashboard.html",
  importer: "dashboard.html",
  consultant: "dashboard.html",
  sme: "dashboard.html",
  admin: "admin-panel.html",
};

const loginForm = document.getElementById("loginForm");
const registerForm = document.getElementById("registerForm");
const logoutButtons = document.querySelectorAll(".logout-btn");
const guestAuthActions = document.querySelectorAll(".guest-auth-action");
const privacyConfirmSection = document.getElementById("privacyConfirmSection");
const privacyConfirmButton = document.getElementById("privacyConfirmButton");

const protectedPages = [
  "setting",
  "notification",
  "market-analysis",
  "dashboard",
  "buyer-detail",
  "company-profile",
  "buyer-dashboard",
  "add-buyer",
  "product-upload",
  "product-dashboard",
  "inquiry-dashboard",
  "analytics-dashboard",
  "ai-reports",
  "copilot",
  "saved-search",
  "deals",
  "search-result",
  "hs-code-detail",
  "explorer-dashboard",
  "export-dash",
  "importer-dashboard",
  "admin-panel",
];

const currentPage = window.location.pathname
  .split("/")
  .pop()
  .replace(".html", "");

const authPages = ["login", "register"];
const roleGuardMap = {
  "export-dash": ["exporter", "admin"],
  "product-upload": ["exporter", "admin"],
  "product-dashboard": ["exporter", "admin"],
  "inquiry-dashboard": ["exporter", "importer", "admin"],
  deals: ["exporter", "admin"],
  "importer-dashboard": ["importer", "admin"],
  "admin-panel": ["admin"],
};

function isLoggedIn() {
  if (authState?.isLoggedIn) {
    return authState.isLoggedIn();
  }

  return storage.get(AUTH_KEY) === "true" && Boolean(getUser());
}

function getToken() {
  if (authState?.getToken) {
    return authState.getToken();
  }

  return "";
}

function saveUser(userData) {
  storage.setJson(USER_KEY, userData);
}

function getUser() {
  if (authState?.getUser) {
    return authState.getUser();
  }

  return storage.getJson(USER_KEY);
}

function loginUser(userData) {
  if (authState?.saveSession) {
    return authState.saveSession(userData);
  }

  storage.set(AUTH_KEY, "true");
  storage.remove(TOKEN_KEY);
  storage.remove(TOKEN_EXPIRY_KEY);
  if (userData.csrfToken) {
    storage.set(CSRF_KEY, userData.csrfToken);
  }
  saveUser({
    id: userData._id || userData.id,
    name: userData.name,
    email: userData.email,
    company: userData.company || "",
    organizationId: userData.organizationId || "",
    role: userData.role || "explorer",
  });
}

function clearSession() {
  if (authState?.clearSession) {
    authState.clearSession();
    return;
  }

  storage.remove(AUTH_KEY);
  storage.remove(USER_KEY);
  storage.remove(TOKEN_KEY);
  storage.remove(TOKEN_EXPIRY_KEY);
  storage.remove(CSRF_KEY);
}

function getLoginPath() {
  if (authState?.getLoginPath) {
    return authState.getLoginPath();
  }

  return window.location.pathname.includes("/pages/")
    ? "login.html"
    : "pages/login.html";
}

function getCurrentPath() {
  return `${window.location.pathname}${window.location.search}${window.location.hash}`;
}

function redirectToLogin(reason = "login-required") {
  const loginPath = getLoginPath();
  const separator = loginPath.includes("?") ? "&" : "?";

  window.location.href =
    `${loginPath}${separator}reason=${encodeURIComponent(reason)}&redirect=${encodeURIComponent(getCurrentPath())}`;
}

function getPagePath(page) {
  return window.location.pathname.includes("/pages/") ? page : `pages/${page}`;
}

function getDashboardPath(role) {
  return getPagePath(DASHBOARD_PATHS[role] || DASHBOARD_PATHS.explorer);
}

async function logoutUser() {
  try {
    await apiRequest("/auth/logout", {
      method: "POST",
      skipHealthCheck: true,
    });
  } catch (error) {
    // Browser state is still cleared if the backend is temporarily unavailable.
  }

  clearSession();
  window.location.href = getLoginPath();
}

function syncLogoutVisibility() {
  const loggedIn = isLoggedIn();

  logoutButtons.forEach((button) => {
    button.hidden = !loggedIn;
    button.setAttribute("aria-hidden", String(!loggedIn));
  });

  guestAuthActions.forEach((element) => {
    element.hidden = loggedIn;
    element.setAttribute("aria-hidden", String(loggedIn));
  });
}

function requireAuth() {
  if (isLoggedIn()) {
    return true;
  }

  window.TradeAI?.toast?.("Please login first.", "error");
  redirectToLogin("login-required");
  return false;
}

async function verifyServerSession() {
  if (!protectedPages.includes(currentPage) || !isLoggedIn() || !window.TradeAI?.request) {
    return;
  }

  try {
    const user = await window.TradeAI.request("/auth/me", { retries: 0 });
    const currentUser = getUser() || {};
    saveUser({
      ...currentUser,
      id: user._id || user.id || currentUser.id,
      name: user.name || currentUser.name,
      email: user.email || currentUser.email,
      company: user.company || currentUser.company || null,
      organizationId: user.organizationId || currentUser.organizationId || null,
      role: user.role || currentUser.role,
      status: user.status || currentUser.status,
    });
  } catch (error) {
    if (error?.status === 401) {
      clearSession();
      redirectToLogin("session-expired");
      return;
    }

    if (error?.status === 403) {
      clearSession();
      redirectToLogin("forbidden");
      return;
    }

    window.TradeAI?.toast?.(
      window.TradeAI?.BACKEND_UNAVAILABLE_MESSAGE ||
        "TradeAI backend is unavailable right now. Please try again after the service is back online.",
      "error",
    );
  }
}

function applyRoleVisibility() {
  const user = getUser();
  const role = user?.role || "guest";

  document.querySelectorAll("[data-role-allow], [data-role-deny]").forEach((element) => {
    const allow = (element.dataset.roleAllow || "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const deny = (element.dataset.roleDeny || "")
      .split(",")
      .map((item) => item.trim())
      .filter(Boolean);
    const allowed = (!allow.length || allow.includes(role)) && !deny.includes(role);

    element.hidden = !allowed;
  });
}

function validateEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

function getPasswordIssues(password) {
  const issues = [];

  if (password.length < 8) {
    issues.push("at least 8 characters");
  }

  if (!/[A-Z]/.test(password)) {
    issues.push("one uppercase letter");
  }

  if (!/[a-z]/.test(password)) {
    issues.push("one lowercase letter");
  }

  if (!/\d/.test(password)) {
    issues.push("one number");
  }

  if (!/[^A-Za-z0-9]/.test(password)) {
    issues.push("one special character");
  }

  return issues;
}

function setFieldError(input, message) {
  if (!input) return;

  input.setCustomValidity(message);
  input.reportValidity();
}

function clearFieldError(input) {
  if (!input) return;

  input.setCustomValidity("");
}

async function apiRequest(path, options = {}) {
  let response;
  const method = options.method || "GET";

  try {
    if (options.skipHealthCheck !== true) {
      await ensureAuthBackendReady();
    }

    response = await fetch(`${API_BASE_URL}${path}`, {
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...(window.TradeAI?.getCsrfHeader?.(method) || {}),
        ...options.headers,
      },
      ...options,
    });
  } catch (error) {
    throw new Error(AUTH_BACKEND_UNAVAILABLE_MESSAGE);
  }

  const contentType = response.headers.get("content-type") || "";
  const data = contentType.includes("application/json")
    ? await response.json().catch(() => ({}))
    : { message: await response.text().catch(() => "") };

  if (!response.ok) {
    const error = new Error(
      response.status >= 500
        ? data.message || "TradeAI backend returned a server error. Please try again."
        : data.message || "Authentication could not be completed. Please try again.",
    );
    error.status = response.status;
    throw error;
  }

  return data;
}

function getAuthFriendlyError(error) {
  return error?.message || "Authentication could not be completed. Please try again.";
}

function getLoginReasonMessage(reason) {
  const messages = {
    "login-required": "Please login to continue.",
    "session-expired": "Session expired, please log in again.",
    "invalid-session": "Your saved session is invalid. Please log in again.",
    forbidden: "Please login with an account that has access to that area.",
  };

  return messages[reason] || "";
}

function clearAuthReasonParam() {
  if (!authPages.includes(currentPage) || !window.history?.replaceState) {
    return;
  }

  const url = new URL(window.location.href);

  if (!url.searchParams.has("reason")) {
    return;
  }

  url.searchParams.delete("reason");
  window.history.replaceState(window.history.state, document.title, `${url.pathname}${url.search}${url.hash}`);
}

function setSubmitState(form, isSubmitting) {
  const button = form.querySelector('button[type="submit"]');

  if (!button) return;

  if (!button.dataset.originalText) {
    button.dataset.originalText = button.textContent.trim();
  }

  button.disabled = isSubmitting;
  button.textContent = isSubmitting ? "Please wait..." : button.dataset.originalText;
}

function getFormMessageElement(form) {
  let message = form.querySelector(".form-message");

  if (!message) {
    message = document.createElement("div");
    message.className = "form-message";
    message.id = `${form.id || "authForm"}Message`;
    message.setAttribute("role", "alert");
    message.setAttribute("aria-live", "assertive");
    message.setAttribute("tabindex", "-1");
    form.setAttribute("aria-describedby", message.id);

    const submitButton = form.querySelector('button[type="submit"]');
    form.insertBefore(message, submitButton || null);
  }

  return message;
}

function setFormMessage(form, message, type = "error", shouldFocus = false) {
  if (!form) return;

  const messageElement = getFormMessageElement(form);
  messageElement.textContent = message;
  messageElement.className = `form-message form-message-${type}`;
  messageElement.hidden = false;

  if (shouldFocus) {
    messageElement.focus({ preventScroll: false });
  }
}

function clearFormMessage(form) {
  const messageElement = form?.querySelector(".form-message");

  if (!messageElement) return;

  messageElement.textContent = "";
  messageElement.hidden = true;
}

function renderAuthRedirectReason() {
  if (!authPages.includes(currentPage)) {
    return;
  }

  const reason = new URLSearchParams(window.location.search).get("reason");
  const message = getLoginReasonMessage(reason);
  const form = getAuthPageForm();

  if (!message) {
    clearFormMessage(form);
    return;
  }

  if (form) {
    setFormMessage(form, message, "error");
    clearAuthReasonParam();
    return;
  }

  window.TradeAI?.toast?.(message, "error");
  clearAuthReasonParam();
}

function getAuthPageForm() {
  return loginForm || registerForm;
}

function getAuthCopy(key, variables = {}, fallback = "") {
  return window.TradeAI?.i18n?.getCopy?.(key, variables) || fallback || key;
}

function getAuthSubtitleKey() {
  return currentPage === "register" ? "registerSubtitle" : "loginSubtitle";
}

function getAuthPageHiddenElements(form) {
  if (!form?.parentElement) return [];

  return [
    form,
    form.parentElement.querySelector(".auth-divider"),
    form.parentElement.querySelector(".social-login"),
    form.parentElement.querySelector(".auth-footer"),
  ].filter(Boolean);
}

function setAuthPageFormVisibility(form, isVisible) {
  getAuthPageHiddenElements(form).forEach((element) => {
    element.hidden = !isVisible;
  });
}

function renderSignedInAuthPanel() {
  if (!authPages.includes(currentPage) || !isLoggedIn()) {
    return;
  }

  const form = getAuthPageForm();
  const authCard = form?.parentElement;

  if (!form || !authCard) {
    return;
  }

  const user = getUser() || {};
  const userLabel =
    user.name ||
    user.email ||
    getAuthCopy("yourTradeAIAccount", {}, "your TradeAI account");
  const role = user.role || "explorer";
  const authNotice = authCard.querySelector(".auth-subtitle");
  let panel = document.getElementById("signedInAuthPanel");
  const signedInMessage = getAuthCopy(
    "alreadySignedInAs",
    { user: userLabel },
    `You are already signed in as ${userLabel}.`,
  );

  if (authNotice) {
    authNotice.textContent = signedInMessage;
    authNotice.dataset.i18nDynamic = "true";
  }

  if (!panel) {
    panel = document.createElement("div");
    panel.id = "signedInAuthPanel";
    panel.className = "selected-plan-note";
    panel.setAttribute("role", "status");
    panel.setAttribute("aria-live", "polite");
    panel.innerHTML = `
      <p id="signedInAuthMessage"></p>
      <div class="hero-actions">
        <a id="continueDashboardLink" class="primary-btn auth-btn" href="#"></a>
        <button id="switchAccountButton" type="button" class="secondary-btn"></button>
      </div>
    `;
    authCard.insertBefore(panel, form);
  }

  const message = panel.querySelector("#signedInAuthMessage");
  const dashboardLink = panel.querySelector("#continueDashboardLink");
  const switchButton = panel.querySelector("#switchAccountButton");

  if (message) {
    message.textContent = signedInMessage;
  }

  if (dashboardLink) {
    dashboardLink.href = getDashboardPath(role);
    dashboardLink.textContent = getAuthCopy(
      "continueToDashboard",
      {},
      "Continue to Dashboard",
    );
  }

  if (switchButton) {
    switchButton.textContent = getAuthCopy(
      "switchAccountLogout",
      {},
      "Switch Account / Logout",
    );
    switchButton.onclick = () => {
      clearSession();
      panel.remove();
      setAuthPageFormVisibility(form, true);

      if (authNotice) {
        const subtitleKey = getAuthSubtitleKey();
        authNotice.textContent = getAuthCopy(
          subtitleKey,
          {},
          currentPage === "register"
            ? "Start your global trade journey"
            : "Continue to your dashboard",
        );
        delete authNotice.dataset.i18nDynamic;
      }
    };
  }

  setAuthPageFormVisibility(form, false);
}

if (loginForm) {
  loginForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearFormMessage(loginForm);

    if (isLoggedIn()) {
      renderSignedInAuthPanel();
      return;
    }

    const emailInput = document.getElementById("loginEmail");
    const passwordInput = document.getElementById("loginPassword");
    const email = emailInput?.value.trim();
    const password = passwordInput?.value;

    clearFieldError(emailInput);
    clearFieldError(passwordInput);

    if (!email || !password) {
      setFormMessage(loginForm, "Please fill all fields.", "error", true);
      return;
    }

    if (!validateEmail(email)) {
      setFieldError(emailInput, "Please enter a valid email address.");
      return;
    }

    try {
      setSubmitState(loginForm, true);

      const userData = await apiRequest("/auth/login", {
        method: "POST",
        body: JSON.stringify({ email, password }),
      });

      loginUser(userData);
      setFormMessage(loginForm, "Login successful. Redirecting...", "success");
      clearAuthReasonParam();
      window.location.href = getDashboardPath(userData.role);
    } catch (error) {
      clearSession();
      setFormMessage(loginForm, getAuthFriendlyError(error), "error", true);
    } finally {
      setSubmitState(loginForm, false);
    }
  });
}

if (registerForm) {
  registerForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    clearFormMessage(registerForm);

    if (isLoggedIn()) {
      renderSignedInAuthPanel();
      return;
    }

    const nameInput = document.getElementById("registerName");
    const emailInput = document.getElementById("registerEmail");
    const companyInput = document.getElementById("registerCompany");
    const roleInput = document.getElementById("registerRole");
    const passwordInput = document.getElementById("registerPassword");
    const confirmPasswordInput = document.getElementById("confirmPassword");

    const name = nameInput?.value.trim();
    const email = emailInput?.value.trim();
    const company = companyInput?.value.trim();
    const role = roleInput?.value;
    const password = passwordInput?.value;
    const confirmPassword = confirmPasswordInput?.value;

    clearFieldError(emailInput);
    clearFieldError(roleInput);
    clearFieldError(passwordInput);
    clearFieldError(confirmPasswordInput);

    if (!name || !email || !role || !password || !confirmPassword) {
      setFormMessage(registerForm, "Please fill all required fields.");
      return;
    }

    if (!validateEmail(email)) {
      setFieldError(emailInput, "Please enter a valid email address.");
      return;
    }

    const passwordIssues = getPasswordIssues(password);

    if (passwordIssues.length) {
      setFieldError(
        passwordInput,
        `Password must include ${passwordIssues.join(", ")}.`,
      );
      return;
    }

    if (password !== confirmPassword) {
      setFieldError(confirmPasswordInput, "Passwords do not match.");
      return;
    }

    try {
      setSubmitState(registerForm, true);

      const query = new URLSearchParams(window.location.search);
      const signupParams = new URLSearchParams();
      for (const key of ["plan", "source", "country", "product"]) {
        const value = query.get(key);
        if (value) signupParams.set(key, value);
      }

      // The registration validator only keeps the existing JSON fields.
      const registerPath = signupParams.toString()
        ? `/auth/register?${signupParams}`
        : "/auth/register";
      const getLegacyAttribution = (id, key, maxLength) => {
        const value = document.getElementById(id)?.value || "";
        return signupParams.has(key) ? value.trim().slice(0, maxLength) : value;
      };

      const userData = await apiRequest(registerPath, {
        method: "POST",
        body: JSON.stringify({
          name,
          email,
          company,
          role,
          password,
          signupSource: getLegacyAttribution("signupSource", "source", 120),
          signupIntent: document.getElementById("signupIntent")?.value || "",
          interestCountry: getLegacyAttribution("selectedCountry", "country", 80),
          interestProduct: getLegacyAttribution("selectedProduct", "product", 180),
        }),
      });

      loginUser(userData);
      setFormMessage(registerForm, "Registration successful. Redirecting...", "success");
      const signupContext = Object.fromEntries(
        ["plan", "source", "country"].map((key) => {
          const value = signupParams.get(key)?.trim();
          return [key, /^[A-Za-z][A-Za-z0-9_-]{0,59}$/.test(value || "") ? value : null];
        }),
      );
      window.TradeAI?.analytics?.track?.("register_success", signupContext);
      await window.TradeAI?.analytics?.flush?.();
      storage.set(PRIVACY_PENDING_KEY, "true");
      const privacyParams = new URLSearchParams({ from: "register" });
      const plan = query.get("plan");
      if (plan !== null) {
        privacyParams.set("next", "pricing");
        privacyParams.set("plan", plan);
      }
      window.location.href = getPagePath(`privacy-policy.html?${privacyParams}`);
    } catch (error) {
      clearSession();
      setFormMessage(registerForm, getAuthFriendlyError(error));
    } finally {
      setSubmitState(registerForm, false);
    }
  });
}

logoutButtons.forEach((button) => {
  button.addEventListener("click", logoutUser);
});

syncLogoutVisibility();
window.addEventListener("DOMContentLoaded", syncLogoutVisibility);
window.addEventListener("tradeai:auth-change", syncLogoutVisibility);

renderSignedInAuthPanel();
renderAuthRedirectReason();
window.addEventListener("pageshow", renderAuthRedirectReason);
window.addEventListener("tradeai:language-change", renderSignedInAuthPanel);

if (protectedPages.includes(currentPage) && !isLoggedIn()) {
  window.TradeAI?.toast?.("Please login first.", "error");
  redirectToLogin("login-required");
}

if (isLoggedIn() && roleGuardMap[currentPage]) {
  const user = getUser();
  const allowedRoles = roleGuardMap[currentPage];

  if (!allowedRoles.includes(user?.role)) {
    window.TradeAI?.toast?.(
      "This workspace area is not available for your current role.",
      "error",
    );
    window.location.href = getDashboardPath(user?.role);
  }
}

if (protectedPages.includes(currentPage) && isLoggedIn()) {
  window.addEventListener("DOMContentLoaded", verifyServerSession);
}

window.addEventListener("DOMContentLoaded", applyRoleVisibility);
window.addEventListener("tradeai:auth-change", applyRoleVisibility);

if (privacyConfirmSection && privacyConfirmButton) {
  const privacyParams = new URLSearchParams(window.location.search);
  const shouldConfirmPrivacy =
    isLoggedIn() &&
    storage.get(PRIVACY_PENDING_KEY) === "true" &&
    privacyParams.get("from") === "register";

  if (shouldConfirmPrivacy) {
    privacyConfirmSection.hidden = false;
    privacyConfirmSection.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  privacyConfirmButton.addEventListener("click", () => {
    storage.remove(PRIVACY_PENDING_KEY);
    if (privacyParams.get("next") === "pricing") {
      const plan = privacyParams.get("plan") ?? "";
      window.location.href = getPagePath("pricing.html?plan=" + encodeURIComponent(plan));
      return;
    }

    window.location.href = getDashboardPath(getUser()?.role);
  });
}

const userNameElements = document.querySelectorAll(".user-name");

if (isLoggedIn() && userNameElements.length) {
  const user = getUser();

  userNameElements.forEach((element) => {
    element.textContent = user?.name || "TradeAI User";
  });
}

document.querySelectorAll(".toggle-password").forEach((toggle) => {
  toggle.addEventListener("click", () => {
    const input = toggle.previousElementSibling;

    if (!input) return;

    if (input.type === "password") {
      input.type = "text";
      toggle.setAttribute("aria-label", "Hide password");
      toggle.innerHTML = '<i class="fa-solid fa-eye-slash" aria-hidden="true"></i>';
    } else {
      input.type = "password";
      toggle.setAttribute("aria-label", "Show password");
      toggle.innerHTML = '<i class="fa-solid fa-eye" aria-hidden="true"></i>';
    }
  });
});

window.addEventListener("storage", () => {
  if (!isLoggedIn() && protectedPages.includes(currentPage)) {
    window.location.href = getLoginPath();
  }
});

window.TradeAI = {
  ...(window.TradeAI || {}),
  auth: {
    isLoggedIn,
    getToken,
    getUser,
    loginUser,
    logoutUser,
    clearSession,
    requireAuth,
    getDashboardPath,
    isTokenExpired: () => false,
    verifyServerSession,
    applyRoleVisibility,
  },
};
