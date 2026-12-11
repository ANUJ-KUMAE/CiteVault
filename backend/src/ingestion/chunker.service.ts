import { Injectable } from '@nestjs/common';

export interface ParsedBlock {
  pageNumber: number;
  type: 'text' | 'table';
  content: string;
}

export interface ChunkCandidate {
  chunkIndex: number;
  pageNumber: number;
  sectionTitle: string | null;
  contentType: 'text' | 'table';
  content: string;
  tokenEstimate: number;
}

export interface ChunkOptions {
  maxTextChars?: number;
  overlapChars?: number;
  maxTableChars?: number;
}

@Injectable()
export class ChunkerService {
  chunkBlocks(
    blocks: ParsedBlock[],
    options: ChunkOptions = {},
  ): ChunkCandidate[] {
    const maxTextChars = options.maxTextChars ?? 1200;
    const overlapChars = options.overlapChars ?? 180;
    const maxTableChars = options.maxTableChars ?? 2200;

    const chunks: ChunkCandidate[] = [];
    let currentSection: string | null = null;
    let chunkIndex = 0;

    for (const block of blocks) {
      const trimmed = block.content.trim();
      if (!trimmed) continue;

      if (block.type === 'table') {
        const tableChunks = this.splitMarkdownTable(trimmed, maxTableChars);
        for (const content of tableChunks) {
          chunks.push({
            chunkIndex: chunkIndex++,
            pageNumber: block.pageNumber,
            sectionTitle: currentSection,
            contentType: 'table',
            content,
            tokenEstimate: Math.ceil(content.length / 4),
          });
        }
        continue;
      }

      const paragraphs = trimmed
        .split(/\n{2,}/)
        .map((p) => p.trim())
        .filter(Boolean);

      let buffer = '';
      let bufferSection = currentSection;

      const flushBuffer = () => {
        const out = buffer.trim();
        if (!out) return;
        chunks.push({
          chunkIndex: chunkIndex++,
          pageNumber: block.pageNumber,
          sectionTitle: bufferSection,
          contentType: 'text',
          content: out,
          tokenEstimate: Math.ceil(out.length / 4),
        });
      };

      for (const para of paragraphs) {
        const detectedHeading = this.detectHeading(para);
        if (detectedHeading && buffer.trim().length > 0) {
          flushBuffer();
          const tail = this.extractTailOverlap(buffer, overlapChars);
          buffer = tail ? `${tail}\n\n` : '';
          currentSection = detectedHeading;
          bufferSection = currentSection;
        } else if (detectedHeading) {
          currentSection = detectedHeading;
          if (!buffer) {
            bufferSection = currentSection;
          }
        }

        if (para.length > maxTextChars) {
          if (buffer.trim()) {
            flushBuffer();
            buffer = '';
          }
          const subPieces = this.splitLongParagraph(para, maxTextChars, overlapChars);
          for (const piece of subPieces) {
            chunks.push({
              chunkIndex: chunkIndex++,
              pageNumber: block.pageNumber,
              sectionTitle: currentSection,
              contentType: 'text',
              content: piece,
              tokenEstimate: Math.ceil(piece.length / 4),
            });
          }
          continue;
        }

        const candidate = buffer ? `${buffer}\n\n${para}` : para;
        if (candidate.length > maxTextChars && buffer.trim()) {
          flushBuffer();
          const overlap = this.extractTailOverlap(buffer, overlapChars);
          buffer = overlap ? `${overlap}\n\n${para}` : para;
          bufferSection = currentSection;
        } else {
          buffer = candidate;
        }
      }

      if (buffer.trim()) {
        flushBuffer();
      }
    }

    return chunks;
  }

  /**
   * Splits oversized Markdown tables strictly along row boundaries and repeats
   * the Markdown header + separator rows in every resulting chunk so columns
   * never lose their meaning.
   */
  splitMarkdownTable(markdownTable: string, maxChars: number): string[] {
    if (markdownTable.length <= maxChars) {
      return [markdownTable];
    }

    const lines = markdownTable
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length <= 3) {
      return [markdownTable];
    }

    const headerLines = lines.slice(0, 2);
    const hasSeparator = /^\|[\s\-:|]+\|$/.test(headerLines[1]);
    const headerBlock = hasSeparator ? headerLines.join('\n') : lines[0];
    const bodyRows = hasSeparator ? lines.slice(2) : lines.slice(1);

    const results: string[] = [];
    let currentRows: string[] = [];
    let currentLen = headerBlock.length;

    for (const row of bodyRows) {
      const nextLen = currentLen + 1 + row.length;
      if (nextLen > maxChars && currentRows.length > 0) {
        results.push(`${headerBlock}\n${currentRows.join('\n')}`);
        currentRows = [row];
        currentLen = headerBlock.length + 1 + row.length;
      } else {
        currentRows.push(row);
        currentLen = nextLen;
      }
    }

    if (currentRows.length > 0) {
      results.push(`${headerBlock}\n${currentRows.join('\n')}`);
    }

    return results.length > 0 ? results : [markdownTable];
  }

  private detectHeading(paragraph: string): string | null {
    const firstLine = paragraph.split('\n')[0].trim();
    if (firstLine.length > 110 || firstLine.length < 3) return null;

    const mdMatch = /^#{1,4}\s+(.+)$/.exec(firstLine);
    if (mdMatch) return mdMatch[1].trim();

    if (/^\d+(\.\d+){0,3}\s+[A-Z][A-Za-z0-9\s,&/-]{2,}$/.test(firstLine)) {
      return firstLine;
    }

    if (
      paragraph.indexOf('\n') === -1 &&
      /^[A-Z0-9][A-Z0-9\s,&/-]{3,70}$/.test(firstLine) &&
      /[A-Z]{2}/.test(firstLine)
    ) {
      return firstLine;
    }

    return null;
  }

  private splitLongParagraph(
    text: string,
    maxChars: number,
    overlapChars: number,
  ): string[] {
    const sentences = text.split(/(?<=[.!?])\s+/);
    const out: string[] = [];
    let buf = '';

    for (const sentence of sentences) {
      if (sentence.length > maxChars) {
        if (buf.trim()) {
          out.push(buf.trim());
          buf = '';
        }
        let start = 0;
        while (start < sentence.length) {
          out.push(sentence.slice(start, start + maxChars).trim());
          if (start + maxChars >= sentence.length) break;
          start += maxChars - overlapChars;
        }
        continue;
      }

      const next = buf ? `${buf} ${sentence}` : sentence;
      if (next.length > maxChars && buf.trim()) {
        out.push(buf.trim());
        const overlap = this.extractTailOverlap(buf, overlapChars);
        buf = overlap ? `${overlap} ${sentence}` : sentence;
      } else {
        buf = next;
      }
    }

    if (buf.trim()) out.push(buf.trim());
    return out;
  }

  private extractTailOverlap(text: string, overlapChars: number): string {
    const clean = text.trim();
    if (clean.length <= overlapChars) return clean;
    const slice = clean.slice(-overlapChars);
    const spaceIdx = slice.indexOf(' ');
    return spaceIdx > 0 ? slice.slice(spaceIdx + 1).trim() : slice.trim();
  }
}

