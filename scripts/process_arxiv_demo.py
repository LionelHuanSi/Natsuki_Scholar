"""Fetch and extract the 16 verified arXiv papers used by the RT object detection demo.

PDFs are downloaded to a temporary directory and deleted after extraction. The script
keeps source URLs and extraction provenance alongside the existing AcademicPaper fields.
It does not invent missing metadata, translations, captions, or image descriptions.
"""

from __future__ import annotations

import hashlib
import json
import argparse
import re
import time
import xml.etree.ElementTree as ET
from datetime import datetime, timezone
from pathlib import Path

import requests
import pymupdf as fitz

ROOT = Path(__file__).resolve().parents[1]
DATA_ROOT = ROOT / "public" / "papers" / "demo"
TEMP_ROOT = ROOT / "scratch" / "arxiv-pdf-cache"
API_URL = "https://export.arxiv.org/api/query"
USER_AGENT = "NatsukiScholar/1.0 (academic paper metadata and PDF processing)"

PAPERS = [
    ("yolov4", "yolo-based", "2004.10934", "YOLOv4: Optimal Speed and Accuracy of Object Detection"),
    ("yolov7", "yolo-based", "2207.02696", "YOLOv7: Trainable Bag-of-Freebies Sets New State-of-the-Art for Real-Time Object Detectors"),
    ("yolov9", "yolo-based", "2402.13616", "YOLOv9: Learning What You Want to Learn Using Programmable Gradient Information"),
    ("yolov10", "yolo-based", "2405.14458", "YOLOv10: Real-Time End-to-End Object Detection"),
    ("detr", "transformer-detection", "2005.12872", "End-to-End Object Detection with Transformers"),
    ("deformable-detr", "transformer-detection", "2010.04159", "Deformable DETR: Deformable Transformers for End-to-End Object Detection"),
    ("dab-detr", "transformer-detection", "2201.12329", "DAB-DETR: Dynamic Anchor Boxes are Better Queries for DETR"),
    ("dino", "transformer-detection", "2203.03605", "DINO: DETR with Improved DeNoising Anchor Boxes for End-to-End Object Detection"),
    ("rt-detr", "real-time-transformer", "2304.08069", "DETRs Beat YOLOs on Real-time Object Detection"),
    ("rt-detrv2", "real-time-transformer", "2407.17140", "RT-DETRv2: Improved Baseline with Bag-of-Freebies for Real-Time Detection Transformer"),
    ("rt-detrv3", "real-time-transformer", "2409.08475", "RT-DETRv3: Real-time End-to-End Object Detection with Hierarchical Dense Positive Supervision"),
    ("d-fine", "real-time-transformer", "2410.13842", "D-FINE: Redefine Regression Task in DETRs as Fine-grained Distribution Refinement"),
    ("fpn", "multi-scale-detection", "1612.03144", "Feature Pyramid Networks for Object Detection"),
    ("snip", "multi-scale-detection", "1711.08189", "An Analysis of Scale Invariance in Object Detection"),
    ("efficientdet", "multi-scale-detection", "1911.09070", "EfficientDet: Scalable and Efficient Object Detection"),
    ("tridentnet", "multi-scale-detection", "1901.01892", "Scale-Aware Trident Networks for Object Detection"),
]

TOPICS = [
    {"id": "yolo-based", "title": "YOLO-based Object Detection", "titleVi": "Phát hiện đối tượng dựa trên YOLO", "titleJa": "YOLOベースの物体検出", "keywords": ["YOLO", "CNN", "real-time detection", "one-stage detector"]},
    {"id": "transformer-detection", "title": "Transformer-based Object Detection", "titleVi": "Phát hiện đối tượng dựa trên Transformer", "titleJa": "Transformerベースの物体検出", "keywords": ["DETR", "Transformer", "attention mechanism", "object queries"]},
    {"id": "real-time-transformer", "title": "Real-Time Detection Transformer", "titleVi": "Transformer phát hiện đối tượng theo thời gian thực", "titleJa": "リアルタイム物体検出Transformer", "keywords": ["RT-DETR", "inference speed", "real-time detection", "efficient encoder"]},
    {"id": "multi-scale-detection", "title": "Multi-scale Object Detection", "titleVi": "Phát hiện đối tượng đa tỷ lệ", "titleJa": "マルチスケール物体検出", "keywords": ["multi-scale detection", "feature pyramid", "small object detection", "feature fusion"]},
]


def clean_text(value: str) -> str:
    value = value.replace("\u00ad", "")
    value = re.sub(r"(?<=\w)-\s*\n\s*(?=\w)", "", value)
    value = re.sub(r"[\t\r ]+", " ", value)
    value = re.sub(r"\s*\n\s*", " ", value)
    return value.strip()


def is_table_fragment(text: str) -> bool:
    """Keep tabular cells out of prose when the PDF exposes them as plain text."""
    value = clean_text(text)
    labels = re.findall(r"\b(?:method|backbone|size|fps|ap(?:50|75|s|m|l)?|map|latency|params|flops|model|top[- ]?1|top[- ]?5)\b", value, re.I)
    if len(labels) >= 5 and not re.search(r"[.!?]", value):
        return True
    values = re.findall(r"(?<![A-Za-z])(?:\d+(?:\.\d+)?%?|--)(?![A-Za-z])", value)
    metric_values = re.findall(r"(?<![A-Za-z])\d+(?:\.\d+)?%", value)
    punctuation_text = re.sub(r"\d+(?:\.\d+)?%?", "", value)
    # Table rows are commonly emitted as one long run with many aligned numeric cells
    # and no sentence punctuation. Preserve prose that merely reports a few numbers.
    return (len(values) >= 7 and len(metric_values) >= 3 or len(values) >= 4 and len(metric_values) >= 4) and not re.search(r"[.!?]", punctuation_text)


def looks_like_heading(text: str) -> bool:
    if len(text) > 100:
        return False
    if re.match(r"^\d+(?:\.\d+)*\.?\s+[A-Z]", text):
        return True
    if re.match(r"^(?:Abstract|Introduction|Related Work|Background|Method(?:s|ology)?|Experiments?|Results?|Discussion|Conclusion|Acknowledg(?:e)?ments|References|Appendix)(?:\s|$)", text, re.I):
        return True
    words = text.split()
    return len(words) <= 8 and len(text) <= 70 and not re.search(r"[.!?;]$", text) and all(w[:1].isupper() or w.lower() in {"of", "for", "and", "in", "on", "with", "to"} for w in words)


def ordered_page_blocks(page: fitz.Page) -> list[tuple[float, str]]:
    """Preserve PyMuPDF's content-stream order, which follows LaTeX column order."""
    page_rect = page.rect
    blocks = []
    for block in page.get_text("blocks"):
        x0, y0, x1, y1, raw, *_ = block
        text = clean_text(raw)
        if not text or y1 < 38 or y0 > page_rect.height - 38 or is_table_fragment(text):
            continue
        if re.fullmatch(r"\d+", text) or len(text) < 2:
            continue
        blocks.append((float(x0), float(y0), float(x1), float(y1), text))
    if not blocks:
        return []

    return [(b[1], b[4]) for b in blocks]


def extract_pdf(pdf_path: Path, slug: str, image_dir: Path) -> tuple[list[dict], list[dict], list[dict], int, int]:
    document = fitz.open(pdf_path)
    raw_units: list[tuple[int, float, str]] = []
    table_text_blocks_skipped = 0
    for page_index, page in enumerate(document):
        for block in page.get_text("blocks"):
            if len(block) > 4 and is_table_fragment(clean_text(block[4])):
                table_text_blocks_skipped += 1
        for y, text in ordered_page_blocks(page):
            raw_units.append((page_index + 1, y, text))

    paragraphs: list[dict] = []
    current_section = "Unsectioned"
    for page_number, _, text in raw_units:
        text = clean_text(text)
        if len(text) < 35 and not looks_like_heading(text):
            continue
        if looks_like_heading(text):
            current_section = text
            paragraphs.append({
                "id": f"arxiv-{slug}-p{len(paragraphs) + 1:04d}",
                "section": current_section,
                "pageNumbers": [page_number],
                "text": text,
                "translations": {"vi": None, "ja": None},
                "explanation": {"vi": None, "ja": None},
                "terms": [],
                "relatedFigures": [],
                "kind": "heading",
            })
            continue
        if paragraphs and paragraphs[-1]["kind"] == "paragraph" and paragraphs[-1]["section"] == current_section:
            previous = paragraphs[-1]
            if page_number == previous["pageNumbers"][-1] + 1 and re.search(r"[a-z,;:]$", previous["text"]) and text[:1].islower():
                previous["text"] = f"{previous['text']} {text}"
                previous["pageNumbers"].append(page_number)
                continue
        paragraphs.append({
            "id": f"arxiv-{slug}-p{len(paragraphs) + 1:04d}",
            "section": current_section,
            "pageNumbers": [page_number],
            "text": text,
            "translations": {"vi": None, "ja": None},
            "explanation": {"vi": None, "ja": None},
            "terms": [],
            "relatedFigures": [],
            "kind": "paragraph",
        })

    figures = []
    tables = []
    image_dir.mkdir(parents=True, exist_ok=True)
    seen = set()
    for page_index, page in enumerate(document):
        for image_index, info in enumerate(page.get_images(full=True), start=1):
            xref = info[0]
            extracted = document.extract_image(xref)
            image_bytes = extracted["image"]
            digest = hashlib.sha1(image_bytes).hexdigest()
            if digest in seen:
                continue
            seen.add(digest)
            pix = fitz.Pixmap(document, xref)
            if pix.width < 120 or pix.height < 90:
                continue
            extension = extracted.get("ext", "png").lower()
            if extension == "jpeg":
                extension = "jpg"
            filename = f"page-{page_index + 1:02d}-image-{image_index:02d}.{extension}"
            out = image_dir / filename
            out.write_bytes(image_bytes)
            figures.append({
                "id": f"{slug}-page-{page_index + 1}-image-{image_index}",
                "number": None,
                "path": f"/papers/demo/{slug}/images/{filename}",
                "caption": {"en": None, "vi": None, "ja": None},
                "analysis": {"vi": None, "ja": None},
                "section": None,
                "pageNumber": page_index + 1,
                "extractionType": "embedded-image",
                "verified": False,
            })

    # Preserve table data visually in its original layout. Numeric cells and column
    # headings are omitted from prose and shown as a rendered crop under the caption.
    table_caption_pattern = re.compile(r"^Table\s*([0-9]+)\s*[.:]\s*(.+)$", re.I | re.S)
    for page_index, page in enumerate(document):
        page_width = page.rect.width
        page_blocks = sorted(page.get_text("blocks"), key=lambda item: (item[1], item[0]))
        table_fragments = [
            block for block in page_blocks
            if len(block) > 4 and is_table_fragment(clean_text(block[4]))
        ]
        for block in page_blocks:
            x0, y0, x1, y1, raw, *_ = block
            caption = clean_text(raw)
            match = table_caption_pattern.match(caption)
            if not match:
                continue
            table_number = int(match.group(1))
            if x1 - x0 > page_width * 0.62:
                crop_x0, crop_x1, column = 34, page_width - 34, "full"
            elif x0 < page_width * 0.5:
                crop_x0, crop_x1, column = 34, page_width * 0.5 - 6, "left"
            else:
                crop_x0, crop_x1, column = page_width * 0.5 + 6, page_width - 34, "right"
            candidates = [
                item for item in table_fragments
                if item[1] >= y1 and item[1] <= y1 + 500
                and item[2] > crop_x0 and item[0] < crop_x1
            ]
            if not candidates:
                continue
            crop_y0 = max(38, y0 - 3)
            crop_y1 = min(page.rect.height - 38, max(item[3] for item in candidates) + 8)
            if crop_y1 - crop_y0 < 55:
                continue
            crop = page.get_pixmap(
                matrix=fitz.Matrix(2.2, 2.2),
                clip=fitz.Rect(crop_x0, crop_y0, crop_x1, crop_y1),
                alpha=False,
            )
            filename = f"table-{table_number:02d}-page-{page_index + 1:02d}.png"
            crop.save(image_dir / filename)
            section = next((p["section"] for p in paragraphs if page_index + 1 in p["pageNumbers"]), None)
            tables.append({
                "id": f"{slug}-table-{table_number}-page-{page_index + 1}",
                "number": table_number,
                "path": f"/papers/demo/{slug}/images/{filename}",
                "caption": {"en": caption, "vi": None, "ja": None},
                "section": section,
                "pageNumber": page_index + 1,
                "extractionType": "rendered-page-crop",
                "verified": False,
            })

    # Vector figures are not represented by embedded raster images. Crop the source PDF
    # page around each actual Figure/Fig caption so vector diagrams are retained too.
    figure_number_pattern = re.compile(r"^(?:Figure|Fig\.?)[\s]*([0-9]+)\s*[.:]\s*(.+)$", re.I | re.S)
    for page_index, page in enumerate(document):
        page_blocks = sorted(page.get_text("blocks"), key=lambda item: (item[1], item[0]))
        previous_caption_bottom: dict[str, float] = {}
        drawings = page.get_drawings()
        image_rects = [rect for info in page.get_images(full=True) for rect in page.get_image_rects(info[0])]
        for block in page_blocks:
            x0, y0, x1, y1, raw, *_ = block
            caption = clean_text(raw)
            match = figure_number_pattern.match(caption)
            if not match:
                continue
            figure_number = int(match.group(1))
            page_width = page.rect.width
            if x1 - x0 > page_width * 0.62:
                crop_x0, crop_x1 = 34, page_width - 34
                column = "full"
            elif x0 < page_width * 0.5:
                crop_x0, crop_x1 = 34, page_width * 0.5 - 6
                column = "left"
            else:
                crop_x0, crop_x1 = page_width * 0.5 + 6, page_width - 34
                column = "right"
            lower_bound = previous_caption_bottom.get(column, max(38, y0 - 420))
            candidates = []
            for drawing in drawings:
                rect = drawing["rect"]
                if rect.y0 < lower_bound or rect.y1 > y0 + 2 or rect.width < 6 or rect.height < 6:
                    continue
                if rect.x1 <= crop_x0 or rect.x0 >= crop_x1:
                    continue
                candidates.append(rect)
            for rect in image_rects:
                if rect.y0 >= lower_bound and rect.y1 <= y0 + 2 and rect.x1 > crop_x0 and rect.x0 < crop_x1:
                    candidates.append(rect)
            if candidates:
                crop_y0 = max(38, min(rect.y0 for rect in candidates) - 12)
                crop_y1 = min(y1 + 3, max(rect.y1 for rect in candidates) + 12)
            else:
                crop_y0 = max(lower_bound, y0 - 235)
                crop_y1 = min(page.rect.height - 38, y1 + 3)
            previous_caption_bottom[column] = y1 + 5
            if crop_y1 - crop_y0 < 70:
                continue
            crop = page.get_pixmap(
                matrix=fitz.Matrix(2.4, 2.4),
                clip=fitz.Rect(crop_x0, crop_y0, crop_x1, crop_y1),
                alpha=False,
            )
            filename = f"figure-{figure_number:02d}-page-{page_index + 1:02d}.png"
            out = image_dir / filename
            crop.save(out)
            section = next((p["section"] for p in paragraphs if page_index + 1 in p["pageNumbers"]), None)
            figures.append({
                "id": f"{slug}-figure-{figure_number}-page-{page_index + 1}",
                "number": figure_number,
                "path": f"/papers/demo/{slug}/images/{filename}",
                "caption": {"en": caption, "vi": None, "ja": None},
                "analysis": {"vi": None, "ja": None},
                "section": section,
                "pageNumber": page_index + 1,
                "extractionType": "rendered-page-crop",
                "verified": False,
            })

    for paragraph in paragraphs:
        referenced = set()
        for match in re.finditer(r"(?:Figure|Fig\.?)\s*(\d+)", paragraph["text"], re.I):
            referenced.add(int(match.group(1)))
        paragraph["relatedFigures"] = [figure["id"] for figure in figures if figure["number"] in referenced]
    page_count = len(document)
    document.close()
    return paragraphs, figures, tables, page_count, table_text_blocks_skipped


def fetch_metadata(session: requests.Session) -> dict[str, dict]:
    ids = ",".join(paper[2] for paper in PAPERS)
    response = session.get(API_URL, params={"id_list": ids, "max_results": 30}, timeout=45)
    response.raise_for_status()
    root = ET.fromstring(response.content)
    ns = {"atom": "http://www.w3.org/2005/Atom"}
    records = {}
    for entry in root.findall("atom:entry", ns):
        arxiv_id = entry.findtext("atom:id", default="", namespaces=ns).rsplit("/", 1)[-1].split("v")[0]
        authors = [node.findtext("atom:name", default="", namespaces=ns) for node in entry.findall("atom:author", ns)]
        links = entry.findall("atom:link", ns)
        records[arxiv_id] = {
            "title": clean_text(entry.findtext("atom:title", default="", namespaces=ns)),
            "abstract": clean_text(entry.findtext("atom:summary", default="", namespaces=ns)),
            "authors": authors,
            "published": entry.findtext("atom:published", default="", namespaces=ns),
            "updated": entry.findtext("atom:updated", default="", namespaces=ns),
            "categories": [n.attrib.get("term", "") for n in entry.findall("atom:category", ns)],
            "paperUrl": next((n.attrib.get("href") for n in links if n.attrib.get("rel") == "alternate"), f"https://arxiv.org/abs/{arxiv_id}"),
            "pdfUrl": next((n.attrib.get("href") for n in links if n.attrib.get("title") == "pdf"), f"https://arxiv.org/pdf/{arxiv_id}"),
            "arxivId": arxiv_id,
        }
    return records


def main() -> None:
    parser = argparse.ArgumentParser()
    parser.add_argument("--force", action="store_true", help="redownload and rebuild all generated paper JSON and images")
    args = parser.parse_args()
    session = requests.Session()
    session.headers.update({"User-Agent": USER_AGENT})
    metadata = fetch_metadata(session)
    missing = [paper[2] for paper in PAPERS if paper[2] not in metadata]
    if missing:
        raise RuntimeError(f"arXiv did not return requested IDs: {', '.join(missing)}")

    topics_index = {"schemaVersion": 1, "topicId": "real-time-object-detection", "title": "Real-Time Object Detection", "titleVi": "Phát hiện đối tượng theo thời gian thực", "titleJa": "リアルタイム物体検出", "subtopics": []}
    for topic in TOPICS:
        topics_index["subtopics"].append({**topic, "papers": []})

    TEMP_ROOT.mkdir(parents=True, exist_ok=True)
    report = []
    for slug, topic_id, arxiv_id, expected_title in PAPERS:
        record = metadata[arxiv_id]
        # The authoritative API title must match the requested paper; title variations in
        # capitalization and punctuation are acceptable, different titles are not.
        normalized_expected = re.sub(r"[^a-z0-9]+", " ", expected_title.lower()).strip()
        normalized_actual = re.sub(r"[^a-z0-9]+", " ", record["title"].lower()).strip()
        if normalized_expected not in normalized_actual and normalized_actual not in normalized_expected:
            raise RuntimeError(f"arXiv title mismatch for {arxiv_id}: {record['title']}")

        paper_dir = DATA_ROOT / slug
        image_dir = paper_dir / "images"
        json_path = paper_dir / "analysis.json"
        pdf_path = TEMP_ROOT / f"{slug}.pdf"
        table_text_blocks_skipped = 0
        if args.force or not json_path.exists():
            if args.force and image_dir.exists():
                for pattern in ("page-*-image-*.*", "figure-*-page-*.*", "table-*-page-*.*"):
                    for old_image in image_dir.glob(pattern):
                        old_image.unlink()
            pdf_response = session.get(record["pdfUrl"], timeout=(20, 120), stream=True)
            pdf_response.raise_for_status()
            content_type = pdf_response.headers.get("content-type", "")
            pdf_path.parent.mkdir(parents=True, exist_ok=True)
            with pdf_path.open("wb") as out:
                for chunk in pdf_response.iter_content(1024 * 256):
                    if chunk:
                        out.write(chunk)
            if pdf_path.stat().st_size > 50 * 1024 * 1024 or pdf_path.read_bytes()[:5] != b"%PDF-":
                pdf_path.unlink(missing_ok=True)
                raise RuntimeError(f"Invalid or oversized PDF for {arxiv_id} (content-type {content_type})")

            paragraphs, figures, tables, pages, table_text_blocks_skipped = extract_pdf(pdf_path, slug, image_dir)
            if not paragraphs:
                raise RuntimeError(f"No text could be extracted from {arxiv_id}")
            paper = {
                "id": f"arxiv-{arxiv_id}",
                "title": record["title"],
                "authors": ", ".join(record["authors"]),
                "year": int(record["published"][:4]),
                "venue": "arXiv preprint",
                "relevance": "",
                "paragraphs": [p["text"] for p in paragraphs],
                "dictionary": {},
                "translations": {},
                "ranking": "arXiv preprint",
                "citations": 0,
                "keyFindings": [],
                "thesisValue": "",
                "relevanceJa": "",
                "keyFindingsJa": [],
                "dictionaryJa": {},
                "translationsJa": {},
                "rankingJa": "arXiv preprint",
                "sourceUrl": record["paperUrl"],
                "pdfUrl": record["pdfUrl"],
                "abstract": record["abstract"],
                "arxivId": arxiv_id,
                "license": None,
                "reuseRightsNote": "License was not supplied by the arXiv metadata endpoint. Verify the paper's license before redistributing extracted text or figures.",
                "paragraphRecords": paragraphs,
                "figures": figures,
                "tables": tables,
                "extraction": {
                    "status": "extracted_unreviewed",
                    "pageCount": pages,
                    "paragraphCount": len([p for p in paragraphs if p["kind"] == "paragraph"]),
                    "figureImageCount": len(figures),
                    "tableCount": len(tables),
                    "tableImageCount": len(tables),
                    "tableTextBlocksSkipped": table_text_blocks_skipped,
                    "tableTextHandling": "numeric table rows and column headers are excluded from prose; table cells are not yet reconstructed",
                    "twoColumnOrderReviewed": False,
                    "figureCaptionsReviewed": False,
                    "extractedAt": datetime.now(timezone.utc).isoformat(),
                },
                "sourceMetadata": record,
            }
            paper_dir.mkdir(parents=True, exist_ok=True)
            json_path.write_text(json.dumps(paper, ensure_ascii=False, indent=2), encoding="utf-8")
            pdf_path.unlink(missing_ok=True)

        paper_json = json.loads(json_path.read_text(encoding="utf-8"))
        card = {key: paper_json[key] for key in ("id", "title", "authors", "year", "venue", "relevance", "ranking", "citations", "keyFindings", "thesisValue", "sourceUrl", "pdfUrl", "arxivId")}
        card["storageSlug"] = slug
        next(t for t in topics_index["subtopics"] if t["id"] == topic_id)["papers"].append(card)
        report.append({"arxivId": arxiv_id, "slug": slug, "pages": paper_json["extraction"]["pageCount"], "paragraphs": paper_json["extraction"]["paragraphCount"], "figures": paper_json["extraction"]["figureImageCount"], "tables": paper_json["extraction"]["tableCount"], "status": paper_json["extraction"]["status"]})
        print(f"{arxiv_id}: {paper_json['extraction']['pageCount']} pages, {paper_json['extraction']['paragraphCount']} text blocks, {paper_json['extraction']['figureImageCount']} figures, {paper_json['extraction']['tableCount']} table crops")
        time.sleep(0.2)

    topics_path = ROOT / "Mock_Data" / "topics.json"
    if topics_path.exists():
        try:
            topics_index["dynamicTopics"] = json.loads(topics_path.read_text(encoding="utf-8")).get("dynamicTopics", {})
        except json.JSONDecodeError:
            topics_index["dynamicTopics"] = {}
    topics_path.write_text(json.dumps(topics_index, ensure_ascii=False, indent=2), encoding="utf-8")
    print(json.dumps({"papers": len(report), "completeTranslations": 0, "report": report}, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
