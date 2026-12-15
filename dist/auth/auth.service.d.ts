import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../prisma/prisma.service';
import { AffectationService } from '../affectation/affectation.service';
import { GardePharmacieService } from '../garde-pharmacie/garde-pharmacie.service';
export declare class AuthService {
    private prisma;
    private jwt;
    private affectationService;
    private gardeService;
    constructor(prisma: PrismaService, jwt: JwtService, affectationService: AffectationService, gardeService: GardePharmacieService);
    private buildUser;
    login(matricule: string, motDePasse: string, forcerDeconnexion?: boolean): Promise<{
        access_token: string;
        user: {
            id: number;
            matricule: string;
            onglets: string[];
            role: {
                code: string;
                nom: string;
                signatureAutorisee: boolean;
                modules: {
                    code: string;
                    nom: string;
                    lecture: boolean;
                    ecriture: boolean;
                    validation: boolean;
                }[];
            };
            personnel: {
                id: number;
                matricule: string;
                nom: string;
                prenom: string;
                photo: string;
                fonction: string;
                service: {
                    nom: string;
                    code: string;
                };
            };
            clinique: {
                id: number;
                code: string;
                nom: string;
            };
        };
        gardePharmacie: {
            id: number;
            statut: string;
        };
    }>;
    me(userId: number): Promise<{
        id: number;
        matricule: string;
        onglets: string[];
        role: {
            code: string;
            nom: string;
            signatureAutorisee: boolean;
            modules: {
                code: string;
                nom: string;
                lecture: boolean;
                ecriture: boolean;
                validation: boolean;
            }[];
        };
        personnel: {
            id: number;
            matricule: string;
            nom: string;
            prenom: string;
            photo: string;
            fonction: string;
            service: {
                nom: string;
                code: string;
            };
        };
        clinique: {
            id: number;
            code: string;
            nom: string;
        };
    }>;
    changerMotDePasse(userId: number, motDePasseActuel: string, nouveauMotDePasse: string): Promise<{
        message: string;
    }>;
}
