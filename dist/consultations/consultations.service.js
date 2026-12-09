"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
var __metadata = (this && this.__metadata) || function (k, v) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") return Reflect.metadata(k, v);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.ConsultationsService = exports.includeSoinsPrescrits = void 0;
const filtre_periode_1 = require("../common/filtre-periode");
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
const affectation_service_1 = require("../affectation/affectation.service");
const recherche_patient_1 = require("../common/recherche-patient");
const code_medicament_1 = require("../common/code-medicament");
const metaResultatExterne = {
    select: {
        id: true,
        nomFichier: true,
        typeMime: true,
        tailleOctets: true,
        dateExamen: true,
        lieu: true,
        conclusion: true,
        createdAt: true,
    },
};
exports.includeSoinsPrescrits = {
    include: {
        lignes: {
            include: { prescription: { select: { _count: { select: { lignes: true } } } } },
            orderBy: { id: 'asc' },
        },
        administrations: {
            include: {
                agent: {
                    select: { matricule: true, personnel: { select: { nom: true, prenom: true } } },
                },
            },
            orderBy: { date: 'desc' },
        },
        ordonnance: { select: { id: true, numero: true, statut: true } },
        medecin: {
            select: { matricule: true, personnel: { select: { nom: true, prenom: true } } },
        },
    },
    orderBy: { id: 'asc' },
};
const includeConsultation = {
    medicaments: {
        where: { OR: [{ ordonnanceId: null }, { ordonnance: { type: 'MEDICAMENTS' } }] },
        include: { medicament: { select: { uniteVente: true } } },
        orderBy: { id: 'asc' },
    },
    ordonnances: { where: { type: 'MEDICAMENTS' }, orderBy: { id: 'asc' } },
    soins: exports.includeSoinsPrescrits,
    medecin: {
        select: {
            matricule: true,
            personnel: { select: { nom: true, prenom: true } },
        },
    },
};
let ConsultationsService = class ConsultationsService {
    constructor(prisma, affectationService) {
        this.prisma = prisma;
        this.affectationService = affectationService;
    }
    async rechercher(reference, cliniqueId) {
        const ref = reference.trim().toUpperCase();
        const refSansTiret = ref.replace(/[\s-]/g, '');
        if (!ref)
            return [];
        const estConsultation = {
            prestations: { some: { prestation: { type: 'CONSULTATION' } } },
        };
        let passage = await this.prisma.passage.findFirst({
            where: {
                cliniqueId,
                numeroOrdre: { contains: ref },
                ...estConsultation,
            },
            include: {
                patient: true,
                service: { select: { id: true, code: true, nom: true } },
            },
            orderBy: { createdAt: 'desc' },
        });
        if (!passage) {
            const patient = await this.prisma.patient.findFirst({
                where: { cliniqueId, code: refSansTiret },
            });
            if (patient) {
                passage = await this.prisma.passage.findFirst({
                    where: { patientId: patient.id, ...estConsultation },
                    include: {
                        patient: true,
                        service: { select: { id: true, code: true, nom: true } },
                    },
                    orderBy: { createdAt: 'desc' },
                });
            }
        }
        if (!passage) {
            const passages = await this.prisma.passage.findMany({
                where: { cliniqueId, patient: { is: (0, recherche_patient_1.critereNomPrenoms)(ref) }, ...estConsultation },
                include: {
                    patient: true,
                    service: { select: { id: true, code: true, nom: true } },
                },
                orderBy: { createdAt: 'desc' },
                take: 20,
            });
            return passages.map((p) => ({
                id: p.id,
                numeroOrdre: p.numeroOrdre,
                statut: p.statut,
                typePatient: p.typePatient,
                createdAt: p.createdAt,
                patient: p.patient,
                service: p.service,
                consultable: p.statut === 'ACTIF',
            }));
        }
        return [
            {
                id: passage.id,
                numeroOrdre: passage.numeroOrdre,
                statut: passage.statut,
                typePatient: passage.typePatient,
                createdAt: passage.createdAt,
                patient: passage.patient,
                service: passage.service,
                consultable: passage.statut === 'ACTIF',
            },
        ];
    }
    async detailPassage(passageId) {
        const passage = await this.prisma.passage.findUnique({
            where: { id: passageId },
            include: {
                patient: true,
                service: { select: { id: true, code: true, nom: true } },
                prestations: {
                    include: {
                        service: { select: { id: true, code: true, nom: true } },
                        prestation: { select: { type: true } },
                        resultatExterne: metaResultatExterne,
                    },
                    orderBy: { createdAt: 'asc' },
                },
                examensLabo: {
                    include: {
                        lignes: true,
                        validePar: {
                            select: {
                                matricule: true,
                                personnel: { select: { nom: true, prenom: true } },
                            },
                        },
                    },
                },
                examensImagerie: {
                    include: {
                        validePar: {
                            select: {
                                matricule: true,
                                personnel: { select: { nom: true, prenom: true } },
                            },
                        },
                    },
                },
                fichesExamenImagerie: {
                    select: {
                        id: true,
                        libelleType: true,
                        texte: true,
                        indication: true,
                        prescripteur: true,
                        createdAt: true,
                        medecin: { select: { personnel: { select: { nom: true, prenom: true } } } },
                    },
                    orderBy: { createdAt: 'desc' },
                },
                consultations: { include: includeConsultation },
            },
        });
        if (!passage)
            throw new common_1.NotFoundException('Passage introuvable.');
        const historique = await this.prisma.consultation.findMany({
            where: { patientId: passage.patientId },
            include: {
                medicaments: { orderBy: { id: 'asc' } },
                ordonnances: { orderBy: { id: 'asc' } },
                medecin: {
                    select: {
                        matricule: true,
                        personnel: { select: { nom: true, prenom: true } },
                    },
                },
                passage: {
                    select: {
                        numeroOrdre: true,
                        createdAt: true,
                        taille: true,
                        temperature: true,
                        pouls: true,
                        tensionGauche: true,
                        tensionDroite: true,
                        poids: true,
                        prestations: {
                            where: {
                                OR: [
                                    { statut: 'EXTERNE' },
                                    {
                                        statut: { notIn: ['NON_PRESCRITE', 'ANNULEE'] },
                                        prestation: { type: { in: ['EXAMEN_LABO', 'IMAGERIE'] } },
                                    },
                                ],
                            },
                            select: {
                                id: true,
                                libelle: true,
                                statut: true,
                                createdAt: true,
                                prestation: { select: { type: true } },
                                examenLabo: { select: { id: true } },
                                examenImagerie: { select: { id: true } },
                                resultatExterne: metaResultatExterne,
                            },
                            orderBy: { createdAt: 'asc' },
                        },
                        service: { select: { nom: true } },
                        examensLabo: {
                            include: {
                                lignes: true,
                                validePar: {
                                    select: {
                                        matricule: true,
                                        personnel: { select: { nom: true, prenom: true } },
                                    },
                                },
                            },
                        },
                        examensImagerie: {
                            include: {
                                validePar: {
                                    select: {
                                        matricule: true,
                                        personnel: { select: { nom: true, prenom: true } },
                                    },
                                },
                            },
                        },
                        fichesExamenImagerie: {
                            select: {
                                id: true,
                                libelleType: true,
                                texte: true,
                                valeurs: true,
                                createdAt: true,
                            },
                        },
                    },
                },
            },
            orderBy: { createdAt: 'desc' },
        });
        return {
            passage: {
                id: passage.id,
                numeroOrdre: passage.numeroOrdre,
                statut: passage.statut,
                typePatient: passage.typePatient,
                createdAt: passage.createdAt,
                constantes: {
                    taille: passage.taille,
                    temperature: passage.temperature ? Number(passage.temperature) : null,
                    pouls: passage.pouls,
                    tensionGauche: passage.tensionGauche,
                    tensionDroite: passage.tensionDroite,
                    poids: passage.poids ? Number(passage.poids) : null,
                    perimetreBrachial: passage.perimetreBrachial,
                    perimetreCranien: passage.perimetreCranien,
                },
                patient: passage.patient,
                service: passage.service,
                prestations: passage.prestations.map((l) => ({
                    ...l,
                    montant: Number(l.montant),
                })),
                consultation: passage.consultations[0] ?? null,
                examensLabo: passage.examensLabo,
                examensImagerie: passage.examensImagerie,
                fiches: passage.fichesExamenImagerie,
            },
            historique,
        };
    }
    async creerOuMaj(passageId, medecinId, dto) {
        const passage = await this.prisma.passage.findUnique({
            where: { id: passageId },
        });
        if (!passage)
            throw new common_1.NotFoundException('Passage introuvable.');
        if (passage.statut !== 'ACTIF') {
            throw new common_1.BadRequestException('Ce passage n\'est pas activé : le paiement à la caisse est requis avant la consultation.');
        }
        const estConsultation = await this.prisma.passagePrestation.findFirst({
            where: { passageId, prestation: { type: 'CONSULTATION' } },
        });
        if (!estConsultation) {
            throw new common_1.BadRequestException('Cette patiente ne relève pas de la consultation médicale : utilisez le module de son service (Maternité, Laboratoire, Imagerie, Soins…).');
        }
        if (dto.patient) {
            await this.prisma.patient.update({
                where: { id: passage.patientId },
                data: {
                    profession: dto.patient.profession,
                    nationalite: dto.patient.nationalite,
                    scolarisation: dto.patient.scolarisation,
                    statutConjugal: dto.patient.statutConjugal,
                    typePopulation: dto.patient.typePopulation,
                    populationsRisque: dto.patient.populationsRisque,
                    protectionSociale: dto.patient.protectionSociale,
                    residenceHabituelle: dto.patient.residenceHabituelle,
                    ville: dto.patient.residenceHabituelle,
                    residenceActuelle: dto.patient.residenceActuelle,
                },
            });
        }
        const precedente = await this.prisma.consultation.findUnique({
            where: { passageId },
            select: { autresExamens: true },
        });
        const { patient: _patient, moDebut, moFin, ...donnees } = dto;
        const consultation = await this.prisma.consultation.upsert({
            where: { passageId },
            update: {
                ...donnees,
                moDebut: moDebut ? new Date(moDebut) : undefined,
                moFin: moFin ? new Date(moFin) : undefined,
            },
            create: {
                passageId,
                patientId: passage.patientId,
                medecinId,
                ...donnees,
                moDebut: moDebut ? new Date(moDebut) : undefined,
                moFin: moFin ? new Date(moFin) : undefined,
            },
            include: includeConsultation,
        });
        await this.synchroniserFactureHospitalisation(passage.cliniqueId, passageId, dto, medecinId);
        await this.synchroniserAutresExamens(passageId, passage.cliniqueId, precedente?.autresExamens ?? null, consultation.autresExamens, medecinId);
        if (await this.synchroniserTestsOrdonnance(consultation, passage.cliniqueId)) {
            return this.prisma.consultation.findUnique({
                where: { id: consultation.id },
                include: includeConsultation,
            });
        }
        return consultation;
    }
    async synchroniserFactureHospitalisation(cliniqueId, passageId, dto, medecinId) {
        if (dto.hospitalisation === true) {
            if (!dto.litId || dto.hospitalisationDureeJours == null || dto.hospitalisationDureeJours < 1) {
                return;
            }
            const lit = await this.prisma.lit.findUnique({
                where: { id: dto.litId },
                include: { chambre: true },
            });
            if (!lit || !lit.actif)
                throw new common_1.BadRequestException('Lit introuvable ou désactivé.');
            let tarif = lit.chambre.tarifJournalier;
            if (!tarif) {
                const prestationHosp = await this.prisma.prestation.findFirst({
                    where: {
                        cliniqueId,
                        type: 'HOSPITALISATION',
                        actif: true,
                        service: { code: 'HOS' },
                    },
                });
                if (!prestationHosp) {
                    throw new common_1.BadRequestException('Aucun tarif d\'hospitalisation paramétré.');
                }
                tarif = prestationHosp.montant;
            }
            const montant = tarif.mul(dto.hospitalisationDureeJours);
            const libelle = `Hospitalisation — ${dto.hospitalisationDureeJours} jour(s) — chambre ${lit.chambre.numero}`;
            const existante = await this.prisma.passagePrestation.findFirst({
                where: { passageId, statut: 'EN_ATTENTE', libelle: { startsWith: 'Hospitalisation —' } },
            });
            if (existante) {
                await this.prisma.passagePrestation.update({
                    where: { id: existante.id },
                    data: { libelle, montant },
                });
            }
            else {
                const serviceHos = await this.prisma.service.findFirst({
                    where: { cliniqueId, code: 'HOS' },
                });
                await this.prisma.passagePrestation.create({
                    data: {
                        passageId,
                        libelle,
                        montant,
                        serviceId: serviceHos?.id ?? null,
                        agentId: medecinId ?? null,
                        source: 'PRESCRIPTION',
                        statut: 'EN_ATTENTE',
                    },
                });
            }
        }
        else if (dto.hospitalisation === false) {
            const existante = await this.prisma.passagePrestation.findFirst({
                where: { passageId, statut: 'EN_ATTENTE', libelle: { startsWith: 'Hospitalisation —' } },
            });
            if (existante) {
                await this.prisma.passagePrestation.delete({ where: { id: existante.id } });
            }
        }
    }
    async synchroniserAutresExamens(passageId, cliniqueId, avant, apres, utilisateurId) {
        const separer = (t) => (t ?? '')
            .split(';')
            .map((x) => x.trim())
            .filter(Boolean);
        const cle = (t) => t
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .toUpperCase()
            .replace(/\s+/g, ' ')
            .trim();
        const voulus = separer(apres);
        const retires = separer(avant).filter((a) => !voulus.some((v) => cle(v) === cle(a)));
        if (voulus.length === 0 && retires.length === 0)
            return;
        const catalogue = await this.prisma.prestation.findMany({
            where: { cliniqueId, actif: true, type: { in: ['EXAMEN_LABO', 'IMAGERIE'] } },
        });
        const prestationDe = (libelle) => catalogue.find((c) => cle(c.libelle) === cle(libelle));
        const lignes = await this.prisma.passagePrestation.findMany({ where: { passageId } });
        const ligneDe = (libelle) => {
            const prestation = prestationDe(libelle);
            return prestation
                ? lignes.find((l) => l.prestationId === prestation.id)
                : lignes.find((l) => l.prestationId === null && cle(l.libelle) === cle(libelle));
        };
        for (const libelle of voulus) {
            const prestation = prestationDe(libelle);
            const ligne = ligneDe(libelle);
            if (ligne) {
                if (ligne.statut === 'NON_PRESCRITE') {
                    await this.prisma.passagePrestation.update({
                        where: { id: ligne.id },
                        data: { statut: 'EN_ATTENTE' },
                    });
                }
                continue;
            }
            await this.prisma.passagePrestation.create({
                data: prestation
                    ? {
                        passageId,
                        prestationId: prestation.id,
                        libelle: prestation.libelle,
                        montant: prestation.montant,
                        serviceId: prestation.serviceId,
                        agentId: utilisateurId,
                        source: 'PRESCRIPTION',
                        statut: 'EN_ATTENTE',
                    }
                    : {
                        passageId,
                        libelle,
                        montant: 0,
                        agentId: utilisateurId,
                        source: 'PRESCRIPTION',
                        statut: 'EXTERNE',
                    },
            });
        }
        for (const libelle of retires) {
            const ligne = ligneDe(libelle);
            if (ligne && ligne.source === 'PRESCRIPTION' && ['EN_ATTENTE', 'EXTERNE'].includes(ligne.statut)) {
                await this.prisma.passagePrestation.delete({ where: { id: ligne.id } });
            }
        }
    }
    async synchroniserTestsOrdonnance(consultation, cliniqueId) {
        const resultat = (v) => (v ?? '')
            .normalize('NFD')
            .replace(/[̀-ͯ]/g, '')
            .toUpperCase()
            .trim();
        const fait = (v) => ['POSITIF', 'NEGATIF'].includes(resultat(v));
        const regles = [
            { libelle: 'Test de diagnostic rapide', actif: fait(consultation.tdrPaludisme) },
            { libelle: 'Test de VIH', actif: consultation.cdipRealise === true },
            { libelle: "Taux d'hémoglobine", actif: !!consultation.tauxHemoglobine?.trim() },
            { libelle: 'Test de syphilis', actif: fait(consultation.testSyphilis) },
            { libelle: "Test d'hépatite", actif: fait(consultation.testHepatite) },
        ];
        const existantes = await this.prisma.prescription.findMany({
            where: { consultationId: consultation.id },
            include: { _count: { select: { lignes: true } } },
        });
        const cle = (s) => resultat(s).replace(/[^A-Z]/g, '');
        let change = false;
        for (const r of regles) {
            const ligne = existantes.find((p) => cle(p.medicamentNom) === cle(r.libelle));
            if (r.actif && (!ligne || ligne.prixUnitaire == null || ligne.medicamentId == null)) {
                const produit = await this.produitTest(cliniqueId, r.libelle);
                const prestation = produit?.prixVente
                    ? null
                    : await this.prisma.prestation.findFirst({
                        where: { cliniqueId, libelle: r.libelle, actif: true },
                    });
                const prix = produit?.prixVente ?? prestation?.montant ?? null;
                if (!ligne) {
                    const ordonnance = await this.ordonnanceEnCours(consultation.id, cliniqueId);
                    await this.prisma.prescription.create({
                        data: {
                            consultationId: consultation.id,
                            ordonnanceId: ordonnance.id,
                            medicamentId: produit?.id ?? null,
                            medicamentNom: produit?.nom ?? r.libelle,
                            forme: produit?.forme ?? null,
                            quantite: '1',
                            prixUnitaire: prix,
                        },
                    });
                    change = true;
                }
                else if (prix != null || ligne.medicamentId == null) {
                    await this.prisma.prescription.update({
                        where: { id: ligne.id },
                        data: {
                            prixUnitaire: ligne.prixUnitaire ?? prix,
                            medicamentId: ligne.medicamentId ?? produit?.id ?? null,
                            forme: ligne.forme ?? produit?.forme ?? null,
                        },
                    });
                    change = true;
                }
            }
            else if (!r.actif && ligne && ligne._count.lignes === 0) {
                await this.prisma.prescription.delete({ where: { id: ligne.id } });
                change = true;
            }
        }
        return change;
    }
    async produitTest(cliniqueId, nom) {
        const existant = await this.prisma.medicament.findFirst({ where: { cliniqueId, nom } });
        if (existant)
            return existant;
        try {
            return await (0, code_medicament_1.creerMedicament)(this.prisma, { cliniqueId, nom, forme: 'Test', uniteVente: 'BOITE' });
        }
        catch {
            return this.prisma.medicament.findFirst({ where: { cliniqueId, nom } });
        }
    }
    async creerOrdonnance(consultationId, cliniqueId, type = 'MEDICAMENTS') {
        let n = (await this.prisma.ordonnance.count({ where: { cliniqueId } })) + 1;
        let numero = `ORD-${String(n).padStart(5, '0')}`;
        while (await this.prisma.ordonnance.findFirst({ where: { cliniqueId, numero } })) {
            n += 1;
            numero = `ORD-${String(n).padStart(5, '0')}`;
        }
        const ordonnance = await this.prisma.ordonnance.create({
            data: { cliniqueId, consultationId, numero, type },
        });
        if (type === 'SOINS')
            return ordonnance;
        await this.prisma.consultation.updateMany({
            where: { id: consultationId, numeroOrdonnance: null },
            data: { numeroOrdonnance: numero },
        });
        return ordonnance;
    }
    async ordonnanceEnCours(consultationId, cliniqueId, ordonnanceId) {
        if (ordonnanceId) {
            const demandee = await this.prisma.ordonnance.findUnique({ where: { id: ordonnanceId } });
            if (!demandee || demandee.consultationId !== consultationId || demandee.type !== 'MEDICAMENTS') {
                throw new common_1.BadRequestException('Ordonnance introuvable pour cette consultation.');
            }
            if (demandee.statut === 'TRAITEE') {
                throw new common_1.BadRequestException(`L'ordonnance ${demandee.numero} a déjà été délivrée par la pharmacie : créez une nouvelle ordonnance.`);
            }
            return demandee;
        }
        const ouverte = await this.prisma.ordonnance.findFirst({
            where: { consultationId, statut: 'EN_ATTENTE', type: 'MEDICAMENTS' },
            orderBy: { id: 'desc' },
        });
        return ouverte ?? this.creerOrdonnance(consultationId, cliniqueId);
    }
    async nouvelleOrdonnance(consultationId) {
        const consultation = await this.prisma.consultation.findUnique({
            where: { id: consultationId },
            include: { passage: { select: { cliniqueId: true } } },
        });
        if (!consultation)
            throw new common_1.NotFoundException('Consultation introuvable.');
        const vide = await this.prisma.ordonnance.findFirst({
            where: { consultationId, statut: 'EN_ATTENTE', type: 'MEDICAMENTS', medicaments: { none: {} } },
            orderBy: { id: 'desc' },
        });
        return vide ?? this.creerOrdonnance(consultationId, consultation.passage.cliniqueId);
    }
    async ajouterMedicament(consultationId, dto) {
        const consultation = await this.prisma.consultation.findUnique({
            where: { id: consultationId },
            include: { passage: { select: { typePatient: true, cliniqueId: true } } },
        });
        if (!consultation)
            throw new common_1.NotFoundException('Consultation introuvable.');
        const estInterne = consultation.passage.typePatient !== 'EXTERNE';
        let nom = dto.nom?.trim();
        let forme = dto.forme;
        let medicamentId = dto.medicamentId;
        if (dto.medicamentId) {
            const medicament = await this.prisma.medicament.findUnique({
                where: { id: dto.medicamentId },
            });
            if (!medicament)
                throw new common_1.BadRequestException('Médicament introuvable.');
            if (estInterne && medicament.stock <= 0) {
                throw new common_1.BadRequestException(`« ${medicament.nom} » est en rupture de stock : prescription impossible pour un patient interne.`);
            }
            nom = medicament.nom;
            forme = medicament.forme ?? dto.forme;
            medicamentId = medicament.id;
        }
        if (!nom)
            throw new common_1.BadRequestException('Nom du médicament requis.');
        if (!dto.posologie?.trim())
            throw new common_1.BadRequestException('Indiquez la posologie.');
        const quantite = Number(String(dto.quantite ?? '').trim());
        if (!Number.isInteger(quantite) || quantite < 1) {
            throw new common_1.BadRequestException('Indiquez la quantité à acheter (nombre de boîtes ou de plaquettes).');
        }
        const ordonnance = await this.ordonnanceEnCours(consultationId, consultation.passage.cliniqueId, dto.ordonnanceId);
        return this.prisma.prescription.create({
            data: {
                consultationId,
                ordonnanceId: ordonnance.id,
                medicamentId,
                medicamentNom: nom,
                forme,
                posologie: dto.posologie.trim(),
                quantite: String(quantite),
                duree: dto.duree,
            },
        });
    }
    async retirerMedicament(prescriptionId) {
        const prescription = await this.prisma.prescription.findUnique({
            where: { id: prescriptionId },
            include: { ordonnance: true, _count: { select: { lignes: true } } },
        });
        if (!prescription)
            throw new common_1.NotFoundException('Prescription introuvable.');
        if (prescription.ordonnance?.statut === 'TRAITEE' || prescription._count.lignes > 0) {
            throw new common_1.BadRequestException('Ce médicament a déjà été délivré par la pharmacie : il ne peut plus être retiré.');
        }
        return this.prisma.prescription.delete({ where: { id: prescriptionId } });
    }
    async prescrireExamens(consultationId, lignesIds) {
        const consultation = await this.prisma.consultation.findUnique({
            where: { id: consultationId },
        });
        if (!consultation)
            throw new common_1.NotFoundException('Consultation introuvable.');
        const lignes = await this.prisma.passagePrestation.findMany({
            where: {
                id: { in: lignesIds },
                passageId: consultation.passageId,
                statut: 'NON_PRESCRITE',
            },
        });
        if (lignes.length !== lignesIds.length) {
            throw new common_1.BadRequestException('Certaines prestations ne peuvent pas être prescrites (déjà payées ou inexistantes).');
        }
        await this.prisma.passagePrestation.updateMany({
            where: { id: { in: lignesIds } },
            data: { statut: 'EN_ATTENTE' },
        });
        return this.prisma.passagePrestation.findMany({
            where: { id: { in: lignesIds } },
        });
    }
    async ajouterExamen(consultationId, dto, utilisateurId) {
        const consultation = await this.prisma.consultation.findUnique({
            where: { id: consultationId },
            include: { passage: { include: { prestations: true } } },
        });
        if (!consultation)
            throw new common_1.NotFoundException('Consultation introuvable.');
        const libelleLibre = dto.libelle?.trim();
        if (libelleLibre) {
            const doublon = consultation.passage.prestations.find((l) => l.prestationId === null &&
                l.source === 'PRESCRIPTION' &&
                l.statut === 'EXTERNE' &&
                l.libelle.toLowerCase() === libelleLibre.toLowerCase());
            if (doublon) {
                throw new common_1.BadRequestException('Cet examen libre est déjà prescrit.');
            }
            return this.prisma.passagePrestation.create({
                data: {
                    passageId: consultation.passageId,
                    libelle: libelleLibre,
                    montant: 0,
                    agentId: utilisateurId ?? null,
                    source: 'PRESCRIPTION',
                    statut: 'EXTERNE',
                },
            });
        }
        if (!dto.prestationId) {
            throw new common_1.BadRequestException('Choisissez un examen du catalogue ou saisissez un libellé.');
        }
        const prestation = await this.prisma.prestation.findUnique({
            where: { id: dto.prestationId },
        });
        if (!prestation || !prestation.actif) {
            throw new common_1.BadRequestException('Prestation introuvable ou inactive.');
        }
        if (prestation.type === 'CONSULTATION') {
            throw new common_1.BadRequestException('Une consultation ne peut pas être ajoutée comme examen.');
        }
        const existante = consultation.passage.prestations.find((l) => l.prestationId === dto.prestationId);
        if (existante) {
            if (existante.statut === 'EN_ATTENTE' || existante.statut === 'PAYEE') {
                throw new common_1.BadRequestException('Cet examen est déjà prescrit (ou payé).');
            }
            return this.prisma.passagePrestation.update({
                where: { id: existante.id },
                data: { statut: 'EN_ATTENTE' },
            });
        }
        return this.prisma.passagePrestation.create({
            data: {
                passageId: consultation.passageId,
                prestationId: prestation.id,
                libelle: prestation.libelle,
                montant: prestation.montant,
                serviceId: prestation.serviceId,
                agentId: utilisateurId ?? null,
                source: 'PRESCRIPTION',
                statut: 'EN_ATTENTE',
            },
        });
    }
    async retirerExamen(ligneId) {
        const ligne = await this.prisma.passagePrestation.findUnique({
            where: { id: ligneId },
        });
        if (!ligne)
            throw new common_1.NotFoundException('Ligne introuvable.');
        const libreExterne = ligne.statut === 'EXTERNE';
        if (ligne.statut !== 'EN_ATTENTE' && !libreExterne) {
            throw new common_1.BadRequestException('Cette prestation est déjà payée : impossible de retirer la prescription.');
        }
        if (ligne.source === 'PRESCRIPTION') {
            return this.prisma.passagePrestation.delete({ where: { id: ligneId } });
        }
        return this.prisma.passagePrestation.update({
            where: { id: ligneId },
            data: { statut: 'NON_PRESCRITE' },
        });
    }
    async examenHorsClinique(ligneId, horsClinique) {
        const ligne = await this.prisma.passagePrestation.findUnique({
            where: { id: ligneId },
            include: {
                resultatExterne: { select: { id: true } },
                prestation: { select: { type: true } },
                examenLabo: { select: { id: true } },
                examenImagerie: { select: { id: true } },
            },
        });
        if (!ligne)
            throw new common_1.NotFoundException('Examen introuvable.');
        if (!ligne.prestationId || !['EXAMEN_LABO', 'IMAGERIE'].includes(ligne.prestation?.type ?? '')) {
            throw new common_1.BadRequestException("Seul un examen du catalogue labo / imagerie peut être fait à la clinique.");
        }
        if (ligne.examenLabo || ligne.examenImagerie) {
            throw new common_1.BadRequestException('Cet examen est déjà en cours ou réalisé à la clinique.');
        }
        if (horsClinique) {
            if (ligne.statut === 'EXTERNE')
                return ligne;
            if (ligne.statut !== 'EN_ATTENTE') {
                throw new common_1.BadRequestException('Cet examen est déjà payé ou pris en charge : il sera fait à la clinique.');
            }
        }
        else {
            if (ligne.statut !== 'EXTERNE')
                return ligne;
            if (ligne.resultatExterne) {
                throw new common_1.BadRequestException('Un résultat fait ailleurs est joint : supprimez-le avant de renvoyer l\'examen à la clinique.');
            }
        }
        return this.prisma.passagePrestation.update({
            where: { id: ligneId },
            data: { statut: horsClinique ? 'EXTERNE' : 'EN_ATTENTE' },
        });
    }
    async joindreResultatExterne(ligneId, dto, utilisateurId) {
        const ligne = await this.prisma.passagePrestation.findUnique({
            where: { id: ligneId },
            include: {
                resultatExterne: { select: { id: true } },
                prestation: { select: { type: true } },
                examenLabo: { select: { id: true } },
                examenImagerie: { select: { id: true } },
            },
        });
        if (!ligne)
            throw new common_1.NotFoundException('Examen introuvable.');
        const prescritNonRealise = ligne.statut === 'EN_ATTENTE' &&
            ['EXAMEN_LABO', 'IMAGERIE'].includes(ligne.prestation?.type ?? '') &&
            !ligne.examenLabo &&
            !ligne.examenImagerie;
        if (ligne.statut !== 'EXTERNE' && !prescritNonRealise) {
            throw new common_1.BadRequestException("Un document ne se joint qu'à un examen réalisé hors clinique (cet examen est payé ou fait à la clinique).");
        }
        const infos = {
            dateExamen: dto.dateExamen ? new Date(`${dto.dateExamen}T00:00:00`) : null,
            lieu: dto.lieu?.trim() || null,
            conclusion: dto.conclusion?.trim() || null,
        };
        if (!dto.contenu) {
            if (!ligne.resultatExterne)
                throw new common_1.BadRequestException('Choisissez le fichier du résultat.');
            return this.prisma.resultatExterne.update({
                where: { passagePrestationId: ligneId },
                data: infos,
                ...metaResultatExterne,
            });
        }
        const m = /^data:([a-zA-Z0-9.+/-]+);base64,/.exec(dto.contenu);
        const TYPES = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];
        if (!m || !TYPES.includes(m[1])) {
            throw new common_1.BadRequestException('Format non accepté : choisissez une image (JPG, PNG) ou un PDF.');
        }
        const tailleOctets = Math.floor(((dto.contenu.length - m[0].length) * 3) / 4);
        if (tailleOctets > 7 * 1024 * 1024) {
            throw new common_1.BadRequestException('Fichier trop volumineux (7 Mo maximum).');
        }
        if (prescritNonRealise) {
            await this.prisma.passagePrestation.update({
                where: { id: ligneId },
                data: { statut: 'EXTERNE' },
            });
        }
        const donnees = {
            nomFichier: dto.nomFichier?.trim() || 'resultat',
            typeMime: m[1],
            contenu: dto.contenu,
            tailleOctets,
            utilisateurId: utilisateurId ?? null,
            ...infos,
        };
        return this.prisma.resultatExterne.upsert({
            where: { passagePrestationId: ligneId },
            create: { passagePrestationId: ligneId, ...donnees },
            update: donnees,
            ...metaResultatExterne,
        });
    }
    async resultatExterne(ligneId) {
        const doc = await this.prisma.resultatExterne.findUnique({
            where: { passagePrestationId: ligneId },
            include: { ligne: { select: { libelle: true } } },
        });
        if (!doc)
            throw new common_1.NotFoundException('Aucun document joint à cet examen.');
        return doc;
    }
    async supprimerResultatExterne(ligneId) {
        const doc = await this.prisma.resultatExterne.findUnique({ where: { passagePrestationId: ligneId } });
        if (!doc)
            throw new common_1.NotFoundException('Aucun document joint à cet examen.');
        await this.prisma.resultatExterne.delete({ where: { id: doc.id } });
        return { ok: true };
    }
    async ordonnanceHorsClinique(ordonnanceId, horsClinique) {
        const ordonnance = await this.prisma.ordonnance.findUnique({ where: { id: ordonnanceId } });
        if (!ordonnance)
            throw new common_1.NotFoundException('Ordonnance introuvable.');
        if (ordonnance.statut === 'TRAITEE') {
            throw new common_1.BadRequestException('Cette ordonnance a déjà été délivrée par la pharmacie.');
        }
        return this.prisma.ordonnance.update({
            where: { id: ordonnanceId },
            data: { horsClinique: !!horsClinique },
        });
    }
    async sauvegarderOrdonnance(consultationId) {
        const consultation = await this.prisma.consultation.findUnique({
            where: { id: consultationId },
        });
        if (!consultation)
            throw new common_1.NotFoundException('Consultation introuvable.');
        await this.prisma.ordonnance.updateMany({
            where: { consultationId, statut: 'EN_ATTENTE', type: 'MEDICAMENTS' },
            data: { sauveeLe: new Date() },
        });
        return this.prisma.consultation.update({
            where: { id: consultationId },
            data: { ordonnanceSauveeLe: new Date() },
            include: includeConsultation,
        });
    }
    async soinsPrescrits(consultationId) {
        return this.prisma.prescriptionSoin.findMany({
            where: { consultationId },
            ...exports.includeSoinsPrescrits,
        });
    }
    async prescrireSoin(consultationId, medecinId, dto) {
        const consultation = await this.prisma.consultation.findUnique({
            where: { id: consultationId },
            include: { passage: { select: { id: true, cliniqueId: true, patientId: true } } },
        });
        if (!consultation)
            throw new common_1.NotFoundException('Consultation introuvable.');
        const cliniqueId = consultation.passage.cliniqueId;
        const typeSoin = await this.prisma.typeSoin.findUnique({ where: { id: dto.typeSoinId } });
        if (!typeSoin || typeSoin.cliniqueId !== cliniqueId || !typeSoin.actif) {
            throw new common_1.BadRequestException('Type de soin introuvable.');
        }
        const medicaments = await this.prisma.medicament.findMany({
            where: { id: { in: dto.lignes.map((l) => l.medicamentId) } },
        });
        for (const l of dto.lignes) {
            const m = medicaments.find((x) => x.id === l.medicamentId);
            if (!m || m.cliniqueId !== cliniqueId || !m.actif || !m.consommable) {
                throw new common_1.BadRequestException('Seuls les médicaments consommables peuvent être prescrits pour un soin.');
            }
            if (m.stock <= 0) {
                throw new common_1.BadRequestException(`« ${m.nom} » est en rupture de stock.`);
            }
        }
        const { foisParJour, dureeJours } = dto;
        const ordonnance = dto.lignes.length
            ? ((await this.prisma.ordonnance.findFirst({
                where: { consultationId, type: 'SOINS', statut: 'EN_ATTENTE' },
                orderBy: { id: 'desc' },
            })) ?? (await this.creerOrdonnance(consultationId, cliniqueId, 'SOINS')))
            : null;
        const soin = await this.prisma.$transaction(async (tx) => {
            const cree = await tx.prescriptionSoin.create({
                data: {
                    cliniqueId,
                    consultationId,
                    passageId: consultation.passage.id,
                    patientId: consultation.passage.patientId,
                    medecinId,
                    ordonnanceId: ordonnance?.id ?? null,
                    typeSoinId: typeSoin.id,
                    typeSoin: typeSoin.libelle,
                    foisParJour,
                    dureeJours,
                    nbAdministrations: foisParJour * dureeJours,
                    instructions: dto.instructions?.trim() || null,
                },
            });
            for (const l of dto.lignes) {
                const m = medicaments.find((x) => x.id === l.medicamentId);
                const dose = [l.dose.trim(), l.unite?.trim(), l.voie].filter(Boolean).join(' ');
                const prescription = await tx.prescription.create({
                    data: {
                        consultationId,
                        ordonnanceId: ordonnance.id,
                        medicamentId: m.id,
                        medicamentNom: m.nom,
                        forme: m.forme,
                        posologie: `Soin ${typeSoin.libelle} : ${dose}, ${foisParJour} fois/jour`,
                        quantite: String(l.quantitePharmacie),
                        duree: `${dureeJours} j`,
                    },
                });
                await tx.ligneSoin.create({
                    data: {
                        prescriptionSoinId: cree.id,
                        medicamentId: m.id,
                        medicamentNom: m.nom,
                        forme: m.forme,
                        dose: l.dose.trim(),
                        unite: l.unite?.trim() || null,
                        voie: l.voie || null,
                        posologie: l.posologie?.trim() || null,
                        quantitePharmacie: l.quantitePharmacie,
                        prescriptionId: prescription.id,
                    },
                });
            }
            return cree;
        });
        return this.prisma.prescriptionSoin.findUnique({
            where: { id: soin.id },
            include: exports.includeSoinsPrescrits.include,
        });
    }
    async retirerSoin(id) {
        const soin = await this.prisma.prescriptionSoin.findUnique({
            where: { id },
            include: {
                _count: { select: { administrations: true } },
                lignes: { include: { prescription: { select: { _count: { select: { lignes: true } } } } } },
            },
        });
        if (!soin)
            throw new common_1.NotFoundException('Soin introuvable.');
        if (soin._count.administrations > 0) {
            throw new common_1.BadRequestException('Ce soin a déjà été administré : utilisez « Arrêter » plutôt que retirer.');
        }
        if (soin.lignes.some((l) => (l.prescription?._count.lignes ?? 0) > 0)) {
            throw new common_1.BadRequestException('Les médicaments de ce soin ont déjà été délivrés par la pharmacie : utilisez « Arrêter ».');
        }
        const prescriptionsIds = soin.lignes
            .map((l) => l.prescriptionId)
            .filter((x) => !!x);
        await this.prisma.$transaction([
            this.prisma.prescriptionSoin.delete({ where: { id } }),
            this.prisma.prescription.deleteMany({ where: { id: { in: prescriptionsIds } } }),
        ]);
        return { ok: true };
    }
    async arreterSoin(id) {
        const soin = await this.prisma.prescriptionSoin.findUnique({ where: { id } });
        if (!soin)
            throw new common_1.NotFoundException('Soin introuvable.');
        if (soin.statut !== 'EN_COURS') {
            throw new common_1.BadRequestException("Ce soin n'est plus en cours.");
        }
        return this.prisma.prescriptionSoin.update({
            where: { id },
            data: { statut: 'ARRETE', arreteLe: new Date() },
            include: exports.includeSoinsPrescrits.include,
        });
    }
    async enregistrerCertificat(consultationId, dto, medecinId) {
        const consultation = await this.prisma.consultation.findUnique({
            where: { id: consultationId },
        });
        if (!consultation)
            throw new common_1.NotFoundException('Consultation introuvable.');
        const passage = await this.prisma.passage.findUnique({
            where: { id: consultation.passageId },
        });
        if (!passage)
            throw new common_1.NotFoundException('Passage introuvable.');
        const annee = new Date().getFullYear();
        const totalAnnee = await this.prisma.certificatArret.count({
            where: { cliniqueId: passage.cliniqueId, createdAt: { gte: new Date(annee, 0, 1) } },
        });
        const numero = `CERT-${String(totalAnnee + 1).padStart(4, '0')}`;
        return this.prisma.certificatArret.create({
            data: {
                cliniqueId: passage.cliniqueId,
                consultationId,
                passageId: consultation.passageId,
                patientId: consultation.patientId,
                numero,
                civilite: dto.civilite,
                nomPatient: dto.nomPatient,
                dateNaissance: dto.dateNaissance,
                profession: dto.profession,
                dureeJours: dto.dureeJours,
                debut: new Date(dto.debut),
                fin: new Date(dto.fin),
                medecin: dto.medecin,
                lieu: dto.lieu,
                medecinId,
            },
        });
    }
    async certificatsArret(consultationId) {
        return this.prisma.certificatArret.findMany({
            where: { consultationId },
            orderBy: { createdAt: 'desc' },
        });
    }
    async changerDisponibilite(utilisateurId, disponibilite) {
        if (disponibilite === 'DISPONIBLE') {
            const enService = await this.prisma.serviceAgent.count({
                where: { utilisateurId, statut: 'EN_COURS' },
            });
            if (!enService) {
                throw new common_1.BadRequestException('Prenez d’abord votre service (bouton « Prendre mon service » sur l’accueil) pour recevoir des patients.');
            }
        }
        const utilisateur = await this.prisma.utilisateur.update({
            where: { id: utilisateurId },
            data: {
                disponibilite,
                derniereActivite: new Date(),
            },
            include: { personnel: { select: { cliniqueId: true } } },
        });
        if (disponibilite === 'DISPONIBLE' && utilisateur.personnel?.cliniqueId) {
            await this.affectationService.redistribuerNonAffectees(utilisateur.personnel.cliniqueId);
        }
        return { disponibilite: utilisateur.disponibilite };
    }
    async ping(utilisateurId) {
        const utilisateur = await this.prisma.utilisateur.findUnique({
            where: { id: utilisateurId },
            include: { personnel: { select: { cliniqueId: true } } },
        });
        if (!utilisateur)
            return { ok: false };
        await this.prisma.utilisateur.update({
            where: { id: utilisateurId },
            data: { derniereActivite: new Date() },
        });
        if (utilisateur.disponibilite === 'DISPONIBLE' &&
            utilisateur.personnel?.cliniqueId) {
            await this.affectationService.redistribuerNonAffectees(utilisateur.personnel.cliniqueId);
        }
        return { ok: true };
    }
    async maFile(utilisateurId, jour, heureDebut, heureFin) {
        const utilisateur = await this.prisma.utilisateur.findUnique({
            where: { id: utilisateurId },
            include: { personnel: { select: { cliniqueId: true } } },
        });
        if (!utilisateur)
            throw new common_1.NotFoundException('Utilisateur introuvable.');
        const { gte: debut, lte: fin } = (0, filtre_periode_1.bornesPeriode)(jour ?? '', jour ?? '', heureDebut, heureFin);
        const enAttente = await this.prisma.affectation.findMany({
            where: {
                medecinId: utilisateurId,
                statut: { in: ['EN_ATTENTE', 'EN_CONSULTATION'] },
                dateAffectation: { gte: debut, lte: fin },
            },
            include: {
                passage: {
                    select: {
                        id: true,
                        numeroOrdre: true,
                        createdAt: true,
                        statut: true,
                        patient: { select: { nom: true, prenom: true, code: true, age: true, sexe: true } },
                        service: { select: { nom: true } },
                    },
                },
            },
            orderBy: { dateAffectation: 'asc' },
        });
        const terminees = await this.prisma.affectation.findMany({
            where: {
                medecinId: utilisateurId,
                statut: 'TERMINE',
                updatedAt: { gte: debut, lte: fin },
            },
            include: {
                passage: {
                    select: {
                        id: true,
                        numeroOrdre: true,
                        patient: { select: { nom: true, prenom: true, code: true, age: true, sexe: true } },
                        consultations: { select: { statut: true, valideeLe: true } },
                    },
                },
            },
            orderBy: { updatedAt: 'desc' },
        });
        return {
            disponibilite: utilisateur.disponibilite,
            enAttente,
            terminees,
        };
    }
    async ouvrirAffectation(affectationId) {
        const affectation = await this.prisma.affectation.findUnique({
            where: { id: affectationId },
        });
        if (!affectation)
            throw new common_1.NotFoundException('Affectation introuvable.');
        if (affectation.statut !== 'EN_ATTENTE')
            return affectation;
        return this.prisma.affectation.update({
            where: { id: affectationId },
            data: { statut: 'EN_CONSULTATION' },
        });
    }
    async fermerAffectation(affectationId) {
        const affectation = await this.prisma.affectation.findUnique({
            where: { id: affectationId },
        });
        if (!affectation)
            throw new common_1.NotFoundException('Affectation introuvable.');
        if (affectation.statut !== 'EN_CONSULTATION')
            return affectation;
        return this.prisma.affectation.update({
            where: { id: affectationId },
            data: { statut: 'EN_ATTENTE' },
        });
    }
    async valider(consultationId) {
        const consultation = await this.prisma.consultation.findUnique({
            where: { id: consultationId },
        });
        if (!consultation)
            throw new common_1.NotFoundException('Consultation introuvable.');
        const resultat = await this.prisma.consultation.update({
            where: { id: consultationId },
            data: { statut: 'VALIDEE', valideeLe: new Date() },
            include: includeConsultation,
        });
        await this.prisma.affectation.updateMany({
            where: { passageId: consultation.passageId, statut: { in: ['EN_ATTENTE', 'EN_CONSULTATION'] } },
            data: { statut: 'TERMINE' },
        });
        return resultat;
    }
};
exports.ConsultationsService = ConsultationsService;
exports.ConsultationsService = ConsultationsService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        affectation_service_1.AffectationService])
], ConsultationsService);
//# sourceMappingURL=consultations.service.js.map