import { KEYWORD_INSIGHTS } from "@/data/keywordInsights";
import { findGlossaryTerms, getGlossaryEntry } from "@/data/glossary";
import { TERM_MAX_CHARS } from "@/lib/dataSchema";
import { jitter, mockFailure, readMockOptions, sleep } from "@/server/mockRuntime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/term — giải thích thuật ngữ cho người mới bắt đầu (课题①・用語解説).
 * Body: { keywordId?: string, term: string, lang: "vi"|"ja", level?: "beginner" }
 * Trả về: { termEn, termVi, termJa, definition, example, related: [{en, local, def}] }
 */
export async function POST(request: Request): Promise<Response> {
  let body: Record<string, unknown>;
  try {
    body = await request.json();
  } catch {
    return Response.json({ code: "BAD_JSON", message: "Yêu cầu không hợp lệ." }, { status: 400 });
  }
  const lang = body.lang === "ja" ? "ja" : "vi";
  const term = typeof body.term === "string" ? body.term.trim() : "";
  const keywordId = typeof body.keywordId === "string" ? body.keywordId : "";
  if (!term || term.length > TERM_MAX_CHARS) {
    return Response.json(
      { code: "BAD_INPUT", message: lang === "ja" ? `用語は1〜${TERM_MAX_CHARS}文字で指定してください。` : `Tên thuật ngữ cần dài 1–${TERM_MAX_CHARS} ký tự.` },
      { status: 400 }
    );
  }

  const options = readMockOptions(request);
  try {
    // Mô phỏng thời gian LLM sinh câu trả lời (~0.7–1.3 s)
    await sleep(jitter(950, options), request.signal);
  } catch {
    return new Response(null, { status: 499 });
  }
  if (options.fail) return mockFailure();

  const insight = KEYWORD_INSIGHTS[keywordId];
  if (insight) {
    return Response.json({
      termEn: insight.termEn,
      termVi: insight.termVi,
      termJa: insight.termJa,
      definition: lang === "ja" ? insight.defJa : insight.defVi,
      example: lang === "ja" ? insight.exampleJa : insight.exampleVi,
      related: insight.related
        .map((key) => getGlossaryEntry(key))
        .filter(Boolean)
        .map((entry) => ({ en: entry!.en, local: lang === "ja" ? entry!.ja : entry!.vi, def: lang === "ja" ? entry!.defJa : entry!.defVi })),
      level: "beginner",
    });
  }

  const entry = findGlossaryTerms(term, 1)[0];
  if (!entry) {
    return Response.json(
      { code: "UNKNOWN_TERM", message: lang === "ja" ? "この用語の解説はまだ準備されていません。" : "Thuật ngữ này chưa có trong dữ liệu giải thích." },
      { status: 404 }
    );
  }
  return Response.json({
    termEn: entry.en,
    termVi: entry.vi,
    termJa: entry.ja,
    definition: lang === "ja" ? entry.defJa : entry.defVi,
    example: lang === "ja" ? entry.exampleJa : entry.exampleVi,
    related: [],
    level: "beginner",
  });
}
