import { Injectable, NotFoundException } from '@nestjs/common';
import { DatabaseService } from '../database/database.service';
import { ChartSpec, LlmService } from '../llm/llm.service';
import { RetrievalService } from '../retrieval/retrieval.service';

export interface CitationDto {
  index: number;
  chunkId: string;
  documentId: string;
  documentTitle: string;
  versionId: string;
  versionNumber: number;
  pageNumber: number;
  sectionTitle: string | null;
  contentType: string;
  snippet: string;
  score: number;
  deleted?: boolean;
}

export interface MessageDto {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  abstained: boolean;
  confidenceScore: number | null;
  citations: CitationDto[];
  chart: ChartSpec | null;
  createdAt: string;
}

export interface ConversationDto {
  id: string;
  title: string;
  scopedDocumentIds: string[] | null;
  createdAt: string;
  updatedAt: string;
}

@Injectable()
export class ChatService {
  constructor(
    private readonly db: DatabaseService,
    private readonly retrieval: RetrievalService,
    private readonly llm: LlmService,
  ) {}

  async listConversations(userId: string): Promise<ConversationDto[]> {
    const res = await this.db.query<{
      id: string;
      title: string;
      scoped_document_ids: string[] | null;
      created_at: Date;
      updated_at: Date;
    }>(
      `SELECT id, title, scoped_document_ids, created_at, updated_at
       FROM conversations
       WHERE user_id = $1
       ORDER BY updated_at DESC`,
      [userId],
    );

    return res.rows.map((r) => ({
      id: r.id,
      title: r.title,
      scopedDocumentIds: r.scoped_document_ids,
      createdAt: r.created_at.toISOString(),
      updatedAt: r.updated_at.toISOString(),
    }));
  }

  async createConversation(
    userId: string,
    title?: string,
    scopedDocumentIds?: string[],
  ): Promise<ConversationDto> {
    const cleanTitle = title?.trim() || 'New Chat';
    const scopeJson =
      scopedDocumentIds && scopedDocumentIds.length > 0
        ? JSON.stringify(scopedDocumentIds)
        : null;

    const res = await this.db.query<{
      id: string;
      title: string;
      scoped_document_ids: string[] | null;
      created_at: Date;
      updated_at: Date;
    }>(
      `INSERT INTO conversations (user_id, title, scoped_document_ids)
       VALUES ($1, $2, $3::jsonb)
       RETURNING id, title, scoped_document_ids, created_at, updated_at`,
      [userId, cleanTitle, scopeJson],
    );

    const row = res.rows[0];
    return {
      id: row.id,
      title: row.title,
      scopedDocumentIds: row.scoped_document_ids,
      createdAt: row.created_at.toISOString(),
      updatedAt: row.updated_at.toISOString(),
    };
  }

  async deleteConversation(userId: string, conversationId: string): Promise<void> {
    const res = await this.db.query(
      'DELETE FROM conversations WHERE id = $1 AND user_id = $2',
      [conversationId, userId],
    );
    if (res.rowCount === 0) {
      throw new NotFoundException('Conversation not found');
    }
  }

  async getMessages(
    userId: string,
    conversationId: string,
  ): Promise<MessageDto[]> {
    const convo = await this.db.query<{ id: string }>(
      'SELECT id FROM conversations WHERE id = $1 AND user_id = $2',
      [conversationId, userId],
    );
    if (convo.rows.length === 0) {
      throw new NotFoundException('Conversation not found');
    }

    const res = await this.db.query<{
      id: string;
      conversation_id: string;
      role: 'user' | 'assistant';
      content: string;
      abstained: boolean;
      confidence_score: number | null;
      citations: CitationDto[];
      chart: ChartSpec | null;
      created_at: Date;
    }>(
      `SELECT id, conversation_id, role, content, abstained, confidence_score, citations, chart, created_at
       FROM messages
       WHERE conversation_id = $1 AND user_id = $2
       ORDER BY created_at ASC`,
      [conversationId, userId],
    );

    return res.rows.map((m) => ({
      id: m.id,
      conversationId: m.conversation_id,
      role: m.role,
      content: m.content,
      abstained: m.abstained,
      confidenceScore: m.confidence_score,
      citations: Array.isArray(m.citations) ? m.citations : [],
      chart: m.chart ?? null,
      createdAt: m.created_at.toISOString(),
    }));
  }

  async askQuestion(params: {
    userId: string;
    conversationId: string;
    question: string;
    documentIds?: string[];
  }): Promise<{
    userMessage: MessageDto;
    assistantMessage: MessageDto;
    conversationTitle: string;
  }> {
    const { userId, conversationId, question } = params;

    const convoRes = await this.db.query<{
      id: string;
      title: string;
      scoped_document_ids: string[] | null;
    }>(
      'SELECT id, title, scoped_document_ids FROM conversations WHERE id = $1 AND user_id = $2',
      [conversationId, userId],
    );
    const convo = convoRes.rows[0];
    if (!convo) {
      throw new NotFoundException('Conversation not found');
    }

    const effectiveDocIds =
      params.documentIds && params.documentIds.length > 0
        ? params.documentIds
        : convo.scoped_document_ids || undefined;

    const priorMessages = await this.getMessages(userId, conversationId);

    // Store user message
    const userMsgRes = await this.db.query<{
      id: string;
      created_at: Date;
    }>(
      `INSERT INTO messages (conversation_id, user_id, role, content)
       VALUES ($1, $2, 'user', $3)
       RETURNING id, created_at`,
      [conversationId, userId, question.trim()],
    );

    const userMessage: MessageDto = {
      id: userMsgRes.rows[0].id,
      conversationId,
      role: 'user',
      content: question.trim(),
      abstained: false,
      confidenceScore: null,
      citations: [],
      chart: null,
      createdAt: userMsgRes.rows[0].created_at.toISOString(),
    };

    // Check if the user has any ready active documents in scope
    const activeDocCount = await this.db.query<{ count: string }>(
      `SELECT COUNT(*)::text AS count
       FROM document_versions v
       WHERE v.user_id = $1
         AND v.is_active = true
         AND v.status = 'ready'
         ${
           effectiveDocIds && effectiveDocIds.length > 0
             ? 'AND v.document_id = ANY($2::uuid[])'
             : ''
         }`,
      effectiveDocIds && effectiveDocIds.length > 0
        ? [userId, effectiveDocIds]
        : [userId],
    );

    let answerText = '';
    let abstained = false;
    let confidenceScore: number | null = null;
    let citations: CitationDto[] = [];
    let chart: ChartSpec | null = null;

    if (Number(activeDocCount.rows[0]?.count || '0') === 0) {
      abstained = true;
      confidenceScore = 0;
      answerText =
        'You have no active documents in this scope yet. Upload a document first so I can answer with verified sources.';
    } else {
      const retrievalResult = await this.retrieval.retrieve({
        userId,
        query: question,
        documentIds: effectiveDocIds,
        topK: 8,
      });

      confidenceScore = retrievalResult.confidenceScore;

      if (retrievalResult.shouldAbstain || retrievalResult.chunks.length === 0) {
        abstained = true;
        answerText =
          "I couldn't find enough supporting evidence in your active documents to answer this reliably. Try rephrasing, specifying a document name, or uploading the relevant file.";
      } else {
        const llmChunks = retrievalResult.chunks.map((c, idx) => ({
          index: idx + 1,
          documentTitle: c.documentTitle,
          versionNumber: c.versionNumber,
          pageNumber: c.pageNumber,
          sectionTitle: c.sectionTitle,
          contentType: c.contentType,
          content: c.content,
        }));

        const generated = await this.llm.answerGroundedQuestion({
          question,
          history: priorMessages.map((m) => ({
            role: m.role,
            content: m.content,
          })),
          chunks: llmChunks,
        });

        abstained = generated.cannotAnswer;
        if (abstained || generated.citedIndices.length === 0) {
          abstained = true;
          answerText = generated.answer;
          citations = [];
          chart = null;
        } else {
          chart = generated.chart ?? null;
          // Remap cited indices sequentially [1], [2], ... so there are no gaps
          const indexMap = new Map<number, number>();
          generated.citedIndices.forEach((oldIdx, pos) => {
            indexMap.set(oldIdx, pos + 1);
          });

          answerText = generated.answer.replace(/\[(\d+)\]/g, (full, numStr) => {
            const mapped = indexMap.get(Number(numStr));
            return mapped ? `[${mapped}]` : '';
          });

          citations = generated.citedIndices.map((oldIdx, pos) => {
            const chunk = retrievalResult.chunks[oldIdx - 1];
            return {
              index: pos + 1,
              chunkId: chunk.chunkId,
              documentId: chunk.documentId,
              documentTitle: chunk.documentTitle,
              versionId: chunk.versionId,
              versionNumber: chunk.versionNumber,
              pageNumber: chunk.pageNumber,
              sectionTitle: chunk.sectionTitle,
              contentType: chunk.contentType,
              snippet: chunk.content,
              score: Number(chunk.vectorScore.toFixed(3)),
            };
          });
        }
      }
    }

    const assistantMsgRes = await this.db.query<{
      id: string;
      created_at: Date;
    }>(
      `INSERT INTO messages (
         conversation_id, user_id, role, content, abstained, confidence_score, citations, chart
       )
       VALUES ($1, $2, 'assistant', $3, $4, $5, $6::jsonb, $7::jsonb)
       RETURNING id, created_at`,
      [
        conversationId,
        userId,
        answerText,
        abstained,
        confidenceScore,
        JSON.stringify(citations),
        chart ? JSON.stringify(chart) : null,
      ],
    );

    const nextTitle =
      convo.title === 'New Chat' && priorMessages.length === 0
        ? question.trim().slice(0, 60) + (question.trim().length > 60 ? '...' : '')
        : convo.title;

    await this.db.query(
      `UPDATE conversations
       SET title = $1, updated_at = now()
       WHERE id = $2 AND user_id = $3`,
      [nextTitle, conversationId, userId],
    );

    const assistantMessage: MessageDto = {
      id: assistantMsgRes.rows[0].id,
      conversationId,
      role: 'assistant',
      content: answerText,
      abstained,
      confidenceScore,
      citations,
      chart,
      createdAt: assistantMsgRes.rows[0].created_at.toISOString(),
    };

    return {
      userMessage,
      assistantMessage,
      conversationTitle: nextTitle,
    };
  }
}

