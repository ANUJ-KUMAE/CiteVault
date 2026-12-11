import { ChunkerService } from './chunker.service';

describe('ChunkerService', () => {
  let service: ChunkerService;

  beforeEach(() => {
    service = new ChunkerService();
  });

  it('keeps small markdown tables intact as a single table chunk', () => {
    const table = [
      '| Plan | Monthly Price | Seats |',
      '| --- | --- | --- |',
      '| Starter | $19 | 5 |',
      '| Pro | $49 | 25 |',
    ].join('\n');

    const chunks = service.chunkBlocks([
      { pageNumber: 3, type: 'text', content: '# Pricing Schedule' },
      { pageNumber: 3, type: 'table', content: table },
    ]);

    const tableChunk = chunks.find((c) => c.contentType === 'table');
    expect(tableChunk).toBeDefined();
    expect(tableChunk?.pageNumber).toBe(3);
    expect(tableChunk?.sectionTitle).toBe('Pricing Schedule');
    expect(tableChunk?.content).toBe(table);
  });

  it('splits oversized markdown tables by rows while repeating header rows', () => {
    const header = '| SKU | Description | Unit Cost |\n| --- | --- | --- |';
    const rows = Array.from({ length: 40 }, (_, i) => {
      return `| SKU-${1000 + i} | Enterprise hardware module number ${i} | $${(i + 1) * 15} |`;
    });
    const bigTable = `${header}\n${rows.join('\n')}`;

    const chunks = service.chunkBlocks(
      [{ pageNumber: 7, type: 'table', content: bigTable }],
      { maxTableChars: 650 },
    );

    expect(chunks.length).toBeGreaterThan(2);
    for (const chunk of chunks) {
      expect(chunk.contentType).toBe('table');
      expect(chunk.pageNumber).toBe(7);
      expect(chunk.content.startsWith(header)).toBe(true);
    }
  });
});

