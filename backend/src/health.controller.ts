import { Controller, Get } from '@nestjs/common';
import { DatabaseService } from './database/database.service';
import { LlmService } from './llm/llm.service';

@Controller('health')
export class HealthController {
  constructor(
    private readonly db: DatabaseService,
    private readonly llm: LlmService,
  ) {}

  @Get()
  async check() {
    let dbOk = false;
    try {
      await this.db.query('SELECT 1');
      dbOk = true;
    } catch {
      dbOk = false;
    }

    return {
      status: dbOk ? 'ok' : 'degraded',
      database: dbOk ? 'connected' : 'disconnected',
      pgvector: this.db.hasPgVector,
      llm: this.llm.getStatus(),
    };
  }
}

