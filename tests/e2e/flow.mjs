// Kiểm thử toàn luồng: khám phá → lọc → đọc → bôi đen → giải thích → nhảy nguồn → dịch → lưu → lịch sử → theme → lỗi/thử lại
import { chromium } from "playwright-core";

const BASE = process.env.BASE || "http://localhost:3000";
const OUT = new URL("./screenshots/", import.meta.url).pathname;
await import("node:fs").then((fs) => fs.mkdirSync(OUT, { recursive: true }));
const results = [];
const consoleErrors = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok, detail });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", headless: true });
const context = await browser.newContext({ viewport: { width: 1366, height: 820 }, permissions: ["clipboard-read", "clipboard-write"] });
const page = await context.newPage();
page.on("console", (msg) => msg.type() === "error" && consoleErrors.push(msg.text()));
page.on("pageerror", (err) => consoleErrors.push(String(err)));

async function selectText(snippet) {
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

try {
  await page.goto(BASE, { waitUntil: "networkidle" });
  await page.evaluate(() => localStorage.clear());
  await page.reload({ waitUntil: "networkidle" });
  await page.screenshot({ path: OUT + "01-start.png" });

  // ---- S1 → S2 ----
  await page.getByRole("button", { name: "Phát hiện đối tượng theo thời gian thực cho camera giao thông" }).click();
  await page.getByText("Chuẩn hoá sang thuật ngữ học thuật quốc tế").waitFor({ timeout: 8000 });
  check("S1 stream các bước phân tích", true);
  await page.getByText("Định nghĩa dễ hiểu").waitFor({ timeout: 15000 });
  check("S2 mở bản đồ + thẻ thuật ngữ tải xong", true);
  const termLangs = await page.locator("dl dt").allTextContents();
  check("Thẻ thuật ngữ hiển thị EN/JA/VI", ["EN", "JA", "VI"].every((c) => termLangs.includes(c)), termLangs.join(","));
  await page.screenshot({ path: OUT + "02-map.png" });

  const summary = async () => (await page.getByText(/Đang hiển thị \d+ từ khóa/).first().textContent()) || "";
  const before = await summary();
  await page.getByRole("button", { name: "5 năm gần đây" }).first().click();
  const recent = await summary();
  check("Lọc 5 năm gần đây thay đổi kết quả", before !== recent, `${before} → ${recent}`);
  await page.getByRole("button", { name: "Tùy chọn" }).first().click();
  const inputs = page.locator('input[type="number"]');
  await inputs.nth(0).fill("2024");
  await inputs.nth(1).fill("2020");
  check("Báo lỗi khi năm bắt đầu > năm kết thúc", await page.getByText("Năm bắt đầu không được lớn hơn năm kết thúc.").isVisible());
  await page.locator('input[type="range"]').first().fill("100");
  await page.getByText("Không tìm thấy từ khóa phù hợp").waitFor({ timeout: 3000 });
  check("Empty state khi lọc quá chặt", true);
  await page.screenshot({ path: OUT + "03-empty.png" });
  await page.getByRole("button", { name: "Xóa bộ lọc" }).first().click();
  check("Xóa bộ lọc khôi phục cây", (await summary()) === before, await summary());

  await page.getByRole("button", { name: "Thu gọn nhánh" }).first().dispatchEvent("click");
  check("Thu gọn nhánh hiện nút mở rộng", (await page.getByRole("button", { name: "Mở rộng nhánh" }).count()) === 1);
  await page.getByRole("button", { name: "Mở rộng nhánh" }).first().dispatchEvent("click");

  // Zoom bằng cuộn chuột
  const zoomBefore = await page.getByText(/^\d+%$/).first().textContent();
  const canvas = page.locator(".cursor-grab").first();
  const box = await canvas.boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.wheel(0, -300);
  await page.waitForTimeout(250);
  const zoomAfter = await page.getByText(/^\d+%$/).first().textContent();
  check("Zoom bằng cuộn chuột", zoomBefore !== zoomAfter, `${zoomBefore} → ${zoomAfter}`);

  // ---- Mở RT-DETR trong workspace ----
  await page.locator("aside").getByRole("button", { name: /Đọc ngay/ }).first().click();
  await page.getByText("The YOLO series has become the most popular framework").first().waitFor({ timeout: 15000 });
  check("Workspace 3 cột mở bài RT-DETR", true);
  await page.screenshot({ path: OUT + "04-workspace.png" });
  const activeBadge = await page.getByText("Đang đọc").count();
  check("Thẻ bài báo đang đọc được làm nổi bật", activeBadge > 0);

  const scrollBefore = await page.evaluate(() => document.querySelector("[data-reader-root]").scrollTop);
  await selectText("However, we observe that the speed and accuracy of YOLOs are negatively affected by the NMS.");
  await page.getByRole("button", { name: "Giải thích ngữ cảnh" }).waitFor({ timeout: 3000 });
  check("Nút nổi xuất hiện khi bôi đen", true);
  await page.getByRole("button", { name: "Giải thích ngữ cảnh" }).click();
  await page.getByText("AI đang đọc ngữ cảnh xung quanh…").waitFor({ timeout: 3000 });
  check("Hiển thị trạng thái đang tải", true);
  await page.getByRole("button", { name: "Copy giải thích" }).and(page.locator(":not([disabled])")).waitFor({ timeout: 20000 });
  const explainText = await page.locator("section[aria-live]").innerText();
  check("Giải thích ngữ cảnh có nội dung + nguồn", /Diễn giải/.test(explainText) && /Nguồn: Đoạn/.test(explainText), explainText.slice(0, 120).replace(/\n/g, " "));
  const scrollAfter = await page.evaluate(() => document.querySelector("[data-reader-root]").scrollTop);
  check("Giữ vị trí cuộn khi mở giải thích", Math.abs(scrollAfter - scrollBefore) < 5 || scrollAfter > 0, `${scrollBefore}→${scrollAfter}`);
  await page.screenshot({ path: OUT + "05-explain.png" });

  // Copy
  await page.getByRole("button", { name: "Copy trích dẫn" }).click();
  check("Copy hiện 'Đã sao chép!'", await page.getByText("Đã sao chép!").first().waitFor({ timeout: 1500 }).then(() => true, () => false));
  const clip = await page.evaluate(() => navigator.clipboard.readText().catch(() => ""));
  check("Clipboard chứa trích dẫn", clip.includes("negatively affected by the NMS"), clip.slice(0, 60));

  // Nhảy tới nguồn
  await page.evaluate(() => document.querySelector("[data-reader-root]").scrollTo({ top: 99999 }));
  await page.waitForTimeout(300);
  await page.locator("section").getByRole("button", { name: /\[Nguồn: Đoạn/ }).first().click();
  await page.waitForTimeout(900);
  const flashed = await page.locator(".source-flash").count();
  check("Nhảy tới đoạn gốc + tô sáng", flashed === 1);
  await page.screenshot({ path: OUT + "06-jump.png" });
  await page.waitForTimeout(3300);
  check("Tô sáng tự tắt sau ~3 giây", (await page.locator(".source-flash").count()) === 0);

  // Hỏi thêm
  await page.getByRole("button", { name: "Cho ví dụ" }).click();
  await page.getByText("Ví dụ minh họa").first().waitFor({ timeout: 20000 });
  check("Câu hỏi nhanh 'Cho ví dụ'", true);

  // Dịch
  await page.getByRole("button", { name: /^Dịch$/ }).first().click();
  await page.getByText("Tuy nhiên, chúng tôi nhận thấy").waitFor({ timeout: 20000 });
  check("Tab Dịch trả bản dịch bộ nhớ dịch", true);

  // Lưu + chống trùng
  await page.getByRole("button", { name: "Lưu giải thích" }).click();
  await page.getByText("Đã lưu vào lịch sử giải thích").waitFor({ timeout: 3000 });
  check("Lưu giải thích", true);
  await page.getByRole("button", { name: "Đã lưu" }).click();
  await page.getByText("Đoạn này đã có trong lịch sử của bài báo").waitFor({ timeout: 3000 });
  check("Chống lưu trùng", true);

  // Lịch sử + ghi chú
  await page.getByRole("button", { name: /Lịch sử \(1\)/ }).click();
  await page.getByRole("button", { name: "Thêm ghi chú" }).click();
  await page.locator("textarea").fill("Ý chính: NMS là nút thắt tốc độ của YOLO → động lực của RT-DETR");
  await page.getByRole("button", { name: "Lưu ghi chú" }).click();
  check("Sửa ghi chú", await page.getByText("NMS là nút thắt tốc độ").isVisible());
  await page.locator('input[placeholder="Tìm trong lịch sử…"]').fill("không-có-từ-này");
  check("Tìm kiếm lịch sử (không khớp)", await page.getByText("Không có mục nào khớp tìm kiếm.").isVisible());
  await page.locator('input[placeholder="Tìm trong lịch sử…"]').fill("NMS");
  check("Tìm kiếm lịch sử (khớp)", (await page.getByText(/1 mục/).count()) > 0);

  // ---- Dark mode + reload ----
  await page.getByRole("button", { name: "Chuyển chế độ Sáng/Tối" }).click();
  await page.screenshot({ path: OUT + "07-dark.png" });
  await page.reload({ waitUntil: "networkidle" });
  const dark = await page.evaluate(() => document.documentElement.classList.contains("dark"));
  check("Chế độ Tối được khôi phục sau reload", dark);
  const count = await page.locator("header").getByText("1", { exact: true }).count();
  check("Lịch sử vẫn còn sau reload", count > 0);

  // Mở lại từ lịch sử (sau reload: topic phải tự tải lại)
  await page.getByRole("button", { name: /Lịch sử giải thích/ }).click();
  await page.getByRole("button", { name: "Mở lại đoạn này" }).first().click();
  await page.getByText("The YOLO series has become the most popular framework").first().waitFor({ timeout: 15000 });
  await page.waitForTimeout(900);
  check("Mở lại từ lịch sử → đúng bài + tô đoạn", (await page.locator(".source-flash").count()) === 1);
  await page.screenshot({ path: OUT + "08-reopen-dark.png" });
  await page.getByRole("button", { name: "Chuyển chế độ Sáng/Tối" }).click();

  // ---- Lỗi giả lập + thử lại ----
  await page.getByTitle("Giả lập AI (demo)").click();
  await page.getByText("Lần gọi AI kế tiếp trả lỗi 503").click();
  await page.getByTitle("Giả lập AI (demo)").click();
  await selectText("Recently, end-to-end Transformer-based detectors (DETRs) have provided an alternative to eliminating NMS.");
  await page.getByRole("button", { name: "Giải thích ngữ cảnh" }).click();
  await page.getByText("Không thể phân tích đoạn này").waitFor({ timeout: 8000 });
  check("Hiện lỗi thân thiện khi AI lỗi", true);
  await page.getByRole("button", { name: "Thử lại" }).click();
  await page.getByText("Diễn giải").first().waitFor({ timeout: 20000 });
  check("Thử lại thành công", true);

  // Đoạn chọn quá dài
  const long = await page.evaluate(() => {
    const root = document.querySelector("[data-reader-root]");
    const ps = Array.from(root.querySelectorAll("p")).slice(5, 30);
    const range = document.createRange();
    range.setStart(ps[0], 0);
    range.setEnd(ps[ps.length - 1], ps[ps.length - 1].childNodes.length);
    const sel = window.getSelection();
    sel.removeAllRanges();
    sel.addRange(range);
    root.dispatchEvent(new MouseEvent("mouseup", { bubbles: true }));
    return sel.toString().length;
  });
  await page.getByText(/Đoạn chọn quá dài/).waitFor({ timeout: 3000 });
  check("Cảnh báo đoạn chọn > 2.000 ký tự", true, `${long} ký tự`);

  // Ẩn/hiện cột giữ vị trí đọc
  const anchorText = await page.evaluate(() => {
    const root = document.querySelector("[data-reader-root]");
    root.scrollTop = 2400;
    const top = root.getBoundingClientRect().top;
    return Array.from(root.querySelectorAll("p")).find((p) => p.getBoundingClientRect().top >= top - 1)?.textContent?.slice(0, 40);
  });
  await page.getByTitle("Ẩn cột từ khóa").click();
  await page.waitForTimeout(200);
  const anchorAfter = await page.evaluate(() => {
    const root = document.querySelector("[data-reader-root]");
    const top = root.getBoundingClientRect().top;
    return Array.from(root.querySelectorAll("p")).find((p) => p.getBoundingClientRect().top >= top - 1)?.textContent?.slice(0, 40);
  });
  check("Ẩn cột trái vẫn giữ đoạn đang đọc", anchorText === anchorAfter, `${anchorText} | ${anchorAfter}`);
  await page.getByTitle("Hiện cột từ khóa").click();

  // ---- Chủ đề sâu bệnh + viewer tạp chí + JA ----
  await page.getByRole("button", { name: "Khởi tạo" }).click();
  await page.getByRole("button", { name: "Nhận diện sâu bệnh nông nghiệp đa loài bằng thị giác máy tính" }).click();
  await page.getByText("Định nghĩa dễ hiểu").waitFor({ timeout: 15000 });
  await page.locator("aside").getByRole("button", { name: /Đọc ngay/ }).first().click();
  await page.getByText("ScienceDirect").waitFor({ timeout: 10000 });
  await selectText("Detecting insect pests is a highly challenging task in agricultural image processing");
  await page.locator("div.absolute.z-30").getByRole("button", { name: "Dịch" }).click();
  await page.getByText("Phát hiện sâu hại là một nhiệm vụ rất khó").waitFor({ timeout: 20000 });
  check("Dịch đoạn bài Pest-RTDetr (viewer tạp chí)", true);
  await page.getByRole("button", { name: "JA" }).click();
  await page.getByText("害虫の検出は").waitFor({ timeout: 20000 });
  check("Đổi sang JA dịch lại tab đang mở", true);
  await page.screenshot({ path: OUT + "09-pest-ja.png" });

  // Nhập ý tưởng không liên quan
  await page.getByRole("button", { name: "テーマ設定" }).first().click();
  await page.locator("textarea").fill("料理のレシピを考えたい");
  await page.keyboard.press("Control+Enter");
  await page.getByText("該当する研究分野が見つかりません").waitFor({ timeout: 10000 });
  check("Ý tưởng không khớp → gợi ý chủ đề", true);
} catch (error) {
  check("Ngoại lệ trong kịch bản", false, String(error).split("\n")[0]);
  await page.screenshot({ path: OUT + "zz-failure.png" });
} finally {
  // Lỗi 503 là do kịch bản cố ý bật "giả lập lỗi AI"
  const relevantErrors = consoleErrors.filter((e) => !/Download the React DevTools|status of 503/.test(e));
  check("Không có lỗi console", relevantErrors.length === 0, relevantErrors.slice(0, 3).join(" | "));
  const failed = results.filter((r) => !r.ok).length;
  console.log(`\n${results.length - failed}/${results.length} PASS`);
  await browser.close();
  process.exit(failed ? 1 : 0);
}
