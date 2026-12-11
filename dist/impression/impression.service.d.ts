import { PrismaService } from '../prisma/prisma.service';
import { EtiquetteMedicament, FormatEtiquette } from './etiquettes';
export interface ConfigImprimante {
    type: 'WINDOWS' | 'NETWORK' | 'BLUETOOTH' | 'AGENT' | 'NONE' | 'MEME_PHARMACIE';
    ip: string;
    port: number;
    nom: string;
    partage: string;
    largeur: number;
    autoPrint: boolean;
    bluetooth?: string;
    formatEtiquette: FormatEtiquette;
}
export interface ResultatImpression {
    ok: boolean;
    message: string;
    contenu?: string;
    bluetooth?: boolean;
}
export declare function normalizeText(texte: string): string;
export declare class ImpressionService {
    private prisma;
    private readonly logger;
    constructor(prisma: PrismaService);
    static POSTES: readonly ["TICKET", "RECU", "PHARMACIE", "ETIQUETTE", "ORDONNANCE", "IMAGERIE"];
    static LIBELLES_POSTES: Record<string, string>;
    getConfigEnv(): ConfigImprimante;
    getConfigPoste(cliniqueId: number, poste: string): Promise<ConfigImprimante>;
    getConfigs(cliniqueId: number): Promise<{
        poste: "TICKET" | "RECU" | "PHARMACIE" | "ETIQUETTE" | "ORDONNANCE" | "IMAGERIE";
        libelle: string;
        config: {
            type: string;
            nom: string;
            partage: string;
            ip: string;
            port: number;
            largeur: number;
            autoPrint: boolean;
            formatEtiquette: FormatEtiquette;
        };
    }[]>;
    updateConfig(cliniqueId: number, poste: string, updates: {
        type?: string;
        nom?: string;
        partage?: string;
        ip?: string;
        port?: number;
        largeur?: number;
        autoPrint?: boolean;
        formatEtiquette?: unknown;
    }): Promise<{
        createdAt: Date;
        id: number;
        cliniqueId: number;
        updatedAt: Date;
        nom: string | null;
        libelle: string;
        type: string;
        actif: boolean;
        largeur: number;
        poste: string;
        partage: string | null;
        ip: string | null;
        port: number;
        autoPrint: boolean;
        formatEtiquette: string | null;
    }>;
    listWindowsPrinters(): Promise<string[]>;
    getConfigEtiquettes(cliniqueId: number): Promise<{
        config: ConfigImprimante;
        poste: string;
    }>;
    testPrinter(cliniqueId: number, poste: string): Promise<{
        ok: boolean;
        message: string;
        debug?: string;
    }>;
    private testWindowsPrinter;
    genererTicketPassage(passage: {
        numeroOrdre: string;
        motif: string | null;
        typePatient: string;
        createdAt: Date;
        patient: {
            nom: string;
            prenom: string;
            age: string | null;
            sexe: string | null;
            code: string;
        };
        service: {
            nom: string;
        } | null;
        clinique: {
            nom: string;
            adresse: string | null;
        };
    }, largeur: number, controle?: {
        numeroOrdre: string | null;
        valableJusquau: Date | null;
    } | null): string;
    imprimerRecuPaiement(paiementId: number): Promise<ResultatImpression>;
    imprimerOrdonnance(consultationId: number, ordonnanceId?: number): Promise<ResultatImpression>;
    imprimerRecuPharmacie(paiementId: number): Promise<ResultatImpression>;
    private donneesEtiquette;
    apercuEtiquettesMedicament(medicamentId: number): Promise<{
        format: FormatEtiquette;
        code: string;
        prix: string;
        images: Record<number, string>;
        imprimableMm: number;
        margeTeteMm: number;
        hauteurImageMm: number;
        colonnesMm: number[];
        pasMm: number;
        avertissements: string[];
        medicamentId: number;
        nom: string;
        typeImprimante: "WINDOWS" | "NETWORK" | "BLUETOOTH" | "AGENT" | "NONE" | "MEME_PHARMACIE";
    }>;
    private static ETIQUETTE_EXEMPLE;
    verifierFormat(f: FormatEtiquette, etiquette?: EtiquetteMedicament): {
        format: FormatEtiquette;
        code: string;
        prix: string;
        images: Record<number, string>;
        imprimableMm: number;
        margeTeteMm: number;
        hauteurImageMm: number;
        colonnesMm: number[];
        pasMm: number;
        avertissements: string[];
    };
    apercuFormatEtiquette(format: unknown): {
        format: FormatEtiquette;
        code: string;
        prix: string;
        images: Record<number, string>;
        imprimableMm: number;
        margeTeteMm: number;
        hauteurImageMm: number;
        colonnesMm: number[];
        pasMm: number;
        avertissements: string[];
    };
    imprimerEtiquetteTest(cliniqueId: number): Promise<ResultatImpression>;
    imprimerEtiquettesMedicament(medicamentId: number, quantite: number): Promise<ResultatImpression>;
    imprimerTicketPassage(passageId: number): Promise<ResultatImpression>;
    imprimer(texte: string, config: ConfigImprimante, infos?: {
        poste?: string;
        cliniqueId?: number;
        libelle?: string;
        brut?: boolean;
    }): Promise<ResultatImpression>;
    getFileAttente(poste: string, cliniqueId?: number): Promise<{
        id: number;
        poste: string;
        libelle: string;
        contenu: string;
        partage: string;
        nom: string;
        createdAt: Date;
    }[]>;
    updateStatutFile(id: number, statut: 'IMPRIMEE' | 'ECHEC', erreur?: string): Promise<{
        createdAt: Date;
        id: number;
        cliniqueId: number;
        statut: string;
        nom: string | null;
        libelle: string | null;
        poste: string;
        partage: string | null;
        contenu: string;
        format: string;
        erreur: string | null;
        printedAt: Date | null;
    }>;
    private static readonly POSTES_AGENT;
    private normaliserPostes;
    signalAgent(nom: string, postesLocaux: unknown): Promise<{
        postes: string[];
    }>;
    listAgents(): Promise<{
        id: number;
        nom: string;
        postes: string[];
        dernierContact: Date;
    }[]>;
    updateAgentPostes(id: number, postes: unknown): Promise<{
        createdAt: Date;
        id: number;
        updatedAt: Date;
        nom: string;
        postes: string;
        dernierContact: Date;
    }>;
    deleteAgent(id: number): Promise<{
        ok: boolean;
    }>;
    private sendRawToNetwork;
    private sendTextToWindowsPrinter;
}
