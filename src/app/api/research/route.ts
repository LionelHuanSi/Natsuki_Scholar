import { analyzeIdea } from "@/server/mockAi/topicAnalyzer";
import { getTopicDTO } from "@/server/catalog";
import { jitter, mockFailure, ndjsonResponse, readMockOptions, sleep } from "@/server/mockRuntime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * POST /api/research — "AI phân tích ý tưởng nghiên cứu" (giả lập).
 * Trả NDJSON theo từng bước giống một agent thật:
 *   {type:"step", id, label} ... {type:"result", topicKey, concepts, confidence, keywordCount, paperCount}
 *   hoặc {type:"no_match", suggestions}
 */
export async function POST(request: Request): Promise<Response> {
  let body: { input?: unknown; lang?: unknown };
  try {
    body = await request.json();
  } catch {
    return Response.json({ code: "BAD_JSON", message: "Yêu cầu không hợp lệ." }, { status: 400 });
  }
  const input = typeof body.input === "string" ? body.input.trim() : "";
  const lang = body.lang === "ja" ? "ja" : "vi";
  if (input.length < 3 || input.length > 800) {
    return Response.json(
      { code: "BAD_INPUT", message: lang === "ja" ? "研究テーマは3〜800文字で入力してください。" : "Mô tả chủ đề cần dài từ 3 đến 800 ký tự." },
      { status: 400 }
    );
  }

  const options = readMockOptions(request);
  if (options.fail) {
    await sleep(jitter(600, options), request.signal).catch(() => undefined);
    return mockFailure();
  }

  const { best } = analyzeIdea(input);
  const steps =
    lang === "ja"
      ? ["研究アイデアの意図を解析しています", "学術用語に正規化しています", "国際データベースで関連分野を探索しています", "関連度を計算し、基盤論文を選定しています"]
      : ["Phân tích ý định nghiên cứu", "Chuẩn hoá sang thuật ngữ học thuật quốc tế", "Tra cứu nhánh nghiên cứu trên cơ sở dữ liệu học thuật", "Chấm điểm liên quan & chọn bài báo nền tảng"];

  return ndjsonResponse(async (send) => {
    for (const [index, label] of steps.entries()) {
      send({ type: "step", id: index, label });
      await sleep(jitter(index === 2 ? 900 : 520, options), request.signal);
      if (index === 0 && best) {
        send({ type: "concepts", concepts: best.concepts.map((c) => (lang === "ja" ? c.ja : c.vi)) });
      }
    }
    if (!best) {
      send({
        type: "no_match",
        message:
          lang === "ja"
            ? "このテーマに十分な論文データが見つかりませんでした。下の例を試すか、キーワードを具体的にしてください。"
            : "Chưa tìm đủ tài liệu cho mô tả này. Hãy thử một trong các gợi ý bên dưới hoặc mô tả cụ thể hơn (đối tượng, bài toán, môi trường).",
        suggestions:
          lang === "ja"
            ? ["コンピュータビジョンによる多種農業害虫の識別", "AIによるリアルタイム物体検出"]
            : ["Nhận diện sâu bệnh nông nghiệp đa loài bằng thị giác máy tính", "Phát hiện đối tượng theo thời gian thực bằng AI"],
      });
      return;
    }
    const topic = await getTopicDTO(best.topicKey);
    send({
      type: "result",
      topicKey: best.topicKey,
      confidence: best.confidence,
      concepts: best.concepts.map((c) => (lang === "ja" ? c.ja : c.vi)),
      keywordCount: topic?.keywords.length ?? 0,
      paperCount: topic?.keywords.reduce((n, kw) => n + kw.papers.length, 0) ?? 0,
    });
  }, request.signal);
}
