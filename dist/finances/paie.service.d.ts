import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
export declare const MOIS_PAIE: RegExp;
export declare const MODES_PAIEMENT_PAIE: string[];
export interface LigneBulletinSaisie {
    type: 'PRIME' | 'RETENUE';
    libelle: string;
    montant: number;
}
export declare class PaieService {
    private prisma;
    constructor(prisma: PrismaService);
    salaires(cliniqueId: number): Promise<{
        actif: boolean;
        salaireBase: number;
        fonction: string;
        service: {
            nom: string;
        };
        id: number;
        matricule: string;
        statut: string;
        nom: string;
        prenom: string;
        photo: string;
        dateEmbauche: Date;
    }[]>;
    modifierSalaire(personnelId: number, salaireBase: number): Promise<{
        ok: boolean;
        brouillonsMisAJour: number;
    }>;
    private appliquerBase;
    bulletins(cliniqueId: number, filtres: {
        mois?: string;
        personnelId?: number;
        annee?: string;
    }): Promise<{
        salaireBase: number;
        totalPrimes: number;
        totalRetenues: number;
        netAPayer: number;
        lignes: {
            montant: number;
            id: number;
            libelle: string;
            type: string;
            ordre: number;
            bulletinId: number;
        }[];
        personnel: {
            fonction: string;
            service: {
                nom: string;
            };
            id: number;
            matricule: string;
            nom: string;
            prenom: string;
            dateEmbauche: Date;
        };
        createdAt: Date;
        id: number;
        cliniqueId: number;
        personnelId: number;
        statut: string;
        updatedAt: Date;
        modePaiement: string | null;
        observation: string | null;
        numero: string;
        mois: string;
        datePaiement: Date | null;
    }[]>;
    preparer(cliniqueId: number, mois: string): Promise<{
        crees: number;
        existants: number;
        misAJour: number;
        nonModifiables: number;
    }>;
    nouveau(personnelId: number, mois: string): Promise<{
        salaireBase: number;
        totalPrimes: number;
        totalRetenues: number;
        netAPayer: number;
        lignes: {
            montant: number;
            id: number;
            libelle: string;
            type: string;
            ordre: number;
            bulletinId: number;
        }[];
        personnel: {
            fonction: string;
            service: {
                nom: string;
            };
            id: number;
            matricule: string;
            nom: string;
            prenom: string;
            dateEmbauche: Date;
        };
        createdAt: Date;
        id: number;
        cliniqueId: number;
        personnelId: number;
        statut: string;
        updatedAt: Date;
        modePaiement: string | null;
        observation: string | null;
        numero: string;
        mois: string;
        datePaiement: Date | null;
    }>;
    modifier(id: number, dto: {
        salaireBase?: number;
        lignes?: LigneBulletinSaisie[];
        observation?: string | null;
    }): Promise<{
        salaireBase: number;
        totalPrimes: number;
        totalRetenues: number;
        netAPayer: number;
        lignes: {
            montant: number;
            id: number;
            libelle: string;
            type: string;
            ordre: number;
            bulletinId: number;
        }[];
        personnel: {
            fonction: string;
            service: {
                nom: string;
            };
            id: number;
            matricule: string;
            nom: string;
            prenom: string;
            dateEmbauche: Date;
        };
        createdAt: Date;
        id: number;
        cliniqueId: number;
        personnelId: number;
        statut: string;
        updatedAt: Date;
        modePaiement: string | null;
        observation: string | null;
        numero: string;
        mois: string;
        datePaiement: Date | null;
    }>;
    supprimer(id: number): Promise<{
        message: string;
    }>;
    changerStatut(id: number, action: 'valider' | 'brouillon' | 'payer', paiement?: {
        datePaiement: string;
        modePaiement: string;
    }): Promise<{
        salaireBase: number;
        totalPrimes: number;
        totalRetenues: number;
        netAPayer: number;
        lignes: {
            montant: number;
            id: number;
            libelle: string;
            type: string;
            ordre: number;
            bulletinId: number;
        }[];
        personnel: {
            fonction: string;
            service: {
                nom: string;
            };
            id: number;
            matricule: string;
            nom: string;
            prenom: string;
            dateEmbauche: Date;
        };
        createdAt: Date;
        id: number;
        cliniqueId: number;
        personnelId: number;
        statut: string;
        updatedAt: Date;
        modePaiement: string | null;
        observation: string | null;
        numero: string;
        mois: string;
        datePaiement: Date | null;
    }>;
    validerMois(cliniqueId: number, mois: string): Promise<{
        valides: number;
    }>;
    libelles(): Prisma.PrismaPromise<{
        createdAt: Date;
        id: number;
        updatedAt: Date;
        libelle: string;
        type: string;
        actif: boolean;
    }[]>;
    creerLibelle(dto: {
        libelle: string;
        type: 'PRIME' | 'RETENUE';
    }): Promise<{
        createdAt: Date;
        id: number;
        updatedAt: Date;
        libelle: string;
        type: string;
        actif: boolean;
    }>;
    modifierLibelle(id: number, dto: {
        libelle?: string;
        type?: 'PRIME' | 'RETENUE';
        actif?: boolean;
    }): Promise<{
        createdAt: Date;
        id: number;
        updatedAt: Date;
        libelle: string;
        type: string;
        actif: boolean;
    }>;
    supprimerLibelle(id: number): Promise<{
        message: string;
    }>;
    private trouverLibelle;
    private libelleDisponible;
    private verifierLibelles;
    private trouver;
    private creerBulletin;
}
