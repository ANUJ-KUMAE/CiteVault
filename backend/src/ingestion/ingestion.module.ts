import { Global, Module } from '@nestjs/common';
import { ChunkerService } from './chunker.service';
import { ParserService } from './parser.service';

@Global()
@Module({
  providers: [ChunkerService, ParserService],
  exports: [ChunkerService, ParserService],
})
export class IngestionModule {}

