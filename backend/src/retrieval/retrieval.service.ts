import { Injectable } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { LlmService, vectorToSqlLiteral } from '../llm/llm.service';

export interface RetrievedChunk {
  chunkId: string;
  documentId: string;
  documentTitle: string;
  versionId: string;
  versionNumber: number;
  pageNumber: number;
  sectionTitle: string | null;
  contentType: string;
  content: string;
  vectorScore: number;
  ftsScore: number;
  rrfScore: number;
}

export interface RetrievalResult {
  chunks: RetrievedChunk[];
  shouldAbstain: boolean;
  confidenceScore: number;
  abstentionReason?: string;
}

interface RawChunkRow {
  chunk_id: string;
  document_id: string;
  document_title: string;
  version_id: string;
  version_number: number;
  page_number: number;
  section_title: string | null;
  content_type: string;
  content: string;
  score: number;
}

@Injectable()
export class RetrievalService {
  constructor(
    private readonly db: DatabaseService,
    private readonly llm: LlmService,
  ) {}

  async retrieve(params: {
    userId: string;
    query: string;
    documentIds?: string[];
    topK?: number;
  }): Promise<RetrievalResult> {
    const topK = params.topK ?? 8;
    const cleanQuery = params.query.trim();
    if (!cleanQuery) {
      return {
        chunks: [],
        shouldAbstain: true,
        confidenceScore: 0,
        abstentionReason: 'Query is empty.',
      };
    }

    const hasDocScope =
      Array.isArray(params.documentIds) && params.documentIds.length > 0;
    const scopeIds = hasDocScope ? params.documentIds! : [];

    // 1) Vector similarity search strictly on user's active ready versions
    const [queryVec] = await this.llm.embedTexts([cleanQuery]);
    let vectorRows: RawChunkRow[] = [];

    if (this.db.hasPgVector) {
      const vecLiteral = vectorToSqlLiteral(queryVec);
      const vectorSql = `
        SELECT
          c.id AS chunk_id,
          c.document_id,
          d.title AS document_title,
          c.version_id,
          v.version_number,
          c.page_number,
          c.section_title,
          c.content_type,
          c.content,
          GREATEST(0, 1 - (c.embedding <=> $2::vector))::float8 AS score
        FROM document_chunks c
        INNER JOIN document_versions v ON v.id = c.version_id
        INNER JOIN documents d ON d.id = c.document_id
        WHERE c.user_id = $1
          AND v.user_id = $1
          AND v.is_active = true
          AND v.status = 'ready'
          ${hasDocScope ? 'AND c.document_id = ANY($3::uuid[])' : ''}
        ORDER BY c.embedding <=> $2::vector ASC
        LIMIT 24
      `;

      const vectorParams: unknown[] = hasDocScope
        ? [params.userId, vecLiteral, scopeIds]
        : [params.userId, vecLiteral];
      const vectorRes = await this.db.query<RawChunkRow>(vectorSql, vectorParams);
      vectorRows = vectorRes.rows;
    } else {
      const fallbackSql = `
        SELECT
          c.id AS chunk_id,
          c.document_id,
          d.title AS document_title,
          c.version_id,
          v.version_number,
          c.page_number,
          c.section_title,
          c.content_type,
          c.content,
          c.embedding
        FROM document_chunks c
        INNER JOIN document_versions v ON v.id = c.version_id
        INNER JOIN documents d ON d.id = c.document_id
        WHERE c.user_id = $1
          AND v.user_id = $1
          AND v.is_active = true
          AND v.status = 'ready'
          ${hasDocScope ? 'AND c.document_id = ANY($2::uuid[])' : ''}
      `;
      const fallbackParams: unknown[] = hasDocScope
        ? [params.userId, scopeIds]
        : [params.userId];
      const allRows = await this.db.query<
        Omit<RawChunkRow, 'score'> & { embedding: number[] }
      >(fallbackSql, fallbackParams);

      vectorRows = allRows.rows
        .map((row) => ({
          chunk_id: row.chunk_id,
          document_id: row.document_id,
          document_title: row.document_title,
          version_id: row.version_id,
          version_number: row.version_number,
          page_number: row.page_number,
          section_title: row.section_title,
          content_type: row.content_type,
          content: row.content,
          score: Math.max(0, this.cosineSimilarity(queryVec, row.embedding)),
        }))
        .sort((a, b) => b.score - a.score)
        .slice(0, 24);
    }

    // 2) Full-text search (PostgreSQL tsvector) strictly on active ready versions
    const ftsSql = `
      SELECT
        c.id AS chunk_id,
        c.document_id,
        d.title AS document_title,
        c.version_id,
        v.version_number,
        c.page_number,
        c.section_title,
        c.content_type,
        c.content,
        ts_rank_cd(c.search_vector, websearch_to_tsquery('english', $2))::float8 AS score
      FROM document_chunks c
      INNER JOIN document_versions v ON v.id = c.version_id
      INNER JOIN documents d ON d.id = c.document_id
      WHERE c.user_id = $1
        AND v.user_id = $1
        AND v.is_active = true
        AND v.status = 'ready'
        AND c.search_vector @@ websearch_to_tsquery('english', $2)
        ${hasDocScope ? 'AND c.document_id = ANY($3::uuid[])' : ''}
      ORDER BY score DESC
      LIMIT 24
    `;

    const ftsParams: unknown[] = hasDocScope
      ? [params.userId, cleanQuery, scopeIds]
      : [params.userId, cleanQuery];
    const ftsRes = await this.db.query<RawChunkRow>(ftsSql, ftsParams);

    // 3) Exact alphanumeric/numeric token lookup for table codes, prices, SKUs, dates
    const exactTokens = this.extractHighSignalTokens(cleanQuery);
    let exactMatches = new Set<string>();
    if (exactTokens.length > 0) {
      const patterns = exactTokens.map((t) => `%${t}%`);
      const exactSql = `
        SELECT c.id AS chunk_id
        FROM document_chunks c
        INNER JOIN document_versions v ON v.id = c.version_id
        WHERE c.user_id = $1
          AND v.user_id = $1
          AND v.is_active = true
          AND v.status = 'ready'
          AND c.content ILIKE ANY($2::text[])
          ${hasDocScope ? 'AND c.document_id = ANY($3::uuid[])' : ''}
        LIMIT 20
      `;
      const exactParams: unknown[] = hasDocScope
        ? [params.userId, patterns, scopeIds]
        : [params.userId, patterns];
      const exactRes = await this.db.query<{ chunk_id: string }>(
        exactSql,
        exactParams,
      );
      exactMatches = new Set(exactRes.rows.map((r) => r.chunk_id));
    }

    // 4) Reciprocal Rank Fusion (RRF)
    const byId = new Map<string, RetrievedChunk>();
    const rrfK = 60;

    vectorRows.forEach((row, idx) => {
      const rrf = 1 / (rrfK + idx + 1);
      byId.set(row.chunk_id, {
        chunkId: row.chunk_id,
        documentId: row.document_id,
        documentTitle: row.document_title,
        versionId: row.version_id,
        versionNumber: row.version_number,
        pageNumber: row.page_number,
        sectionTitle: row.section_title,
        contentType: row.content_type,
        content: row.content,
        vectorScore: row.score,
        ftsScore: 0,
        rrfScore: rrf,
      });
    });

    ftsRes.rows.forEach((row, idx) => {
      const rrf = 1 / (rrfK + idx + 1);
      const existing = byId.get(row.chunk_id);
      if (existing) {
        existing.ftsScore = row.score;
        existing.rrfScore += rrf;
      } else {
        byId.set(row.chunk_id, {
          chunkId: row.chunk_id,
          documentId: row.document_id,
          documentTitle: row.document_title,
          versionId: row.version_id,
          versionNumber: row.version_number,
          pageNumber: row.page_number,
          sectionTitle: row.section_title,
          contentType: row.content_type,
          content: row.content,
          vectorScore: 0,
          ftsScore: row.score,
          rrfScore: rrf,
        });
      }
    });

    for (const chunk of byId.values()) {
      if (exactMatches.has(chunk.chunkId)) {
        chunk.rrfScore += 0.008;
      }
    }

    const ranked = Array.from(byId.values())
      .sort((a, b) => b.rrfScore - a.rrfScore)
      .slice(0, topK);

    if (ranked.length === 0) {
      return {
        chunks: [],
        shouldAbstain: true,
        confidenceScore: 0,
        abstentionReason:
          'No relevant passages were found in your active documents.',
      };
    }

    const maxVector = Math.max(...ranked.map((c) => c.vectorScore));
    const maxFts = Math.max(...ranked.map((c) => c.ftsScore));
    const hasExact = ranked.some((c) => exactMatches.has(c.chunkId));
    const confidenceScore = Math.min(
      1,
      Number((maxVector * 0.7 + (maxFts > 0 ? 0.3 : 0)).toFixed(3)),
    );

    // Abstain if neither semantic similarity nor lexical/exact search finds real signal
    if (maxVector < 0.22 && maxFts === 0 && !hasExact) {
      return {
        chunks: [],
        shouldAbstain: true,
        confidenceScore,
        abstentionReason:
          'Retrieved passages had too little relevance to your question to answer reliably.',
      };
    }

    return {
      chunks: ranked,
      shouldAbstain: false,
      confidenceScore,
    };
  }

  private extractHighSignalTokens(query: string): string[] {
    const tokens = query.match(/[A-Za-z0-9][A-Za-z0-9._-]{2,}/g) || [];
    return tokens
      .filter((t) => /\d/.test(t) || /^[A-Z]{2,}/.test(t))
      .slice(0, 5);
  }

  private cosineSimilarity(a: number[], b: number[]): number {
    const len = Math.min(a.length, b.length);
    let dot = 0;
    let normA = 0;
    let normB = 0;
    for (let i = 0; i < len; i++) {
      dot += a[i] * b[i];
      normA += a[i] * a[i];
      normB += b[i] * b[i];
    }
    const denom = Math.sqrt(normA) * Math.sqrt(normB);
    return denom > 0 ? dot / denom : 0;
  }
}

