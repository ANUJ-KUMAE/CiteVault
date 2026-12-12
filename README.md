# CiteVault (ViralLens Take-Home) — Grounded Document Q&A (RAG)

A full-stack, multi-user **Chat With Your Documents** application built from scratch with **React + Redux Toolkit + TypeScript + Tailwind CSS**, **NestJS (Express) + TypeScript**, **PostgreSQL (+ `pgvector` with automatic `float8[]` cosine fallback)**, and a **table-aware PDF/DOCX parser**.

---

## Quick Start (One Command)

1. Copy `.env.example` to `.env` and add your LLM/Embedding API key (`OPENAI_API_KEY` or `GEMINI_API_KEY`, or configure an OpenAI-compatible `LLM_BASE_URL` such as Ollama):

```bash
cp .env.example .env
```

2. Start the entire stack (PostgreSQL + `pgvector`, Python table parser, NestJS backend, and React frontend):

```bash
docker compose up --build
```

3. Open **http://localhost:5173**, create an account, upload your documents (PDF, DOCX, CSV, TSV, MD, TXT, JSON), and start asking questions.

---

## Option 2: Run Locally (Without Docker)

Because `.env` files are excluded from Git (for security), follow these exact steps to connect the backend to your local PostgreSQL database and run everything locally.

### Step 1 — Create Your Local PostgreSQL Database
Create an empty database named `virallens` in your local PostgreSQL (via **pgAdmin** or **psql**):

```bash
psql -U postgres -c "CREATE DATABASE virallens;"
```

> **Note:** You do **not** need to run SQL migrations manually or install `pgvector` on Windows. On startup, the backend automatically creates all tables (`users`, `documents`, `document_versions`, `document_chunks`, `conversations`, `messages`) and falls back to `DOUBLE PRECISION[]` cosine similarity if `pgvector` is not installed.

### Step 2 — Create `backend/.env`
Create a file at `backend/.env` (you can copy `.env.example` as a starting point) and add your local database credentials, a random `JWT_SECRET`, and your LLM API key:

```env
# Local PostgreSQL connection (matches your local DB)
DB_HOST=localhost
DB_PORT=5432
DB_USER=postgres
DB_PASSWORD=your_postgres_password
DB_NAME=virallens
DB_SSL=false
DB_POOL_MAX=10

# Auth
JWT_SECRET=replace-with-a-long-random-secret
JWT_EXPIRES_IN=7d

# Choose ONE LLM provider: "gemini" | "openai" | "openai-compatible"
LLM_PROVIDER=gemini
GEMINI_API_KEY=your_gemini_api_key_here
GEMINI_CHAT_MODEL=gemini-3.5-flash
GEMINI_EMBEDDING_MODEL=gemini-embedding-001

# Or if using OpenAI instead:
# LLM_PROVIDER=openai
# OPENAI_API_KEY=sk-your-openai-key
# OPENAI_CHAT_MODEL=gpt-4o-mini
# OPENAI_EMBEDDING_MODEL=text-embedding-3-small

# Server & Frontend CORS
PORT=3001
CORS_ORIGIN=http://localhost:5173
PARSER_URL=http://localhost:8001
UPLOAD_DIR=./uploads
MAX_FILE_SIZE_MB=25
```

> **Tip:** If you prefer running Postgres + the Python parser in Docker and only Node locally, run `docker compose up -d postgres parser` and set `DATABASE_URL=postgresql://virallens:virallens_dev_password@localhost:5432/virallens` instead of `DB_HOST`.

### Step 3 — Start Backend & Verify DB Connection
```bash
# Terminal 1 — Backend (http://localhost:3001/api)
cd backend
npm install
npm run start:dev
```
Verify the database and LLM connection by opening **http://localhost:3001/api/health** in your browser — you should see `"database": "connected"` and `"configured": true`.

### Step 4 — Start Frontend
```bash
# Terminal 2 — Frontend (http://localhost:5173)
cd frontend
npm install
npm run dev
```
Open **http://localhost:5173**, create an account, and upload files (you can use the ready-made test files in `sample-docs/`).

### Step 5 — (Optional) Python Table Parser & Unit Tests
Without the Python parser running locally, the backend automatically uses its built-in Node parser (`pdf-parse`, `mammoth`, CSV/MD/TXT). To run the Python table-aware PDF parser locally as well:

```bash
pip install -r parser/requirements.txt
cd parser && uvicorn app:app --port 8001
```

Run backend unit tests:

```bash
cd backend
npm test
```

---

## How It Works

```text
┌───────────────────────────┐     HTTP /api     ┌──────────────────────────────┐
│ React + Redux Toolkit SPA │ ────────────────► │   NestJS (Express) Backend   │
│ (Tailwind + ReactMarkdown)│                   │  Auth • Docs • RAG • Chat    │
└───────────────────────────┘                   └──────┬───────────────┬───────┘
                                                       │               │
                                          POST /parse  ▼               ▼ SQL + pgvector + GIN FTS
                                        ┌──────────────────┐   ┌───────────────────────┐
                                        │ Python FastAPI   │   │ PostgreSQL 16         │
                                        │ pdfplumber/fitz  │   │ + pgvector (HNSW)     │
                                        │ Table -> MD      │   │ + tsvector (RRF)      │
                                        └──────────────────┘   └───────────────────────┘
```

### How Each User Requirement Is Solved

1. **Zero Guessing + Verifiable Citations**
   * Retrieval combines **`pgvector` cosine similarity**, **PostgreSQL `tsvector` full-text search**, and **exact alphanumeric token matching** via **Reciprocal Rank Fusion (RRF)**.
   * **Confidence Gate (Abstention):** If retrieved passages fail minimum semantic and lexical thresholds—or if the LLM determines the retrieved evidence does not actually answer the question (`cannotAnswer: true`)—the assistant explicitly abstains rather than fabricating an answer.
   * Every factual claim carries inline clickable citations (`[1]`, `[2]`) that open the **Source Evidence Inspector** showing document title, active version, page number, section title, and exact passage/table.

2. **Strict Privacy & Tenant Isolation**
   * Passwords are hashed with `bcryptjs` and sessions use signed JWTs (`JwtAuthGuard`).
   * Every file is stored under `uploads/<userId>/<documentId>/...` (never served statically).
   * Every database query (`documents`, `document_versions`, `document_chunks`, `conversations`, `messages`) filters explicitly on `user_id = $1` taken from the verified JWT.

3. **Document Versioning (Old Versions Never Leak)**
   * Uploading a file with the same filename—or clicking **New v{N+1}** on any document card—creates a new `document_versions` row (`status = 'ready'`, `is_active = true`) and atomically sets `is_active = false` on all prior versions inside a PostgreSQL transaction.
   * All retrieval queries strictly join `document_versions WHERE is_active = true AND status = 'ready'`, guaranteeing superseded versions never answer questions while preserving version audit history.

4. **Long PDFs Full of Tables**
   * The `parser` service uses `pdfplumber` (table boundary detection + Markdown table reconstruction) together with `PyMuPDF` (`fitz`) reading-order extraction while stripping overlapping table bounding boxes so table text is never duplicated as garbled prose.
   * `ChunkerService` never splits a Markdown table mid-row. Oversized tables are split along row boundaries with the **table header and separator row repeated** at the start of every chunk.

5. **Documents Written by Other People**
   * On upload, the backend generates an extractive/LLM **summary**, **key topics**, and **suggested starter questions**, visible immediately in the **Inspect** modal and chat empty state.
   * Prompt-injection defense: retrieved passages are wrapped inside `<retrieved_evidence>` delimiters and treated strictly as untrusted data.

6. **True Hard Deletion**
   * Deleting a document removes raw files from disk, cascade-deletes `documents`, `document_versions`, and `document_chunks` (vectors + FTS index) in PostgreSQL, and scrubs stored citation snippets in past chat messages (`"[Deleted by user]"`).

---

## Decisions & Trade-Offs

* **Frontend & Backend Stack Choice:** Built with **React + Redux Toolkit + TypeScript + Tailwind CSS** (Vite) and **NestJS** (running on **Express** via `@nestjs/platform-express`) per project direction, instead of a Next.js full-stack template. NestJS provides clean modular dependency injection, DTO validation, and auth guards while remaining Express underneath.
* **PostgreSQL + `pgvector` vs. Separate Vector DB (Pinecone/Qdrant):** Keeping relational metadata, `tsvector` FTS, and `vector(1536)` embeddings in one ACID database eliminates vector/SQL sync drift—version swaps and hard deletes are atomic transactions. Trade-off: less suited than a dedicated sharded vector engine at tens of millions of chunks, which is beyond single-tenant MVP scale.
* **Python Table Parser Sidecar (`pdfplumber` + `PyMuPDF`) + Node Fallback:** Node's `pdf-parse` flattens multi-column tables into unreadable lines. Adding a small FastAPI sidecar makes PDF and DOCX table extraction accurate while keeping a pure-Node fallback if `PARSER_URL` is absent.
* **Synchronous Upload Ingestion vs. Background Queue:** Uploads parse, chunk, and embed synchronously in the request lifecycle (up to 25 MB). This avoids needing Redis/BullMQ for MVP simplicity; for 500-page PDFs in production, this would move to an async worker queue with status polling.
* **Unified `vector(1536)` with Norm-Preserving Zero-Padding:** OpenAI (`1536`), Gemini (`768`), and Ollama (`768`) embeddings have different native dimensions. L2-normalizing and zero-padding smaller vectors to `1536` preserves exact cosine similarity (`dot(a||0, b||0) == dot(a,b)`), allowing provider switching without schema migrations (though changing providers mid-corpus requires re-indexing existing documents).

---

## What We Chose Not to Build (and Why)

* **OCR for Scanned/Image-Only PDFs:** Tesseract/Vision OCR adds heavy compute latency and cost; we explicitly detect empty text extraction and return a clear `422` message rather than silently indexing blank chunks.
* **Shared Workspaces / Team RBAC:** Keeping strict single-user ownership maximizes privacy isolation and eliminates permission-edge leaks in the 48h scope.
* **Cross-Encoder Reranker Service:** Hybrid RRF (`pgvector` + `tsvector` + exact token boost) provides strong precision without extra model latency or external reranker keys.
* **Token-by-Token SSE Streaming:** Returned structured JSON answers (`{ cannotAnswer, answer, citedIndices }`) in one response so citation indices are verified against retrieved chunk IDs before rendering to the user.

---

## Biggest Product Risks

1. **Borderless / Complex Multi-Header PDF Tables:** PDFs without ruling lines or with merged multi-row headers can still confuse heuristic table detectors; visually inspecting chunks via the **Inspect → Extracted Chunks & Tables** tab mitigates silent corruption.
2. **Synthesis Errors Across Contradictory Clauses:** Even when chunks are cited accurately, an LLM can misinterpret exceptions across two separate sections (e.g., general rule on p.2 vs exception on p.19) if top-K omits the exception.
3. **Embedding Provider Drift:** Switching `LLM_PROVIDER` after uploading documents without re-embedding makes old vectors incompatible with new query vectors (lexical FTS still helps, but semantic matching degrades).
4. **Scanned PDFs:** Users uploading image-only scans will hit the zero-text rejection until OCR is added.

