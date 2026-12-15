import { Module } from '@nestjs/common';
import { GardePharmacieController } from './garde-pharmacie.controller';
import { GardePharmacieGuard } from './garde-pharmacie.guard';
import { GardePharmacieService } from './garde-pharmacie.service';

@Module({
  controllers: [GardePharmacieController],
  providers: [GardePharmacieService, GardePharmacieGuard],
  exports: [GardePharmacieService, GardePharmacieGuard],
})
export class GardePharmacieModule {}
