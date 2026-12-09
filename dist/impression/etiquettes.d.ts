export declare function valeursCode128(texte: string): number[];
export declare function modulesCode128(texte: string): boolean[];
export declare const CARACTERES_80MM = 48;
export interface EtiquetteMedicament {
    nom: string;
    code: string;
    prix: string;
}
export declare function apercuEtiquette(etiquette: EtiquetteMedicament, largeurCar?: number): {
    largeurEtiquette: number;
    caracteresParColonne: number;
    interligne: number;
    hauteurCodeBarres: number;
    nomLignes: string[];
    code: string;
    prix: string;
    barres: string;
    largeurModule: number;
    debutCodeBarres: number;
};
export declare function genererEtiquettes(etiquette: EtiquetteMedicament, quantite: number, largeurCar?: number): string;
