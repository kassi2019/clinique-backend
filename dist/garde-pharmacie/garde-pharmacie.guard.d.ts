import { CanActivate, ExecutionContext } from '@nestjs/common';
import { GardePharmacieService } from './garde-pharmacie.service';
export declare class GardePharmacieGuard implements CanActivate {
    private gardeService;
    constructor(gardeService: GardePharmacieService);
    canActivate(context: ExecutionContext): Promise<boolean>;
}
