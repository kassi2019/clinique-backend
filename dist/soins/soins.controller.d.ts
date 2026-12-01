import { SoinsService } from './soins.service';
export declare class SoinsController {
    private soinsService;
    constructor(soinsService: SoinsService);
    fileAttente(cliniqueId: number): Promise<{
        id: number;
        numeroOrdre: string;
        patient: {
            nationalite: string | null;
            profession: string | null;
            quartier: string | null;
            createdAt: Date;
            id: number;
            cliniqueId: number;
            updatedAt: Date;
            nom: string;
            prenom: string;
            sexe: string | null;
            telephone: string | null;
            code: string;
            numeroDossier: string;
            creeParId: number | null;
            age: string | null;
            dateNaissance: Date | null;
            typePieceIdentite: string | null;
            numeroCni: string | null;
            numeroCmu: string | null;
            ville: string | null;
            scolarisation: string | null;
            statutConjugal: string | null;
            typePopulation: string | null;
            populationsRisque: string | null;
            protectionSociale: string | null;
            residenceHabituelle: string | null;
            residenceActuelle: string | null;
        };
        service: {
            nom: string;
        };
        createdAt: Date;
        nbSoins: number;
    }[]>;
    rechercher(code?: string, cliniqueId?: number): any[] | Promise<{
        id: number;
        numeroOrdre: string;
        patient: {
            nationalite: string | null;
            profession: string | null;
            quartier: string | null;
            createdAt: Date;
            id: number;
            cliniqueId: number;
            updatedAt: Date;
            nom: string;
            prenom: string;
            sexe: string | null;
            telephone: string | null;
            code: string;
            numeroDossier: string;
            creeParId: number | null;
            age: string | null;
            dateNaissance: Date | null;
            typePieceIdentite: string | null;
            numeroCni: string | null;
            numeroCmu: string | null;
            ville: string | null;
            scolarisation: string | null;
            statutConjugal: string | null;
            typePopulation: string | null;
            populationsRisque: string | null;
            protectionSociale: string | null;
            residenceHabituelle: string | null;
            residenceActuelle: string | null;
        };
        service: {
            nom: string;
        };
        nbSoins: number;
    }[]>;
    detailPassage(id: number): Promise<{
        passage: {
            patient: {
                nationalite: string | null;
                profession: string | null;
                quartier: string | null;
                createdAt: Date;
                id: number;
                cliniqueId: number;
                updatedAt: Date;
                nom: string;
                prenom: string;
                sexe: string | null;
                telephone: string | null;
                code: string;
                numeroDossier: string;
                creeParId: number | null;
                age: string | null;
                dateNaissance: Date | null;
                typePieceIdentite: string | null;
                numeroCni: string | null;
                numeroCmu: string | null;
                ville: string | null;
                scolarisation: string | null;
                statutConjugal: string | null;
                typePopulation: string | null;
                populationsRisque: string | null;
                protectionSociale: string | null;
                residenceHabituelle: string | null;
                residenceActuelle: string | null;
            };
            service: {
                nom: string;
            };
        } & {
            createdAt: Date;
            id: number;
            cliniqueId: number;
            statut: string;
            updatedAt: Date;
            serviceId: number;
            agentId: number | null;
            patientId: number;
            numeroOrdre: string;
            typePatient: string;
            motif: string | null;
            referent: string | null;
            prestationDemandee: string | null;
            taille: string | null;
            temperature: import("@prisma/client/runtime/library").Decimal | null;
            pouls: number | null;
            tensionGauche: string | null;
            tensionDroite: string | null;
            poids: import("@prisma/client/runtime/library").Decimal | null;
            perimetreBrachial: string | null;
            perimetreCranien: string | null;
            materniteTraiteLe: Date | null;
            expireLe: Date;
        };
        prestations: ({
            service: {
                nom: string;
            };
        } & {
            createdAt: Date;
            id: number;
            statut: string;
            updatedAt: Date;
            serviceId: number | null;
            passageId: number;
            prestationId: number | null;
            libelle: string;
            montant: import("@prisma/client/runtime/library").Decimal;
            source: string;
            gratuit: boolean;
            agentId: number | null;
            paiementId: number | null;
            creditId: number | null;
        })[];
        soins: ({
            realisations: ({
                agent: {
                    personnel: {
                        nom: string;
                        prenom: string;
                    };
                    matricule: string;
                };
            } & {
                createdAt: Date;
                id: number;
                agentId: number | null;
                observations: string | null;
                date: Date;
                soinId: number;
            })[];
        } & {
            createdAt: Date;
            id: number;
            cliniqueId: number;
            statut: string;
            updatedAt: Date;
            passageId: number;
            libelle: string;
            patientId: number;
            passagePrestationId: number;
        })[];
        prescrits: ({
            ordonnance: {
                id: number;
                statut: string;
                numero: string;
            };
            lignes: ({
                prescription: {
                    _count: {
                        lignes: number;
                    };
                };
            } & {
                posologie: string | null;
                createdAt: Date;
                id: number;
                medicamentId: number | null;
                medicamentNom: string;
                forme: string | null;
                prescriptionId: number | null;
                dose: string;
                unite: string | null;
                voie: string | null;
                quantitePharmacie: number;
                prescriptionSoinId: number;
            })[];
            medecin: {
                personnel: {
                    nom: string;
                    prenom: string;
                };
                matricule: string;
            };
            administrations: ({
                agent: {
                    personnel: {
                        nom: string;
                        prenom: string;
                    };
                    matricule: string;
                };
            } & {
                createdAt: Date;
                id: number;
                agentId: number | null;
                observations: string | null;
                date: Date;
                prescriptionSoinId: number;
            })[];
        } & {
            typeSoin: string;
            createdAt: Date;
            id: number;
            cliniqueId: number;
            statut: string;
            updatedAt: Date;
            passageId: number;
            patientId: number;
            medecinId: number;
            consultationId: number;
            ordonnanceId: number | null;
            typeSoinId: number | null;
            foisParJour: number;
            dureeJours: number;
            instructions: string | null;
            nbAdministrations: number;
            arreteLe: Date | null;
        })[];
    }>;
    realiser(id: number, body: {
        passagePrestationId: number;
        date: string;
        observations?: string;
    }, req: any): Promise<{
        realisations: ({
            agent: {
                personnel: {
                    nom: string;
                    prenom: string;
                };
                matricule: string;
            };
        } & {
            createdAt: Date;
            id: number;
            agentId: number | null;
            observations: string | null;
            date: Date;
            soinId: number;
        })[];
    } & {
        createdAt: Date;
        id: number;
        cliniqueId: number;
        statut: string;
        updatedAt: Date;
        passageId: number;
        libelle: string;
        patientId: number;
        passagePrestationId: number;
    }>;
    administrer(id: number, body: {
        date?: string;
        observations?: string;
    }, req: any): Promise<{
        ordonnance: {
            id: number;
            statut: string;
            numero: string;
        };
        lignes: ({
            prescription: {
                _count: {
                    lignes: number;
                };
            };
        } & {
            posologie: string | null;
            createdAt: Date;
            id: number;
            medicamentId: number | null;
            medicamentNom: string;
            forme: string | null;
            prescriptionId: number | null;
            dose: string;
            unite: string | null;
            voie: string | null;
            quantitePharmacie: number;
            prescriptionSoinId: number;
        })[];
        medecin: {
            personnel: {
                nom: string;
                prenom: string;
            };
            matricule: string;
        };
        administrations: ({
            agent: {
                personnel: {
                    nom: string;
                    prenom: string;
                };
                matricule: string;
            };
        } & {
            createdAt: Date;
            id: number;
            agentId: number | null;
            observations: string | null;
            date: Date;
            prescriptionSoinId: number;
        })[];
    } & {
        typeSoin: string;
        createdAt: Date;
        id: number;
        cliniqueId: number;
        statut: string;
        updatedAt: Date;
        passageId: number;
        patientId: number;
        medecinId: number;
        consultationId: number;
        ordonnanceId: number | null;
        typeSoinId: number | null;
        foisParJour: number;
        dureeJours: number;
        instructions: string | null;
        nbAdministrations: number;
        arreteLe: Date | null;
    }>;
    realisations(cliniqueId: number, page?: string, perPage?: string, jour?: string, recherche?: string, heureDebut?: string, heureFin?: string, utilisateurId?: string, debut?: string, fin?: string): Promise<{
        data: (({
            soin: {
                patient: {
                    nom: string;
                    prenom: string;
                    code: string;
                };
                passage: {
                    numeroOrdre: string;
                };
            } & {
                createdAt: Date;
                id: number;
                cliniqueId: number;
                statut: string;
                updatedAt: Date;
                passageId: number;
                libelle: string;
                patientId: number;
                passagePrestationId: number;
            };
            agent: {
                personnel: {
                    nom: string;
                    prenom: string;
                };
                matricule: string;
            };
        } & {
            createdAt: Date;
            id: number;
            agentId: number | null;
            observations: string | null;
            date: Date;
            soinId: number;
        }) | {
            id: string;
            date: Date;
            observations: string;
            agent: {
                personnel: {
                    nom: string;
                    prenom: string;
                };
                matricule: string;
            };
            soin: {
                libelle: string;
                patient: {
                    nom: string;
                    prenom: string;
                    code: string;
                };
                passage: {
                    numeroOrdre: string;
                };
            };
        })[];
        total: number;
        page: number;
        perPage: number;
        totalPages: number;
    }>;
}
