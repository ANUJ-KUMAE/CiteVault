# AI Development Setup & Engineering Notes

## Project Rules Used With AI Coding Tools

- **Stack:**
  - Frontend: React 18 + Redux Toolkit + TypeScript + Tailwind CSS (Vite).
  - Backend: NestJS (`@nestjs/platform-express`) + TypeScript + PostgreSQL (`pg` + `pgvector`).
  - Parser Sidecar: Python FastAPI (`pdfplumber`, `PyMuPDF`, `python-docx`).
- **Non-Negotiable Invariants:**
  1. Every DB query and file path MUST filter by `user_id` derived from the verified JWT (`@CurrentUser()`), never from request params/body.
  2. Retrieval MUST filter `document_versions.is_active = true AND status = 'ready'` so superseded versions never answer questions.
  3. Chunker MUST NOT split Markdown tables mid-row; oversized tables must repeat the header + separator row in every chunk.
  4. Hard delete MUST remove disk files, cascade-delete DB rows/vectors, and scrub stored citation snippets in `messages`.
  5. Do not fabricate answers when retrieval confidence is low or evidence is missing (`cannotAnswer: true`).
- **Secrets:** Never commit `.env` or API keys. Keep only `.env.example` in git.

---

## One Place the AI Was Wrong & How We Caught It

**The Mistake:** When designing the PDF extraction flow, the initial approach ran `pdfplumber` table extraction and PyMuPDF (`fitz`) page text extraction independently and concatenated their outputs. On table-heavy PDFs, every table appeared **twice** in the extracted blocks—once cleanly formatted as a Markdown table, and a second time immediately afterward as scrambled plain-text fragments from `fitz.get_text("blocks")`! That would have poisoned both embeddings and citations with duplicate/garbled rows.

**How We Caught & Fixed It:** While reviewing the parser pipeline against mixed text-and-table PDF layouts, we spotted that `fitz` returns raw text inside table regions too. We updated `parser/app.py` (`extract_pdf_blocks`) to record every detected table's bounding box (`table.bbox`) and filter out overlapping PyMuPDF blocks/words using `point_in_any_bbox` and `rects_overlap` before sorting items top-to-bottom by `y0`.

