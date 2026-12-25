import { PrismaService } from '../prisma/prisma.service';
type LigneCaisse = {
    id: number;
    prestationId: number | null;
    libelle: string;
};
export declare function verifierStockPrestations(prisma: PrismaService, lignes: LigneCaisse[]): Promise<void>;
export declare function sortirStockPrestations(prisma: PrismaService, lignes: LigneCaisse[], utilisateurId: number | null, reference: string): Promise<number>;
export declare function rendreStockPrestations(prisma: PrismaService, lignesIds: number[], utilisateurId: number | null, reference: string): Promise<number>;
export {};
