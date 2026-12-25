(function () {
  "use strict";

  // 1. تسجيل Service Worker
  if ("serviceWorker" in navigator) {
    window.addEventListener("load", () => {
      navigator.serviceWorker.register("./service-worker.js").catch((err) => {
        console.warn("[PWA] فشل تسجيل Service Worker:", err);
      });
    });
  }

  // 2. التقاط حدث التثبيت وإظهار زر HUD
  let deferredPrompt = null;
  const installBtn = document.createElement("button");
  installBtn.id = "pwaInstallBtn";
  installBtn.textContent = "📲 تثبيت التطبيق";
  installBtn.style.cssText = `
    position: fixed;
    bottom: 78px;
    left: 16px;
    z-index: 4500;
    display: none;
    padding: 9px 16px;
    border-radius: 50px;
    background: linear-gradient(135deg, rgba(0,229,255,0.32), rgba(251,191,36,0.2));
    border: 1px solid #00e5ff;
    color: #fff;
    font-family: 'Cairo', sans-serif;
    font-weight: 800;
    font-size: 0.82rem;
    cursor: pointer;
    box-shadow: 0 0 20px rgba(0,229,255,0.45);
    backdrop-filter: blur(10px);
  `;
  document.body.appendChild(installBtn);

  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    installBtn.style.display = "inline-flex";
    installBtn.style.alignItems = "center";
    installBtn.style.gap = "6px";
  });

  installBtn.addEventListener("click", async () => {
    if (!deferredPrompt) {
      alert("لتثبيت التطبيق: استخدم قائمة المتصفح ← (تثبيت التطبيق / إضافة إلى الشاشة الرئيسية).");
      return;
    }
    deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice && choice.outcome === "accepted") {
      installBtn.style.display = "none";
    }
    deferredPrompt = null;
  });

  window.addEventListener("appinstalled", () => {
    installBtn.style.display = "none";
  });

  // 3. اكتشاف وضع التلفزيون الذكي Smart TV (10-Foot UI)
  const params = new URLSearchParams(window.location.search);
  const tvUA = /SmartTV|Tizen|Web0S|AppleTV|AndroidTV|BRAVIA|HbbTV|AFT/i.test(navigator.userAgent || "");
  if (params.get("tv") === "1" || tvUA) {
    document.body.classList.add("tv-mode");
  }
  window.toggleTVMode = function () {
    document.body.classList.toggle("tv-mode");
    return document.body.classList.contains("tv-mode");
  };

  // 4. التنقل المكاني بالأسهم (D-Pad Spatial Navigation)
  const FOCUSABLE_SELECTOR = [
    "button:not([disabled])",
    "a[href]",
    "input:not([disabled])",
    "select:not([disabled])",
    "textarea:not([disabled])",
    "[tabindex]:not([tabindex='-1'])",
    ".cat-card",
    ".proj-card",
    ".queue-item",
    ".rel-card",
    ".tag-chip",
    ".proj-pill"
  ].join(",");

  function getVisibleFocusables() {
    return Array.from(document.querySelectorAll(FOCUSABLE_SELECTOR)).filter((el) => {
      const rect = el.getBoundingClientRect();
      return rect.width > 0 && rect.height > 0 && getComputedStyle(el).visibility !== "hidden";
    });
  }

  document.addEventListener("keydown", (e) => {
    const tag = (document.activeElement && document.activeElement.tagName) || "";
    const isTyping = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";

    // اختصارات F1-F4
    if (e.key === "F1") { e.preventDefault(); location.href = "./index.html"; return; }
    if (e.key === "F2") { e.preventDefault(); location.href = "./categories.html"; return; }
    if (e.key === "F3") { e.preventDefault(); location.href = "./projects.html"; return; }
    if (e.key === "F4") { e.preventDefault(); location.href = "./tv.html"; return; }

    // تبديل وضع التلفزيون بحرف T
    if (!isTyping && e.key.toLowerCase() === "t") {
      window.toggleTVMode();
      return;
    }

    // زر الرجوع في الريموت (Backspace / Escape)
    if (e.key === "Backspace" && !isTyping) {
      const modal = document.querySelector(".modal-overlay.open, #playerModal.open");
      if (modal) {
        e.preventDefault();
        const closeBtn = modal.querySelector(".close-btn, #closePlayerBtn");
        if (closeBtn) closeBtn.click();
      } else {
        e.preventDefault();
        window.history.back();
      }
      return;
    }

    if (isTyping) return;
    if (!["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) return;

    const items = getVisibleFocusables();
    if (!items.length) return;

    const active = document.activeElement;
    let currentIdx = items.indexOf(active);
    if (currentIdx === -1) {
      items[0].focus();
      items[0].classList.add("tv-focus");
      return;
    }

    items.forEach((el) => el.classList.remove("tv-focus"));
    const currentRect = active.getBoundingClientRect();
    const dir = e.key;

    let best = null;
    let bestScore = Infinity;

    items.forEach((el, idx) => {
      if (el === active) return;
      const r = el.getBoundingClientRect();
      const dx = (r.left + r.width / 2) - (currentRect.left + currentRect.width / 2);
      const dy = (r.top + r.height / 2) - (currentRect.top + currentRect.height / 2);

      let valid = false;
      let primary = 0;
      let secondary = 0;

      if (dir === "ArrowRight" && dx > 10) { valid = true; primary = dx; secondary = Math.abs(dy); }
      if (dir === "ArrowLeft" && dx < -10) { valid = true; primary = Math.abs(dx); secondary = Math.abs(dy); }
      if (dir === "ArrowDown" && dy > 10) { valid = true; primary = dy; secondary = Math.abs(dx); }
      if (dir === "ArrowUp" && dy < -10) { valid = true; primary = Math.abs(dy); secondary = Math.abs(dx); }

      if (valid) {
        const score = primary + secondary * 2.2;
        if (score < bestScore) {
          bestScore = score;
          best = el;
        }
      }
    });

    if (best) {
      e.preventDefault();
      best.focus();
      best.classList.add("tv-focus");
      best.scrollIntoView({ behavior: "smooth", block: "center", inline: "center" });
    }
  });

  // إزالة إطار tv-focus عند تحريك الماوس
  document.addEventListener("mousemove", () => {
    document.querySelectorAll(".tv-focus").forEach((el) => el.classList.remove("tv-focus"));
  });
})();