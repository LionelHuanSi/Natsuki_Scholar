// Kiểm thử E2E Round 4: Đúng kịch bản demo của người dùng — gõ tay "速くて正確な物体検出" -> RT-DETRv3 p.1 (NMS) -> Giải thích & Dịch -> Lưu -> Reload -> Mở lại từ Lịch sử (có & không có highlights)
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
const consoleErrors = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

const browser = await chromium.launch({ executablePath: findChrome(), headless: true });
const context = await browser.newContext({
  viewport: { width: 1366, height: 820 },
  permissions: ["clipboard-read", "clipboard-write"],
});
const page = await context.newPage();
page.on("console", (msg) => msg.type() === "error" && consoleErrors.push(msg.text()));
page.on("pageerror", (err) => consoleErrors.push(String(err)));

async function selectPdfSpanRange(pageNum, startPhrase, endPhrase) {
  return page.evaluate(
    ({ pageNum, startPhrase, endPhrase }) => {
      const root = document.querySelector("[data-reader-root]");
      const layer = document.querySelector(`[data-pdf-page='${pageNum}'] .pdf-text-layer`);
      if (!root || !layer) return { ok: false, reason: "no layer" };
      const walker = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT);
      const nodes = [];
      let raw = "";
      let node;
      while ((node = walker.nextNode())) {
        const val = node.nodeValue || "";
        if (!val) continue;
        nodes.push({ node, start: raw.length, end: raw.length + val.length });
        raw += val;
      }
      const nsChars = [];
      const origIdx = [];
      for (let i = 0; i < raw.length; i += 1) {
        const ch = raw[i];
        if (/[a-zA-Z0-9]/.test(ch)) {
          nsChars.push(ch.toLowerCase());
          origIdx.push(i);
        }
      }
      const norm = nsChars.join("");
      const sNorm = startPhrase.toLowerCase().replace(/[^a-z0-9]/g, "");
      const eNorm = endPhrase.toLowerCase().replace(/[^a-z0-9]/g, "");
      const sPos = norm.indexOf(sNorm);
      const ePos = sPos >= 0 ? norm.indexOf(eNorm, sPos) : -1;
      if (sPos < 0 || ePos < 0) return { ok: false, reason: `not found s=${sPos} e=${ePos}` };
      const matchStart = origIdx[sPos];
      const matchEnd = origIdx[ePos + eNorm.length - 1] + 1;
      const startEntry = nodes.find((n) => matchStart >= n.start && matchStart < n.end);
      const endEntry = nodes.find((n) => matchEnd > n.start && matchEnd <= n.end) || nodes[nodes.length - 1];
      const range = document.createRange();
      range.setStart(startEntry.node, matchStart - startEntry.start);
      range.setEnd(endEntry.node, Math.min(endEntry.node.nodeValue.length, matchEnd - endEntry.start));
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      startEntry.node.parentElement?.scrollIntoView({ block: "center" });
      root.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
      return { ok: true, selectedLen: sel.toString().length };
    },
    { pageNum, startPhrase, endPhrase }
  );
}

try {
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });

  // S1 VI: xác nhận 3 gợi ý tự nhiên
  const s1Vi = await page.locator("main").innerText();
  check(
    "S1 VI hiển thị 3 gợi ý tự nhiên",
    s1Vi.includes("Phát hiện sâu bệnh trên cây trồng") &&
      s1Vi.includes("Phát hiện vật thể nhanh và chính xác") &&
      s1Vi.includes("Nhận diện vật thể nhỏ từ ảnh drone")
  );
  await page.screenshot({ path: path.join(OUT, "01-start-round4-vi.png") });

  // Chuyển JA xác nhận gợi ý giữa đúng nguyên văn "速くて正確な物体検出"
  await page.getByRole("button", { name: "JA", exact: true }).click();
  await page.waitForTimeout(150);
  const s1Ja = await page.locator("main").innerText();
  check("S1 JA gợi ý giữa đúng nguyên văn '速くて正確な物体検出'", s1Ja.includes("速くて正確な物体検出"));
  await page.screenshot({ path: path.join(OUT, "01-start-round4-ja.png") });

  // Đúng kịch bản demo: gõ tay "速くて正確な物体検出" vào ô tìm kiếm khi UI ở VI
  await page.getByRole("button", { name: "VI", exact: true }).click();
  await page.waitForTimeout(150);
  await page.locator("textarea").fill("速くて正確な物体検出");
  await page.getByRole("button", { name: /Phân giải từ khóa/ }).click();
  await page.getByRole("button", { name: "Bộ lọc" }).waitFor({ timeout: 15000 });
  check("Gõ tay '速くて正確な物体検出' định tuyến thành công vào Cây từ khóa (không lỗi no_match)", true);

  const hasRtDetrV3Card = (await page.locator('.tree-card[title^="RT-DETRv3"]').count()) >= 1;
  check("Cây từ khóa có đúng bài báo RT-DETRv3", hasRtDetrV3Card);
  await page.screenshot({ path: path.join(OUT, "02-rtdetrv3-tree.png") });

  // Mở RT-DETRv3
  await page.locator('.tree-card[title^="RT-DETRv3"]').first().click();
  await page.locator("[data-pdf-page='1'] .pdf-text-layer span").first().waitFor({ timeout: 25000 });
  await page.waitForTimeout(600);
  check("Mở RT-DETRv3 PDF gốc thành công (0 toast 404)", (await page.getByText(/404|Không tải được toàn văn/).count()) === 0);

  // Chọn đoạn quanh NMS ở trang 1 mục 1. Introduction
  const sel = await selectPdfSpanRange(
    1,
    "They all adopted a one-to-many label",
    "trade-off between accuracy and speed"
  );
  check("Chọn được đoạn NMS ở trang 1 RT-DETRv3", sel.ok, JSON.stringify(sel));
  const floatExplain = page.locator("[data-selection-toolbar]").getByRole("button", { name: "Giải thích ngữ cảnh" });
  await floatExplain.waitFor({ timeout: 4000 });
  await floatExplain.click();
  await page.getByRole("button", { name: "Copy giải thích" }).and(page.locator(":not([disabled])")).waitFor({ timeout: 20000 });
  await page.waitForTimeout(300);

  const explainPanel = await page.locator("aside").innerText();
  check(
    "RT-DETRv3 p.1 giải thích chi tiết quanh NMS + đúng mục Trang 1 · 1. Introduction",
    /one-to-many/i.test(explainPanel) &&
      /NMS/.test(explainPanel) &&
      /RT-DETRv3/.test(explainPanel) &&
      /Trang 1\s*·\s*1\.\s*Introduction/i.test(explainPanel),
    explainPanel.slice(0, 160).replace(/\n/g, " ")
  );
  await page.screenshot({ path: path.join(OUT, "03-rtdetrv3-nms-explain.png") });

  // Chuyển tab Dịch → kiểm tra bản dịch chi tiết
  await page.locator("aside").getByRole("button", { name: "Dịch", exact: true }).click();
  await page.getByRole("button", { name: "Copy bản dịch" }).and(page.locator(":not([disabled])")).waitFor({ timeout: 20000 });
  await page.waitForTimeout(300);
  const trPanel = await page.locator("aside").innerText();
  check(
    "RT-DETRv3 p.1 dịch chi tiết quanh NMS (quality=tm, không chuỗi rác)",
    /một-cho-nhiều|phi cực đại/i.test(trPanel) && !/nằm ngoài bộ bản dịch|\[Ý chính\]/.test(trPanel),
    trPanel.slice(0, 160).replace(/\n/g, " ")
  );
  await page.screenshot({ path: path.join(OUT, "04-rtdetrv3-nms-translate.png") });

  // Lưu giải thích → Reload → Mở từ Lịch sử → Phải hiện lại đúng vùng bôi vàng + nội dung panel phải!
  await page.getByRole("button", { name: "Lưu giải thích" }).click();
  await page.getByText("Đã lưu vào lịch sử giải thích").waitFor({ timeout: 3000 });
  const savedHasHighlights = await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem("natsuki_saved_explanations_v2") || "[]");
    return Array.isArray(raw[0]?.highlights) && raw[0].highlights.length > 0 && raw[0].highlights[0].rects.length >= 2;
  });
  check("Bản ghi Lịch sử đã lưu kèm tọa độ highlights chuẩn hóa", savedHasHighlights);

  await page.reload({ waitUntil: "networkidle" });
  await page.getByLabel("Tùy chọn khác").click();
  await page.getByRole("menuitem", { name: /Lịch sử giải thích/ }).click();
  await page.getByRole("button", { name: /Mở lại đoạn này/ }).first().click();
  await page.locator("[data-pdf-page='1'] .pdf-hl-box").first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);

  const reopenedBoxes = await page.locator("[data-pdf-page='1'] .pdf-hl-box").count();
  const reopenedText = await page.locator("aside").innerText();
  check("Sau reload -> Mở lại từ Lịch sử HIỆN ĐỦ vùng tô vàng", reopenedBoxes >= 2, `boxes=${reopenedBoxes}`);
  check("Sau reload -> Mở lại từ Lịch sử KHÔI PHỤC nội dung panel phải", /một-cho-nhiều|phi cực đại/i.test(reopenedText));
  await page.screenshot({ path: path.join(OUT, "05-rtdetrv3-history-reopen.png") });

  // Kiểm thử thêm bản ghi Lịch sử CŨ (không có trường highlights) chứa *Equal Contribution + Figure 1.
  await page.evaluate(() => {
    const raw = JSON.parse(localStorage.getItem("natsuki_saved_explanations_v2") || "[]");
    if (raw[0]) {
      delete raw[0].highlights;
      raw[0].selectedText =
        "Object detection is an important fundamental problem in computer vision, which mainly focuses on obtaining the *Equal Contribution. †Corresponding Author. Figure 1. Compared to other real-time object detectors. position and category information of objects in the image. They all adopted a one-to-many label assignment strategy, designed an efficient inference framework, and used non-maximum suppression (NMS) to filter redundant prediction results.";
      raw[0].quote = raw[0].selectedText;
      localStorage.setItem("natsuki_saved_explanations_v2", JSON.stringify(raw));
    }
  });
  await page.reload({ waitUntil: "networkidle" });
  await page.getByLabel("Tùy chọn khác").click();
  await page.getByRole("menuitem", { name: /Lịch sử giải thích/ }).click();
  await page.getByRole("button", { name: /Mở lại đoạn này/ }).first().click();
  await page.locator("[data-pdf-page='1'] .pdf-hl-box").first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(600);
  const legacyBoxes = await page.locator("[data-pdf-page='1'] .pdf-hl-box").count();
  check(
    "Bản ghi cũ (không có highlights) vắt qua *Equal Contribution / Figure 1. vẫn tô vàng được nhờ fallback 4 tầng",
    legacyBoxes >= 1,
    `boxes=${legacyBoxes}`
  );
} catch (error) {
  check("Ngoại lệ trong kịch bản", false, String(error).split("\n")[0]);
  await page.screenshot({ path: path.join(OUT, "zz-failure-r4.png") });
} finally {
  const relevantErrors = consoleErrors.filter((e) => !/Download the React DevTools/.test(e));
  check("Không có lỗi console", relevantErrors.length === 0, relevantErrors.slice(0, 3).join(" | "));
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} PASS`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
