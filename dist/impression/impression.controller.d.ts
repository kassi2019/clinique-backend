import { ImpressionService } from './impression.service';
export declare class ImpressionController {
    private impressionService;
    constructor(impressionService: ImpressionService);
    getConfig(cliniqueId?: string): Promise<{
        printers: {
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
                formatEtiquette: import("./etiquettes").FormatEtiquette;
            };
        }[];
    }>;
    imprimerTicket(id: number): Promise<import("./impression.service").ResultatImpression>;
    imprimerRecu(id: number): Promise<import("./impression.service").ResultatImpression>;
    imprimerOrdonnance(id: number, ordonnanceId?: string): Promise<import("./impression.service").ResultatImpression>;
    imprimerRecuPharmacie(id: number): Promise<import("./impression.service").ResultatImpression>;
    listPrinters(): Promise<{
        printers: string[];
    }>;
    getFile(poste?: string, cliniqueId?: string): Promise<{
        id: number;
        poste: string;
        libelle: string;
        contenu: string;
        partage: string;
        nom: string;
        createdAt: Date;
    }[]>;
    updateStatut(id: number, body: {
        statut: 'IMPRIMEE' | 'ECHEC';
        erreur?: string;
    }): Promise<{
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
    signalAgent(body: {
        nom: string;
        postes?: string[];
    }): Promise<{
        postes: string[];
    }>;
    listAgents(): Promise<{
        id: number;
        nom: string;
        postes: string[];
        dernierContact: Date;
    }[]>;
    updateAgent(id: number, body: {
        postes: string[];
    }): Promise<{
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
    updateConfig(body: any): Promise<{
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
    apercuFormatEtiquette(body: any): {
        format: import("./etiquettes").FormatEtiquette;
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
    testEtiquette(body: any): Promise<import("./impression.service").ResultatImpression>;
    test(body: any): Promise<{
        ok: boolean;
        message: string;
        debug?: string;
    }>;
}
