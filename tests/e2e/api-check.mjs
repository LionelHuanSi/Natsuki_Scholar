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

// 2. Kiểm tra định tuyến 3 đề tài gợi ý tự nhiên (kể cả gõ JA khi UI VI và ngược lại!)
const prompts = [
  { expect: "pest-vision", lang: "vi", input: "Phát hiện sâu bệnh trên cây trồng" },
  { expect: "realtime-od", lang: "vi", input: "Phát hiện vật thể nhanh và chính xác" },
  { expect: "realtime-od", lang: "vi", input: "速くて正確な物体検出" },
  { expect: "small-object-uav", lang: "vi", input: "Nhận diện vật thể nhỏ từ ảnh drone" },
  { expect: "pest-vision", lang: "ja", input: "農作物の病害虫を自動検出したい" },
  { expect: "realtime-od", lang: "ja", input: "速くて正確な物体検出" },
  { expect: "realtime-od", lang: "ja", input: "Phát hiện vật thể nhanh và chính xác" },
  { expect: "small-object-uav", lang: "ja", input: "ドローン画像から小さい物体を見つけたい" },
];
for (const p of prompts) {
  const got = await readResearchTopicKey(p.input, p.lang);
  check(`Định tuyến prompt (${p.lang}): "${p.input}" -> ${p.expect}`, got === p.expect, `got=${got}`);
}

// 2b. Kiểm tra realtime-od chứa đúng bài RT-DETRv3
const odTopic = await (await fetch(`${BASE}/api/topics/realtime-od`)).json();
const hasRtDetrV3 = odTopic.keywords.some((kw) =>
  kw.papers.some((p) => p.id === "arxiv-2409.08475" && p.title.includes("RT-DETRv3"))
);
check("Chủ đề realtime-od chứa đúng RT-DETRv3", hasRtDetrV3);

// 2c. Kiểm tra đoạn 1. Introduction (quanh NMS) của RT-DETRv3 cả giải thích & dịch (VI/JA)
const rtdetrv3Intro =
  "1. Introduction Object detection is an important fundamental problem in computer vision, which mainly focuses on obtaining the *Equal Contribution. †Corresponding Author. Figure 1. Compared to other real-time object detectors. Our method has better performance in the trade-off between speed and accuracy. ∗ represents adding extra data. position and category information of objects in the image. Real-time object detection has higher requirements for algorithm performance, such as inference speed greater than 30 FPS. It has enormous value in practical applications such as autonomous driving, video surveillance, and object tracking. In recent years, real-time object detections have garnered significant attention from both researchers and industry professionals due to its efficient inference speed and superior detection accuracy. Among these, the most popular are single-stage real-time object detectors based on CNNs, such as the YOLO series ( [1, 11–13, 22, 24, 26]). They all adopted a one-to-many label assignment strategy, designed an efficient inference framework, and used non-maximum suppression (NMS) to filter redundant prediction results. Although this strategy introduced additional latency, they achieved a trade-off between accuracy and speed";

const rtdetrv3NmsSnippet =
  "They all adopted a one-to-many label assignment strategy, designed an efficient inference framework, and used non-maximum suppression (NMS) to filter redundant prediction results. Although this strategy introduced additional latency, they achieved a trade-off between accuracy and speed.";

for (const lang of ["vi", "ja"]) {
  const trFull = await readNdjsonContext({
    mode: "translate",
    lang,
    paperId: "arxiv-2409.08475",
    paperTitle: "RT-DETRv3",
    paperAbstract: "",
    selectedText: rtdetrv3Intro,
    paragraph: rtdetrv3Intro,
    paragraphId: "rtdetrv3-intro-full",
    paragraphIndex: 1,
    section: "1. Introduction",
    prevParagraph: "",
    nextParagraph: "",
  });
  check(
    `RT-DETRv3 p.1 Intro full translate (${lang}): sạch & quality=tm`,
    hasForbidden(trFull.text).length === 0 &&
      trFull.meta?.quality === "tm" &&
      (lang === "ja" ? /一対多|NMS|レイテンシ/.test(trFull.text) : /một-cho-nhiều|NMS|độ trễ phụ/i.test(trFull.text)),
    trFull.text.slice(0, 120).replace(/\n/g, " ")
  );

  const exNms = await readNdjsonContext({
    mode: "explain",
    lang,
    paperId: "arxiv-2409.08475",
    paperTitle: "RT-DETRv3",
    paperAbstract: "",
    selectedText: rtdetrv3NmsSnippet,
    paragraph: rtdetrv3Intro,
    paragraphId: "rtdetrv3-nms-ex",
    paragraphIndex: 1,
    section: "1. Introduction",
    prevParagraph: "",
    nextParagraph: "",
  });
  check(
    `RT-DETRv3 p.1 NMS explain (${lang}): giải thích sâu one-to-many, NMS, RT-DETRv3`,
    hasForbidden(exNms.text).length === 0 &&
      /one-to-many|一対多/i.test(exNms.text) &&
      /NMS/.test(exNms.text) &&
      /RT-DETRv3/.test(exNms.text),
    exNms.text.slice(0, 120).replace(/\n/g, " ")
  );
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
