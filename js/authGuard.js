(function () {
  // OWNS: protected page enforcement, redirect-to-login on missing browser session state
  // OVERLAPS WITH: auth.js (server session verification), access-control.js (protected page list)

  const TOKEN_KEY = "tradeai_token";
  const AUTH_KEY = "tradeai_logged_in";
  const USER_KEY = "tradeai_user";
  const TOKEN_EXPIRY_KEY = "tradeai_token_expiry";
  const CSRF_KEY = "tradeai_csrf_token";
  let redirecting = false;

  function readSessionFlag(storage) {
    try {
      if (storage?.getItem(AUTH_KEY) !== "true") {
        return false;
      }

      const rawUser = storage?.getItem(USER_KEY);
      if (!rawUser) {
        return false;
      }

      const user = JSON.parse(rawUser);
      return Boolean(user && typeof user === "object" && (user.id || user._id || user.email));
    } catch (error) {
      return false;
    }
  }

  function hasBrowserSession() {
    return readSessionFlag(window.localStorage) || readSessionFlag(window.sessionStorage);
  }

  function removeStorage(storage, key) {
    try {
      storage?.removeItem(key);
    } catch (error) {
      // Storage can be unavailable in private browsing.
    }
  }

  function clearSession() {
    [window.localStorage, window.sessionStorage].forEach((storage) => {
      removeStorage(storage, AUTH_KEY);
      removeStorage(storage, USER_KEY);
      removeStorage(storage, TOKEN_KEY);
      removeStorage(storage, TOKEN_EXPIRY_KEY);
      removeStorage(storage, CSRF_KEY);
    });
  }

  function hideUnauthenticatedLogout() {
    if (hasBrowserSession()) return;

    document.querySelectorAll(".logout-btn").forEach((button) => {
      button.hidden = true;
      button.setAttribute("aria-hidden", "true");
    });
  }

  function getRedirectTarget() {
    return `${window.location.pathname}${window.location.search}${window.location.hash}`;
  }

  function getLoginPath() {
    return window.location.pathname.includes("/pages/")
      ? "login.html"
      : "pages/login.html";
  }

  function redirectToLogin(reason = "login-required") {
    if (redirecting || window.location.pathname.endsWith("/login.html")) {
      return;
    }

    redirecting = true;
    const redirect = encodeURIComponent(getRedirectTarget());
    window.location.replace(`${getLoginPath()}?reason=${encodeURIComponent(reason)}&redirect=${redirect}`);
  }

  async function validateServerSession() {
    if (!hasBrowserSession()) {
      clearSession();
      redirectToLogin("login-required");
      return;
    }

    try {
      if (window.TradeAI?.request) {
        await window.TradeAI.request("/auth/me", { retries: 0 });
        return;
      }

      const apiUrl =
        window.TradeAI?.config?.API_URL ||
        (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"
          ? `http://${window.location.hostname}:5000/api`
          : "https://tradeai-export-intelligence-1.onrender.com/api");

      const response = await fetch(`${apiUrl}/auth/me`, {
        method: "GET",
        credentials: "include",
        cache: "no-store",
      });

      if (response.status === 401) {
        clearSession();
        redirectToLogin("session-expired");
        return;
      }

      if (response.status === 403) {
        clearSession();
        redirectToLogin("forbidden");
      }
    } catch (error) {
      // Network/backend failures are not proof that the session expired.
      // Centralized API handlers and page code can show an availability message.
    }
  }

  hideUnauthenticatedLogout();

  if (!hasBrowserSession()) {
    clearSession();
    redirectToLogin("login-required");
    return;
  }

  document.addEventListener("DOMContentLoaded", hideUnauthenticatedLogout);
  document.addEventListener("DOMContentLoaded", validateServerSession);
})();
