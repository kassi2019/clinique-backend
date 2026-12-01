import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { Onglet } from '../auth/onglet.decorator';
import { OngletGuard } from '../auth/onglet.guard';
import { FinancesGuard } from './finances.guard';
import { MODES_PAIEMENT_PAIE, MOIS_PAIE, PaieService } from './paie.service';

const MESSAGE_MOIS = 'Mois invalide (AAAA-MM).';

class MoisDto {
  @Type(() => Number) @IsInt({ message: 'Clinique non précisée.' }) cliniqueId: number;
  @IsString() @Matches(MOIS_PAIE, { message: MESSAGE_MOIS }) mois: string;
}
class NouveauBulletinDto {
  @Type(() => Number) @IsInt({ message: 'Choisissez le membre du personnel.' }) personnelId: number;
  @IsString() @Matches(MOIS_PAIE, { message: MESSAGE_MOIS }) mois: string;
}
class SalaireDto {
  @Type(() => Number) @IsNumber({}, { message: 'Salaire invalide.' }) @Min(0, { message: 'Salaire négatif.' })
  salaireBase: number;
}
class LigneDto {
  @IsIn(['PRIME', 'RETENUE'], { message: 'Type de ligne inconnu.' }) type: 'PRIME' | 'RETENUE';
  @IsString()
  @IsNotEmpty({ message: 'Le libellé de chaque prime ou retenue est obligatoire.' })
  @MaxLength(100)
  libelle: string;
  @Type(() => Number) @IsNumber({}, { message: 'Montant invalide.' }) @Min(0, { message: 'Montant négatif.' })
  montant: number;
}
class ModifierBulletinDto {
  @IsOptional() @Type(() => Number) @IsNumber() @Min(0) salaireBase?: number;
  @IsOptional() @IsArray() @ArrayMaxSize(50) @ValidateNested({ each: true }) @Type(() => LigneDto) lignes?: LigneDto[];
  @IsOptional() @IsString() @MaxLength(255) observation?: string | null;
}
class LibelleDto {
  @IsString()
  @IsNotEmpty({ message: 'Le libellé est obligatoire.' })
  @MaxLength(100, { message: 'Libellé trop long (100 caractères au maximum).' })
  libelle: string;
  @IsIn(['PRIME', 'RETENUE'], { message: 'Choisissez le type : prime ou retenue.' }) type: 'PRIME' | 'RETENUE';
}
class ModifierLibelleDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'Le libellé est obligatoire.' })
  @MaxLength(100, { message: 'Libellé trop long (100 caractères au maximum).' })
  libelle?: string;
  @IsOptional() @IsIn(['PRIME', 'RETENUE'], { message: 'Choisissez le type : prime ou retenue.' }) type?: 'PRIME' | 'RETENUE';
  @IsOptional() @IsBoolean() actif?: boolean;
}
class PaiementDto {
  @IsDateString({}, { message: 'Date de paiement invalide.' }) datePaiement: string;
  @IsIn(MODES_PAIEMENT_PAIE, { message: 'Mode de paiement inconnu.' }) modePaiement: string;
}

const MOIS_ = 'FINANCES.PAIE_MOIS';
const SALAIRES = 'FINANCES.PAIE_SALAIRES';
const HISTORIQUE = 'FINANCES.PAIE_HISTORIQUE';
const PARAMETRES = 'FINANCES.PAIE_PARAMETRES';

/**
 * Gestion de la paie — module Finances, onglet « Gestion de la paie ».
 * Droits par sous-onglet (Paramétrage → Utilisateurs) : FINANCES.PAIE_MOIS (Paie du mois),
 * FINANCES.PAIE_SALAIRES (Salaires de base), FINANCES.PAIE_HISTORIQUE (Historique par agent),
 * FINANCES.PAIE_PARAMETRES (bouton « ⚙️ Paramètres » : libellés des primes et retenues).
 *   GET    /api/finances/paie/salaires?cliniqueId          personnel + salaire de base
 *   PATCH  /api/finances/paie/salaires/:personnelId        salaire de base
 *   GET    /api/finances/paie/bulletins?cliniqueId&mois | &personnelId&annee
 *   POST   /api/finances/paie/preparer {cliniqueId, mois}  bulletins du mois (personnel actif)
 *   POST   /api/finances/paie/bulletins {personnelId, mois}
 *   PATCH  /api/finances/paie/bulletins/:id                base, primes / retenues, observation (brouillon)
 *   DELETE /api/finances/paie/bulletins/:id                brouillon seulement
 *   POST   /api/finances/paie/bulletins/:id/valider | /brouillon | /payer {datePaiement, modePaiement}
 *   POST   /api/finances/paie/valider {cliniqueId, mois}   tous les brouillons du mois
 *   GET    /api/finances/paie/libelles                     libellés et leur type (actifs et inactifs)
 *   POST   /api/finances/paie/libelles {libelle, type}     + PATCH | DELETE /libelles/:id
 */
@UseGuards(JwtAuthGuard, FinancesGuard, OngletGuard)
@Onglet(MOIS_, SALAIRES, HISTORIQUE)
@Controller('finances/paie')
export class PaieController {
  constructor(private paie: PaieService) {}

  // Liste du personnel : utile aux trois sous-onglets
  @Get('salaires')
  salaires(@Query('cliniqueId', ParseIntPipe) cliniqueId: number) {
    return this.paie.salaires(cliniqueId);
  }

  @Onglet(SALAIRES)
  @Patch('salaires/:personnelId')
  modifierSalaire(@Param('personnelId', ParseIntPipe) id: number, @Body() dto: SalaireDto) {
    return this.paie.modifierSalaire(id, dto.salaireBase);
  }

  @Onglet(MOIS_, HISTORIQUE)
  @Get('bulletins')
  bulletins(
    @Query('cliniqueId', ParseIntPipe) cliniqueId: number,
    @Query('mois') mois?: string,
    @Query('personnelId') personnelId?: string,
    @Query('annee') annee?: string,
  ) {
    if (mois && !MOIS_PAIE.test(mois)) throw new BadRequestException(MESSAGE_MOIS);
    return this.paie.bulletins(cliniqueId, {
      mois: mois || undefined,
      personnelId: personnelId ? Number(personnelId) : undefined,
      annee: /^\d{4}$/.test(annee ?? '') ? annee : undefined,
    });
  }

  @Onglet(MOIS_)
  @Post('preparer')
  @HttpCode(200)
  preparer(@Body() dto: MoisDto) {
    return this.paie.preparer(dto.cliniqueId, dto.mois);
  }

  @Onglet(MOIS_)
  @Post('bulletins')
  nouveau(@Body() dto: NouveauBulletinDto) {
    return this.paie.nouveau(dto.personnelId, dto.mois);
  }

  // Un bulletin s'ouvre depuis « Paie du mois » ou « Historique par agent »
  @Onglet(MOIS_, HISTORIQUE)
  @Patch('bulletins/:id')
  modifier(@Param('id', ParseIntPipe) id: number, @Body() dto: ModifierBulletinDto) {
    return this.paie.modifier(id, dto);
  }

  @Onglet(MOIS_)
  @Delete('bulletins/:id')
  supprimer(@Param('id', ParseIntPipe) id: number) {
    return this.paie.supprimer(id);
  }

  @Onglet(MOIS_, HISTORIQUE)
  @Post('bulletins/:id/valider')
  @HttpCode(200)
  valider(@Param('id', ParseIntPipe) id: number) {
    return this.paie.changerStatut(id, 'valider');
  }

  @Onglet(MOIS_, HISTORIQUE)
  @Post('bulletins/:id/brouillon')
  @HttpCode(200)
  brouillon(@Param('id', ParseIntPipe) id: number) {
    return this.paie.changerStatut(id, 'brouillon');
  }

  @Onglet(MOIS_, HISTORIQUE)
  @Post('bulletins/:id/payer')
  @HttpCode(200)
  payer(@Param('id', ParseIntPipe) id: number, @Body() dto: PaiementDto) {
    return this.paie.changerStatut(id, 'payer', dto);
  }

  @Onglet(MOIS_)
  @Post('valider')
  @HttpCode(200)
  validerMois(@Body() dto: MoisDto) {
    return this.paie.validerMois(dto.cliniqueId, dto.mois);
  }

  // Lus aussi pour remplir les listes d'un bulletin
  @Onglet(MOIS_, HISTORIQUE, PARAMETRES)
  @Get('libelles')
  libelles() {
    return this.paie.libelles();
  }

  @Onglet(PARAMETRES)
  @Post('libelles')
  creerLibelle(@Body() dto: LibelleDto) {
    return this.paie.creerLibelle(dto);
  }

  @Onglet(PARAMETRES)
  @Patch('libelles/:id')
  modifierLibelle(@Param('id', ParseIntPipe) id: number, @Body() dto: ModifierLibelleDto) {
    return this.paie.modifierLibelle(id, dto);
  }

  @Onglet(PARAMETRES)
  @Delete('libelles/:id')
  supprimerLibelle(@Param('id', ParseIntPipe) id: number) {
    return this.paie.supprimerLibelle(id);
  }
}
