// Kiểm thử trường hợp biên & bố cục 1280/1440px (Round 3)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const BASE = process.env.BASE || "http://localhost:3005";
const OUT = fileURLToPath(new URL("./screenshots/", import.meta.url));
fs.mkdirSync(OUT, { recursive: true });

function findChrome() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const candidates = [
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser",
    "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
    "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
    "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe",
  ];
  return candidates.find((p) => fs.existsSync(p));
}

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};
const browser = await chromium.launch({ executablePath: findChrome(), headless: true });

for (const width of [1280, 1440]) {
  const context = await browser.newContext({ viewport: { width, height: 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));

  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: /So sánh YOLO và RT-DETR/ }).click();
  await page.getByRole("button", { name: "Bộ lọc" }).waitFor({ timeout: 15000 });

  const s2Overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`${width}px S2: không có thanh cuộn ngang`, s2Overflow <= 0, `${s2Overflow}px`);
  await page.screenshot({ path: path.join(OUT, `edge-${width}-S2.png`) });

  const paperTitles = await page.locator(".tree-card h4").allInnerTexts();
  check(`${width}px S2: 8 bài không trùng lặp`, paperTitles.length === 8 && new Set(paperTitles).size === 8, `${paperTitles.length} bài`);

  await page.locator('.tree-card[title^="D-FINE"]').first().hover();
  await page.waitForTimeout(200);
  const previewOverflow = await page.evaluate(() => {
    const el = document.querySelector("[data-hover-preview]");
    return el ? el.scrollHeight - el.clientHeight : 999;
  });
  check(`${width}px HoverPreviewCard: không tràn cuộn dọc`, previewOverflow <= 1, `delta=${previewOverflow}px`);

  await page.locator('.tree-card[title^="D-FINE"]').first().click();
  await page.locator("[data-pdf-page='1'] .pdf-text-layer span").first().waitFor({ timeout: 25000 });
  const s4Overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`${width}px S4 (D-FINE PDF gốc): không có thanh cuộn ngang`, s4Overflow <= 0, `${s4Overflow}px`);
  check(`${width}px: không có lỗi JS`, errors.length === 0, errors.slice(0, 2).join(" | "));
  await context.close();
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} PASS`);
await browser.close();
process.exit(failed ? 1 : 0);
