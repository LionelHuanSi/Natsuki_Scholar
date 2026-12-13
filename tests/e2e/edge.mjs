// Kiểm thử trường hợp biên (task 18)
import { chromium } from "playwright-core";

const BASE = process.env.BASE || "http://localhost:3000";
const OUT = new URL("./screenshots/", import.meta.url).pathname;
await import("node:fs").then((fs) => fs.mkdirSync(OUT, { recursive: true }));
const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", headless: true });

async function selectText(page, snippet) {
  return page.evaluate((snippet) => {
    const root = document.querySelector("[data-reader-root]");
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walker.nextNode())) {
      const i = node.nodeValue.indexOf(snippet);
      if (i >= 0) {
        const range = document.createRange();
        range.setStart(node, i);
        range.setEnd(node, i + snippet.length);
        const sel = window.getSelection();
        sel.removeAllRanges();
        sel.addRange(range);
        node.parentElement.scrollIntoView({ block: "center" });
        root.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
        return true;
      }
    }
    return false;
  }, snippet);
}

for (const width of [1280, 1440]) {
  const context = await browser.newContext({ viewport: { width, height: 800 } });
  const page = await context.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.getByRole("button", { name: "Phát hiện đối tượng theo thời gian thực cho camera giao thông" }).click();
  await page.getByText("Định nghĩa dễ hiểu").waitFor({ timeout: 15000 });

  if (width === 1280) {
    // Race condition: bấm liên tiếp nhiều từ khóa → thẻ thuật ngữ phải khớp từ khóa cuối cùng
    const kwButtons = page.locator('[role="button"][aria-pressed]');
    const n = await kwButtons.count();
    for (let i = 0; i < n; i++) await kwButtons.nth(i).dispatchEvent("click");
    const lastLabel = (await kwButtons.nth(n - 1).locator("h3").textContent()).trim();
    await page.getByText("Định nghĩa dễ hiểu").waitFor({ timeout: 15000 });
    await page.waitForTimeout(1500);
    const enTerm = (await page.locator("dl dd").first().textContent()).trim();
    check("Bấm liên tiếp từ khóa → thẻ thuật ngữ khớp từ khóa cuối", lastLabel.toLowerCase().includes(enTerm.toLowerCase().split(" ")[0]), `${lastLabel} ↔ ${enTerm}`);
  }

  for (const screen of ["S2", "S4"]) {
    if (screen === "S4") {
      await page.locator('[title="DETRs Beat YOLOs on Real-time Object Detection"]').first().dispatchEvent("click");
      await page.getByText("The YOLO series has become the most popular framework").first().waitFor({ timeout: 15000 });
    }
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`${width}px ${screen}: không có thanh cuộn ngang`, overflow <= 0, `${overflow}px`);
    await page.screenshot({ path: `${OUT}edge-${width}-${screen}.png` });
  }

  if (width === 1280) {
    // Bấm Lưu liên tục nhiều lần → chỉ 1 mục
    await selectText(page, "Nevertheless, the high computational cost limits their practicality");
    await page.locator("div.absolute.z-30").getByRole("button", { name: "Giải thích ngữ cảnh" }).click();
    await page.getByRole("button", { name: "Lưu giải thích" }).and(page.locator(":not([disabled])")).waitFor({ timeout: 20000 });
    const save = page.getByRole("button", { name: /Lưu giải thích|Đã lưu/ });
    for (let i = 0; i < 5; i++) await save.click({ delay: 10 });
    const stored = await page.evaluate(() => JSON.parse(localStorage.getItem("natsuki_saved_explanations_v2") || "[]").length);
    check("Bấm Lưu 5 lần liên tiếp → chỉ lưu 1 mục", stored === 1, `${stored} mục`);

    // Chọn đoạn mới trong lúc đang stream → kết quả cũ không đè lên
    await selectText(page, "The YOLO series has become the most popular framework for real-time object detection");
    await page.locator("div.absolute.z-30").getByRole("button", { name: "Giải thích ngữ cảnh" }).click();
    await page.waitForTimeout(300);
    await selectText(page, "In addition, RT-DETR supports flexible speed tuning");
    await page.locator("div.absolute.z-30").getByRole("button", { name: "Giải thích ngữ cảnh" }).click();
    await page.getByRole("button", { name: "Copy giải thích" }).and(page.locator(":not([disabled])")).waitFor({ timeout: 20000 });
    await page.waitForTimeout(800);
    const quote = await page.locator("blockquote").first().textContent();
    check("Đổi vùng chọn giữa chừng → chỉ hiện kết quả mới", quote.includes("flexible speed tuning"), quote.slice(0, 60));

    // Mất mạng
    await context.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event("offline")));
    await selectText(page, "Then, we propose the uncertainty-minimal query selection");
    await page.locator("div.absolute.z-30").getByRole("button", { name: "Giải thích ngữ cảnh" }).click();
    await page.getByText(/offline|Không gửi được/).first().waitFor({ timeout: 8000 });
    check("Mất mạng → báo lỗi + nút Thử lại", await page.getByRole("button", { name: "Thử lại" }).isVisible());
    await context.setOffline(false);
    await page.getByRole("button", { name: "Thử lại" }).click();
    await page.getByText("Diễn giải").first().waitFor({ timeout: 20000 });
    check("Có mạng lại → Thử lại thành công", true);

    // Bôi đen 1 ký tự → không hiện nút
    await page.evaluate(() => {
      const root = document.querySelector("[data-reader-root]");
      const p = root.querySelectorAll("article p")[2];
      const range = document.createRange();
      range.setStart(p.firstChild, 0);
      range.setEnd(p.firstChild, 1);
      const sel = window.getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      root.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    });
    await page.waitForTimeout(400);
    check("Bôi đen < 2 ký tự → không hiện nút", (await page.locator("div.absolute.z-30").count()) === 0);

    // Phản hồi chậm
    await page.evaluate(() => localStorage.setItem("natsuki_mock_settings", JSON.stringify({ latency: "slow", failNext: false })));
    const t0 = Date.now();
    await selectText(page, "Specifically, we design an efficient hybrid encoder");
    await page.locator("div.absolute.z-30").getByRole("button", { name: "Giải thích ngữ cảnh" }).click();
    await page.getByText("AI đang đọc ngữ cảnh xung quanh…").waitFor({ timeout: 3000 });
    await page.getByRole("button", { name: "Copy giải thích" }).and(page.locator(":not([disabled])")).waitFor({ timeout: 60000 });
    check("Chế độ mạng chậm vẫn hoàn tất, có trạng thái chờ", true, `${((Date.now() - t0) / 1000).toFixed(1)}s`);
    await page.evaluate(() => localStorage.removeItem("natsuki_mock_settings"));

    // Tải lên PDF thật → trích xuất → đọc → giải thích
    await page.getByRole("button", { name: "Khởi tạo" }).click();
    await page.getByRole("button", { name: "Tải bài báo" }).click();
    const [chooser] = await Promise.all([page.waitForEvent("filechooser"), page.getByText("Kéo thả bài báo vào đây").click()]);
    await chooser.setFiles("Mock_Data/Wu_IP102_A_Large-Scale_Benchmark_Dataset_for_Insect_Pest_Recognition_CVPR_2019_paper.pdf");
    await page.locator("[data-reader-root] article p").nth(3).waitFor({ timeout: 60000 });
    check("Tải PDF lên → trích xuất & mở trong workspace", true);
    await selectText(page, (await page.locator("[data-reader-root] article p").nth(3).textContent()).slice(0, 60));
    await page.locator("div.absolute.z-30").getByRole("button", { name: "Giải thích ngữ cảnh" }).click();
    await page.getByText("Diễn giải").first().waitFor({ timeout: 20000 });
    check("Giải thích hoạt động trên PDF tải lên", true);
    await page.screenshot({ path: `${OUT}edge-upload.png` });
  }
  check(`${width}px: không có lỗi JS`, errors.length === 0, errors.slice(0, 2).join(" | "));
  await context.close();
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} PASS`);
await browser.close();
process.exit(failed ? 1 : 0);
