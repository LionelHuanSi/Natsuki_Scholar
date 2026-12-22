// Kiểm thử E2E Round 3: S1 ngắn ~10 từ, S2 siêu tối giản (không tab đề tài/đếm/%/menu …/hướng dẫn), không 404 trên 3 bài sâu bệnh, dịch chuẩn YOLOv10 p.4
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
      const normChars = [];
      const origIdx = [];
      let prevSpace = false;
      for (let i = 0; i < raw.length; i += 1) {
        const ch = raw[i];
        if (ch === "\u00ad") continue;
        if (ch === "-" && i + 1 < raw.length && /\s/.test(raw[i + 1])) {
          let j = i + 1;
          while (j < raw.length && /\s/.test(raw[j])) j += 1;
          if (j < raw.length && /[a-z]/.test(raw[j])) {
            i = j - 1;
            continue;
          }
        }
        if (/\s/.test(ch)) {
          if (!prevSpace && normChars.length > 0) {
            normChars.push(" ");
            origIdx.push(i);
            prevSpace = true;
          }
          continue;
        }
        normChars.push(ch.toLowerCase());
        origIdx.push(i);
        prevSpace = false;
      }
      const norm = normChars.join("");
      const sNorm = startPhrase.toLowerCase().replace(/\s+/g, " ").trim();
      const eNorm = endPhrase.toLowerCase().replace(/\s+/g, " ").trim();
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
  await page.screenshot({ path: path.join(OUT, "01-start.png") });

  // S1: 3 đề tài gợi ý ngắn (~10 từ)
  const s1Text = await page.locator("main").innerText();
  check(
    "S1 hiển thị đúng 3 đề tài gợi ý ngắn gọn (~10 từ)",
    s1Text.includes("Nhận diện sâu bệnh đa loài ngoài đồng ruộng") &&
      s1Text.includes("So sánh YOLO và RT-DETR bỏ hậu xử lý NMS") &&
      s1Text.includes("Phát hiện vật thể nhỏ mật độ dày ảnh UAV")
  );

  // Vào S2 (Sâu bệnh)
  await page.getByRole("button", { name: /Nhận diện sâu bệnh đa loài/ }).click();
  await page.getByRole("button", { name: "Bộ lọc" }).waitFor({ timeout: 15000 });
  await page.waitForTimeout(300);

  const s2Text = await page.locator("main").innerText();
  check("S2 KHÔNG còn tab chuyển nhanh đề tài khác", (await page.getByRole("tab").count()) === 0);
  check("S2 KHÔNG còn 'Đang hiển thị ...'", !/Đang hiển thị/.test(s2Text));
  check("S2 KHÔNG còn menu '…' (mở rộng/thu gọn tất cả)", (await page.getByLabel("Tùy chọn bản đồ").count()) === 0);
  check(
    "S2 KHÔNG còn hướng dẫn rê chuột / Đọc ngay / Nhấp vào bài báo / chú thích Cấp 1-2",
    !/Rê chuột|Nhấp bài báo|Nhấp vào bài báo|Rê hoặc nhấp|Đọc ngay|Đề tài gốc|Cấp 1|Cấp 2/i.test(s2Text)
  );
  check("Header VI hiển thị 'Cây từ khóa'", (await page.locator("header").innerText()).includes("Cây từ khóa"));
  await page.getByRole("button", { name: "JA", exact: true }).click();
  await page.waitForTimeout(150);
  check("Header JA đồng bộ 'キーワードツリー'", (await page.locator("header").innerText()).includes("キーワードツリー"));
  await page.getByRole("button", { name: "VI", exact: true }).click();
  await page.waitForTimeout(150);
  const treeAndHoverPct = await page.evaluate(() => {
    const cards = Array.from(document.querySelectorAll(".tree-card, [data-hover-preview]"));
    return cards.filter((c) => /\b\d{1,3}%/.test(c.textContent || "")).length;
  });
  check("S2 KHÔNG còn chỉ số % độ khớp trên cây hoặc Hover Preview", treeAndHoverPct === 0, `found=${treeAndHoverPct}`);

  await page.screenshot({ path: path.join(OUT, "02-map-clean.png") });

  // Hover 1 bài báo -> Hover Preview sạch (không cuộn, không %, không footer hướng dẫn)
  await page.locator('.tree-card[title^="YOLOv10"]').first().hover();
  await page.waitForTimeout(200);
  const hoverInfo = await page.evaluate(() => {
    const el = document.querySelector("[data-hover-preview]");
    const metaRow = el?.firstElementChild?.textContent || "";
    return el ? { text: el.innerText, metaRow, scrollH: el.scrollHeight, clientH: el.clientHeight } : null;
  });
  check(
    "Hover YOLOv10 cập nhật thẻ xem trước sạch & không tràn cuộn",
    hoverInfo && /YOLOv10/.test(hoverInfo.text) && !/%/.test(hoverInfo.metaRow) && !/Nhấp vào/i.test(hoverInfo.text) && hoverInfo.scrollH <= hoverInfo.clientH + 1,
    `${hoverInfo?.scrollH}/${hoverInfo?.clientH}`
  );
  await page.screenshot({ path: path.join(OUT, "02-map-hover-paper.png") });

  // Popover Bộ lọc: không còn thanh trượt % độ liên quan
  await page.getByRole("button", { name: "Bộ lọc" }).click();
  check("Popover Bộ lọc KHÔNG còn thanh trượt %", (await page.locator('input[type="range"]').count()) === 0);
  await page.keyboard.press("Escape");

  // ---- KIỂM THỬ HỒI QUY LỖI 404: Mở YOLOv10 → Pest-RTDetr → IP102 → RT-DETR ----
  await page.locator('.tree-card[title^="YOLOv10"]').first().click();
  await page.locator("[data-pdf-page='1'] .pdf-text-layer span").first().waitFor({ timeout: 25000 });
  check("Mở YOLOv10 thành công (0 toast 404)", (await page.getByText(/404|Không tải được toàn văn/).count()) === 0);

  // Bôi đen ĐÚNG đoạn YOLOv10 trang 4 Mục 3.1
  await page.locator("[data-pdf-page='4']").scrollIntoViewIfNeeded();
  await page.locator("[data-pdf-page='4'] .pdf-text-layer span").first().waitFor({ timeout: 20000 });
  await page.waitForTimeout(500);
  const sel = await selectPdfSpanRange(4, "In dual label assignments, the one-to-many", "leading to better performance.");
  check("Chọn được đoạn YOLOv10 trang 4 Mục 3.1", sel.ok, JSON.stringify(sel));
  const floatTr = page.locator("[data-selection-toolbar]").getByRole("button", { name: "Dịch", exact: true });
  await floatTr.waitFor({ timeout: 4000 });
  await floatTr.click();
  await page.getByRole("button", { name: "Copy bản dịch" }).and(page.locator(":not([disabled])")).waitFor({ timeout: 20000 });
  await page.waitForTimeout(300);

  const p4Panel = await page.locator("aside").innerText();
  check(
    "YOLOv10 p.4 bản dịch tiếng Việt thật (KHÔNG 'nằm ngoài bộ bản dịch')",
    !/nằm ngoài bộ bản dịch|\[Ý chính\]|không rõ mục|Đoạn \?/i.test(p4Panel) && /gán nhãn kép|một-cho-nhiều/i.test(p4Panel),
    p4Panel.slice(0, 180).replace(/\n/g, " ")
  );
  const hlBoxes = await page.locator("[data-pdf-page='4'] .pdf-hl-box").count();
  check("Highlight trang 4 YOLOv10 tô trọn nhiều dòng", hlBoxes >= 5, `boxes=${hlBoxes}`);
  await page.screenshot({ path: path.join(OUT, "04-yolov10-p4-translate.png") });

  // Lưu bản dịch → bấm vào Lịch sử mở lại → phải HIỆN LẠI bản dịch ở panel phải + KHÔNG chồng highlight đậm
  await page.getByRole("button", { name: "Lưu giải thích" }).click();
  await page.getByText("Đã lưu vào lịch sử giải thích").waitFor({ timeout: 3000 });
  await page.getByLabel("Tùy chọn khác").click();
  await page.getByRole("menuitem", { name: /Lịch sử giải thích/ }).click();
  await page.getByRole("button", { name: /Mở lại đoạn này/ }).first().click();
  await page.locator("[data-pdf-page='4'] .pdf-hl-box").first().waitFor({ timeout: 10000 });
  await page.waitForTimeout(400);
  const reopenedPanel = await page.locator("aside").innerText();
  check(
    "Mở lại từ Lịch sử hiển thị lại đúng bản dịch ở panel phải",
    /gán nhãn kép|một-cho-nhiều/i.test(reopenedPanel) && !/Bôi đen một đoạn trong bài báo/.test(reopenedPanel),
    reopenedPanel.slice(0, 140).replace(/\n/g, " ")
  );
  const noStacking = await page.evaluate(() => {
    const all = Array.from(document.querySelectorAll("[data-pdf-page='4'] .pdf-hl-box"));
    const flashCount = all.filter((el) => el.classList.contains("pdf-hl-flash")).length;
    return { total: all.length, flashCount };
  });
  check(
    "Highlight khi mở lại không chồng 2 lớp đậm (chỉ 1 lớp flash hoặc 1 lớp thường)",
    noStacking.flashCount === 0 || noStacking.flashCount === noStacking.total,
    JSON.stringify(noStacking)
  );
  await page.screenshot({ path: path.join(OUT, "06-history-reopen.png") });

  // Bắt đầu click/bôi đen vùng khác trên PDF → highlight cũ biến mất ngay!
  const p4Box = await page.locator("[data-pdf-page='4']").boundingBox();
  await page.mouse.click(p4Box.x + p4Box.width * 0.5, p4Box.y + p4Box.height * 0.72);
  await page.waitForTimeout(150);
  const afterClickBoxes = await page.locator("[data-pdf-page='4'] .pdf-hl-box").count();
  check("Click/bôi đen đoạn khác xóa ngay highlight cũ", afterClickBoxes === 0, `remaining=${afterClickBoxes}`);

  // Quay lại S2 → mở Pest-RTDetr (bài từng gây lỗi 404!)
  await page.getByRole("button", { name: "Cây từ khóa" }).first().click();
  await page.getByRole("button", { name: "Bộ lọc" }).waitFor({ timeout: 5000 });
  await page.locator('.tree-card[title^="Multi-species insect recognition"]').first().click();
  await page.locator("[data-pdf-page='1'] .pdf-text-layer span").first().waitFor({ timeout: 25000 });
  await page.waitForTimeout(500);
  check(
    "Mở Pest-RTDetr từ chủ đề sâu bệnh KHÔNG còn lỗi 404",
    (await page.getByText(/404|Không tải được toàn văn/).count()) === 0 &&
      (await page.locator("main").innerText()).includes("Multi-species insect recognition")
  );
  await page.screenshot({ path: path.join(OUT, "05-pest-rtdetr-open.png") });

  // Quay lại S2 → mở IP102 (bài từng gây lỗi 404!)
  await page.getByRole("button", { name: "Cây từ khóa" }).first().click();
  await page.getByRole("button", { name: "Bộ lọc" }).waitFor({ timeout: 5000 });
  await page.locator('.tree-card[title^="IP102"]').first().click();
  await page.locator("[data-pdf-page='1'] .pdf-text-layer span").first().waitFor({ timeout: 25000 });
  await page.waitForTimeout(400);
  check("Mở IP102 từ chủ đề sâu bệnh KHÔNG còn lỗi 404", (await page.getByText(/404|Không tải được toàn văn/).count()) === 0);

  // Quay lại S2 → mở RT-DETR (paper-rtdetr-cvpr-2023)
  await page.getByRole("button", { name: "Cây từ khóa" }).first().click();
  await page.getByRole("button", { name: "Bộ lọc" }).waitFor({ timeout: 5000 });
  await page.locator('.tree-card[title^="DETRs Beat YOLOs"]').first().click();
  await page.locator("[data-pdf-page='1'] .pdf-text-layer span").first().waitFor({ timeout: 25000 });
  await page.waitForTimeout(400);
  check("Mở RT-DETR từ chủ đề sâu bệnh KHÔNG còn lỗi 404", (await page.getByText(/404|Không tải được toàn văn/).count()) === 0);
} catch (error) {
  check("Ngoại lệ trong kịch bản", false, String(error).split("\n")[0]);
  await page.screenshot({ path: path.join(OUT, "zz-failure.png") });
} finally {
  const relevantErrors = consoleErrors.filter((e) => !/Download the React DevTools/.test(e));
  check("Không có lỗi console", relevantErrors.length === 0, relevantErrors.slice(0, 3).join(" | "));
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} PASS`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
