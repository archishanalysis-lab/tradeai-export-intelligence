(function () {
  const AUTH_KEY = "tradeai_logged_in";
  const USER_KEY = "tradeai_user";
  const TOKEN_KEY = "tradeai_token";
  const TOKEN_EXPIRY_KEY = "tradeai_token_expiry";
  const CSRF_KEY = "tradeai_csrf_token";
  const REDIRECT_KEY = "tradeai_redirect";
  const storage = window.TradeAI?.storage;

  if (!storage) {
    console.error("authState: TradeAI.storage is required but not loaded.");
    return;
  }

  const authState = {
    isLoggedIn() {
      return storage.get(AUTH_KEY) === "true" && Boolean(this.getUser());
    },
    getToken() {
      return "";
    },
    getUser() {
      return storage.getJson(USER_KEY);
    },
    saveSession(userData) {
      storage.set(AUTH_KEY, "true");
      storage.remove(TOKEN_KEY);
      storage.remove(TOKEN_EXPIRY_KEY);
      if (userData.csrfToken) {
        storage.set(CSRF_KEY, userData.csrfToken);
      }
      storage.setJson(
        USER_KEY,
        {
          id: userData._id || userData.id,
          name: userData.name,
          email: userData.email,
          company: userData.company || null,
          organizationId: userData.organizationId || null,
          role: userData.role || null,
        },
      );
      window.dispatchEvent(new CustomEvent("tradeai:auth-change"));
      return true;
    },
    clearSession() {
      const hadSession =
        storage.get(AUTH_KEY) ||
        storage.get(USER_KEY) ||
        storage.get(TOKEN_KEY) ||
        storage.get(TOKEN_EXPIRY_KEY) ||
        storage.get(CSRF_KEY);

      storage.remove(AUTH_KEY);
      storage.remove(USER_KEY);
      storage.remove(TOKEN_KEY);
      storage.remove(TOKEN_EXPIRY_KEY);
      storage.remove(CSRF_KEY);

      if (hadSession) {
        window.dispatchEvent(new CustomEvent("tradeai:auth-change"));
      }
    },
    logout() {
      this.clearSession();
      window.location.href = this.getLoginPath();
    },
    getLoginPath() {
      return window.location.pathname.includes("/pages/")
        ? "login.html"
        : "pages/login.html";
    },
    getRedirectPath() {
      return storage.get(REDIRECT_KEY);
    },
    consumeRedirectPath(fallbackPath = null) {
      const redirectPath = this.getRedirectPath();
      storage.remove(REDIRECT_KEY);
      return redirectPath || fallbackPath;
    },
    requireAuth() {
      if (!this.isLoggedIn()) {
        storage.set(REDIRECT_KEY, window.location.href);
        window.TradeAI?.toast?.("Please login first.", "error");
        const separator = this.getLoginPath().includes("?") ? "&" : "?";
        window.location.href = `${this.getLoginPath()}${separator}reason=login-required&redirect=${encodeURIComponent(window.location.pathname + window.location.search + window.location.hash)}`;
        return false;
      }
      return true;
    },
  };

  window.TradeAI = window.TradeAI || {};
  window.TradeAI.state = window.TradeAI.state || {};
  window.TradeAI.state.auth = authState;
})();
