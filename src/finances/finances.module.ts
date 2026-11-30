import { Module } from '@nestjs/common';
import { AffectationModule } from '../affectation/affectation.module';
import { FinancesController } from './finances.controller';
import { FinancesGuard } from './finances.guard';
import { FinancesService } from './finances.service';
import { PaieController } from './paie.controller';
import { PaieService } from './paie.service';

@Module({
  imports: [AffectationModule],
  controllers: [FinancesController, PaieController],
  providers: [FinancesService, FinancesGuard, PaieService],
})
export class FinancesModule {}
