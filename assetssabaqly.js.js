(() => {
  const SUPABASE_URL = "https://lutknbcjkkpsisxiwhnj.supabase.co";
  const SUPABASE_ANON_KEY = "sb_publishable_KwPziOpernPN_Lhia17-Ww_Qc0Gr4R_";
  const TURNSTILE_SITE_KEY = "0x4AAAAAAHBUxcRKLV5C8pnPzU8o2jdCktQ";
  const OWNER_EMAIL = "customeronwer@gmail.com";

  const MONETAG_SLOTS = {
    MONETAG_SLOT_TOP_BANNER: "",
    MONETAG_SLOT_INLINE_NATIVE: "",
    MONETAG_SLOT_INTERSTITIAL: "",
    MONETAG_SLOT_FOOTER_STICKY: "",
  };

  window.SabaqlyConfig = {
    SUPABASE_URL,
    SUPABASE_ANON_KEY,
    TURNSTILE_SITE_KEY,
    OWNER_EMAIL,
    currency: "Rs.",
    minWithdrawalPkr: 300,
    feeRate: 0.03,
    referralBonusPkr: 25,
    MONETAG_SLOTS,
  };

  function captureReferralFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const ref = (params.get("ref") || "").trim().toUpperCase();
    if (ref) {
      localStorage.setItem("sabaqly_ref_code", ref);
    }
    return localStorage.getItem("sabaqly_ref_code") || "";
  }

  function buildReferralLink(code) {
    const clean = String(code || "").trim().toUpperCase();
    const base = `${window.location.origin}${window.location.pathname}`;
    return clean ? `${base}?ref=${encodeURIComponent(clean)}` : base;
  }

  function getDeviceFingerprint() {
    const raw = [
      navigator.userAgent,
      navigator.language,
      screen.width,
      screen.height,
      screen.colorDepth,
      Intl.DateTimeFormat().resolvedOptions().timeZone || "",
    ].join("|");
    let hash = 0;
    for (let i = 0; i < raw.length; i += 1) {
      hash = (hash * 31 + raw.charCodeAt(i)) >>> 0;
    }
    return `fp_${hash.toString(16)}`;
  }

  function getBrowserSummary() {
    return `${navigator.platform || "web"} - ${(navigator.userAgent || "").slice(0, 80)}`;
  }

  async function callEdgeFunction(fnName, payload, accessToken = "") {
    const headers = {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON_KEY,
      "x-device-fingerprint": getDeviceFingerprint(),
      "x-browser-summary": getBrowserSummary(),
    };
    if (accessToken) {
      headers.Authorization = `Bearer ${accessToken}`;
    }

    const res = await fetch(`${SUPABASE_URL}/functions/v1/${fnName}`, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `${fnName} failed (${res.status})`);
    }
    return data;
  }

  function calcWithdrawalPreview(amountPkr) {
    const amount = Number(amountPkr) || 0;
    const fee = Number((amount * 0.03).toFixed(2));
    const net = Number((amount - fee).toFixed(2));
    return {
      valid: amount >= 300,
      amount,
      fee,
      net,
      label: `Amount: ${amount} Rs. | Fee (3%): ${fee} Rs. | Net Payout: ${net} Rs.`,
    };
  }

  function mountMonetagSlot(containerId, slotKey) {
    const el = document.getElementById(containerId);
    const snippet = MONETAG_SLOTS[slotKey];
    if (!el || !snippet) return;
    el.innerHTML = snippet;
  }

  document.addEventListener("DOMContentLoaded", () => {
    captureReferralFromUrl();
    mountMonetagSlot("monetag-top-banner", "MONETAG_SLOT_TOP_BANNER");
    mountMonetagSlot("monetag-inline-native", "MONETAG_SLOT_INLINE_NATIVE");
    mountMonetagSlot("monetag-footer-sticky", "MONETAG_SLOT_FOOTER_STICKY");
  });

  window.SabaqlyClient = {
    captureReferralFromUrl,
    buildReferralLink,
    getDeviceFingerprint,
    getBrowserSummary,
    callEdgeFunction,
    calcWithdrawalPreview,
    mountMonetagSlot,
    requestOtp(email, purpose, turnstileToken) {
      const referralCode = captureReferralFromUrl();
      return callEdgeFunction("request-otp", { email, purpose, turnstileToken, referralCode });
    },
    askAi(prompt, grade, accessToken) {
      return callEdgeFunction("ai-chat", { prompt, grade }, accessToken);
    },
    withdraw(method, accountNumber, amountPkr, accessToken) {
      return callEdgeFunction(
        "wallet-withdraw",
        { method, account_number: accountNumber, amount_pkr: amountPkr },
        accessToken,
      );
    },
    adminAction(payload, accessToken) {
      return callEdgeFunction("admin-payout-action", payload, accessToken);
    },
  };
})();