const COMMON_PASSWORDS = new Set([
  "123456",
  "12345678",
  "password",
  "password123",
  "qwerty",
  "admin",
  "letmein",
  "pinova123",
]);

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const USERNAME_REGEX = /^[a-z0-9._]{3,30}$/;

function getLockoutState(storageKey, now) {
  try {
    const raw = localStorage.getItem(storageKey);
    if (!raw) return { fails: 0, lockUntil: 0 };
    const parsed = JSON.parse(raw);
    return {
      fails: Number(parsed.fails) || 0,
      lockUntil: Number(parsed.lockUntil) || 0,
    };
  } catch {
    return { fails: 0, lockUntil: 0 };
  }
}

function setLockoutState(storageKey, state) {
  try {
    localStorage.setItem(storageKey, JSON.stringify(state));
  } catch {
    // Storage unavailable হলে ignore
  }
}

export function evaluatePasswordStrength(password = "") {
  let score = 0;
  if (password.length >= 8) score++;
  if (password.length >= 12) score++;
  if (/[a-z]/.test(password) && /[A-Z]/.test(password)) score++;
  if (/\d/.test(password)) score++;
  if (/[^A-Za-z0-9]/.test(password)) score++;

  const normalizedScore = Math.min(4, Math.floor((score / 5) * 4));
  const labels = ["Very Weak", "Weak", "Fair", "Strong", "Very Strong"];
  return {
    score: normalizedScore,
    label: labels[normalizedScore],
  };
}

export function verifyLoginInput(identifier, password, options = {}) {
  const now = options.now ?? Date.now();
  const maxAttempts = options.maxAttempts ?? 5;
  const baseLockMs = options.baseLockMs ?? 30_000;

  const rawId = String(identifier || "").trim().toLowerCase();
  const rawPass = String(password || "");
  const lockKey = `pinova_auth_lock_${rawId || "guest"}`;
  const lockState = getLockoutState(lockKey, now);

  if (lockState.lockUntil > now) {
    const retryAfterSec = Math.ceil((lockState.lockUntil - now) / 1000);
    return {
      ok: false,
      code: "RATE_LIMITED",
      retryAfterSec,
      message: `অনেকবার ভুল চেষ্টা হয়েছে। ${retryAfterSec} সেকেন্ড পর আবার চেষ্টা করো।`,
    };
  }

  const isEmail = rawId.includes("@");
  const validId = isEmail ? EMAIL_REGEX.test(rawId) : USERNAME_REGEX.test(rawId);

  if (!rawId || !validId) {
    return {
      ok: false,
      code: "INVALID_IDENTIFIER",
      message: "সঠিক ইমেইল অথবা ৩-৩০ অক্ষরের ইউজারনেম দাও।",
    };
  }

  if (/[\r\n\t]/.test(rawPass) || rawPass.length < 8 || rawPass.length > 128) {
    return {
      ok: false,
      code: "INVALID_PASSWORD_LENGTH",
      message: "পাসওয়ার্ড ৮ থেকে ১২৮ অক্ষরের মধ্যে হতে হবে।",
    };
  }

  if (COMMON_PASSWORDS.has(rawPass.toLowerCase())) {
    const nextFails = lockState.fails + 1;
    const lockUntil =
      nextFails >= maxAttempts
        ? now + baseLockMs * Math.min(8, 2 ** (nextFails - maxAttempts))
        : 0;
    setLockoutState(lockKey, { fails: nextFails, lockUntil });

    return {
      ok: false,
      code: "WEAK_COMMON_PASSWORD",
      message: "খুব সাধারণ পাসওয়ার্ড গ্রহণযোগ্য নয়। শক্তিশালী পাসওয়ার্ড ব্যবহার করো।",
    };
  }

  const strength = evaluatePasswordStrength(rawPass);
  setLockoutState(lockKey, { fails: 0, lockUntil: 0 });

  return {
    ok: true,
    code: "READY_FOR_BACKEND",
    strength,
    payload: {
      identifier: rawId,
      identifierType: isEmail ? "email" : "username",
      clientCheckedAt: new Date(now).toISOString(),
    },
    message: `Client verification passed (${strength.label}). Server auth + HTTPS required.`,
  };
}
