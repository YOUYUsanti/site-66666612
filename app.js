(function () {
  "use strict";

  const STORAGE_THEME = "hajimi_site_theme";
  const STORAGE_WEEKS = "hajimi_cleaner_active_weeks";

  const SAMPLE_TEXT = `# 排障日志样例（点我测试脱敏）

联系邮箱：alice_dev@example.com，手机号 13800138000，身份证 11010119900307123X。
测试密钥：sk-proj-AbCdEfGhIjKlMnOpQrStUvWxYz123456 与 Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.payload.sig
服务器地址：198.51.100.42:8222，版本号 v1.4.0（不会被误杀为 IP）。
本地路径：C:\\Users\\chitang\\Documents\\secret_notes.txt 与 /opt/hajimi-cloud/config.json


> 提示：**多余空行**与零宽字符​会被自动清理，并实时统计中文汉字与预估 Token 数。`;

  const inputEl = document.getElementById("inputText");
  const outputEl = document.getElementById("outputText");
  const inMetaEl = document.getElementById("inMeta");
  const redactBadgeEl = document.getElementById("redactBadge");
  const stCjk = document.getElementById("stCjk");
  const stLatin = document.getElementById("stLatin");
  const stNonSpace = document.getElementById("stNonSpace");
  const stPara = document.getElementById("stPara");
  const stToken = document.getElementById("stToken");
  const stDetail = document.getElementById("stDetail");
  const copyToast = document.getElementById("copyToast");
  const usageEl = document.getElementById("usageSelfCheck");

  function getIsoWeekKey(date) {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(((d - yearStart) / 86400000 + 1) / 7);
    return `${d.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
  }

  function loadActiveWeeks() {
    try {
      const raw = localStorage.getItem(STORAGE_WEEKS);
      const arr = raw ? JSON.parse(raw) : [];
      return Array.isArray(arr) ? arr : [];
    } catch {
      return [];
    }
  }

  function recordRealUse() {
    try {
      const wk = getIsoWeekKey(new Date());
      const weeks = loadActiveWeeks();
      if (!weeks.includes(wk)) {
        weeks.push(wk);
        localStorage.setItem(STORAGE_WEEKS, JSON.stringify(weeks.slice(-16)));
      }
      renderUsageCount();
    } catch {
      /* ignore storage disabled */
    }
  }

  function renderUsageCount() {
    const weeks = loadActiveWeeks();
    if (usageEl) {
      usageEl.textContent = `本地复用自检（仅存本机浏览器）：已记录真实使用 ${weeks.length} 个不同周次。`;
    }
  }

  function readOptions() {
    const redact = {};
    const clean = {};
    document.querySelectorAll("[data-redact]").forEach((cb) => {
      redact[cb.dataset.redact] = cb.checked;
    });
    document.querySelectorAll("[data-clean]").forEach((cb) => {
      clean[cb.dataset.clean] = cb.checked;
    });
    return { redact, clean };
  }

  function render() {
    const raw = inputEl.value;
    const res = window.HajimiCleaner.processAll(raw, readOptions());
    outputEl.value = res.output;

    inMetaEl.textContent = `${res.inputStats.cjkChars} 汉字 · ${res.inputStats.totalChars} 字符`;
    redactBadgeEl.textContent = `已拦截 ${res.totalRedactions} 处敏感信息`;

    stCjk.textContent = String(res.outputStats.cjkChars);
    stLatin.textContent = String(res.outputStats.latinWords);
    stNonSpace.textContent = String(res.outputStats.nonSpaceChars);
    stPara.textContent = `${res.outputStats.paragraphs} / ${res.outputStats.nonEmptyLines}`;
    stToken.textContent = `~${res.outputStats.estTokens}`;

    const parts = [];
    for (const rule of window.HajimiCleaner.RULES) {
      const n = res.redactions[rule.key] || 0;
      if (n > 0) parts.push(`${rule.label}×${n}`);
    }
    stDetail.textContent = parts.length ? parts.join(" · ") : "无命中";
  }

  function applyTheme(theme) {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      localStorage.setItem(STORAGE_THEME, theme);
    } catch {
      /* ignore */
    }
  }

  const savedTheme = (() => {
    try {
      return localStorage.getItem(STORAGE_THEME) || "light";
    } catch {
      return "light";
    }
  })();
  applyTheme(savedTheme);

  document.getElementById("themeToggle").addEventListener("click", () => {
    const cur = document.documentElement.getAttribute("data-theme");
    applyTheme(cur === "dark" ? "light" : "dark");
  });

  inputEl.addEventListener("input", render);
  document.querySelectorAll("[data-redact], [data-clean]").forEach((cb) => {
    cb.addEventListener("change", render);
  });

  document.getElementById("loadSampleBtn").addEventListener("click", () => {
    inputEl.value = SAMPLE_TEXT;
    render();
  });

  document.getElementById("clearBtn").addEventListener("click", () => {
    inputEl.value = "";
    render();
    inputEl.focus();
  });

  document.getElementById("copyBtn").addEventListener("click", async () => {
    const out = outputEl.value;
    if (!out) {
      copyToast.textContent = "还没有可复制的内容";
      return;
    }
    try {
      await navigator.clipboard.writeText(out);
      recordRealUse();
      copyToast.textContent = "已复制到剪贴板（纯本地处理）";
    } catch {
      outputEl.select();
      document.execCommand("copy");
      recordRealUse();
      copyToast.textContent = "已复制选中内容";
    }
    setTimeout(() => {
      copyToast.textContent = "";
    }, 2500);
  });

  renderUsageCount();
  render();
})();
