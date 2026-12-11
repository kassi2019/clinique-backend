export declare function valeursCode128(texte: string): number[];
export declare function modulesCode128(texte: string): boolean[];
export type TypeRouleau = 'CONTINU' | 'PREDECOUPE';
export type ModeCoupe = 'RANGEE' | 'FIN' | 'AUCUNE';
export type FamillePolice = 'CONSOLAS' | 'ARIAL' | 'ARIAL_ETROITE' | 'COURIER' | 'TAHOMA';
export type TailleNom = 'AUTO' | 'PETITE' | 'NORMALE' | 'GRANDE';
export type TailleCode = 'AUTO' | 'PETITE' | 'NORMALE' | 'MASQUE';
export type TaillePrix = 'AUTO' | 'NORMALE' | 'GRANDE' | 'TRES_GRANDE';
export interface FormatEtiquette {
    rouleau: 58 | 80;
    type: TypeRouleau;
    parRangee: number;
    largeur: number;
    hauteur: number;
    ecartColonnes: number;
    espace: number;
    coupe: ModeCoupe;
    margeCoupe: number;
    decalageX: number;
    avanceDebut: number;
    police: FamillePolice;
    gras: boolean;
    tailleNom: TailleNom;
    tailleCode: TailleCode;
    taillePrix: TaillePrix;
}
export declare const FORMAT_DEFAUT: FormatEtiquette;
export declare function normaliserFormat(brut: unknown): FormatEtiquette;
export declare class FormatEtiquetteInvalide extends Error {
}
export interface EtiquetteMedicament {
    nom: string;
    code: string;
    prix: string;
}
export declare function genererEtiquettes(e: EtiquetteMedicament, quantite: number, f: FormatEtiquette): string;
export declare function apercuEtiquettes(e: EtiquetteMedicament, f: FormatEtiquette): {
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
