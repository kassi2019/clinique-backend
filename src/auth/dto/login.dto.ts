import { IsBoolean, IsNotEmpty, IsOptional, IsString } from 'class-validator';

export class LoginDto {
  @IsString()
  @IsNotEmpty()
  matricule: string;

  @IsString()
  @IsNotEmpty()
  motDePasse: string;

  /** Pharmacie : déconnecter l'utilisateur actuellement en garde (après confirmation). */
  @IsOptional()
  @IsBoolean()
  forcerDeconnexion?: boolean;
}
