// Kiểm thử chất lượng API Round 3: 19/19 PDF trả HTTP 200 (0 lỗi 404), 3 đề tài ~10 từ, bản dịch YOLOv10 p.4 & YOLOv7 p.1/p.3
import fs from "node:fs";
import path from "node:path";

const BASE = process.env.BASE || "http://localhost:3005";
const PUBLIC_DIR = path.resolve(process.cwd(), "public");
const FORBIDDEN = [
  "không rõ mục",
  "Đoạn ?",
  "[Ý chính]",
  "AI giả lập",
  "Giả lập AI",
  "AIシミュレーション",
  "nằm ngoài bộ bản dịch",
  "収録済み翻訳データに含まれていません",
];

const results = [];
const check = (name, ok, detail = "") => {
  results.push({ name, ok });
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`);
};

function hasForbidden(text) {
  return FORBIDDEN.filter((s) => text.includes(s));
}

async function readNdjsonContext(body) {
  const res = await fetch(`${BASE}/api/context`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-mock-latency": "fast" },
    body: JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const raw = await res.text();
  let meta = null;
  let text = "";
  for (const line of raw.split("\n")) {
    if (!line.trim()) continue;
    const ev = JSON.parse(line);
    if (ev.type === "meta") meta = ev;
    if (ev.type === "delta") text += ev.text;
  }
  return { meta, text };
}

async function readResearchTopicKey(input, lang) {
  const res = await fetch(`${BASE}/api/research`, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-mock-latency": "fast" },
    body: JSON.stringify({ input, lang }),
  });
  const raw = await res.text();
  for (const line of raw.split("\n")) {
    if (!line.trim()) continue;
    const ev = JSON.parse(line);
    if (ev.type === "result") return ev.topicKey;
  }
  return null;
}

// 1. Kiểm tra TẤT CẢ 3 topic & toàn bộ 19 bài PDF đều trả HTTP 200 từ /api/papers/:id
const allPaperIds = new Set();
for (const { key, minCount } of [
  { key: "pest-vision", minCount: 6 },
  { key: "realtime-od", minCount: 8 },
  { key: "small-object-uav", minCount: 8 },
]) {
  const res = await fetch(`${BASE}/api/topics/${key}`);
  const topic = await res.json();
  const ids = topic.keywords.flatMap((kw) => kw.papers.map((p) => p.id));
  const uniq = new Set(ids);
  ids.forEach((id) => allPaperIds.add(id));
  check(`Topic ${key}: >= ${minCount} bài`, uniq.size >= minCount, `${uniq.size} bài`);
  check(`Topic ${key}: không trùng lặp bài`, ids.length === uniq.size, `${ids.length}/${uniq.size}`);
}

const brokenPapers = [];
for (const id of allPaperIds) {
  const res = await fetch(`${BASE}/api/papers/${encodeURIComponent(id)}`);
  if (!res.ok) {
    brokenPapers.push(`${id}:HTTP_${res.status}`);
    continue;
  }
  const data = await res.json();
  const localPath = data.pdfUrl?.startsWith("/") ? path.join(PUBLIC_DIR, data.pdfUrl) : "";
  if (!localPath || !fs.existsSync(localPath)) brokenPapers.push(`${id}:MISSING_PDF(${data.pdfUrl})`);
  if (!Array.isArray(data.paragraphs) || data.paragraphs.length === 0) brokenPapers.push(`${id}:EMPTY_PARAS`);
}
check(`Toàn bộ ${allPaperIds.size} bài báo trả HTTP 200 & có PDF + nội dung`, brokenPapers.length === 0, brokenPapers.join(", "));

// 2. Kiểm tra định tuyến 3 đề tài gợi ý ngắn (~10 từ, VI & JA)
const prompts = [
  { expect: "pest-vision", lang: "vi", input: "Nhận diện sâu bệnh đa loài ngoài đồng ruộng" },
  { expect: "realtime-od", lang: "vi", input: "So sánh YOLO và RT-DETR bỏ hậu xử lý NMS" },
  { expect: "small-object-uav", lang: "vi", input: "Phát hiện vật thể nhỏ mật độ dày ảnh UAV" },
  { expect: "pest-vision", lang: "ja", input: "圃場における多種病害虫のリアルタイム検出" },
  { expect: "realtime-od", lang: "ja", input: "NMS排除に向けたYOLOとRT-DETRの比較最適化" },
  { expect: "small-object-uav", lang: "ja", input: "UAV画像における微小・密集物体の高精度検出" },
];
for (const p of prompts) {
  const got = await readResearchTopicKey(p.input, p.lang);
  check(`Định tuyến prompt ngắn (${p.lang}) -> ${p.expect}`, got === p.expect, `got=${got}`);
}

// 3. Kiểm tra ĐÚNG đoạn YOLOv10 trang 4 Mục 3.1 mà người dùng vừa chụp ảnh!
const yolov10P4 =
  "In dual label assignments, the one-to-many branch provides much richer supervisory signals than one-to-one branch. Intuitively, if we can harmonize the supervision of the one-to-one head with that of one-to-many head, we can optimize the one-to-one head towards the direction of one-to-many head’s optimization. As a result, the one-to-one head can provide improved quality of samples during inference, leading to better performance.";

for (const lang of ["vi", "ja"]) {
  const r = await readNdjsonContext({
    mode: "translate",
    lang,
    paperId: "arxiv-2405.14458",
    paperTitle: "YOLOv10: Real-Time End-to-End Object Detection",
    paperAbstract: "",
    selectedText: yolov10P4,
    paragraph: yolov10P4,
    paragraphId: "yolov10-p4-test",
    paragraphIndex: 4,
    section: "3.1 Consistent Dual Assignments for NMS-free Training",
    prevParagraph: "",
    nextParagraph: "",
  });
  const bad = hasForbidden(r.text);
  check(`YOLOv10 p.4 translate (${lang}): 0 chuỗi rác/xin lỗi`, bad.length === 0, bad.join(", "));
  check(
    `YOLOv10 p.4 translate (${lang}): bản dịch thật (quality=${r.meta?.quality})`,
    r.meta?.quality === "tm" && (lang === "ja" ? /デュアルラベル|一対多/.test(r.text) : /gán nhãn kép|một-cho-nhiều/i.test(r.text)),
    r.text.slice(0, 120).replace(/\n/g, " ")
  );
}

// 4. Kiểm tra YOLOv10 đoạn khác trong Sec 3.2 (tra thẳng qua paragraphRecords[].translations!)
const yolov10P6 =
  "We present an efficient partial self-attention (PSA) module design. Specifically, we evenly partition the features across channels into two parts after the 1×1 convolution. We only feed one part into the NPSA blocks comprised of multi-head self-attention module (MHSA) and feed-forward network (FFN).";
const rPsa = await readNdjsonContext({
  mode: "translate",
  lang: "vi",
  paperId: "arxiv-2405.14458",
  paperTitle: "YOLOv10: Real-Time End-to-End Object Detection",
  paperAbstract: "",
  selectedText: yolov10P6,
  paragraph: yolov10P6,
  paragraphId: "yolov10-psa-test",
  paragraphIndex: 6,
  section: "3.2 Holistic Efficiency-Accuracy Driven Model Design",
  prevParagraph: "",
  nextParagraph: "",
});
check(
  "YOLOv10 p.6 PSA translate (vi) qua paragraphRecords",
  hasForbidden(rPsa.text).length === 0 && /PSA|tự chú ý cục bộ/i.test(rPsa.text),
  rPsa.text.slice(0, 120).replace(/\n/g, " ")
);

// 5. Kiểm tra YOLOv7 p.3 translate (vi & ja)
const yolov7P3 =
  "In most of the literature on designing the efficient architectures, the main considerations are no more than the number of parameters, the amount of computation, and the computational density. Starting from the characteristics of memory access cost, Ma et al. [55] also analyzed the influence of the input/output channel ratio, the number of branches of the architecture, and the element-wise operation on the network inference speed.";
for (const lang of ["vi", "ja"]) {
  const r = await readNdjsonContext({
    mode: "translate",
    lang,
    paperId: "arxiv-2207.02696",
    paperTitle: "YOLOv7",
    paperAbstract: "",
    selectedText: yolov7P3,
    paragraph: yolov7P3,
    paragraphId: "y7-p3",
    paragraphIndex: 3,
    section: "3.1 Extended efficient layer aggregation networks",
    prevParagraph: "",
    nextParagraph: "",
  });
  check(
    `YOLOv7 p.3 translate (${lang}): sạch & chuẩn`,
    hasForbidden(r.text).length === 0 && r.meta?.quality === "tm",
    r.text.slice(0, 100).replace(/\n/g, " ")
  );
}

const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} PASS`);
process.exit(failed ? 1 : 0);
