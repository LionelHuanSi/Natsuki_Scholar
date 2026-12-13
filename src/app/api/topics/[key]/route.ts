import { getTopicDTO } from "@/server/catalog";
import { jitter, readMockOptions, sleep } from "@/server/mockRuntime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET /api/topics/:key — cây từ khóa + thẻ bài báo (không kèm toàn văn). */
export async function GET(request: Request, context: { params: { key: string } }): Promise<Response> {
  const topic = await getTopicDTO(context.params.key);
  if (!topic) return Response.json({ code: "NOT_FOUND", message: "Không tìm thấy chủ đề." }, { status: 404 });
  await sleep(jitter(180, readMockOptions(request))).catch(() => undefined);
  return Response.json(topic, { headers: { "Cache-Control": "no-store" } });
}
