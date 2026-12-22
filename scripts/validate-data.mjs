#!/usr/bin/env node
/**
 * Kiểm tra tính toàn vẹn của mock data trước khi demo (task 1 — Logic/Data).
 *   npm run validate:data          → chỉ báo lỗi
 *   npm run validate:data -- --fix → chuẩn hoá kiểu số và tính lại relevanceScore còn thiếu
 *
 * Quy tắc: năm xuất bản là số nguyên 1990–2026, relevanceScore là số nguyên 0–100,
 * mỗi bài báo trên cây phải có analysis.json tương ứng (để mở được trong trình đọc).
 */
import { readFile, writeFile, access } from "node:fs/promises";
import path from "node:path";

const ROOT = process.cwd();
const TOPICS = path.join(ROOT, "Mock_Data", "topics.json");
const PAPER_ROOT = path.join(ROOT, "public", "papers", "demo");
const FIX = process.argv.includes("--fix");
const YEAR_MIN = 1990;
const YEAR_MAX = 2026;

const issues = [];
const report = (where, message) => issues.push(`${where}: ${message}`);

function toInteger(value) {
  if (typeof value === "number") return Number.isFinite(value) ? Math.round(value) : null;
  if (typeof value === "string" && /^-?\d+(\.\d+)?%?$/.test(value.trim())) return Math.round(parseFloat(value));
  return null;
}

function tokenize(text) {
  return (text || "").toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter((w) => w.length > 2);
}

/** Điểm liên quan = mức trùng khớp giữa từ khóa của nhánh và tiêu đề/tóm tắt bài báo, quy về 55–98. */
function computeRelevance(subtopic, paper, abstract) {
  const haystack = `${paper.title} ${paper.title} ${abstract}`.toLowerCase();
  const terms = [subtopic.title, ...(subtopic.keywords || [])].map((t) => t.toLowerCase());
  let hits = 0;
  let weight = 0;
  for (const term of terms) {
    weight += 2;
    if (haystack.includes(term)) hits += 2;
    else {
      const words = tokenize(term);
      const matched = words.filter((w) => haystack.includes(w)).length;
      if (words.length) hits += (matched / words.length) * 1.2;
    }
  }
  const ratio = weight ? hits / weight : 0;
  const recency = Math.max(0, Math.min(1, (paper.year - 2015) / 10));
  return Math.round(Math.min(98, 55 + ratio * 36 + recency * 7));
}

const topics = JSON.parse(await readFile(TOPICS, "utf8"));
let changed = false;

for (const [si, subtopic] of (topics.subtopics || []).entries()) {
  const where = `subtopics[${si}] (${subtopic.id})`;
  if (!subtopic.id || !subtopic.title) report(where, "thiếu id/title");
  if (!Array.isArray(subtopic.keywords) || subtopic.keywords.length < 2) report(where, "cần ít nhất 2 từ khóa tìm kiếm");

  for (const [pi, paper] of (subtopic.papers || []).entries()) {
    const pWhere = `${where}.papers[${pi}] (${paper.storageSlug || paper.id})`;
    const year = toInteger(paper.year);
    if (year === null) report(pWhere, `năm xuất bản không phải số: ${JSON.stringify(paper.year)}`);
    else {
      if (year < YEAR_MIN || year > YEAR_MAX) report(pWhere, `năm ${year} ngoài khoảng ${YEAR_MIN}–${YEAR_MAX}`);
      if (FIX && paper.year !== year) { paper.year = year; changed = true; }
    }

    const analysisPath = path.join(PAPER_ROOT, paper.storageSlug || "", "analysis.json");
    let analysis = null;
    try {
      await access(analysisPath);
      analysis = JSON.parse(await readFile(analysisPath, "utf8"));
      if (!Array.isArray(analysis.paragraphRecords) || analysis.paragraphRecords.length === 0) {
        report(pWhere, "analysis.json không có paragraphRecords");
      }
      // Kiểm tra file PDF gốc local tồn tại (để hiển thị đúng bố cục PDF gốc)
      const localPdfPath = path.join(PAPER_ROOT, paper.storageSlug || "", "paper.pdf");
      try {
        await access(localPdfPath);
      } catch {
        report(pWhere, `thiếu PDF gốc ${path.relative(ROOT, localPdfPath)}`);
      }
      // Kiểm tra mọi đường dẫn ảnh/bảng trong analysis.json đều tồn tại thực tế
      const assets = [...(analysis.figures || []), ...(analysis.tables || [])];
      for (const asset of assets) {
        if (!asset?.path || typeof asset.path !== "string") continue;
        const assetFile = path.join(ROOT, "public", asset.path.replace(/^\/+/, ""));
        try {
          await access(assetFile);
        } catch {
          report(pWhere, `thiếu file asset ${asset.path}`);
        }
      }
    } catch {
      report(pWhere, `không tìm thấy ${path.relative(ROOT, analysisPath)}`);
    }

    const score = toInteger(paper.relevanceScore);
    if (score === null || score < 0 || score > 100) {
      if (FIX) {
        paper.relevanceScore = computeRelevance(subtopic, { ...paper, year: year ?? YEAR_MIN }, analysis?.abstract || "");
        changed = true;
      } else {
        report(pWhere, `relevanceScore không hợp lệ: ${JSON.stringify(paper.relevanceScore)}`);
      }
    } else if (FIX && paper.relevanceScore !== score) {
      paper.relevanceScore = score;
      changed = true;
    }
  }

  const subScore = toInteger(subtopic.relevanceScore);
  if (subScore === null || subScore < 0 || subScore > 100) {
    if (FIX) {
      const papers = subtopic.papers || [];
      subtopic.relevanceScore = papers.length
        ? Math.round(papers.reduce((sum, p) => sum + (p.relevanceScore || 0), 0) / papers.length)
        : 0;
      changed = true;
    } else report(where, `relevanceScore không hợp lệ: ${JSON.stringify(subtopic.relevanceScore)}`);
  }
}

if (FIX && changed) {
  await writeFile(TOPICS, `${JSON.stringify(topics, null, 2)}\n`, "utf8");
  console.log("✔ Đã chuẩn hoá và ghi lại Mock_Data/topics.json");
}

if (issues.length) {
  console.error(`✖ ${issues.length} lỗi dữ liệu:`);
  for (const line of issues) console.error(`  - ${line}`);
  process.exit(1);
}
console.log(`✔ Dữ liệu hợp lệ: ${(topics.subtopics || []).length} nhánh, ${(topics.subtopics || []).reduce((n, s) => n + (s.papers || []).length, 0)} bài báo.`);
