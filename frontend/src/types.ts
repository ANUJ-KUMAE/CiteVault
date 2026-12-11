export interface User {
  id: string;
  email: string;
  name: string;
}

export interface LlmHealth {
  configured: boolean;
  provider: string;
  chatModel: string;
  embeddingModel: string;
  missingReason?: string;
}

export interface HealthResponse {
  status: string;
  database: string;
  llm: LlmHealth;
}

export interface DocumentSummary {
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

export interface DocumentVersion {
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

export interface DocumentDetail {
  id: string;
  title: string;
  activeVersionId: string | null;
  createdAt: string;
  updatedAt: string;
  versions: DocumentVersion[];
}

export interface DocumentChunkPreview {
  id: string;
  chunkIndex: number;
  pageNumber: number;
  sectionTitle: string | null;
  contentType: 'text' | 'table';
  content: string;
}

export interface Citation {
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

export interface ChartDataPoint {
  label: string;
  value: number;
}

export interface ChartSpec {
  type: 'bar' | 'line' | 'pie';
  title: string;
  xLabel?: string;
  yLabel?: string;
  unit?: string;
  data: ChartDataPoint[];
}

export interface Message {
  id: string;
  conversationId: string;
  role: 'user' | 'assistant';
  content: string;
  abstained: boolean;
  confidenceScore: number | null;
  citations: Citation[];
  chart?: ChartSpec | null;
  createdAt: string;
}

export interface Conversation {
  id: string;
  title: string;
  scopedDocumentIds: string[] | null;
  createdAt: string;
  updatedAt: string;
}

