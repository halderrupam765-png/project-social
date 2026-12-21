// PINOVA Advanced Auth UI (Avatar + Multi-tab Sync + Safe Logout + Session Expiry)
(function initPinovaAuthUI() {
  const SESSION_MAX_AGE_MS = 24 * 60 * 60 * 1000; // 24 hours

  const el = {
    email: document.getElementById("userEmail"),
    avatar: document.getElementById("userAvatar"),
    logoutBtn: document.getElementById("logoutBtn"),
    loginLink: document.getElementById("loginLink"),
    signupLink: document.getElementById("signupLink"),
  };

  function clearSession() {
    localStorage.removeItem("pinova_user_email");
    localStorage.removeItem("pinova_logged_in");
    localStorage.removeItem("pinova_login_time");
  }

  function getSession() {
    const isLoggedIn = localStorage.getItem("pinova_logged_in") === "true";
    const email = (localStorage.getItem("pinova_user_email") || "").trim();
    const loginTime = Number(localStorage.getItem("pinova_login_time") || "0");

    if (!isLoggedIn || !email) return { valid: false, email: "" };

    if (loginTime && Date.now() - loginTime > SESSION_MAX_AGE_MS) {
      clearSession();
      return { valid: false, email: "" };
    }

    return { valid: true, email };
  }

  function setDisplay(node, value) {
    if (node) node.style.display = value;
  }

  function renderUI() {
    const { valid, email } = getSession();

    if (valid) {
      if (el.email) {
        el.email.textContent = email;
        el.email.title = email;
        setDisplay(el.email, "inline-flex");
      }
      if (el.avatar) {
        el.avatar.textContent = email.charAt(0).toUpperCase();
        setDisplay(el.avatar, "inline-flex");
      }
      setDisplay(el.logoutBtn, "inline-flex");
      setDisplay(el.loginLink, "none");
      setDisplay(el.signupLink, "none");
    } else {
      if (el.email) el.email.textContent = "";
      if (el.avatar) el.avatar.textContent = "";
      setDisplay(el.email, "none");
      setDisplay(el.avatar, "none");
      setDisplay(el.logoutBtn, "none");
      setDisplay(el.loginLink, "inline-flex");
      setDisplay(el.signupLink, "inline-flex");
    }
  }

  if (el.logoutBtn) {
    el.logoutBtn.addEventListener("click", () => {
      if (!window.confirm("Log out from PINOVA?")) return;
      clearSession();
      window.location.href = "./login.html";
    });
  }

  window.addEventListener("storage", (e) => {
    if (
      e.key === "pinova_logged_in" ||
      e.key === "pinova_user_email" ||
      e.key === "pinova_login_time"
    ) {
      renderUI();
    }
  });

  window.PinovaAuth = {
    getSession,
    logout: () => {
      clearSession();
      window.location.href = "./login.html";
    },
  };

  renderUI();
})();
