import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);
const cleaner = require("../cleaner.js");

test("redacts API keys, emails, phones, IPs, paths, and ID cards without touching version numbers", () => {
  const sample = [
    "key=sk-proj-AbCdEfGhIjKlMnOpQrStUvWxYz123456",
    "gh=gho_1234567890abcdefghijklmnop",
    "age=AGE-SECRET-KEY-1N9JEPW6DWJ0ZQUDX63F5A03GX8QUW7PXDE39N8UYF82VZ9PC8UFS3M7XA9",
    "auth=Bearer eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.test.sig",
    "mail=user.test@example.com",
    "tel=13800138000",
    "id=11010119900307123X",
    "ip=198.51.100.42:8222",
    "ver=v1.4.0",
    "win=C:\\Users\\chitang\\secret.txt",
    "nix=/opt/hajimi-cloud/config.json",
  ].join("\n");

  const res = cleaner.processAll(sample);
  assert.doesNotMatch(res.output, /sk-proj-/);
  assert.doesNotMatch(res.output, /gho_/);
  assert.doesNotMatch(res.output, /AGE-SECRET-KEY/);
  assert.doesNotMatch(res.output, /user\.test@example\.com/);
  assert.doesNotMatch(res.output, /13800138000/);
  assert.doesNotMatch(res.output, /11010119900307123X/);
  assert.doesNotMatch(res.output, /198\.51\.100\.42/);
  assert.doesNotMatch(res.output, /C:\\Users\\chitang/);
  assert.doesNotMatch(res.output, /\/opt\/hajimi-cloud/);
  assert.match(res.output, /ver=v1\.4\.0/);
  assert.match(res.output, /Bearer <API_KEY>/);
  assert.equal(res.redactions.apiKeys, 4);
  assert.equal(res.redactions.emails, 1);
  assert.equal(res.redactions.phones, 1);
  assert.equal(res.redactions.idCards, 1);
  assert.equal(res.redactions.ips, 1);
  assert.equal(res.redactions.paths, 2);
});

test("cleans zero-width chars, extra blank lines, trailing spaces, and optional markdown", () => {
  const raw = "# 标题  \r\n\r\n\r\n> **重点**内容\u200B  \n`code` [链接](https://example.com)\n";
  const res = cleaner.processAll(raw, {
    clean: { stripMarkdown: true },
  });
  assert.equal(res.output, "标题\n\n重点内容\ncode 链接");
});

test("computes CJK chars, English words, paragraphs, and token estimates accurately", () => {
  const stats = cleaner.computeStats("你好世界 Hello world\n\n第二段测试");
  assert.equal(stats.cjkChars, 9);
  assert.equal(stats.latinWords, 2);
  assert.equal(stats.paragraphs, 2);
  assert.equal(stats.nonEmptyLines, 2);
  assert.ok(stats.estTokens > 0);
});

test("respects disabled redaction toggles", () => {
  const res = cleaner.processAll("email: a@b.com ip: 1.2.3.4", {
    redact: { emails: false, ips: true },
  });
  assert.match(res.output, /a@b\.com/);
  assert.doesNotMatch(res.output, /1\.2\.3\.4/);
});
