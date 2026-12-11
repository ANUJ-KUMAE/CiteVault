import { ConfigService } from '@nestjs/config';
import * as fs from 'fs/promises';
import * as os from 'os';
import * as path from 'path';
import { DocumentsService } from './documents.service';
import { ChunkerService } from '../ingestion/chunker.service';

describe('DocumentsService versioning & hard delete', () => {
  let tmpDir: string;

  beforeEach(async () => {
    tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'virallens-docs-test-'));
  });

  afterEach(async () => {
    await fs.rm(tmpDir, { recursive: true, force: true });
  });

  it('deactivates prior version on v2 upload and scrubs files + citations on hard delete', async () => {
    const queries: Array<{ sql: string; params: unknown[] }> = [];
    let currentVersion = 0;
    const storedDocs = new Map<string, { id: string; userId: string; title: string }>();
    const storedVersions = new Map<string, { id: string; docId: string; isActive: boolean; storagePath: string }>();

    const mockClient = {
      query: jest.fn(async (sql: string, params: unknown[] = []) => {
        queries.push({ sql, params });
        if (sql.includes('FROM documents') && sql.includes('normalized_title')) {
          const existing = Array.from(storedDocs.values()).find(
            (d) => d.userId === params[0] && d.title.toLowerCase() === params[1],
          );
          return { rows: existing ? [{ id: existing.id }] : [] };
        }
        if (sql.includes('MAX(version_number)')) {
          return { rows: [{ max_ver: currentVersion }] };
        }
        if (sql.includes('INSERT INTO documents')) {
          const id = 'doc-1';
          storedDocs.set(id, {
            id,
            userId: String(params[0]),
            title: String(params[1]),
          });
          return { rows: [{ id }] };
        }
        if (sql.includes('UPDATE document_versions') && sql.includes('is_active = false')) {
          for (const v of storedVersions.values()) {
            if (v.docId === params[0]) v.isActive = false;
          }
          return { rows: [] };
        }
        if (sql.includes('INSERT INTO document_versions')) {
          currentVersion = Number(params[3]);
          storedVersions.set(String(params[0]), {
            id: String(params[0]),
            docId: String(params[1]),
            isActive: true,
            storagePath: String(params[7]),
          });
          return { rows: [] };
        }
        if (sql.includes('DELETE FROM documents')) {
          storedDocs.delete(String(params[0]));
          return { rows: [] };
        }
        if (sql.includes('FROM messages')) {
          return {
            rows: [
              {
                id: 'msg-1',
                citations: [{ index: 1, documentId: 'doc-1', snippet: 'secret snippet' }],
              },
            ],
          };
        }
        return { rows: [] };
      }),
    };

    const mockDb = {
      query: jest.fn(async (sql: string, params: unknown[] = []) => {
        if (sql.includes('FROM documents d')) {
          const active = Array.from(storedVersions.values()).find((v) => v.isActive);
          return {
            rows: [
              {
                id: 'doc-1',
                title: 'policy.txt',
                active_version_id: active?.id || null,
                version_number: currentVersion,
                version_count: String(storedVersions.size),
                file_name: 'policy.txt',
                mime_type: 'text/plain',
                file_size: '25',
                page_count: 1,
                chunk_count: 1,
                status: 'ready',
                summary: 'Summary',
                key_topics: ['Policy'],
                suggested_questions: ['What is the policy?'],
                created_at: new Date(),
                updated_at: new Date(),
              },
            ],
          };
        }
        if (sql.includes('SELECT id FROM documents WHERE id = $1 AND user_id = $2')) {
          return storedDocs.has(String(params[0]))
            ? { rows: [{ id: String(params[0]) }] }
            : { rows: [] };
        }
        if (sql.includes('SELECT storage_path FROM document_versions')) {
          return {
            rows: Array.from(storedVersions.values()).map((v) => ({
              storage_path: v.storagePath,
            })),
          };
        }
        return { rows: [] };
      }),
      withTransaction: jest.fn(async (fn: (client: typeof mockClient) => Promise<void>) => {
        return fn(mockClient);
      }),
    };

    const mockParser = {
      isSupportedFilename: () => true,
      parseBuffer: async (buf: Buffer) => ({
        pageCount: 1,
        blocks: [{ pageNumber: 1, type: 'text' as const, content: buf.toString('utf8') }],
      }),
    };

    const mockLlm = {
      embedTexts: async (texts: string[]) =>
        texts.map(() => new Array(1536).fill(0)),
      generateDocumentOverview: async () => ({
        summary: 'Summary',
        keyTopics: ['Policy'],
        suggestedQuestions: ['What changed?'],
      }),
    };

    const config = new ConfigService({ UPLOAD_DIR: tmpDir });
    const service = new DocumentsService(
      config,
      mockDb as never,
      mockParser as never,
      new ChunkerService(),
      mockLlm as never,
    );

    const makeFile = (text: string): Express.Multer.File =>
      ({
        originalname: 'policy.txt',
        mimetype: 'text/plain',
        size: Buffer.byteLength(text),
        buffer: Buffer.from(text, 'utf8'),
      }) as Express.Multer.File;

    // Upload v1
    const r1 = await service.uploadDocument('user-1', makeFile('Old rule: 14 days'));
    expect(r1.replacedPreviousVersion).toBe(false);
    expect(r1.document.versionNumber).toBe(1);

    // Upload v2 with same filename
    const r2 = await service.uploadDocument('user-1', makeFile('New rule: 30 days'));
    expect(r2.replacedPreviousVersion).toBe(true);
    expect(r2.document.versionNumber).toBe(2);

    const activeVersions = Array.from(storedVersions.values()).filter((v) => v.isActive);
    expect(activeVersions).toHaveLength(1);

    // Verify files exist on disk before delete
    const savedPath = activeVersions[0].storagePath;
    await expect(fs.stat(savedPath)).resolves.toBeDefined();

    // Hard delete
    await service.hardDeleteDocument('user-1', 'doc-1');

    // Verify file is gone from disk and citation snippet scrubbed
    await expect(fs.stat(savedPath)).rejects.toThrow();
    const scrubCall = queries.find((q) => q.sql.includes('UPDATE messages SET citations'));
    expect(scrubCall).toBeDefined();
    expect(String(scrubCall?.params[0])).toContain('[Deleted by user]');
  });
});

