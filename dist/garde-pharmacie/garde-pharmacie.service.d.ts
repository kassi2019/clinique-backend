import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
export interface UtilisateurGarde {
    id: number;
    role: {
        code: string;
        habilitations: {
            module: {
                code: string;
            };
        }[];
    };
    personnel: {
        cliniqueId: number;
        nom: string;
        prenom: string;
    };
}
export declare class GardePharmacieService {
    private prisma;
    constructor(prisma: PrismaService);
    static estSoumis(u: {
        role: {
            code: string;
            habilitations: {
                module: {
                    code: string;
                };
            }[];
        };
    }): boolean;
    private chargerUtilisateur;
    ouvrir(utilisateur: UtilisateurGarde, forcer?: boolean): Promise<{
        titulaire: {
            personnel: {
                nom: string;
                prenom: string;
            };
            id: number;
            matricule: string;
        };
    } & {
        createdAt: Date;
        id: number;
        cliniqueId: number;
        utilisateurId: number;
        statut: string;
        updatedAt: Date;
        debut: Date;
        priseLe: Date | null;
        gardePrecedenteId: number | null;
        clotureLe: Date | null;
        clotureMode: string | null;
        clotureParId: number | null;
        recap: string | null;
        passationStatut: string | null;
        repriseParId: number | null;
        repriseLe: Date | null;
        nbEcarts: number;
    }>;
    ouvrirPourUtilisateur(utilisateurId: number, forcer?: boolean): Promise<{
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
    gardeOuverte(utilisateurId: number): Prisma.Prisma__GardePharmacieClient<{
        createdAt: Date;
        id: number;
        cliniqueId: number;
        utilisateurId: number;
        statut: string;
        updatedAt: Date;
        debut: Date;
        priseLe: Date | null;
        gardePrecedenteId: number | null;
        clotureLe: Date | null;
        clotureMode: string | null;
        clotureParId: number | null;
        recap: string | null;
        passationStatut: string | null;
        repriseParId: number | null;
        repriseLe: Date | null;
        nbEcarts: number;
    }, null, import("@prisma/client/runtime/library").DefaultArgs, Prisma.PrismaClientOptions>;
    peutEcrire(user: {
        id: number;
        role: string;
    }): Promise<boolean>;
    etat(utilisateurId: number): Promise<{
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
    private resumeGarde;
    cloturer(utilisateurId: number): Promise<{
        cloturee: boolean;
        message: string;
        gardeId?: undefined;
    } | {
        cloturee: boolean;
        gardeId: number;
        message: string;
    }>;
    private cloturerDansTx;
    private photoStock;
    private calculerRecap;
    fiche(gardeId: number, user: {
        id: number;
        role: string;
    }): Promise<{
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
    validerReprise(utilisateurId: number, saisies: {
        ligneId: number;
        stockVerifie?: number | null;
        observation?: string | null;
    }[]): Promise<{
        valide: boolean;
        gardeId: number;
        passationId: number;
        nbEcarts: number;
    }>;
    rapport(cliniqueId: number, debut?: string, fin?: string): Promise<{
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
}
