import { BadRequestException, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as mammoth from 'mammoth';
import * as path from 'path';
// eslint-disable-next-line @typescript-eslint/no-require-imports
const pdfParse = require('pdf-parse');
import { ParsedBlock } from './chunker.service';

export interface ParsedDocumentResult {
  pageCount: number;
  blocks: ParsedBlock[];
}

const SUPPORTED_EXTENSIONS = new Set([
  '.pdf',
  '.docx',
  '.csv',
  '.tsv',
  '.txt',
  '.md',
  '.markdown',
  '.json',
]);

@Injectable()
export class ParserService {
  private readonly logger = new Logger(ParserService.name);

  constructor(private readonly configService: ConfigService) {}

  isSupportedFilename(filename: string): boolean {
    const ext = path.extname(filename.toLowerCase());
    return SUPPORTED_EXTENSIONS.has(ext);
  }

  async parseBuffer(
    buffer: Buffer,
    filename: string,
  ): Promise<ParsedDocumentResult> {
    const ext = path.extname(filename.toLowerCase());
    if (!SUPPORTED_EXTENSIONS.has(ext)) {
      throw new BadRequestException(
        `Unsupported file type "${ext}". Supported: PDF, DOCX, CSV, TSV, MD, TXT, JSON.`,
      );
    }

    const parserUrl = this.configService.get<string>('PARSER_URL')?.trim();
    if (parserUrl && (ext === '.pdf' || ext === '.docx' || ext === '.csv' || ext === '.tsv')) {
      try {
        const form = new FormData();
        const blob = new Blob([new Uint8Array(buffer)]);
        form.append('file', blob, filename);

        const res = await fetch(`${parserUrl.replace(/\/+$/, '')}/parse`, {
          method: 'POST',
          body: form,
        });
        if (res.ok) {
          const data = (await res.json()) as ParsedDocumentResult;
          if (Array.isArray(data.blocks)) {
            return data;
          }
        } else {
          this.logger.warn(
            `Parser sidecar returned ${res.status} for ${filename}; using Node fallback.`,
          );
        }
      } catch (err) {
        this.logger.warn(
          `Parser sidecar unavailable for ${filename} (${(err as Error).message}); using Node fallback.`,
        );
      }
    }

    return this.parseFallback(buffer, ext);
  }

  private async parseFallback(
    buffer: Buffer,
    ext: string,
  ): Promise<ParsedDocumentResult> {
    if (ext === '.pdf') {
      const pageBlocks: ParsedBlock[] = [];
      let pageCounter = 0;

      const parsed = await pdfParse(new Uint8Array(buffer), {
        pagerender: async (pageData: {
          getTextContent: () => Promise<{
            items: Array<{ str: string; transform: number[] }>;
          }>;
        }) => {
          pageCounter += 1;
          const content = await pageData.getTextContent();
          const linesByY = new Map<number, Array<{ x: number; str: string }>>();

          for (const item of content.items) {
            const text = item.str?.trim();
            if (!text) continue;
            const y = Math.round(item.transform[5] / 3) * 3;
            const x = item.transform[4];
            const row = linesByY.get(y) || [];
            row.push({ x, str: text });
            linesByY.set(y, row);
          }

          const sortedLines = Array.from(linesByY.entries())
            .sort((a, b) => b[0] - a[0])
            .map(([, items]) =>
              items
                .sort((a, b) => a.x - b.x)
                .map((i) => i.str)
                .join(' '),
            );

          const pageText = sortedLines.join('\n').trim();
          if (pageText) {
            pageBlocks.push({
              pageNumber: pageCounter,
              type: 'text',
              content: pageText,
            });
          }
          return pageText;
        },
      });

      if (pageBlocks.length === 0 && parsed.text?.trim()) {
        pageBlocks.push({
          pageNumber: 1,
          type: 'text',
          content: parsed.text.trim(),
        });
      }

      return {
        pageCount: parsed.numpages || Math.max(1, pageBlocks.length),
        blocks: pageBlocks,
      };
    }

    if (ext === '.docx') {
      const res = await mammoth.extractRawText({ buffer });
      const text = res.value.trim();
      return {
        pageCount: 1,
        blocks: text ? [{ pageNumber: 1, type: 'text', content: text }] : [],
      };
    }

    if (ext === '.csv' || ext === '.tsv') {
      const delimiter = ext === '.tsv' ? '\t' : ',';
      const md = this.delimitedToMarkdownTable(
        buffer.toString('utf8'),
        delimiter,
      );
      return {
        pageCount: 1,
        blocks: md ? [{ pageNumber: 1, type: 'table', content: md }] : [],
      };
    }

    const text = buffer.toString('utf8').trim();
    return {
      pageCount: 1,
      blocks: text ? [{ pageNumber: 1, type: 'text', content: text }] : [],
    };
  }

  private delimitedToMarkdownTable(raw: string, delimiter: string): string {
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return '';

    const rows = lines.map((line) => this.splitDelimitedLine(line, delimiter));
    const colCount = Math.max(...rows.map((r) => r.length));
    if (colCount === 0) return '';

    const normalized = rows.map((r) => [
      ...r.map((c) => c.replace(/\|/g, '\\|').trim()),
      ...new Array(colCount - r.length).fill(''),
    ]);

    const header = `| ${normalized[0].join(' | ')} |`;
    const sep = `| ${new Array(colCount).fill('---').join(' | ')} |`;
    const body = normalized
      .slice(1)
      .map((r) => `| ${r.join(' | ')} |`);

    return [header, sep, ...body].join('\n');
  }

  private splitDelimitedLine(line: string, delimiter: string): string[] {
    if (delimiter === '\t') {
      return line.split('\t');
    }
    const cells: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        cells.push(current);
        current = '';
      } else {
        current += ch;
      }
    }
    cells.push(current);
    return cells;
  }
}

