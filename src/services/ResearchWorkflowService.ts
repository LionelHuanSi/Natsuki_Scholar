import { AcademicPaper } from "../models/AcademicPaper";
import { KeywordNode } from "../models/KeywordNode";
import { SavedExplanation, SavedExplanationDTO } from "../models/SavedExplanation";
import { ResearchTopicData, ResearchTopicRepository } from "../repositories/ResearchTopicRepository";
import { getPaperAbstract } from "../data/paperAbstracts";
import type { ContextMode } from "../lib/prompts";

/** Ngữ cảnh client gửi lên API khi người dùng bôi đen một đoạn trong bài báo. */
export interface ContextualHelpRequest {
  mode: ContextMode;
  selectedText: string;
  paragraph: string;
  paragraphId: string;
  section: string;
  prevParagraph: string;
  nextParagraph: string;
  customPrompt?: string;
}

export type ContextualHelpOutcome =
  | { status: "ok"; text: string; cacheHit: boolean }
  | { status: "no-key"; message: string }
  | { status: "error"; message: string }
  | { status: "aborted" };

const MAX_GLOSSARY_TERMS = 12;
const MAX_GLOSSARY_VALUE_CHARS = 160;

/**
 * Service điều phối toàn bộ 6 bước chức năng MVP theo đúng User Flow
 */
export class ResearchWorkflowService {
  private static readonly STORAGE_KEY = "natsuki_mvp_saved_explanations";
  private readonly repository: ResearchTopicRepository;

  constructor() {
    this.repository = ResearchTopicRepository.getInstance();
  }

  // F1.1: Phân tích chủ đề & Sinh sơ đồ từ khóa học thuật
  public analyzeTopic(input: string, fallbackKey = "pest-vision"): {
    isValid: boolean;
    errorMessage?: string;
    topicData?: ResearchTopicData;
  } {
    const clean = input.trim();
    if (clean.length < 3) {
      return {
        isValid: false,
        errorMessage: "Vui lòng nhập mô tả chủ đề nghiên cứu (tối thiểu 3 ký tự) để hệ thống phân giải từ khóa.",
      };
    }

    const resolvedKey = this.repository.resolveTopicKeyFromInput(clean) || fallbackKey;
    return {
      isValid: true,
      topicData: this.repository.getTopicByKey(resolvedKey),
    };
  }

  public getTopicByKey(key: string): ResearchTopicData {
    return this.repository.getTopicByKey(key);
  }

  public getAllTopics(): ResearchTopicData[] {
    return this.repository.getAllTopics();
  }

  public setTopic(topic: ResearchTopicData): void {
    this.repository.setTopic(topic);
  }

  // Bôi đen và giải thích/dịch thuật theo ngữ cảnh bài báo
  public explainHighlightedText(
    paper: AcademicPaper,
    rawSelection: string,
    customPrompt?: string,
    lang: "vi" | "ja" = "vi"
  ): {
    isValid: boolean;
    errorMessage?: string;
    selectedText?: string;
    explanation?: string;
    translation?: string;
  } {
    const clean = rawSelection.trim();
    if (clean.length < 3) {
      return {
        isValid: false,
        errorMessage: lang === "ja"
          ? "論文本文から1つ以上の語句または文を選択してください。"
          : "Vui lòng bôi đen ít nhất 1 cụm từ trong bài báo để xem giải thích hoặc dịch thuật.",
      };
    }

    return {
      isValid: true,
      selectedText: clean,
      explanation: paper.resolveContextualExplanation(clean, customPrompt, lang),
      translation: paper.resolveContextualTranslation(clean, lang),
    };
  }

  /**
   * Dịch / giải thích bằng LLM thật, có ngữ cảnh bài báo.
   * Trả về từng đoạn text qua onDelta (streaming) và kết quả cuối cùng.
   */
  public async requestContextualHelp(
    paper: AcademicPaper,
    request: ContextualHelpRequest,
    lang: "vi" | "ja",
    onDelta: (chunk: string) => void,
    signal?: AbortSignal
  ): Promise<ContextualHelpOutcome> {
    const payload = {
      mode: request.mode,
      lang,
      selectedText: request.selectedText,
      paragraph: request.paragraph,
      paragraphId: request.paragraphId,
      section: request.section,
      prevParagraph: request.prevParagraph,
      nextParagraph: request.nextParagraph,
      paperTitle: paper.title,
      paperAbstract: getPaperAbstract(paper.id) || paper.relevance,
      glossary: this.pickGlossary(paper, request, lang),
      customPrompt: request.customPrompt,
    };

    let response: Response;
    try {
      response = await fetch("/api/context", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        signal,
      });
    } catch (error) {
      if (signal?.aborted) return { status: "aborted" };
      return { status: "error", message: "Không gửi được yêu cầu tới server. Kiểm tra kết nối mạng." };
    }

    if (!response.ok) {
      let code = "";
      let message = `Server trả về lỗi ${response.status}.`;
      try {
        const body = (await response.json()) as { code?: string; message?: string };
        code = body.code ?? "";
        if (body.message) message = body.message;
      } catch {
        // Giữ message mặc định
      }
      if (signal?.aborted) return { status: "aborted" };
      return code === "NO_KEY" ? { status: "no-key", message } : { status: "error", message };
    }

    const cacheHit = response.headers.get("X-Cache") === "HIT";
    const contentType = response.headers.get("Content-Type") ?? "";

    // Kết quả lấy từ cache server: trả về một lần, không stream
    if (!contentType.includes("ndjson")) {
      const text = (await response.text()).trim();
      if (!text) return { status: "error", message: "AI không trả về nội dung. Vui lòng thử lại." };
      onDelta(text);
      return { status: "ok", text, cacheHit };
    }

    if (!response.body) {
      return { status: "error", message: "Server không trả về nội dung." };
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    let fullText = "";
    let streamError: string | null = null;

    try {
      while (true) {
        const { value, done } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";

        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;

          let event: { type?: string; text?: string; message?: string };
          try {
            event = JSON.parse(trimmed) as { type?: string; text?: string; message?: string };
          } catch {
            continue;
          }

          if (event.type === "delta" && typeof event.text === "string") {
            fullText += event.text;
            onDelta(event.text);
          } else if (event.type === "error") {
            streamError = event.message ?? "AI không trả về nội dung.";
          }
        }
      }
    } catch {
      if (signal?.aborted) return { status: "aborted" };
      if (!fullText) return { status: "error", message: "Kết nối tới AI bị ngắt giữa chừng. Vui lòng thử lại." };
    }

    if (signal?.aborted) return { status: "aborted" };
    if (!fullText.trim()) {
      return { status: "error", message: streamError ?? "AI không trả về nội dung. Vui lòng thử lại." };
    }

    return { status: "ok", text: fullText, cacheHit };
  }

  /** Chọn các thuật ngữ trong đoạn đang đọc để gửi kèm prompt, giúp bản dịch nhất quán. */
  private pickGlossary(
    paper: AcademicPaper,
    request: ContextualHelpRequest,
    lang: "vi" | "ja"
  ): Record<string, string> {
    const source =
      lang === "ja" ? { ...paper.translations, ...paper.translationsJa } : paper.translations;
    const haystack = `${request.selectedText} ${request.paragraph}`.toLowerCase();
    const glossary: Record<string, string> = {};
    let count = 0;

    for (const [term, meaning] of Object.entries(source)) {
      if (count >= MAX_GLOSSARY_TERMS) break;
      const cleanTerm = term.trim();
      const cleanMeaning = (meaning ?? "").trim();
      if (!cleanTerm || !cleanMeaning) continue;
      if (!haystack.includes(cleanTerm.toLowerCase())) continue;

      glossary[cleanTerm] =
        cleanMeaning.length > MAX_GLOSSARY_VALUE_CHARS
          ? `${cleanMeaning.slice(0, MAX_GLOSSARY_VALUE_CHARS).trimEnd()}…`
          : cleanMeaning;
      count += 1;
    }

    return glossary;
  }

  // F2.3: Quản lý lưu trữ phần giải thích ngữ cảnh
  public loadSavedExplanations(): SavedExplanation[] {
    if (typeof window === "undefined") return this.getDefaultSample();
    try {
      const raw = window.localStorage.getItem(ResearchWorkflowService.STORAGE_KEY);
      if (!raw) return this.getDefaultSample();
      const parsed: SavedExplanationDTO[] = JSON.parse(raw);
      return parsed.map((dto) => SavedExplanation.fromDTO(dto));
    } catch {
      return this.getDefaultSample();
    }
  }

  public saveExplanation(
    paper: AcademicPaper,
    keyword: KeywordNode,
    selectedText: string,
    explanation: string,
    currentList: SavedExplanation[],
    lang: "vi" | "ja" = "vi"
  ): SavedExplanation[] {
    const isJa = lang === "ja";
    const newItem = new SavedExplanation(
      `saved-${Date.now()}`,
      paper.id,
      paper.title,
      keyword.labelEn,
      selectedText,
      explanation,
      new Date().toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" }) + " hôm nay",
      isJa ? explanation : paper.resolveContextualExplanation(selectedText, undefined, "ja"),
      new Date().toLocaleTimeString("ja-JP", { hour: "2-digit", minute: "2-digit" }) + " 今日",
      keyword.getLabel("ja")
    );
    const updated = [newItem, ...currentList];
    this.persistList(updated);
    return updated;
  }

  public deleteExplanation(id: string, currentList: SavedExplanation[]): SavedExplanation[] {
    const updated = currentList.filter((item) => item.id !== id);
    this.persistList(updated);
    return updated;
  }

  private persistList(list: SavedExplanation[]): void {
    if (typeof window === "undefined") return;
    const dtos = list.map((item) => item.toDTO());
    window.localStorage.setItem(ResearchWorkflowService.STORAGE_KEY, JSON.stringify(dtos));
  }

  private getDefaultSample(): SavedExplanation[] {
    return [
      new SavedExplanation(
        "sample-1",
        "paper-pest-rtdetr-2025",
        "Multi-species insect recognition method based on computer visions: Sustainable agricultural development",
        "Multi-Species Insect Pest Detection (IPD)",
        "long-tail distribution",
        "Phân bố dữ liệu đuôi dài (Long-Tail Distribution): Hiện tượng mất cân bằng mẫu nghiêm trọng trong tập dữ liệu IP102 (102 loài sâu bệnh), trong đó một số ít loài có rất nhiều ảnh mẫu (Head data), còn phần lớn các loài sâu hại quý hiếm lại chỉ có rất ít ảnh (Tail data), khiến mô hình thông thường dễ bị thiên vị và dự đoán sai các loài thiểu số.",
        "Trích dẫn nền tảng",
        "ロングテール分布（Long-Tail Distribution）: IP102データセット（102害虫種）における深刻なサンプル不均衡現象。少数の代表種に大量の画像が存在する一方、希少種・有害種の画像が極めて少なく、従来モデルでは少数クラスの誤判定が頻発する。",
        "基盤文献の引用",
        "多種農業病害虫の実時間高精度検出（IPD）"
      ),
    ];
  }
}
