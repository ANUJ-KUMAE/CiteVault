import { Injectable, Logger, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Pool, PoolClient, QueryResult, QueryResultRow } from 'pg';

@Injectable()
export class DatabaseService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(DatabaseService.name);
  private pool: Pool;
  public hasPgVector = false;

  constructor(private readonly configService: ConfigService) {
    const dbHost = this.configService.get<string>('DB_HOST')?.trim();
    if (dbHost) {
      const sslEnabled =
        (this.configService.get<string>('DB_SSL') || 'false').toLowerCase() ===
        'true';
      this.pool = new Pool({
        host: dbHost,
        port: Number(this.configService.get<string>('DB_PORT') || '5432'),
        user: this.configService.get<string>('DB_USER') || 'postgres',
        password: this.configService.get<string>('DB_PASSWORD') || '',
        database: this.configService.get<string>('DB_NAME') || 'virallens',
        ssl: sslEnabled ? { rejectUnauthorized: false } : false,
        max: Number(this.configService.get<string>('DB_POOL_MAX') || '10'),
      });
    } else {
      const connectionString =
        this.configService.get<string>('DATABASE_URL') ||
        'postgresql://virallens:virallens_dev_password@localhost:5432/virallens';
      this.pool = new Pool({ connectionString });
    }
  }

  async onModuleInit(): Promise<void> {
    if (process.env.NODE_ENV === 'test' && process.env.SKIP_DB_INIT === 'true') {
      return;
    }
    await this.waitForConnection();
    await this.runMigrations();
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }

  private async waitForConnection(maxRetries = 15, delayMs = 1500): Promise<void> {
    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      try {
        await this.pool.query('SELECT 1');
        return;
      } catch (err) {
        if (attempt === maxRetries) {
          throw err;
        }
        this.logger.warn(
          `Waiting for PostgreSQL (attempt ${attempt}/${maxRetries})...`,
        );
        await new Promise((resolve) => setTimeout(resolve, delayMs));
      }
    }
  }

  async runMigrations(): Promise<void> {
    const extCheck = await this.pool.query(
      `SELECT 1 FROM pg_available_extensions WHERE name = 'vector'`,
    );
    this.hasPgVector = extCheck.rows.length > 0;

    if (this.hasPgVector) {
      await this.pool.query('CREATE EXTENSION IF NOT EXISTS vector;');
    } else {
      this.logger.warn(
        'pgvector extension not available on this PostgreSQL instance; using float8[] embeddings with exact cosine similarity fallback.',
      );
    }

    const embeddingColumnDef = this.hasPgVector
      ? 'vector(1536) NOT NULL'
      : 'DOUBLE PRECISION[] NOT NULL';

    await this.pool.query(`
      CREATE EXTENSION IF NOT EXISTS pgcrypto;

      CREATE TABLE IF NOT EXISTS users (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email TEXT UNIQUE NOT NULL,
        name TEXT NOT NULL,
        password_hash TEXT NOT NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS documents (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        normalized_title TEXT NOT NULL,
        active_version_id UUID NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (user_id, normalized_title)
      );

      CREATE TABLE IF NOT EXISTS document_versions (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        version_number INT NOT NULL,
        file_name TEXT NOT NULL,
        mime_type TEXT NOT NULL,
        file_size BIGINT NOT NULL,
        storage_path TEXT NOT NULL,
        sha256 TEXT NOT NULL,
        is_active BOOLEAN NOT NULL DEFAULT false,
        status TEXT NOT NULL DEFAULT 'processing',
        error_message TEXT NULL,
        page_count INT NOT NULL DEFAULT 0,
        chunk_count INT NOT NULL DEFAULT 0,
        summary TEXT NULL,
        key_topics JSONB NOT NULL DEFAULT '[]'::jsonb,
        suggested_questions JSONB NOT NULL DEFAULT '[]'::jsonb,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        UNIQUE (document_id, version_number)
      );

      CREATE TABLE IF NOT EXISTS document_chunks (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        document_id UUID NOT NULL REFERENCES documents(id) ON DELETE CASCADE,
        version_id UUID NOT NULL REFERENCES document_versions(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        chunk_index INT NOT NULL,
        page_number INT NOT NULL DEFAULT 1,
        section_title TEXT NULL,
        content_type TEXT NOT NULL DEFAULT 'text',
        content TEXT NOT NULL,
        token_estimate INT NOT NULL DEFAULT 0,
        metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
        search_vector TSVECTOR GENERATED ALWAYS AS (
          to_tsvector('english', coalesce(section_title, '') || ' ' || content)
        ) STORED,
        embedding ${embeddingColumnDef},
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS conversations (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        title TEXT NOT NULL,
        scoped_document_ids JSONB NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
        updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      CREATE TABLE IF NOT EXISTS messages (
        id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        conversation_id UUID NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
        user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        role TEXT NOT NULL,
        content TEXT NOT NULL,
        abstained BOOLEAN NOT NULL DEFAULT false,
        confidence_score DOUBLE PRECISION NULL,
        citations JSONB NOT NULL DEFAULT '[]'::jsonb,
        chart JSONB NULL,
        created_at TIMESTAMPTZ NOT NULL DEFAULT now()
      );

      ALTER TABLE messages ADD COLUMN IF NOT EXISTS chart JSONB NULL;

      CREATE INDEX IF NOT EXISTS idx_documents_user ON documents(user_id);
      CREATE INDEX IF NOT EXISTS idx_versions_doc_active ON document_versions(document_id, is_active);
      CREATE INDEX IF NOT EXISTS idx_versions_user_active ON document_versions(user_id, is_active, status);
      CREATE INDEX IF NOT EXISTS idx_chunks_user_version ON document_chunks(user_id, version_id);
      CREATE INDEX IF NOT EXISTS idx_chunks_search_vector ON document_chunks USING GIN (search_vector);
      CREATE INDEX IF NOT EXISTS idx_conversations_user ON conversations(user_id, updated_at DESC);
      CREATE INDEX IF NOT EXISTS idx_messages_convo ON messages(conversation_id, created_at ASC);
    `);

    if (this.hasPgVector) {
      await this.pool.query(
        'CREATE INDEX IF NOT EXISTS idx_chunks_embedding_hnsw ON document_chunks USING hnsw (embedding vector_cosine_ops);',
      );
    }
    this.logger.log(
      `Database schema initialized (pgvector=${this.hasPgVector})`,
    );
  }

  query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    params: unknown[] = [],
  ): Promise<QueryResult<T>> {
    return this.pool.query<T>(text, params);
  }

  async withTransaction<T>(fn: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const result = await fn(client);
      await client.query('COMMIT');
      return result;
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}

