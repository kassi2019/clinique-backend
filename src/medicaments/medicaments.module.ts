import { Module } from '@nestjs/common';
import { ImpressionModule } from '../impression/impression.module';
import { MedicamentsController } from './medicaments.controller';

@Module({
  imports: [ImpressionModule], // étiquettes code-barres
  controllers: [MedicamentsController],
})
export class MedicamentsModule {}
