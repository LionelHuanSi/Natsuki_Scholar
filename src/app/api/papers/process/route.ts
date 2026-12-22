import { randomUUID } from "node:crypto";
import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import { extractPdf } from "@/lib/pdfExtraction";

export const runtime = "nodejs";
export const maxDuration = 120;

const ROOT = process.cwd();
const MAX_PDF_BYTES = 25 * 1024 * 1024;
const BASE_WRITABLE_ROOT = process.env.VERCEL ? "/tmp/natsuki-scholar" : ROOT;
const ARXIV_PAPER_ROOT = path.join(ROOT, "public", "papers", "demo");
const UPLOAD_ROOT = path.join(BASE_WRITABLE_ROOT, "Mock_Data", "user-papers");
const TEMP_PDF_ROOT = path.join(BASE_WRITABLE_ROOT, "scratch", "user-uploads");

function buildAcademicPaper(meta: any, extracted: Awaited<ReturnType<typeof extractPdf>>, id: string) {
  return {
    id,
    title: extracted.title || meta.title || "Untitled PDF",
    authors: extracted.authors || meta.authors || "",
    year: Number(meta.year) || 0,
    venue: meta.venue || "",
    relevance: "",
    paragraphs: extracted.paragraphs.map((item) => item.text),
    dictionary: {},
    translations: {},
    ranking: "",
    citations: 0,
    keyFindings: [],
    thesisValue: "",
    relevanceJa: "",
    keyFindingsJa: [],
    dictionaryJa: {},
    translationsJa: {},
    rankingJa: "",
    sourceUrl: meta.sourceUrl || "",
    pdfUrl: meta.pdfUrl || "",
    abstract: meta.abstract || "",
    arxivId: meta.arxivId || null,
    license: null,
    reuseRightsNote: "Verify the source PDF's license before redistributing extracted text or figures.",
    paragraphRecords: extracted.paragraphs.map((item) => ({
      ...item,
      translations: { vi: null, ja: null },
      explanation: { vi: null, ja: null },
      terms: [],
      relatedFigures: [],
    })),
    figures: [],
    tables: extracted.tables,
    extraction: {
      status: "text_extracted_unreviewed",
      pageCount: extracted.pages,
      paragraphCount: extracted.paragraphs.filter((item) => item.kind === "paragraph").length,
      figureImageCount: 0,
      tableImageCount: extracted.tables.length,
      tableCount: extracted.tables.length || null,
      tableTextBlocksSkipped: extracted.tableTextBlocksSkipped,
      twoColumnOrderReviewed: false,
      figureCaptionsReviewed: false,
      extractedAt: new Date().toISOString(),
    },
  };
}

async function resolveArxivFolder(paperId: string) {
  try {
    const index = JSON.parse(await readFile(path.join(ROOT, "Mock_Data", "topics.json"), "utf8"));
    for (const topic of index.subtopics || []) {
      const card = topic.papers?.find((paper: any) => paper.id === paperId);
      if (card?.storageSlug) return path.join(ARXIV_PAPER_ROOT, card.storageSlug);
    }
  } catch { /* try dynamic id folder */ }
  const arxivId = paperId.replace(/^arxiv-/, "");
  return path.join(ARXIV_PAPER_ROOT, `arxiv-${arxivId.replace(/[^a-zA-Z0-9-]/g, "-")}`);
}

async function downloadArxivPdf(arxivId: string) {
  if (!/^\d{4}\.\d{4,5}(?:v\d+)?$/.test(arxivId)) throw new Error("Chỉ hỗ trợ tải PDF arXiv công khai cho paper ID hợp lệ.");
  const response = await fetch(`https://arxiv.org/pdf/${arxivId}`, {
    headers: { "User-Agent": "NatsukiScholar/1.0 (academic PDF processor)" },
    redirect: "error",
    signal: AbortSignal.timeout(90000),
  });
  if (!response.ok) throw new Error(`Không tải được PDF gốc từ arXiv (${response.status}).`);
  const declared = Number(response.headers.get("content-length") || 0);
  if (declared > MAX_PDF_BYTES) throw new Error("PDF vượt quá giới hạn 25 MB.");
  const bytes = new Uint8Array(await response.arrayBuffer());
  if (bytes.length > MAX_PDF_BYTES || new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") {
    throw new Error("Nguồn arXiv không trả về một PDF hợp lệ trong giới hạn 25 MB.");
  }
  return bytes;
}

export async function POST(request: Request) {
  try {
    const contentType = request.headers.get("content-type") || "";
    let bytes: Uint8Array;
    let metadata: any = {};
    let idPrefix = "uploaded";
    let destination: string;

    if (contentType.includes("multipart/form-data")) {
      const form = await request.formData();
      const file = form.get("file");
      if (!(file instanceof File) || !file.name.toLowerCase().endsWith(".pdf") || file.size < 8 || file.size > MAX_PDF_BYTES) {
        return NextResponse.json({ error: "Tải lên PDF hợp lệ, kích thước tối đa 25 MB." }, { status: 400 });
      }
      bytes = new Uint8Array(await file.arrayBuffer());
      idPrefix = `upload-${randomUUID()}`;
      metadata = { title: file.name.replace(/\.pdf$/i, ""), sourceUrl: `/api/papers/uploaded/${idPrefix}`, pdfUrl: `/api/papers/uploaded/${idPrefix}` };
      destination = path.join(UPLOAD_ROOT, idPrefix);
      await mkdir(TEMP_PDF_ROOT, { recursive: true });
      await writeFile(path.join(TEMP_PDF_ROOT, `${idPrefix}.pdf`), bytes);
    } else {
      const body = await request.json();
      const paperId = typeof body.paperId === "string" ? body.paperId : "";
      if (!/^arxiv-\d{4}\.\d{4,5}$/.test(paperId)) return NextResponse.json({ error: "Paper ID arXiv không hợp lệ." }, { status: 400 });
      const folder = await resolveArxivFolder(paperId);
      const jsonPath = path.join(folder, "analysis.json");
      try {
        const existing = JSON.parse(await readFile(jsonPath, "utf8"));
        if (existing.extraction?.status === "text_extracted_unreviewed" || existing.extraction?.status === "extracted_unreviewed") {
          return NextResponse.json(existing);
        }
        metadata = existing;
      } catch { return NextResponse.json({ error: "Không tìm thấy metadata của paper." }, { status: 404 }); }
      const arxivId = paperId.slice("arxiv-".length);
      bytes = await downloadArxivPdf(arxivId);
      idPrefix = paperId;
      destination = folder;
    }

    if (new TextDecoder().decode(bytes.slice(0, 5)) !== "%PDF-") return NextResponse.json({ error: "Tệp không có định dạng PDF hợp lệ." }, { status: 400 });
    const extracted = await extractPdf(bytes, idPrefix);
    if (!extracted.paragraphs.some((item) => item.kind === "paragraph")) {
      return NextResponse.json({ error: "Không trích xuất được văn bản PDF. Có thể tài liệu là bản scan; hãy dùng OCR hoặc chọn PDF có lớp văn bản." }, { status: 422 });
    }
    const paper = buildAcademicPaper(metadata, extracted, idPrefix);
    await mkdir(path.join(destination, "images"), { recursive: true });
    await writeFile(path.join(destination, "analysis.json"), JSON.stringify(paper, null, 2), "utf8");
    return NextResponse.json(paper);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Không xử lý được PDF.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
