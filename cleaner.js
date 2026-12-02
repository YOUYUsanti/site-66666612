/* L0 Offline Privacy Redactor & Text Cleaner Engine (Zero external dependencies, zero network) */
(function (root, factory) {
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.HajimiCleaner = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const RULES = [
    {
      key: "apiKeys",
      label: "API 密钥 / Token",
      token: "<API_KEY>",
      patterns: [
        /\bAGE-SECRET-KEY-(?:PQ-)?1[0-9A-Z]{40,}\b/g,
        /\b(?:sk|pk|rk)-(?:proj-|ant-|live-|test-)?[A-Za-z0-9_-]{20,}\b/g,
        /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{20,}\b/g,
        /\bAIza[0-9A-Za-z_-]{30,}\b/g,
        /\b(Bearer\s+)[A-Za-z0-9._-]{20,}\b/gi,
        /\b(xox[baprs]-[A-Za-z0-9-]{16,})\b/g,
      ],
    },
    {
      key: "emails",
      label: "电子邮箱",
      token: "<EMAIL>",
      patterns: [/\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b/g],
    },
    {
      key: "phones",
      label: "中国大陆手机号",
      token: "<PHONE>",
      patterns: [/(?<![0-9A-Za-z])(?:\+?86[-\s]?)?1[3-9]\d{9}(?![0-9A-Za-z])/g],
    },
    {
      key: "idCards",
      label: "身份证号",
      token: "<ID_CARD>",
      patterns: [
        /(?<![0-9A-Za-z])[1-9]\d{5}(?:19|20)\d{2}(?:0[1-9]|1[0-2])(?:0[1-9]|[12]\d|3[01])\d{3}[\dXx](?![0-9A-Za-z])/g,
      ],
    },
    {
      key: "ips",
      label: "IPv4 地址",
      token: "<IP_ADDR>",
      patterns: [
        /(?<![0-9A-Za-z.])(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)(?::\d{1,5})?(?![0-9A-Za-z.])/g,
      ],
    },
    {
      key: "paths",
      label: "本地文件路径",
      token: "<LOCAL_PATH>",
      patterns: [
        /(?:file:\/\/\/)?[A-Za-z]:\\(?:[^\s"'`<>|*?]+\\)*[^\s"'`<>|*?]+/g,
        /(?:file:\/\/\/)[A-Za-z]:\/(?:[^\s"'`<>|*?]+\/)*[^\s"'`<>|*?]+/g,
        /(?<![A-Za-z0-9_])(?:\/(?:Users|home|root|opt|etc|var)\/(?:[^\s"'`<>|*?]+\/)*[^\s"'`<>|*?]+)/g,
      ],
    },
  ];

  function redactText(input, opts = {}) {
    let text = String(input ?? "");
    const counts = {};
    let totalRedactions = 0;

    for (const rule of RULES) {
      counts[rule.key] = 0;
      if (opts[rule.key] === false) continue;

      for (const re of rule.patterns) {
        text = text.replace(re, (match, prefix) => {
          if (rule.key === "apiKeys" && prefix && /^Bearer\s+/i.test(prefix)) {
            counts[rule.key] += 1;
            totalRedactions += 1;
            return `${prefix}${rule.token}`;
          }
          counts[rule.key] += 1;
          totalRedactions += 1;
          return rule.token;
        });
      }
    }

    return { text, counts, totalRedactions };
  }

  function cleanFormatting(input, opts = {}) {
    let text = String(input ?? "");

    if (opts.stripZeroWidth !== false) {
      text = text.replace(/[\u200B-\u200D\uFEFF\u2060]/g, "");
    }
    if (opts.normalizeLineEndings !== false) {
      text = text.replace(/\r\n?/g, "\n");
    }
    if (opts.stripMarkdown) {
      text = text
        .replace(/^```[^\n]*\n?/gm, "")
        .replace(/^#{1,6}[ \t]+/gm, "")
        .replace(/^[ \t]*>[ \t]?/gm, "")
        .replace(/\*\*([^*\n]+)\*\*/g, "$1")
        .replace(/__([^_\n]+)__/g, "$1")
        .replace(/`([^`\n]+)`/g, "$1")
        .replace(/!\[([^\]]*)\]\([^)]+\)/g, "$1")
        .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1");
    }
    if (opts.trimTrailingSpaces !== false) {
      text = text
        .split("\n")
        .map((line) => line.replace(/[ \t]+$/g, ""))
        .join("\n");
    }
    if (opts.collapseBlankLines !== false) {
      text = text.replace(/\n{3,}/g, "\n\n").trim();
    }
    return text;
  }

  function computeStats(input) {
    const text = String(input ?? "");
    const cjkMatches = text.match(/[\u4E00-\u9FFF\u3400-\u4DBF]/g);
    const cjkChars = cjkMatches ? cjkMatches.length : 0;

    const latinMatches = text.match(/[A-Za-z0-9]+(?:['’-][A-Za-z0-9]+)*/g);
    const latinWords = latinMatches ? latinMatches.length : 0;

    const totalChars = text.length;
    const nonSpaceChars = text.replace(/\s/g, "").length;
    const lines = text ? text.split(/\r\n?|\n/) : [];
    const nonEmptyLines = lines.filter((l) => l.trim().length > 0).length;
    const paragraphs = text
      .trim()
      .split(/\n\s*\n+/)
      .filter((p) => p.trim().length > 0).length;

    // Heuristic token estimate: ~0.68 token/CJK char + ~1.35 token/English word + punctuation overhead
    const otherChars = Math.max(0, nonSpaceChars - cjkChars);
    const estTokens = Math.ceil(cjkChars * 0.68 + Math.max(latinWords * 1.35, otherChars * 0.28));

    return {
      cjkChars,
      latinWords,
      totalChars,
      nonSpaceChars,
      nonEmptyLines,
      paragraphs,
      estTokens,
    };
  }

  function processAll(input, options = {}) {
    const redacted = redactText(input, options.redact || {});
    const cleaned = cleanFormatting(redacted.text, options.clean || {});
    return {
      output: cleaned,
      redactions: redacted.counts,
      totalRedactions: redacted.totalRedactions,
      inputStats: computeStats(input),
      outputStats: computeStats(cleaned),
    };
  }

  return {
    RULES,
    redactText,
    cleanFormatting,
    computeStats,
    processAll,
  };
});
