import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreatePersonnelDto } from './dto/create-personnel.dto';
import { UpdatePersonnelDto } from './dto/update-personnel.dto';
export declare class PersonnelService {
    private prisma;
    constructor(prisma: PrismaService);
    findAll(query: {
        search?: string;
        statut?: string;
        cliniqueId?: number;
        page?: number;
        perPage?: number;
    }): Promise<{
        data: ({
            clinique: {
                id: number;
                nom: string;
                code: string;
            };
            service: {
                createdAt: Date;
                id: number;
                cliniqueId: number;
                updatedAt: Date;
                nom: string;
                code: string;
                actif: boolean;
                description: string | null;
            };
            utilisateur: {
                role: {
                    nom: string;
                    code: string;
                };
                id: number;
                matricule: string;
                statut: string;
            };
        } & {
            fonction: string;
            createdAt: Date;
            id: number;
            cliniqueId: number;
            matricule: string;
            statut: string;
            updatedAt: Date;
            nom: string;
            prenom: string;
            sexe: string | null;
            photo: string | null;
            serviceId: number | null;
            telephone: string | null;
            email: string | null;
            dateEmbauche: Date | null;
            salaireBase: Prisma.Decimal;
        })[];
        total: number;
        page: number;
        perPage: number;
        totalPages: number;
    }>;
    findOne(id: number): Promise<{
        clinique: {
            id: number;
            nom: string;
            code: string;
        };
        service: {
            createdAt: Date;
            id: number;
            cliniqueId: number;
            updatedAt: Date;
            nom: string;
            code: string;
            actif: boolean;
            description: string | null;
        };
        utilisateur: {
            role: {
                nom: string;
                code: string;
            };
            id: number;
            matricule: string;
            statut: string;
        };
    } & {
        fonction: string;
        createdAt: Date;
        id: number;
        cliniqueId: number;
        matricule: string;
        statut: string;
        updatedAt: Date;
        nom: string;
        prenom: string;
        sexe: string | null;
        photo: string | null;
        serviceId: number | null;
        telephone: string | null;
        email: string | null;
        dateEmbauche: Date | null;
        salaireBase: Prisma.Decimal;
    }>;
    create(dto: CreatePersonnelDto): Promise<{
        clinique: {
            id: number;
            nom: string;
            code: string;
        };
        service: {
            createdAt: Date;
            id: number;
            cliniqueId: number;
            updatedAt: Date;
            nom: string;
            code: string;
            actif: boolean;
            description: string | null;
        };
        utilisateur: {
            role: {
                nom: string;
                code: string;
            };
            id: number;
            matricule: string;
            statut: string;
        };
    } & {
        fonction: string;
        createdAt: Date;
        id: number;
        cliniqueId: number;
        matricule: string;
        statut: string;
        updatedAt: Date;
        nom: string;
        prenom: string;
        sexe: string | null;
        photo: string | null;
        serviceId: number | null;
        telephone: string | null;
        email: string | null;
        dateEmbauche: Date | null;
        salaireBase: Prisma.Decimal;
    }>;
    private genererMatricule;
    update(id: number, dto: UpdatePersonnelDto): Promise<{
        clinique: {
            id: number;
            nom: string;
            code: string;
        };
        service: {
            createdAt: Date;
            id: number;
            cliniqueId: number;
            updatedAt: Date;
            nom: string;
            code: string;
            actif: boolean;
            description: string | null;
        };
        utilisateur: {
            role: {
                nom: string;
                code: string;
            };
            id: number;
            matricule: string;
            statut: string;
        };
    } & {
        fonction: string;
        createdAt: Date;
        id: number;
        cliniqueId: number;
        matricule: string;
        statut: string;
        updatedAt: Date;
        nom: string;
        prenom: string;
        sexe: string | null;
        photo: string | null;
        serviceId: number | null;
        telephone: string | null;
        email: string | null;
        dateEmbauche: Date | null;
        salaireBase: Prisma.Decimal;
    }>;
    remove(id: number): Promise<{
        clinique: {
            id: number;
            nom: string;
            code: string;
        };
        service: {
            createdAt: Date;
            id: number;
            cliniqueId: number;
            updatedAt: Date;
            nom: string;
            code: string;
            actif: boolean;
            description: string | null;
        };
        utilisateur: {
            role: {
                nom: string;
                code: string;
            };
            id: number;
            matricule: string;
            statut: string;
        };
    } & {
        fonction: string;
        createdAt: Date;
        id: number;
        cliniqueId: number;
        matricule: string;
        statut: string;
        updatedAt: Date;
        nom: string;
        prenom: string;
        sexe: string | null;
        photo: string | null;
        serviceId: number | null;
        telephone: string | null;
        email: string | null;
        dateEmbauche: Date | null;
        salaireBase: Prisma.Decimal;
    }>;
}
