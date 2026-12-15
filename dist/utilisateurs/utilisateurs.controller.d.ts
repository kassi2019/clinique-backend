import { CreateUtilisateurDto } from './dto/create-utilisateur.dto';
import { ResetMotDePasseDto, UpdateUtilisateurDto } from './dto/update-utilisateur.dto';
import { UtilisateursService } from './utilisateurs.service';
export declare class UtilisateursController {
    private utilisateursService;
    constructor(utilisateursService: UtilisateursService);
    findAll(page?: string, perPage?: string): Promise<{
        data: ({
            personnel: {
                fonction: string;
                service: {
                    id: number;
                    nom: string;
                };
                id: number;
                matricule: string;
                statut: string;
                nom: string;
                prenom: string;
            };
            role: {
                id: number;
                nom: string;
                code: string;
            };
            onglets: {
                onglet: string;
            }[];
        } & {
            createdAt: Date;
            id: number;
            personnelId: number;
            matricule: string;
            motDePasse: string;
            roleId: number;
            statut: string;
            derniereConnexion: Date | null;
            updatedAt: Date;
            disponibilite: string;
            derniereActivite: Date | null;
            sessionsRevoqueesLe: Date | null;
        })[];
        total: number;
        page: number;
        perPage: number;
        totalPages: number;
    }>;
    findOne(id: number): Promise<{
        personnel: {
            fonction: string;
            service: {
                id: number;
                nom: string;
            };
            id: number;
            matricule: string;
            statut: string;
            nom: string;
            prenom: string;
        };
        role: {
            id: number;
            nom: string;
            code: string;
        };
        onglets: {
            onglet: string;
        }[];
    } & {
        createdAt: Date;
        id: number;
        personnelId: number;
        matricule: string;
        motDePasse: string;
        roleId: number;
        statut: string;
        derniereConnexion: Date | null;
        updatedAt: Date;
        disponibilite: string;
        derniereActivite: Date | null;
        sessionsRevoqueesLe: Date | null;
    }>;
    create(dto: CreateUtilisateurDto): Promise<{
        personnel: {
            fonction: string;
            service: {
                id: number;
                nom: string;
            };
            id: number;
            matricule: string;
            statut: string;
            nom: string;
            prenom: string;
        };
        role: {
            id: number;
            nom: string;
            code: string;
        };
        onglets: {
            onglet: string;
        }[];
    } & {
        createdAt: Date;
        id: number;
        personnelId: number;
        matricule: string;
        motDePasse: string;
        roleId: number;
        statut: string;
        derniereConnexion: Date | null;
        updatedAt: Date;
        disponibilite: string;
        derniereActivite: Date | null;
        sessionsRevoqueesLe: Date | null;
    }>;
    update(id: number, dto: UpdateUtilisateurDto): Promise<{
        personnel: {
            fonction: string;
            service: {
                id: number;
                nom: string;
            };
            id: number;
            matricule: string;
            statut: string;
            nom: string;
            prenom: string;
        };
        role: {
            id: number;
            nom: string;
            code: string;
        };
        onglets: {
            onglet: string;
        }[];
    } & {
        createdAt: Date;
        id: number;
        personnelId: number;
        matricule: string;
        motDePasse: string;
        roleId: number;
        statut: string;
        derniereConnexion: Date | null;
        updatedAt: Date;
        disponibilite: string;
        derniereActivite: Date | null;
        sessionsRevoqueesLe: Date | null;
    }>;
    resetMotDePasse(id: number, dto: ResetMotDePasseDto): Promise<{
        personnel: {
            fonction: string;
            service: {
                id: number;
                nom: string;
            };
            id: number;
            matricule: string;
            statut: string;
            nom: string;
            prenom: string;
        };
        role: {
            id: number;
            nom: string;
            code: string;
        };
        onglets: {
            onglet: string;
        }[];
    } & {
        createdAt: Date;
        id: number;
        personnelId: number;
        matricule: string;
        motDePasse: string;
        roleId: number;
        statut: string;
        derniereConnexion: Date | null;
        updatedAt: Date;
        disponibilite: string;
        derniereActivite: Date | null;
        sessionsRevoqueesLe: Date | null;
    }>;
    remove(id: number): Promise<{
        personnel: {
            fonction: string;
            service: {
                id: number;
                nom: string;
            };
            id: number;
            matricule: string;
            statut: string;
            nom: string;
            prenom: string;
        };
        role: {
            id: number;
            nom: string;
            code: string;
        };
        onglets: {
            onglet: string;
        }[];
    } & {
        createdAt: Date;
        id: number;
        personnelId: number;
        matricule: string;
        motDePasse: string;
        roleId: number;
        statut: string;
        derniereConnexion: Date | null;
        updatedAt: Date;
        disponibilite: string;
        derniereActivite: Date | null;
        sessionsRevoqueesLe: Date | null;
    }>;
}
