import { PaieService } from './paie.service';
declare class MoisDto {
    cliniqueId: number;
    mois: string;
}
declare class NouveauBulletinDto {
    personnelId: number;
    mois: string;
}
declare class SalaireDto {
    salaireBase: number;
}
declare class LigneDto {
    type: 'PRIME' | 'RETENUE';
    libelle: string;
    montant: number;
}
declare class ModifierBulletinDto {
    salaireBase?: number;
    lignes?: LigneDto[];
    observation?: string | null;
}
declare class LibelleDto {
    libelle: string;
    type: 'PRIME' | 'RETENUE';
}
declare class ModifierLibelleDto {
    libelle?: string;
    type?: 'PRIME' | 'RETENUE';
    actif?: boolean;
}
declare class PaiementDto {
    datePaiement: string;
    modePaiement: string;
}
export declare class PaieController {
    private paie;
    constructor(paie: PaieService);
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
    modifierSalaire(id: number, dto: SalaireDto): Promise<{
        ok: boolean;
        brouillonsMisAJour: number;
    }>;
    bulletins(cliniqueId: number, mois?: string, personnelId?: string, annee?: string): Promise<{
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
    preparer(dto: MoisDto): Promise<{
        crees: number;
        existants: number;
        misAJour: number;
        nonModifiables: number;
    }>;
    nouveau(dto: NouveauBulletinDto): Promise<{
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
    modifier(id: number, dto: ModifierBulletinDto): Promise<{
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
    valider(id: number): Promise<{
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
    brouillon(id: number): Promise<{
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
    payer(id: number, dto: PaiementDto): Promise<{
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
    validerMois(dto: MoisDto): Promise<{
        valides: number;
    }>;
    libelles(): import(".prisma/client").Prisma.PrismaPromise<{
        createdAt: Date;
        id: number;
        updatedAt: Date;
        libelle: string;
        type: string;
        actif: boolean;
    }[]>;
    creerLibelle(dto: LibelleDto): Promise<{
        createdAt: Date;
        id: number;
        updatedAt: Date;
        libelle: string;
        type: string;
        actif: boolean;
    }>;
    modifierLibelle(id: number, dto: ModifierLibelleDto): Promise<{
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
}
export {};
