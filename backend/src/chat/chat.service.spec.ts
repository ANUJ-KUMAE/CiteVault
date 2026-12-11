import { ChatService } from './chat.service';

describe('ChatService & grounded abstention', () => {
  it('abstains cleanly when retrieval confidence is insufficient and never fabricates citations', async () => {
    const insertedMessages: Array<{ content: string; abstained: boolean; citations: string }> = [];

    const mockDb = {
      query: jest.fn(async (sql: string, params: unknown[] = []) => {
        if (sql.includes('FROM conversations WHERE id = $1 AND user_id = $2')) {
          return {
            rows: [{ id: 'convo-1', title: 'New Chat', scoped_document_ids: null }],
          };
        }
        if (sql.includes('FROM messages')) {
          return { rows: [] };
        }
        if (sql.includes("INSERT INTO messages (conversation_id, user_id, role, content)")) {
          return { rows: [{ id: 'msg-user-1', created_at: new Date() }] };
        }
        if (sql.includes('COUNT(*)::text AS count')) {
          return { rows: [{ count: '1' }] };
        }
        if (sql.includes('INSERT INTO messages')) {
          insertedMessages.push({
            content: String(params[2]),
            abstained: Boolean(params[3]),
            citations: String(params[5]),
          });
          return { rows: [{ id: 'msg-assistant-1', created_at: new Date() }] };
        }
        return { rows: [] };
      }),
    };

    const mockRetrieval = {
      retrieve: jest.fn(async () => ({
        chunks: [],
        shouldAbstain: true,
        confidenceScore: 0.08,
        abstentionReason: 'Low relevance',
      })),
    };

    const mockLlm = {
      answerGroundedQuestion: jest.fn(),
    };

    const service = new ChatService(
      mockDb as never,
      mockRetrieval as never,
      mockLlm as never,
    );

    const res = await service.askQuestion({
      userId: 'user-1',
      conversationId: 'convo-1',
      question: 'What is the secret merger valuation?',
    });

    expect(mockLlm.answerGroundedQuestion).not.toHaveBeenCalled();
    expect(res.assistantMessage.abstained).toBe(true);
    expect(res.assistantMessage.citations).toEqual([]);
    expect(insertedMessages[0].abstained).toBe(true);
  });

  it('remaps cited indices sequentially and attaches exact source metadata', async () => {
    const mockDb = {
      query: jest.fn(async (sql: string) => {
        if (sql.includes('FROM conversations WHERE id = $1 AND user_id = $2')) {
          return {
            rows: [{ id: 'convo-1', title: 'New Chat', scoped_document_ids: null }],
          };
        }
        if (sql.includes('FROM messages')) {
          return { rows: [] };
        }
        if (sql.includes("INSERT INTO messages (conversation_id, user_id, role, content)")) {
          return { rows: [{ id: 'msg-user-1', created_at: new Date() }] };
        }
        if (sql.includes('COUNT(*)::text AS count')) {
          return { rows: [{ count: '2' }] };
        }
        if (sql.includes('INSERT INTO messages')) {
          return { rows: [{ id: 'msg-assistant-1', created_at: new Date() }] };
        }
        return { rows: [] };
      }),
    };

    const mockRetrieval = {
      retrieve: jest.fn(async () => ({
        chunks: [
          {
            chunkId: 'chunk-a',
            documentId: 'doc-a',
            documentTitle: 'msa.pdf',
            versionId: 'ver-a2',
            versionNumber: 2,
            pageNumber: 4,
            sectionTitle: 'SLA Credits',
            contentType: 'table',
            content: '| Uptime | Credit |\n| --- | --- |\n| <99.9% | 10% |',
            vectorScore: 0.88,
            ftsScore: 0.5,
            rrfScore: 0.03,
          },
          {
            chunkId: 'chunk-b',
            documentId: 'doc-b',
            documentTitle: 'handbook.pdf',
            versionId: 'ver-b1',
            versionNumber: 1,
            pageNumber: 9,
            sectionTitle: 'PTO',
            contentType: 'text',
            content: 'Unused chunk',
            vectorScore: 0.4,
            ftsScore: 0,
            rrfScore: 0.01,
          },
          {
            chunkId: 'chunk-c',
            documentId: 'doc-a',
            documentTitle: 'msa.pdf',
            versionId: 'ver-a2',
            versionNumber: 2,
            pageNumber: 5,
            sectionTitle: 'Termination',
            contentType: 'text',
            content: 'Notice period is 30 days.',
            vectorScore: 0.82,
            ftsScore: 0.3,
            rrfScore: 0.02,
          },
        ],
        shouldAbstain: false,
        confidenceScore: 0.91,
      })),
    };

    const mockLlm = {
      answerGroundedQuestion: jest.fn(async () => ({
        cannotAnswer: false,
        answer: 'Uptime below 99.9% grants a 10% credit [1], and termination requires 30 days notice [3].',
        citedIndices: [1, 3],
        chart: {
          type: 'bar' as const,
          title: 'SLA Credits',
          unit: '%',
          data: [{ label: 'Growth', value: 10 }],
        },
      })),
    };

    const service = new ChatService(
      mockDb as never,
      mockRetrieval as never,
      mockLlm as never,
    );

    const res = await service.askQuestion({
      userId: 'user-1',
      conversationId: 'convo-1',
      question: 'What are SLA credits and notice period?',
    });

    expect(res.assistantMessage.abstained).toBe(false);
    expect(res.assistantMessage.chart).toEqual({
      type: 'bar',
      title: 'SLA Credits',
      unit: '%',
      data: [{ label: 'Growth', value: 10 }],
    });
    expect(res.assistantMessage.content).toContain('[1]');
    expect(res.assistantMessage.content).toContain('[2]');
    expect(res.assistantMessage.content).not.toContain('[3]');
    expect(res.assistantMessage.citations).toHaveLength(2);
    expect(res.assistantMessage.citations[0]).toMatchObject({
      index: 1,
      documentTitle: 'msa.pdf',
      versionNumber: 2,
      pageNumber: 4,
    });
    expect(res.assistantMessage.citations[1]).toMatchObject({
      index: 2,
      documentTitle: 'msa.pdf',
      versionNumber: 2,
      pageNumber: 5,
    });
  });
});

