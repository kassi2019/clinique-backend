import { CanActivate, ExecutionContext, ForbiddenException, Injectable } from '@nestjs/common';
import { GardePharmacieService } from './garde-pharmacie.service';

/**
 * Pharmacie : toute écriture (vente, sortie, entrée, inventaire…) exige une garde EN_COURS
 * pour l'utilisateur, c'est-à-dire une reprise de garde validée. L'administrateur passe toujours.
 * Les lectures (GET) restent libres.
 */
@Injectable()
export class GardePharmacieGuard implements CanActivate {
  constructor(private gardeService: GardePharmacieService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest();
    if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS') return true;
    if (!req.user) return false;
    if (await this.gardeService.peutEcrire(req.user)) return true;
    throw new ForbiddenException({
      statusCode: 403,
      code: 'GARDE_NON_PRISE',
      message:
        'Pharmacie verrouillée : validez la reprise de garde avant de vendre ou de sortir des produits (ou reconnectez-vous si votre garde est clôturée).',
    });
  }
}
