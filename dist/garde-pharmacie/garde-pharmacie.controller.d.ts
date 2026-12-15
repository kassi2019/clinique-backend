import { PrismaService } from '../prisma/prisma.service';
import { GardePharmacieService } from './garde-pharmacie.service';
export declare class GardePharmacieController {
    private gardeService;
    private prisma;
    constructor(gardeService: GardePharmacieService, prisma: PrismaService);
    etat(req: any): Promise<{
        soumis: boolean;
        statut: string;
        garde: any;
        passation?: undefined;
    } | {
        soumis: boolean;
        statut: string;
        garde: {
            id: number;
            statut: string;
            debut: Date;
            priseLe: Date;
        };
        passation: any;
    }>;
    ouvrir(req: any, dto: {
        forcer?: boolean;
    }): Promise<{
        soumis: boolean;
        statut: string;
        garde: any;
        passation?: undefined;
    } | {
        soumis: boolean;
        statut: string;
        garde: {
            id: number;
            statut: string;
            debut: Date;
            priseLe: Date;
        };
        passation: any;
    }>;
    cloturer(req: any): Promise<{
        cloturee: boolean;
        message: string;
        gardeId?: undefined;
    } | {
        cloturee: boolean;
        gardeId: number;
        message: string;
    }>;
    valider(req: any, dto: {
        lignes?: {
            ligneId: number;
            stockVerifie?: number | null;
            observation?: string | null;
        }[];
    }): Promise<{
        valide: boolean;
        gardeId: number;
        passationId: number;
        nbEcarts: number;
    }>;
    rapport(req: any, debut?: string, fin?: string): Promise<{
        enCours: {
            id: number;
            titulaire: string;
            statut: string;
            debut: Date;
        };
        gardes: {
            id: number;
            titulaire: string;
            debut: Date;
            clotureLe: Date;
            clotureMode: string;
            cloturePar: string;
            passationStatut: string;
            reprisePar: string;
            repriseLe: Date;
            nbEcarts: number;
            manquants: number;
            excedents: number;
            recettes: any;
            ventes: any;
            ecarts: {
                medicament: string;
                numeroLot: string;
                stockSysteme: number;
                stockVerifie: number;
                ecart: number;
                observation: string;
            }[];
        }[];
        parAgent: {
            titulaire: string;
            gardes: number;
            nonCloturees: number;
            ecarts: number;
            manquants: number;
            excedents: number;
        }[];
    }>;
    fiche(req: any, id: number): Promise<{
        id: number;
        titulaire: string;
        titulaireMatricule: string;
        debut: Date;
        clotureLe: Date;
        clotureMode: string;
        cloturePar: string;
        passationStatut: string;
        reprisePar: string;
        repriseLe: Date;
        nbEcarts: number;
        duplicata: boolean;
        recap: any;
        lignes: {
            id: number;
            ordre: number;
            medicamentId: number;
            lotId: number;
            medicament: string;
            forme: string;
            dosage: string;
            numeroLot: string;
            datePeremption: Date;
            stockSysteme: number;
            stockVerifie: number;
            ecart: number;
            observation: string;
        }[];
    }>;
}
