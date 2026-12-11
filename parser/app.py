import csv
import io
import os
import re
from typing import Any, Dict, List, Optional, Tuple

import docx
import fitz  # PyMuPDF
import pdfplumber
from fastapi import FastAPI, File, HTTPException, UploadFile

app = FastAPI(title="ViralLens Document Parser", version="1.0.0")


def clean_cell(value: Optional[str]) -> str:
    if value is None:
        return ""
    text = re.sub(r"\s+", " ", str(value)).strip()
    return text.replace("|", "\\|")


def rows_to_markdown_table(rows: List[List[Optional[str]]]) -> str:
    cleaned_rows: List[List[str]] = []
    for row in rows:
        cleaned = [clean_cell(cell) for cell in row]
        if any(cell != "" for cell in cleaned):
            cleaned_rows.append(cleaned)

    if not cleaned_rows:
        return ""

    col_count = max(len(r) for r in cleaned_rows)
    if col_count == 0:
        return ""

    normalized = [r + [""] * (col_count - len(r)) for r in cleaned_rows]
    header = normalized[0]
    separator = ["---"] * col_count
    lines = [
        "| " + " | ".join(header) + " |",
        "| " + " | ".join(separator) + " |",
    ]
    for row in normalized[1:]:
        lines.append("| " + " | ".join(row) + " |")
    return "\n".join(lines)


def point_in_any_bbox(
    x: float, y: float, bboxes: List[Tuple[float, float, float, float]], margin: float = 2.0
) -> bool:
    for x0, y0, x1, y1 in bboxes:
        if (x0 - margin) <= x <= (x1 + margin) and (y0 - margin) <= y <= (y1 + margin):
            return True
    return False


def rects_overlap(
    a: Tuple[float, float, float, float],
    b: Tuple[float, float, float, float],
    margin: float = 1.5,
) -> bool:
    ax0, ay0, ax1, ay1 = a
    bx0, by0, bx1, by1 = b
    return not (
        ax1 < bx0 - margin
        or ax0 > bx1 + margin
        or ay1 < by0 - margin
        or ay0 > by1 + margin
    )


def extract_pdf_blocks(raw_bytes: bytes) -> Dict[str, Any]:
    blocks: List[Dict[str, Any]] = []
    page_count = 0

    with pdfplumber.open(io.BytesIO(raw_bytes)) as pdf_plum, fitz.open(
        stream=raw_bytes, filetype="pdf"
    ) as pdf_fitz:
        page_count = len(pdf_plum.pages)
        for idx, page in enumerate(pdf_plum.pages):
            page_number = idx + 1
            page_items: List[Tuple[float, str, str]] = []
            table_bboxes: List[Tuple[float, float, float, float]] = []

            # 1) Detect tables via pdfplumber (lines strategy first, fallback to text strategy if none found)
            found_tables = page.find_tables(
                table_settings={
                    "vertical_strategy": "lines",
                    "horizontal_strategy": "lines",
                    "intersection_tolerance": 5,
                }
            )
            if not found_tables:
                found_tables = page.find_tables(
                    table_settings={
                        "vertical_strategy": "text",
                        "horizontal_strategy": "text",
                        "min_words_vertical": 3,
                        "min_words_horizontal": 2,
                    }
                )

            for table in found_tables:
                rows = table.extract()
                if not rows or len(rows) < 2:
                    continue
                md = rows_to_markdown_table(rows)
                if md:
                    bbox = tuple(table.bbox)
                    table_bboxes.append(bbox)  # type: ignore[arg-type]
                    page_items.append((bbox[1], "table", md))

            # 2) Extract non-table text blocks using PyMuPDF for accurate reading order
            fitz_page = pdf_fitz[idx]
            raw_blocks = fitz_page.get_text("blocks")
            for b in raw_blocks:
                # b = (x0, y0, x1, y1, text, block_no, block_type)
                if len(b) < 7 or b[6] != 0:
                    continue
                bx0, by0, bx1, by1, text = b[0], b[1], b[2], b[3], b[4]
                cleaned_text = text.strip()
                if not cleaned_text:
                    continue

                # Skip text blocks whose center or significant area lies inside an extracted table
                cx = (bx0 + bx1) / 2.0
                cy = (by0 + by1) / 2.0
                if point_in_any_bbox(cx, cy, table_bboxes) or any(
                    rects_overlap((bx0, by0, bx1, by1), tb) for tb in table_bboxes
                ):
                    # Verify whether lines outside table exist; if completely covered, skip
                    # Wait: if a large text block only partially touches a table edge, keep non-overlapping lines
                    words = fitz_page.get_text("words")
                    kept_lines: Dict[int, List[Tuple[float, str]]] = {}
                    for w in words:
                        wx0, wy0, wx1, wy1, word_text, block_no, line_no, _ = w
                        if block_no != b[5]:
                            continue
                        wcx = (wx0 + wx1) / 2.0
                        wcy = (wy0 + wy1) / 2.0
                        if not point_in_any_bbox(wcx, wcy, table_bboxes):
                            kept_lines.setdefault(line_no, []).append((wx0, word_text))
                    rebuilt = "\n".join(
                        " ".join(word for _, word in sorted(line_words, key=lambda x: x[0]))
                        for _, line_words in sorted(kept_lines.items())
                    ).strip()
                    if rebuilt:
                        page_items.append((by0, "text", rebuilt))
                    continue

                page_items.append((by0, "text", cleaned_text))

            page_items.sort(key=lambda item: item[0])

            # Merge consecutive text items on the same page
            for _, item_type, content in page_items:
                if (
                    item_type == "text"
                    and blocks
                    and blocks[-1]["pageNumber"] == page_number
                    and blocks[-1]["type"] == "text"
                ):
                    blocks[-1]["content"] += "\n\n" + content
                else:
                    blocks.append(
                        {
                            "pageNumber": page_number,
                            "type": item_type,
                            "content": content,
                        }
                    )

    return {"pageCount": page_count, "blocks": blocks}


def extract_docx_blocks(raw_bytes: bytes) -> Dict[str, Any]:
    document = docx.Document(io.BytesIO(raw_bytes))
    blocks: List[Dict[str, Any]] = []

    # Iterate body elements in exact reading order (paragraphs and tables)
    for child in document.element.body.iterchildren():
        tag = child.tag.split("}")[-1]
        if tag == "p":
            para = docx.text.paragraph.Paragraph(child, document)
            text = para.text.strip()
            if not text:
                continue
            style_name = (para.style.name or "").lower() if para.style else ""
            if "heading" in style_name:
                level = 1
                match = re.search(r"(\d+)", style_name)
                if match:
                    level = min(int(match.group(1)), 4)
                text = ("#" * level) + " " + text

            if blocks and blocks[-1]["type"] == "text":
                blocks[-1]["content"] += "\n\n" + text
            else:
                blocks.append({"pageNumber": 1, "type": "text", "content": text})
        elif tag == "tbl":
            tbl = docx.table.Table(child, document)
            rows = [[cell.text for cell in row.cells] for row in tbl.rows]
            md = rows_to_markdown_table(rows)
            if md:
                blocks.append({"pageNumber": 1, "type": "table", "content": md})

    return {"pageCount": 1, "blocks": blocks}


def extract_csv_blocks(raw_bytes: bytes, delimiter: str = ",") -> Dict[str, Any]:
    text = raw_bytes.decode("utf-8", errors="replace")
    reader = csv.reader(io.StringIO(text), delimiter=delimiter)
    rows = [row for row in reader]
    md = rows_to_markdown_table(rows)
    blocks = [{"pageNumber": 1, "type": "table", "content": md}] if md else []
    return {"pageCount": 1, "blocks": blocks}


@app.get("/health")
def health() -> Dict[str, str]:
    return {"status": "ok"}


@app.post("/parse")
async def parse_document(file: UploadFile = File(...)) -> Dict[str, Any]:
    raw_bytes = await file.read()
    filename = (file.filename or "").lower()
    ext = os.path.splitext(filename)[1]

    try:
        if ext == ".pdf":
            return extract_pdf_blocks(raw_bytes)
        if ext == ".docx":
            return extract_docx_blocks(raw_bytes)
        if ext == ".csv":
            return extract_csv_blocks(raw_bytes, delimiter=",")
        if ext == ".tsv":
            return extract_csv_blocks(raw_bytes, delimiter="\t")
        if ext in (".txt", ".md", ".markdown", ".json"):
            text = raw_bytes.decode("utf-8", errors="replace").strip()
            blocks = [{"pageNumber": 1, "type": "text", "content": text}] if text else []
            return {"pageCount": 1, "blocks": blocks}
    except Exception as exc:
        raise HTTPException(status_code=422, detail=f"Failed to parse document: {exc}") from exc

    raise HTTPException(status_code=400, detail=f"Unsupported file extension: {ext}")

