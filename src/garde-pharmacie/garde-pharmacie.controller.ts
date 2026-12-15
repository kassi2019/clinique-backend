import { Body, Controller, ForbiddenException, Get, Param, ParseIntPipe, Post, Query, Req, UseGuards } from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { PrismaService } from '../prisma/prisma.service';
import { GardePharmacieService } from './garde-pharmacie.service';

/** Garde et passation de la pharmacie (clôture, reprise, fiche de stock, rapport). */
@UseGuards(JwtAuthGuard)
@Controller('pharmacie-garde')
export class GardePharmacieController {
  constructor(
    private gardeService: GardePharmacieService,
    private prisma: PrismaService,
  ) {}

  /** État de la garde de l'utilisateur connecté. */
  @Get('etat')
  etat(@Req() req) {
    return this.gardeService.etat(req.user.id);
  }

  /** Ouvre (ou reprend) la garde ; `forcer` déconnecte le titulaire actuel. */
  @Post('ouvrir')
  ouvrir(@Req() req, @Body() dto: { forcer?: boolean }) {
    return this.gardeService.ouvrirPourUtilisateur(req.user.id, dto?.forcer === true);
  }

  /** « Clôturer ma garde » : photo du stock, ventes verrouillées. */
  @Post('cloturer')
  cloturer(@Req() req) {
    return this.gardeService.cloturer(req.user.id);
  }

  /** Validation de la reprise : saisie des seules lignes en écart. */
  @Post('reprise/valider')
  valider(
    @Req() req,
    @Body() dto: { lignes?: { ligneId: number; stockVerifie?: number | null; observation?: string | null }[] },
  ) {
    return this.gardeService.validerReprise(req.user.id, dto?.lignes ?? []);
  }

  /** Rapport des passations (administrateur). */
  @Get('rapport')
  async rapport(@Req() req, @Query('debut') debut?: string, @Query('fin') fin?: string) {
    if (req.user.role !== 'ADMINISTRATEUR') {
      throw new ForbiddenException("Rapport réservé à l'administrateur.");
    }
    const u = await this.prisma.utilisateur.findUnique({
      where: { id: req.user.id },
      select: { personnel: { select: { cliniqueId: true } } },
    });
    return this.gardeService.rapport(u?.personnel.cliniqueId ?? 0, debut, fin);
  }

  /** Fiche de stock d'une garde clôturée (impression ; DUPLICATA une fois validée). */
  @Get(':id/fiche')
  fiche(@Req() req, @Param('id', ParseIntPipe) id: number) {
    return this.gardeService.fiche(id, req.user);
  }
}
