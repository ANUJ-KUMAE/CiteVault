import {
  BadRequestException,
  Injectable,
  Logger,
  NotFoundException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as crypto from 'crypto';
import * as fs from 'fs/promises';
import * as path from 'path';
import { DatabaseService } from '../database/database.service';
import { ChunkerService } from '../ingestion/chunker.service';
import { ParserService } from '../ingestion/parser.service';
import { LlmService, vectorToSqlLiteral } from '../llm/llm.service';

export interface DocumentSummaryDto {
  id: string;
  title: string;
  activeVersionId: string | null;
  versionNumber: number;
  versionCount: number;
  fileName: string;
  mimeType: string;
  fileSize: number;
  pageCount: number;
  chunkCount: number;
  status: string;
  summary: string | null;
  keyTopics: string[];
  suggestedQuestions: string[];
  createdAt: string;
  updatedAt: string;
}

export interface DocumentVersionDto {
  id: string;
  versionNumber: number;
  fileName: string;
  mimeType: string;
  fileSize: number;
  sha256: string;
  isActive: boolean;
  status: string;
  errorMessage: string | null;
  pageCount: number;
  chunkCount: number;
  summary: string | null;
  keyTopics: string[];
  suggestedQuestions: string[];
  createdAt: string;
}

@Injectable()
export class DocumentsService {
  private readonly logger = new Logger(DocumentsService.name);
  private readonly uploadRoot: string;

  constructor(
    private readonly configService: ConfigService,
    private readonly db: DatabaseService,
    private readonly parser: ParserService,
    private readonly chunker: ChunkerService,
    private readonly llm: LlmService,
  ) {
    this.uploadRoot = path.resolve(
      this.configService.get<string>('UPLOAD_DIR') || './uploads',
    );
  }

  async listDocuments(userId: string): Promise<DocumentSummaryDto[]> {
    const result = await this.db.query<{
      id: string;
      title: string;
      active_version_id: string | null;
      version_number: number | null;
      version_count: string;
      file_name: string | null;
      mime_type: string | null;
      file_size: string | null;
      page_count: number | null;
      chunk_count: number | null;
      status: string | null;
      summary: string | null;
      key_topics: string[] | null;
      suggested_questions: string[] | null;
      created_at: Date;
      updated_at: Date;
    }>(
      `SELECT
         d.id,
         d.title,
         d.active_version_id,
         v.version_number,
         (SELECT COUNT(*) FROM document_versions dv WHERE dv.document_id = d.id)::text AS version_count,
         v.file_name,
         v.mime_type,
         v.file_size::text,
         v.page_count,
         v.chunk_count,
         v.status,
         v.summary,
         v.key_topics,
         v.suggested_questions,
         d.created_at,
         d.updated_at
       FROM documents d
       LEFT JOIN document_versions v ON v.id = d.active_version_id
       WHERE d.user_id = $1
       ORDER BY d.updated_at DESC`,
      [userId],
    );

    return result.rows.map((row) => ({
      id: row.id,
      title: row.title,
      activeVersionId: row.active_version_id,
      versionNumber: row.version_number ?? 1,
      versionCount: Number(row.version_count || 1),
      fileName: row.file_name ?? row.title,
      mimeType: row.mime_type ?? 'application/octet-stream',
      fileSize: Number(row.file_size ?? 0),
      pageCount: row.page_count ?? 0,
      chunkCount: row.chunk_count ?? 0,
      status: row.status ?? 'processing',
      summary: row.summary,
      keyTopics: Array.isArray(row.key_topics) ? row.key_topics : [],
      suggestedQuestions: Array.isArray(row.suggested_questions)
        ? row.suggested_questions
        : [],
      createdAt: row.created_at.toISOString(),
      updatedAt: row.updated_at.toISOString(),
    }));
  }

  async getDocumentDetail(userId: string, documentId: string) {
    const docRes = await this.db.query<{
      id: string;
      title: string;
      active_version_id: string | null;
      created_at: Date;
      updated_at: Date;
    }>(
      `SELECT id, title, active_version_id, created_at, updated_at
       FROM documents
       WHERE id = $1 AND user_id = $2`,
      [documentId, userId],
    );

    const doc = docRes.rows[0];
    if (!doc) {
      throw new NotFoundException('Document not found');
    }

    const versionsRes = await this.db.query<{
      id: string;
      version_number: number;
      file_name: string;
      mime_type: string;
      file_size: string;
      sha256: string;
      is_active: boolean;
      status: string;
      error_message: string | null;
      page_count: number;
      chunk_count: number;
      summary: string | null;
      key_topics: string[];
      suggested_questions: string[];
      created_at: Date;
    }>(
      `SELECT
         id, version_number, file_name, mime_type, file_size::text, sha256,
         is_active, status, error_message, page_count, chunk_count,
         summary, key_topics, suggested_questions, created_at
       FROM document_versions
       WHERE document_id = $1 AND user_id = $2
       ORDER BY version_number DESC`,
      [documentId, userId],
    );

    const versions: DocumentVersionDto[] = versionsRes.rows.map((v) => ({
      id: v.id,
      versionNumber: v.version_number,
      fileName: v.file_name,
      mimeType: v.mime_type,
      fileSize: Number(v.file_size),
      sha256: v.sha256,
      isActive: v.is_active,
      status: v.status,
      errorMessage: v.error_message,
      pageCount: v.page_count,
      chunkCount: v.chunk_count,
      summary: v.summary,
      keyTopics: Array.isArray(v.key_topics) ? v.key_topics : [],
      suggestedQuestions: Array.isArray(v.suggested_questions)
        ? v.suggested_questions
        : [],
      createdAt: v.created_at.toISOString(),
    }));

    return {
      id: doc.id,
      title: doc.title,
      activeVersionId: doc.active_version_id,
      createdAt: doc.created_at.toISOString(),
      updatedAt: doc.updated_at.toISOString(),
      versions,
    };
  }

  async getVersionChunks(
    userId: string,
    documentId: string,
    versionId: string,
  ) {
    const check = await this.db.query<{ id: string }>(
      `SELECT id FROM document_versions
       WHERE id = $1 AND document_id = $2 AND user_id = $3`,
      [versionId, documentId, userId],
    );
    if (check.rows.length === 0) {
      throw new NotFoundException('Document version not found');
    }

    const chunks = await this.db.query<{
      id: string;
      chunk_index: number;
      page_number: number;
      section_title: string | null;
      content_type: string;
      content: string;
    }>(
      `SELECT id, chunk_index, page_number, section_title, content_type, content
       FROM document_chunks
       WHERE version_id = $1 AND user_id = $2
       ORDER BY chunk_index ASC
       LIMIT 200`,
      [versionId, userId],
    );

    return chunks.rows.map((c) => ({
      id: c.id,
      chunkIndex: c.chunk_index,
      pageNumber: c.page_number,
      sectionTitle: c.section_title,
      contentType: c.content_type,
      content: c.content,
    }));
  }

  async uploadDocument(
    userId: string,
    file: Express.Multer.File,
    targetDocumentId?: string,
  ): Promise<{ document: DocumentSummaryDto; replacedPreviousVersion: boolean }> {
    if (!file || !file.buffer || file.buffer.length === 0) {
      throw new BadRequestException('Uploaded file is empty');
    }

    const originalName = path.basename(file.originalname || 'document.txt').trim();
    if (!this.parser.isSupportedFilename(originalName)) {
      throw new BadRequestException(
        'Unsupported file type. Upload PDF, DOCX, CSV, TSV, MD, TXT, or JSON.',
      );
    }

    const normalizedTitle = originalName.toLowerCase();
    const sha256 = crypto.createHash('sha256').update(file.buffer).digest('hex');

    // Parse and chunk before creating/mutating active versions so bad files fail cleanly
    const parsed = await this.parser.parseBuffer(file.buffer, originalName);
    const chunks = this.chunker.chunkBlocks(parsed.blocks);

    if (chunks.length === 0) {
      throw new UnprocessableEntityException(
        'No extractable text or tables were found in this document. Scanned image-only PDFs without a text layer are not supported.',
      );
    }

    const embeddings = await this.llm.embedTexts(chunks.map((c) => c.content));
    const sampleText = chunks
      .slice(0, 8)
      .map((c) => c.content)
      .join('\n\n');
    const overview = await this.llm.generateDocumentOverview(
      originalName,
      sampleText,
    );

    // Resolve or create logical document + next version number atomically
    let createdDocId = '';
    let createdVersionId = '';
    let replacedPreviousVersion = false;
    let storagePath = '';

    await this.db.withTransaction(async (client) => {
      let documentId = targetDocumentId;
      let nextVersionNumber = 1;

      if (documentId) {
        const existingDoc = await client.query<{ id: string }>(
          'SELECT id FROM documents WHERE id = $1 AND user_id = $2 FOR UPDATE',
          [documentId, userId],
        );
        if (existingDoc.rows.length === 0) {
          throw new NotFoundException('Target document not found');
        }
        const maxVer = await client.query<{ max_ver: number }>(
          'SELECT COALESCE(MAX(version_number), 0)::int AS max_ver FROM document_versions WHERE document_id = $1',
          [documentId],
        );
        nextVersionNumber = (maxVer.rows[0]?.max_ver ?? 0) + 1;
        replacedPreviousVersion = nextVersionNumber > 1;
      } else {
        const byName = await client.query<{ id: string }>(
          `SELECT id FROM documents
           WHERE user_id = $1 AND normalized_title = $2
           FOR UPDATE`,
          [userId, normalizedTitle],
        );

        if (byName.rows.length > 0) {
          documentId = byName.rows[0].id;
          const maxVer = await client.query<{ max_ver: number }>(
            'SELECT COALESCE(MAX(version_number), 0)::int AS max_ver FROM document_versions WHERE document_id = $1',
            [documentId],
          );
          nextVersionNumber = (maxVer.rows[0]?.max_ver ?? 0) + 1;
          replacedPreviousVersion = nextVersionNumber > 1;
        } else {
          const insertedDoc = await client.query<{ id: string }>(
            `INSERT INTO documents (user_id, title, normalized_title)
             VALUES ($1, $2, $3)
             RETURNING id`,
            [userId, originalName, normalizedTitle],
          );
          documentId = insertedDoc.rows[0].id;
        }
      }

      createdDocId = documentId;

      // Deactivate all previous versions of this document so old versions never answer queries
      await client.query(
        `UPDATE document_versions
         SET is_active = false
         WHERE document_id = $1 AND user_id = $2 AND is_active = true`,
        [documentId, userId],
      );

      const safeName = originalName.replace(/[^a-zA-Z0-9._-]/g, '_');
      const versionId = crypto.randomUUID();
      createdVersionId = versionId;
      storagePath = path.join(
        this.uploadRoot,
        userId,
        documentId,
        `${versionId}-${safeName}`,
      );

      await client.query(
        `INSERT INTO document_versions (
           id, document_id, user_id, version_number, file_name, mime_type,
           file_size, storage_path, sha256, is_active, status,
           page_count, chunk_count, summary, key_topics, suggested_questions
         )
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, true, 'ready', $10, $11, $12, $13::jsonb, $14::jsonb)`,
        [
          versionId,
          documentId,
          userId,
          nextVersionNumber,
          originalName,
          file.mimetype || 'application/octet-stream',
          file.size,
          storagePath,
          sha256,
          parsed.pageCount,
          chunks.length,
          overview.summary,
          JSON.stringify(overview.keyTopics),
          JSON.stringify(overview.suggestedQuestions),
        ],
      );

      for (let i = 0; i < chunks.length; i++) {
        const chunk = chunks[i];
        const embeddingParam = this.db.hasPgVector
          ? vectorToSqlLiteral(embeddings[i])
          : embeddings[i];
        const castSuffix = this.db.hasPgVector ? '$10::vector' : '$10::float8[]';
        await client.query(
          `INSERT INTO document_chunks (
             document_id, version_id, user_id, chunk_index, page_number,
             section_title, content_type, content, token_estimate, embedding
           )
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, ${castSuffix})`,
          [
            documentId,
            versionId,
            userId,
            chunk.chunkIndex,
            chunk.pageNumber,
            chunk.sectionTitle,
            chunk.contentType,
            chunk.content,
            chunk.tokenEstimate,
            embeddingParam,
          ],
        );
      }

      await client.query(
        `UPDATE documents
         SET active_version_id = $1, updated_at = now()
         WHERE id = $2 AND user_id = $3`,
        [versionId, documentId, userId],
      );
    });

    // Persist private raw file to disk
    await fs.mkdir(path.dirname(storagePath), { recursive: true });
    await fs.writeFile(storagePath, file.buffer);

    this.logger.log(
      `Ingested ${originalName} (${chunks.length} chunks, versionId=${createdVersionId}) for user ${userId}`,
    );

    const allDocs = await this.listDocuments(userId);
    const created = allDocs.find((d) => d.id === createdDocId);
    if (!created) {
      throw new NotFoundException('Uploaded document could not be retrieved');
    }

    return {
      document: created,
      replacedPreviousVersion,
    };
  }

  async hardDeleteDocument(userId: string, documentId: string): Promise<void> {
    const docCheck = await this.db.query<{ id: string }>(
      'SELECT id FROM documents WHERE id = $1 AND user_id = $2',
      [documentId, userId],
    );
    if (docCheck.rows.length === 0) {
      throw new NotFoundException('Document not found');
    }

    const pathsRes = await this.db.query<{ storage_path: string }>(
      'SELECT storage_path FROM document_versions WHERE document_id = $1 AND user_id = $2',
      [documentId, userId],
    );

    await this.db.withTransaction(async (client) => {
      // Cascades to document_versions and document_chunks
      await client.query(
        'DELETE FROM documents WHERE id = $1 AND user_id = $2',
        [documentId, userId],
      );

      // Scrub any stored citation snippets from past assistant messages for this deleted doc
      const msgRows = await client.query<{
        id: string;
        citations: Array<Record<string, unknown>>;
      }>(
        `SELECT id, citations
         FROM messages
         WHERE user_id = $1 AND citations @> $2::jsonb`,
        [userId, JSON.stringify([{ documentId }])],
      );

      for (const row of msgRows.rows) {
        const sanitized = (row.citations || []).map((c) =>
          c.documentId === documentId
            ? {
                ...c,
                deleted: true,
                snippet: '[Deleted by user]',
                sectionTitle: null,
              }
            : c,
        );
        await client.query(
          'UPDATE messages SET citations = $1::jsonb WHERE id = $2 AND user_id = $3',
          [JSON.stringify(sanitized), row.id, userId],
        );
      }
    });

    // Remove raw files & document directory from disk
    for (const row of pathsRes.rows) {
      if (row.storage_path) {
        await fs.rm(row.storage_path, { force: true }).catch(() => undefined);
      }
    }
    const docDir = path.join(this.uploadRoot, userId, documentId);
    await fs.rm(docDir, { recursive: true, force: true }).catch(() => undefined);

    this.logger.log(`Hard-deleted document ${documentId} for user ${userId}`);
  }
}

