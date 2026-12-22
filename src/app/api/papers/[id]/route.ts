import { loadAnyPaper } from "@/server/catalog";
import { jitter, readMockOptions, sleep } from "@/server/mockRuntime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/papers/:id — trả toàn văn & metadata cho cả 19 bài báo PDF trong MVP. */
export async function GET(request: Request, context: { params: { id: string } }): Promise<Response> {
  const id = decodeURIComponent(context.params.id);
  if (!/^[\w.:-]{3,80}$/.test(id)) return Response.json({ code: "BAD_ID", message: "Mã bài báo không hợp lệ." }, { status: 400 });
  const paper = await loadAnyPaper(id);
  if (!paper) return Response.json({ code: "NOT_FOUND", message: "Không tìm thấy bài báo." }, { status: 404 });
  await sleep(jitter(180, readMockOptions(request))).catch(() => undefined);
  return Response.json(paper, { headers: { "Cache-Control": "no-store" } });
}
