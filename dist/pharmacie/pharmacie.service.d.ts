import { AccueilService } from '../accueil/accueil.service';
import { ImpressionService } from '../impression/impression.service';
import { PrismaService } from '../prisma/prisma.service';
import { FiltreVentes } from './filtre-ventes';
export interface OrdonnanceExterneDto {
    cliniqueId: number;
    avecAssurance?: boolean;
    patientId?: number;
    nouveauPatient?: {
        nom: string;
        prenom: string;
        sexe?: string;
        telephone?: string;
    };
    assurance?: {
        assuranceId: number;
        formuleId: number;
        numeroAssure?: string;
    };
    clientNom?: string;
    prescripteur?: string;
    etablissement?: string;
    dateOrdonnance?: string;
    lignes: {
        medicamentId: number;
        quantite: number;
    }[];
    type?: string;
    modePaiement?: string;
    motif?: string;
}
export declare class PharmacieService {
    private prisma;
    private impressionService;
    private accueilService;
    private readonly logger;
    constructor(prisma: PrismaService, impressionService: ImpressionService, accueilService: AccueilService);
    rechercherOrdonnances(reference: string, cliniqueId: number, filtres?: {
        medecinId?: number;
        statut?: string;
        debut?: string;
        fin?: string;
        heureDebut?: string;
        heureFin?: string;
    }): Promise<{
        liste: boolean;
        id: number;
        numeroOrdre: string;
        createdAt: Date;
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
        ordonnances: {
            id: number;
            consultationId: number;
            statut: string;
            valideeLe: Date;
            createdAt: Date;
            numeroOrdonnance: string;
            ordonnanceType: string;
            ordonnanceStatut: string;
            horsClinique: boolean;
            medicaments: {
                posologie: string | null;
                createdAt: Date;
                id: number;
                medicamentId: number | null;
                forme: string | null;
                consultationId: number;
                ordonnanceId: number | null;
                medicamentNom: string;
                prixUnitaire: import("@prisma/client/runtime/library").Decimal | null;
                quantite: string | null;
                duree: string | null;
            }[];
            dispensations: {
                montantTotal: number;
                lignes: {
                    montant: number;
                    prixUnitaire: number;
                    id: number;
                    medicamentId: number | null;
                    uniteVente: string | null;
                    medicamentNom: string;
                    dispensationId: number;
                    prescriptionId: number | null;
                    quantitePrescrite: string | null;
                    quantiteDelivree: number;
                }[];
                paiement: {
                    montantTotal: number;
                    createdAt: Date;
                    id: number;
                    statut: string;
                    type: string;
                    motif: string | null;
                    caissierId: number;
                    numeroRecu: string;
                    modePaiement: string;
                    motifAnnulation: string | null;
                    dateAnnulation: Date | null;
                    assuranceId: number | null;
                    dispensationId: number;
                    montantAssurance: import("@prisma/client/runtime/library").Decimal;
                    montantPatient: import("@prisma/client/runtime/library").Decimal | null;
                    montantEncaisse: import("@prisma/client/runtime/library").Decimal | null;
                    formuleId: number | null;
                    tauxAssurance: number | null;
                    regleLe: Date | null;
                };
                createdAt: Date;
                id: number;
                statut: string;
                updatedAt: Date;
                consultationId: number | null;
                ordonnanceId: number | null;
                ordonnanceExterneId: number | null;
                pharmacienId: number;
                clotureeLe: Date | null;
            }[];
        }[];
    }[] | {
        liste: boolean;
        ordonnances: {
            id: number;
            consultationId: number;
            numeroOrdonnance: string;
            ordonnanceType: string;
            ordonnanceStatut: string;
            createdAt: Date;
            patient: {
                nom: string;
                prenom: string;
                code: string;
            };
            passage: {
                numeroOrdre: string;
            };
            medecin: {
                personnel: {
                    nom: string;
                    prenom: string;
                };
                matricule: string;
            };
            nbMedicaments: number;
        }[];
    }>;
    ordonnanceDeConsultation(consultationId: number): Promise<number>;
    detailOrdonnance(ordonnanceId: number): Promise<{
        ordonnance: {
            id: number;
            numero: string;
            type: string;
            statut: string;
            createdAt: Date;
        };
        assurance: {
            assurance: string;
            formule: string;
            numeroAssure: string;
            taux: number;
        };
        consultation: {
            id: number;
            statut: string;
            valideeLe: Date;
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
            medecin: {
                personnel: {
                    nom: string;
                    prenom: string;
                };
                matricule: string;
            };
        };
        prescriptions: {
            id: number;
            medicamentNom: string;
            forme: string;
            posologie: string;
            quantite: string;
            duree: string;
            dejaDelivree: number;
            quantiteMax: number;
            medicament: {
                id: number;
                stock: number;
                consommable: boolean;
                prixVente: number;
                uniteVente: string;
                lots: {
                    id: number;
                    numeroLot: string;
                    quantiteRestante: number;
                    datePeremption: Date;
                }[];
            };
        }[];
        dispensations: {
            montantTotal: number;
            lignes: {
                prixUnitaire: number;
                montant: number;
                id: number;
                medicamentId: number | null;
                uniteVente: string | null;
                medicamentNom: string;
                dispensationId: number;
                prescriptionId: number | null;
                quantitePrescrite: string | null;
                quantiteDelivree: number;
            }[];
            paiement: {
                montantTotal: number;
                createdAt: Date;
                id: number;
                statut: string;
                type: string;
                motif: string | null;
                caissierId: number;
                numeroRecu: string;
                modePaiement: string;
                motifAnnulation: string | null;
                dateAnnulation: Date | null;
                assuranceId: number | null;
                dispensationId: number;
                montantAssurance: import("@prisma/client/runtime/library").Decimal;
                montantPatient: import("@prisma/client/runtime/library").Decimal | null;
                montantEncaisse: import("@prisma/client/runtime/library").Decimal | null;
                formuleId: number | null;
                tauxAssurance: number | null;
                regleLe: Date | null;
            };
            pharmacien: {
                personnel: {
                    nom: string;
                    prenom: string;
                };
            };
            createdAt: Date;
            id: number;
            statut: string;
            updatedAt: Date;
            consultationId: number | null;
            ordonnanceId: number | null;
            ordonnanceExterneId: number | null;
            pharmacienId: number;
            clotureeLe: Date | null;
        }[];
    }>;
    dispenser(ordonnanceId: number, lignes: {
        prescriptionId: number;
        quantiteDelivree: number;
    }[], pharmacienId: number): Promise<{
        paiement: {
            createdAt: Date;
            id: number;
            statut: string;
            type: string;
            motif: string | null;
            caissierId: number;
            numeroRecu: string;
            montantTotal: import("@prisma/client/runtime/library").Decimal;
            modePaiement: string;
            motifAnnulation: string | null;
            dateAnnulation: Date | null;
            assuranceId: number | null;
            dispensationId: number;
            montantAssurance: import("@prisma/client/runtime/library").Decimal;
            montantPatient: import("@prisma/client/runtime/library").Decimal | null;
            montantEncaisse: import("@prisma/client/runtime/library").Decimal | null;
            formuleId: number | null;
            tauxAssurance: number | null;
            regleLe: Date | null;
        };
        lignes: {
            id: number;
            montant: import("@prisma/client/runtime/library").Decimal;
            medicamentId: number | null;
            uniteVente: string | null;
            medicamentNom: string;
            prixUnitaire: import("@prisma/client/runtime/library").Decimal;
            dispensationId: number;
            prescriptionId: number | null;
            quantitePrescrite: string | null;
            quantiteDelivree: number;
        }[];
    } & {
        createdAt: Date;
        id: number;
        statut: string;
        updatedAt: Date;
        montantTotal: import("@prisma/client/runtime/library").Decimal;
        consultationId: number | null;
        ordonnanceId: number | null;
        ordonnanceExterneId: number | null;
        pharmacienId: number;
        clotureeLe: Date | null;
    }>;
    private sortirDuStock;
    private prixDeVente;
    creerOrdonnanceExterne(dto: OrdonnanceExterneDto, utilisateurId: number): Promise<{
        paiement: {
            montantTotal: number;
            montantAssurance: number;
            montantPatient: number;
            montantEncaisse: number;
            assurance: string;
            createdAt: Date;
            id: number;
            statut: string;
            type: string;
            motif: string | null;
            caissierId: number;
            numeroRecu: string;
            modePaiement: string;
            motifAnnulation: string | null;
            dateAnnulation: Date | null;
            assuranceId: number | null;
            dispensationId: number;
            formuleId: number | null;
            tauxAssurance: number | null;
            regleLe: Date | null;
        };
        lignes: {
            id: number;
            medicamentNom: string;
            quantiteDelivree: number;
            prixUnitaire: number;
            montant: number;
        }[];
        impression: any;
        ordonnanceExterne: {
            createdAt: Date;
            id: number;
            cliniqueId: number;
            patientId: number | null;
            creeParId: number;
            numero: string;
            clientNom: string | null;
            prescripteur: string | null;
            etablissement: string | null;
            dateOrdonnance: Date | null;
        };
    }>;
    ordonnancesExternes(cliniqueId: number, filtre?: FiltreVentes): Promise<{
        periode: {
            debut: Date;
            fin: Date;
        };
        lignes: {
            id: number;
            numero: string;
            createdAt: Date;
            avecAssurance: boolean;
            patient: {
                nom: string;
                prenom: string;
                telephone: string;
                code: string;
            };
            client: string;
            prescripteur: string;
            etablissement: string;
            dateOrdonnance: Date;
            medicaments: {
                nom: string;
                quantite: number;
                prixUnitaire: number;
                montant: number;
            }[];
            montantTotal: number;
            montantAssurance: number;
            montantPatient: number;
            montantEncaisse: number;
            assurance: string;
            tauxAssurance: number;
            type: string;
            modePaiement: string;
            statutPaiement: string;
            regleLe: Date;
            numeroRecu: string;
            paiementId: number;
            par: string;
        }[];
        totaux: {
            nombre: number;
            avecAssurance: number;
            sansAssurance: number;
            montantTotal: number;
            montantAssurance: number;
            montantEncaisse: number;
            resteCredits: number;
        };
    }>;
    vendeurs(cliniqueId: number): Promise<{
        id: number;
        nom: string;
    }[]>;
    rechercherPatientsExterne(cliniqueId: number, saisie: string): Promise<{
        assurance: {
            assurance: string;
            formule: string;
            numeroAssure: string;
            taux: number;
        };
        id: number;
        nom: string;
        prenom: string;
        sexe: string;
        telephone: string;
        code: string;
    }[]>;
    cloturer(dispensationId: number): Promise<{
        createdAt: Date;
        id: number;
        statut: string;
        updatedAt: Date;
        montantTotal: import("@prisma/client/runtime/library").Decimal;
        consultationId: number | null;
        ordonnanceId: number | null;
        ordonnanceExterneId: number | null;
        pharmacienId: number;
        clotureeLe: Date | null;
    }>;
    private couverturePharmacie;
    payer(dispensationId: number, modePaiement: string, caissierId: number, options?: {
        type?: string;
        motif?: string;
        sansAssurance?: boolean;
    }): Promise<{
        paiement: {
            montantTotal: number;
            montantAssurance: number;
            montantPatient: number;
            montantEncaisse: number;
            assurance: string;
            createdAt: Date;
            id: number;
            statut: string;
            type: string;
            motif: string | null;
            caissierId: number;
            numeroRecu: string;
            modePaiement: string;
            motifAnnulation: string | null;
            dateAnnulation: Date | null;
            assuranceId: number | null;
            dispensationId: number;
            formuleId: number | null;
            tauxAssurance: number | null;
            regleLe: Date | null;
        };
        lignes: {
            id: number;
            medicamentNom: string;
            quantiteDelivree: number;
            prixUnitaire: number;
            montant: number;
        }[];
        impression: any;
    }>;
    annulerPaiement(paiementId: number, motif: string): Promise<{
        createdAt: Date;
        id: number;
        statut: string;
        type: string;
        motif: string | null;
        caissierId: number;
        numeroRecu: string;
        montantTotal: import("@prisma/client/runtime/library").Decimal;
        modePaiement: string;
        motifAnnulation: string | null;
        dateAnnulation: Date | null;
        assuranceId: number | null;
        dispensationId: number;
        montantAssurance: import("@prisma/client/runtime/library").Decimal;
        montantPatient: import("@prisma/client/runtime/library").Decimal | null;
        montantEncaisse: import("@prisma/client/runtime/library").Decimal | null;
        formuleId: number | null;
        tauxAssurance: number | null;
        regleLe: Date | null;
    }>;
    credits(cliniqueId: number): Promise<{
        credits: {
            id: number;
            type: string;
            numeroRecu: string;
            createdAt: Date;
            motif: string;
            montantTotal: number;
            montantAssurance: number;
            montantPatient: number;
            assurance: string;
            numeroOrdonnance: string;
            externe: boolean;
            numeroOrdre: string;
            patient: {
                nom: string;
                prenom: string;
                telephone: string;
                code: string;
            };
            par: string;
        }[];
        casSociaux: {
            id: number;
            type: string;
            numeroRecu: string;
            createdAt: Date;
            motif: string;
            montantTotal: number;
            montantAssurance: number;
            montantPatient: number;
            assurance: string;
            numeroOrdonnance: string;
            externe: boolean;
            numeroOrdre: string;
            patient: {
                nom: string;
                prenom: string;
                telephone: string;
                code: string;
            };
            par: string;
        }[];
        totalCredits: number;
    }>;
    reglerCredit(paiementId: number, modePaiement: string): Promise<{
        montantTotal: number;
        montantEncaisse: number;
        createdAt: Date;
        id: number;
        statut: string;
        type: string;
        motif: string | null;
        caissierId: number;
        numeroRecu: string;
        modePaiement: string;
        motifAnnulation: string | null;
        dateAnnulation: Date | null;
        assuranceId: number | null;
        dispensationId: number;
        montantAssurance: import("@prisma/client/runtime/library").Decimal;
        montantPatient: import("@prisma/client/runtime/library").Decimal | null;
        formuleId: number | null;
        tauxAssurance: number | null;
        regleLe: Date | null;
    }>;
    stocks(cliniqueId: number, search?: string): Promise<{
        prixVente: number;
        lots: {
            datePeremption: Date;
            perime: boolean;
            peremptionProche: boolean;
            fournisseur: string | null;
            createdAt: Date;
            id: number;
            updatedAt: Date;
            medicamentId: number;
            numeroLot: string;
            quantiteInitiale: number;
            quantiteRestante: number;
            prixAchat: import("@prisma/client/runtime/library").Decimal | null;
        }[];
        alerteStock: boolean;
        statutStock: {
            code: string;
            libelle: string;
            couleur: string;
        };
        consommable: boolean;
        createdAt: Date;
        id: number;
        cliniqueId: number;
        updatedAt: Date;
        nom: string;
        actif: boolean;
        forme: string | null;
        dosage: string | null;
        stock: number;
        seuilAlerte: number;
        uniteVente: string;
    }[]>;
    entrerStock(dto: {
        medicamentId: number;
        numeroLot: string;
        quantite: number;
        datePeremption: string;
        prixAchat?: number;
        fournisseur?: string;
        commentaire?: string;
        rattacher?: boolean;
    }, utilisateurId: number): Promise<{
        fournisseur: string | null;
        createdAt: Date;
        id: number;
        updatedAt: Date;
        medicamentId: number;
        numeroLot: string;
        quantiteInitiale: number;
        quantiteRestante: number;
        datePeremption: Date;
        prixAchat: import("@prisma/client/runtime/library").Decimal | null;
    }>;
    inventaire(dto: {
        medicamentId: number;
        quantiteReelle: number;
        commentaire?: string;
    }, utilisateurId: number): Promise<{
        consommable: boolean;
        createdAt: Date;
        id: number;
        cliniqueId: number;
        updatedAt: Date;
        nom: string;
        actif: boolean;
        forme: string | null;
        dosage: string | null;
        stock: number;
        seuilAlerte: number;
        prixVente: import("@prisma/client/runtime/library").Decimal | null;
        uniteVente: string;
    }>;
    recalculerSeuil(medicamentId: number): Promise<{
        consommation30j: number;
        qs: number;
    }>;
    statutStock(stockDisponible: number, qs: number): {
        code: string;
        libelle: string;
        couleur: string;
    };
    recalculerTousSeuils(cliniqueId: number): Promise<{
        recalcules: number;
    }>;
    lots(medicamentId: number): Promise<{
        fournisseur: string | null;
        createdAt: Date;
        id: number;
        updatedAt: Date;
        medicamentId: number;
        numeroLot: string;
        quantiteInitiale: number;
        quantiteRestante: number;
        datePeremption: Date;
        prixAchat: import("@prisma/client/runtime/library").Decimal | null;
    }[]>;
    lotsClinique(cliniqueId: number): Promise<({
        medicament: {
            id: number;
            nom: string;
            dosage: string;
        };
    } & {
        fournisseur: string | null;
        createdAt: Date;
        id: number;
        updatedAt: Date;
        medicamentId: number;
        numeroLot: string;
        quantiteInitiale: number;
        quantiteRestante: number;
        datePeremption: Date;
        prixAchat: import("@prisma/client/runtime/library").Decimal | null;
    })[]>;
    stockParFournisseur(cliniqueId: number, debut?: string, fin?: string): Promise<{
        lotId: number | null;
        medicamentId: number;
        produit: string;
        lot: string | null;
        peremption: Date | null;
        initiale: number;
        vendue: number;
        ajustement: number;
        quantite: number;
        prixAchat: number;
        valeur: number;
        fournisseur: string;
    }[]>;
    definirFournisseurLots(cliniqueId: number, lotIds: number[], fournisseur: string): Promise<{
        modifies: number;
        fournisseur: string;
    }>;
    private correctionLot;
    inventaireLot(lotId: number, quantiteReelle: number, commentaire: string | undefined, utilisateurId: number, correction?: {
        numeroLot?: string;
        datePeremption?: string;
    }): Promise<{
        consommable: boolean;
        createdAt: Date;
        id: number;
        cliniqueId: number;
        updatedAt: Date;
        nom: string;
        actif: boolean;
        forme: string | null;
        dosage: string | null;
        stock: number;
        seuilAlerte: number;
        prixVente: import("@prisma/client/runtime/library").Decimal | null;
        uniteVente: string;
    }>;
    inventaireMultiple(lignes: {
        lotId: number;
        quantiteReelle: number;
        numeroLot?: string;
        datePeremption?: string;
    }[], utilisateurId: number): Promise<{
        ajustes: number;
        total: number;
    }>;
    ficheInventaire(cliniqueId: number, debut?: string, fin?: string): Promise<{
        lignes: {
            id: number;
            date: Date;
            medicament: string;
            forme: string;
            lot: string;
            peremption: Date;
            fournisseur: string;
            stockAvant: number;
            stockApres: number;
            ecart: number;
            prixUnitaire: number;
            valeurEcart: number;
            par: string;
            commentaire: string;
        }[];
        resume: {
            lotsComptes: number;
            lotsAvecEcart: number;
            lotsConformes: number;
            manquants: number;
            excedents: number;
            valeurEcarts: number;
            agents: string[];
        };
    }>;
    mouvements(medicamentId: number, filtres?: {
        debut?: string;
        fin?: string;
        heureDebut?: string;
        heureFin?: string;
        utilisateurId?: number;
        type?: string;
    }): Promise<{
        utilisateur: {
            matricule: string;
            nom: string;
            prenom: string;
        };
        lot: {
            numeroLot: string;
        };
        createdAt: Date;
        id: number;
        utilisateurId: number | null;
        type: string;
        medicamentId: number;
        passagePrestationId: number | null;
        quantite: number;
        reference: string | null;
        commentaire: string | null;
        stockAvant: number | null;
        stockApres: number | null;
        lotId: number | null;
    }[]>;
    alertes(cliniqueId: number): Promise<{
        stockBas: {
            prixVente: number;
            lots: {
                datePeremption: Date;
                perime: boolean;
                peremptionProche: boolean;
                fournisseur: string | null;
                createdAt: Date;
                id: number;
                updatedAt: Date;
                medicamentId: number;
                numeroLot: string;
                quantiteInitiale: number;
                quantiteRestante: number;
                prixAchat: import("@prisma/client/runtime/library").Decimal | null;
            }[];
            alerteStock: boolean;
            statutStock: {
                code: string;
                libelle: string;
                couleur: string;
            };
            consommable: boolean;
            createdAt: Date;
            id: number;
            cliniqueId: number;
            updatedAt: Date;
            nom: string;
            actif: boolean;
            forme: string | null;
            dosage: string | null;
            stock: number;
            seuilAlerte: number;
            uniteVente: string;
        }[];
        peremptions: {
            datePeremption: Date;
            perime: boolean;
            peremptionProche: boolean;
            fournisseur: string | null;
            createdAt: Date;
            id: number;
            updatedAt: Date;
            medicamentId: number;
            numeroLot: string;
            quantiteInitiale: number;
            quantiteRestante: number;
            prixAchat: import("@prisma/client/runtime/library").Decimal | null;
            medicament: string;
        }[];
    }>;
    consommables(cliniqueId: number): Promise<{
        alerte: boolean;
        createdAt: Date;
        id: number;
        cliniqueId: number;
        updatedAt: Date;
        nom: string;
        actif: boolean;
        seuilAlerte: number;
        quantite: number;
        unite: string | null;
    }[]>;
    creerConsommable(dto: any): Promise<{
        createdAt: Date;
        id: number;
        cliniqueId: number;
        updatedAt: Date;
        nom: string;
        actif: boolean;
        seuilAlerte: number;
        quantite: number;
        unite: string | null;
    }>;
    majConsommable(id: number, dto: any): Promise<{
        createdAt: Date;
        id: number;
        cliniqueId: number;
        updatedAt: Date;
        nom: string;
        actif: boolean;
        seuilAlerte: number;
        quantite: number;
        unite: string | null;
    }>;
    mouvementConsommable(id: number, dto: {
        type: string;
        quantite: number;
        commentaire?: string;
    }, utilisateurId: number): Promise<{
        createdAt: Date;
        id: number;
        cliniqueId: number;
        updatedAt: Date;
        nom: string;
        actif: boolean;
        seuilAlerte: number;
        quantite: number;
        unite: string | null;
    }>;
    mouvementsConsommable(id: number): Promise<{
        createdAt: Date;
        id: number;
        utilisateurId: number | null;
        type: string;
        quantite: number;
        reference: string | null;
        commentaire: string | null;
        consommableId: number;
    }[]>;
    static MOTIFS_RETRAIT: Record<string, string>;
    retirerLot(lotId: number, dto: {
        quantite: number;
        motif: string;
        commentaire?: string;
    }, utilisateurId: number): Promise<{
        fournisseur: string | null;
        createdAt: Date;
        id: number;
        updatedAt: Date;
        medicamentId: number;
        numeroLot: string;
        quantiteInitiale: number;
        quantiteRestante: number;
        datePeremption: Date;
        prixAchat: import("@prisma/client/runtime/library").Decimal | null;
    }>;
    retirerPerimesAuto(cliniqueId: number): Promise<{
        lotsRetires: number;
        quantiteRetiree: number;
    }>;
    peremptionsProches(cliniqueId: number, jours?: number): Promise<({
        medicament: {
            id: number;
            nom: string;
            dosage: string;
        };
    } & {
        fournisseur: string | null;
        createdAt: Date;
        id: number;
        updatedAt: Date;
        medicamentId: number;
        numeroLot: string;
        quantiteInitiale: number;
        quantiteRestante: number;
        datePeremption: Date;
        prixAchat: import("@prisma/client/runtime/library").Decimal | null;
    })[]>;
    retraits(cliniqueId: number, debut?: string, fin?: string): Promise<({
        medicament: {
            nom: string;
            dosage: string;
        };
        lot: {
            numeroLot: string;
            datePeremption: Date;
            prixAchat: import("@prisma/client/runtime/library").Decimal;
        };
        utilisateur: {
            personnel: {
                nom: string;
                prenom: string;
            };
            matricule: string;
        };
    } & {
        createdAt: Date;
        id: number;
        utilisateurId: number | null;
        type: string;
        medicamentId: number;
        passagePrestationId: number | null;
        quantite: number;
        reference: string | null;
        commentaire: string | null;
        stockAvant: number | null;
        stockApres: number | null;
        lotId: number | null;
    })[]>;
    detailFinancier(cliniqueId: number, type: string, debut?: string, fin?: string, heureDebut?: string, heureFin?: string): Promise<{
        date: Date;
        medicament: string;
        lot: string;
        quantite: number;
        prixAchat: number;
        montant: number;
    }[] | {
        date: Date;
        patient: string;
        numeroOrdre: string;
        montant: number;
    }[] | {
        date: Date;
        medicament: string;
        motif: string;
        quantite: number;
        lot: string;
        montant: number;
        par: string;
        commentaire: string;
    }[] | {
        date: Date;
        medicament: string;
        lot: string;
        ecart: number;
        montant: number;
        par: string;
    }[] | {
        medicament: string;
        lot: string;
        peremption: string;
        quantite: number;
        prixAchat: number;
        montant: number;
    }[]>;
    mouvementsStock(cliniqueId: number, nature: 'ENTREES' | 'AJUSTEMENTS', options?: {
        debut?: string;
        fin?: string;
        heureDebut?: string;
        heureFin?: string;
        medicamentIds?: number[];
        sens?: 'PLUS' | 'MOINS';
        origine?: 'INVENTAIRE' | 'RETRAIT';
        utilisateurId?: number;
    }): Promise<{
        lignes: {
            id: number;
            date: Date;
            type: string;
            medicamentId: number;
            produit: string;
            lot: string;
            peremption: Date;
            fournisseur: string;
            quantite: number;
            sens: string;
            origine: string;
            stockAvant: number;
            stockApres: number;
            prixUnitaire: number;
            valeur: number;
            par: string;
            commentaire: string;
        }[];
        totaux: {
            operations: number;
            produits: number;
            quantite: number;
            valeur: number;
            nbPlus: number;
            quantitePlus: number;
            nbMoins: number;
            quantiteMoins: number;
        };
    }>;
    recapSorties(cliniqueId: number, debut?: string, fin?: string, medicamentIds?: number[], categorie?: 'TOUS' | 'MEDICAMENTS' | 'CONSOMMABLES', filtres?: {
        heureDebut?: string;
        heureFin?: string;
        utilisateurId?: number;
    }): Promise<{
        periode: {
            debut: Date;
            fin: Date;
        };
        lignes: any[];
        totaux: {
            produits: number;
            entrees: any;
            dispense: any;
            retire: any;
            total: any;
            ecartInventaire: any;
            valeur: any;
        };
    }>;
    pointsFinanciers(cliniqueId: number, debut?: string, fin?: string, heureDebut?: string, heureFin?: string): Promise<{
        periode: {
            debut: string;
            fin: string;
        };
        recus: number;
        vendus: number;
        perdus: number;
        correctifs: number;
        restants: number;
    }>;
}
