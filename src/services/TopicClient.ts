import { AcademicPaper } from "@/models/AcademicPaper";
import { KeywordNode } from "@/models/KeywordNode";
import { ResearchTopicData, ResearchTopicRepository } from "@/repositories/ResearchTopicRepository";
import type { PaperCardDTO, TopicDTO } from "@/lib/dataSchema";
import { consumeMockHeaders, readMockSettings } from "@/lib/mockSettings";

/**
 * Lớp truy cập dữ liệu phía client: chủ đề sâu bệnh có sẵn trong bundle,
 * chủ đề khác tải qua API (thẻ bài báo trước, toàn văn khi mở đọc).
 */

const repository = ResearchTopicRepository.getInstance();
const paperCache = new Map<string, AcademicPaper>();

function latencyHeader(): Record<string, string> {
  return { "x-mock-latency": readMockSettings().latency };
}

export function cardToPaper(card: PaperCardDTO): AcademicPaper {
  return new AcademicPaper(
    card.id,
    card.title,
    card.authors,
    card.year,
    card.venue,
    card.summaryVi || "",
    [],
    {},
    {},
    card.ranking || "arXiv preprint",
    card.citations,
    card.keyFindings || [],
    "",
    card.summaryJa || "",
    card.keyFindingsJa || [],
    {},
    {},
    card.ranking || "",
    card.sourceUrl,
    card.pdfUrl,
    card.abstract
  );
}

export function hydrateTopic(dto: TopicDTO): ResearchTopicData {
  const keywords = dto.keywords.map((kw) => {
    const node = new KeywordNode(
      kw.id,
      kw.labelEn,
      kw.labelVi,
      kw.level,
      kw.explanation,
      "",
      kw.papers.map(cardToPaper),
      kw.selectionReason,
      kw.academicContext,
      kw.searchQuery,
      kw.labelJa,
      kw.explanationJa,
      kw.selectionReasonJa,
      kw.academicContextJa,
      kw.levelJa
    );
    node.relevanceScore = kw.relevanceScore;
    node.paperRelevance = Object.fromEntries(kw.papers.map((paper) => [paper.id, paper.relevanceScore]));
    return node;
  });
  return { key: dto.key, title: dto.title, titleJa: dto.titleJa, subDomain: dto.subDomain, subDomainJa: dto.subDomainJa, keywords };
}

const loadedApiTopics = new Set<string>();

export async function loadTopic(key: string, signal?: AbortSignal): Promise<ResearchTopicData> {
  if (loadedApiTopics.has(key) && repository.hasTopic(key)) return repository.getTopicByKey(key);
  const response = await fetch(`/api/topics/${encodeURIComponent(key)}`, { signal, headers: latencyHeader() });
  if (!response.ok) {
    if (repository.hasTopic(key)) return repository.getTopicByKey(key);
    throw new Error(`Không tải được chủ đề (${response.status}).`);
  }
  const topic = hydrateTopic((await response.json()) as TopicDTO);
  repository.setTopic(topic);
  loadedApiTopics.add(key);
  return topic;
}

export function hasFullText(paper: AcademicPaper): boolean {
  return paper.paragraphs.length > 0 || paper.paragraphRecords.length > 0;
}

/** Trả về bài báo kèm toàn văn (tải từ API nếu cần). */
export async function loadFullPaper(card: AcademicPaper, signal?: AbortSignal): Promise<AcademicPaper> {
  if (hasFullText(card)) return card;
  const cached = paperCache.get(card.id);
  if (cached) return cached;
  const response = await fetch(`/api/papers/${encodeURIComponent(card.id)}`, { signal, headers: latencyHeader() });
  if (!response.ok) throw new Error(`Không tải được toàn văn bài báo (${response.status}).`);
  const paper = buildFullPaper((await response.json()) as Record<string, any>, card);
  paperCache.set(card.id, paper);
  return paper;
}

/** Dựng AcademicPaper đầy đủ từ JSON toàn văn (API /api/papers/:id hoặc PDF người dùng tải lên). */
export function buildFullPaper(data: Record<string, any>, card?: AcademicPaper): AcademicPaper {
  const paper = new AcademicPaper(
    card?.id || String(data.id),
    data.title || card?.title || "Untitled",
    data.authors || card?.authors || "",
    Number(data.year) || card?.year || new Date().getFullYear(),
    data.venue || card?.venue || "",
    data.relevance || card?.relevance || "",
    Array.isArray(data.paragraphs) ? data.paragraphs : [],
    data.dictionary || {},
    data.translations || {},
    card?.ranking || data.ranking || "",
    card?.citations || 0,
    [],
    "",
    data.relevanceJa || card?.relevanceJa || "",
    [],
    {},
    {},
    card?.rankingJa || "",
    data.sourceUrl || card?.sourceUrl || "",
    data.pdfUrl || card?.pdfUrl || "",
    data.abstract || card?.abstract || "",
    data.paragraphRecords || [],
    data.figures || [],
    data.tables || []
  );
  paperCache.set(paper.id, paper);
  return paper;
}

export function findPaperAnywhere(paperId: string): AcademicPaper | undefined {
  return paperCache.get(paperId) || repository.findPaper(paperId);
}

export interface ResearchStreamHandlers {
  onStep: (label: string, index: number) => void;
  onConcepts: (concepts: string[]) => void;
}

export type ResearchOutcome =
  | { status: "ok"; topicKey: string; confidence: number; concepts: string[] }
  | { status: "no_match"; message: string; suggestions: string[] }
  | { status: "error"; message: string };

/** Gọi "AI phân tích ý tưởng" và đọc stream các bước suy luận. */
export async function analyzeResearchIdea(
  input: string,
  lang: "vi" | "ja",
  handlers: ResearchStreamHandlers,
  signal?: AbortSignal
): Promise<ResearchOutcome> {
  let response: Response;
  try {
    response = await fetch("/api/research", {
      method: "POST",
      headers: { "Content-Type": "application/json", ...consumeMockHeaders() },
      body: JSON.stringify({ input, lang }),
      signal,
    });
  } catch {
    return { status: "error", message: lang === "ja" ? "サーバーに接続できません。ネットワークを確認してください。" : "Không kết nối được tới máy chủ. Kiểm tra mạng." };
  }
  if (!response.ok || !response.body) {
    const body = (await response.json().catch(() => ({}))) as { message?: string };
    return { status: "error", message: body.message || `HTTP ${response.status}` };
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let outcome: ResearchOutcome = { status: "error", message: "Kết nối bị ngắt giữa chừng." };
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) {
      if (!line.trim()) continue;
      const event = JSON.parse(line) as Record<string, any>;
      if (event.type === "step") handlers.onStep(event.label, event.id);
      else if (event.type === "concepts") handlers.onConcepts(event.concepts);
      else if (event.type === "result") outcome = { status: "ok", topicKey: event.topicKey, confidence: event.confidence, concepts: event.concepts };
      else if (event.type === "no_match") outcome = { status: "no_match", message: event.message, suggestions: event.suggestions };
      else if (event.type === "error") outcome = { status: "error", message: event.message };
    }
  }
  return outcome;
}
