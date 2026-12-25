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
var CaisseService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.CaisseService = void 0;
const filtre_periode_1 = require("../common/filtre-periode");
const common_1 = require("@nestjs/common");
const impression_service_1 = require("../impression/impression.service");
const prisma_service_1 = require("../prisma/prisma.service");
const affectation_service_1 = require("../affectation/affectation.service");
const assurances_service_1 = require("../assurances/assurances.service");
const recherche_patient_1 = require("../common/recherche-patient");
const ticket_consultation_1 = require("../common/ticket-consultation");
const stock_prestations_1 = require("../common/stock-prestations");
const formatMontant = (x) => Number(x);
let CaisseService = CaisseService_1 = class CaisseService {
    constructor(prisma, impressionService, affectationService, assurancesService) {
        this.prisma = prisma;
        this.impressionService = impressionService;
        this.affectationService = affectationService;
        this.assurancesService = assurancesService;
        this.logger = new common_1.Logger(CaisseService_1.name);
    }
    async rechercher(search, cliniqueId) {
        if (!search || search.trim().length < 2)
            return [];
        const s = search.trim().toUpperCase();
        const passages = await this.prisma.passage.findMany({
            where: {
                cliniqueId,
                OR: [
                    { numeroOrdre: { contains: s } },
                    { patient: { is: (0, recherche_patient_1.critereNomPrenoms)(s) } },
                    { patient: { is: { code: { contains: s } } } },
                ],
            },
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
            createdAt: p.createdAt,
            patient: p.patient,
            service: p.service,
        }));
    }
    async detailPassage(passageId) {
        const passage = await this.prisma.passage.findUnique({
            where: { id: passageId },
            include: {
                patient: true,
                service: { select: { id: true, code: true, nom: true } },
                prestations: {
                    include: {
                        service: { select: { nom: true } },
                        prestation: { select: { type: true } },
                    },
                    orderBy: { createdAt: 'asc' },
                },
                paiements: {
                    include: {
                        lignes: true,
                        caissier: {
                            select: {
                                matricule: true,
                                personnel: { select: { nom: true, prenom: true } },
                            },
                        },
                    },
                    orderBy: { createdAt: 'desc' },
                },
            },
        });
        if (!passage)
            throw new common_1.NotFoundException('Passage introuvable.');
        const ticketValable = await (0, ticket_consultation_1.ticketConsultationValable)(this.prisma, passage.cliniqueId, passage.patientId, passage.id);
        if (ticketValable) {
            const aRendreGratuites = passage.prestations.filter((l) => l.statut === 'EN_ATTENTE' &&
                !l.gratuit &&
                l.prestation?.type === 'CONSULTATION' &&
                Number(l.montant) > 0);
            if (aRendreGratuites.length) {
                await this.prisma.passagePrestation.updateMany({
                    where: { id: { in: aRendreGratuites.map((l) => l.id) } },
                    data: { montant: 0, gratuit: true },
                });
                for (const l of aRendreGratuites) {
                    l.montant = 0;
                    l.gratuit = true;
                }
                this.logger.log(`Passage #${passage.id} : ${aRendreGratuites.length} consultation(s) rendue(s) gratuite(s) (ticket ${ticketValable.numeroOrdre} valable).`);
            }
        }
        const rattachement = await this.assurancesService.couvertureActiveDuPatient(passage.patientId);
        const lignes = passage.prestations;
        const couvertures = {};
        for (const l of lignes) {
            if (l.statut === 'EN_ATTENTE' && l.prestationId) {
                const couv = await this.assurancesService.tauxApplicable(passage.patientId, l.prestationId);
                if (couv)
                    couvertures[l.id] = couv;
            }
        }
        return {
            ...passage,
            ticketValable,
            assurancePatient: rattachement
                ? {
                    assurance: {
                        code: rattachement.assurance.code,
                        libelle: rattachement.assurance.libelle,
                    },
                    formule: {
                        code: rattachement.formule.code,
                        libelle: rattachement.formule.libelle,
                    },
                    numeroAssure: rattachement.numeroAssure,
                    typeBeneficiaire: rattachement.typeBeneficiaire,
                }
                : null,
            prestations: passage.prestations.map((l) => {
                const couv = couvertures[l.id];
                const montant = formatMontant(l.montant);
                let partAssurance = 0;
                let partPatient = montant;
                if (couv) {
                    partAssurance = Math.round((montant * couv.taux) / 100);
                    if (couv.plafond != null)
                        partAssurance = Math.min(partAssurance, couv.plafond);
                    partPatient = Math.max(0, montant - partAssurance);
                }
                return {
                    ...l,
                    montant,
                    couverture: couv
                        ? { ...couv, partAssurance, partPatient }
                        : null,
                };
            }),
            paiements: passage.paiements.map((p) => ({
                ...p,
                montantTotal: formatMontant(p.montantTotal),
                partAssurance: p.partAssurance ? formatMontant(p.partAssurance) : null,
                partPatient: p.partPatient ? formatMontant(p.partPatient) : null,
                lignes: p.lignes.map((l) => ({ ...l, montant: formatMontant(l.montant) })),
            })),
        };
    }
    async ajouterPrestation(passageId, prestationId, utilisateurId) {
        const passage = await this.prisma.passage.findUnique({
            where: { id: passageId },
        });
        if (!passage)
            throw new common_1.NotFoundException('Passage introuvable.');
        const prestation = await this.prisma.prestation.findUnique({
            where: { id: prestationId },
        });
        if (!prestation || !prestation.actif) {
            throw new common_1.BadRequestException('Prestation introuvable ou inactive.');
        }
        const ticket = prestation.type === 'CONSULTATION'
            ? await (0, ticket_consultation_1.ticketConsultationValable)(this.prisma, passage.cliniqueId, passage.patientId, passage.id)
            : null;
        const ligne = await this.prisma.passagePrestation.create({
            data: {
                passageId,
                prestationId: prestation.id,
                libelle: prestation.libelle,
                montant: ticket ? 0 : prestation.montant,
                gratuit: !!ticket,
                serviceId: prestation.serviceId,
                agentId: utilisateurId ?? null,
                source: 'MANUEL',
            },
        });
        return { ...ligne, montant: formatMontant(ligne.montant) };
    }
    async retirerPrestation(ligneId) {
        const ligne = await this.prisma.passagePrestation.findUnique({
            where: { id: ligneId },
        });
        if (!ligne)
            throw new common_1.NotFoundException('Ligne introuvable.');
        if (ligne.statut !== 'EN_ATTENTE') {
            throw new common_1.BadRequestException('Cette prestation est déjà payée.');
        }
        return this.prisma.passagePrestation.delete({ where: { id: ligneId } });
    }
    async detailPaiement(paiementId) {
        const paiement = await this.prisma.paiement.findUnique({
            where: { id: paiementId },
            include: {
                passage: { include: { patient: true } },
                clinique: true,
                caissier: {
                    select: {
                        matricule: true,
                        personnel: { select: { nom: true, prenom: true } },
                    },
                },
                lignes: true,
            },
        });
        if (!paiement)
            throw new common_1.NotFoundException('Paiement introuvable.');
        return {
            ...paiement,
            montantTotal: formatMontant(paiement.montantTotal),
            partAssurance: paiement.partAssurance != null ? formatMontant(paiement.partAssurance) : null,
            partPatient: paiement.partPatient != null ? formatMontant(paiement.partPatient) : null,
            lignes: paiement.lignes.map((l) => ({ ...l, montant: formatMontant(l.montant) })),
        };
    }
    async encaisser(passageId, dto, utilisateurId) {
        const passage = await this.prisma.passage.findUnique({
            where: { id: passageId },
            include: {
                patient: true,
                service: { select: { nom: true } },
            },
        });
        if (!passage)
            throw new common_1.NotFoundException('Passage introuvable.');
        const lignes = await this.prisma.passagePrestation.findMany({
            where: {
                id: { in: dto.lignesIds },
                passageId,
                statut: { in: ['EN_ATTENTE', 'CREDIT'] },
            },
        });
        if (lignes.length !== dto.lignesIds.length) {
            throw new common_1.BadRequestException('Certaines prestations sont déjà payées ou inexistantes.');
        }
        const montantTotal = lignes.reduce((somme, l) => somme + Number(l.montant), 0);
        if (dto.tauxApplique != null && !dto.motifTaux) {
            throw new common_1.BadRequestException('Indiquez le motif de la modification exceptionnelle du taux.');
        }
        await (0, stock_prestations_1.verifierStockPrestations)(this.prisma, lignes);
        const annee = new Date().getFullYear();
        const nb = await this.prisma.paiement.count({
            where: {
                cliniqueId: passage.cliniqueId,
                numeroRecu: { contains: `R${annee}-` },
            },
        });
        const numeroRecu = `R${annee}-${String(nb + 1).padStart(5, '0')}`;
        const paiement = await this.prisma.paiement.create({
            data: {
                cliniqueId: passage.cliniqueId,
                passageId: passage.id,
                caissierId: utilisateurId,
                numeroRecu,
                montantTotal,
                modePaiement: dto.modePaiement,
            },
        });
        await this.prisma.passagePrestation.updateMany({
            where: { id: { in: lignes.map((l) => l.id) } },
            data: { statut: 'PAYEE', paiementId: paiement.id, creditId: null },
        });
        await (0, stock_prestations_1.sortirStockPrestations)(this.prisma, lignes, utilisateurId, `${numeroRecu} — ${passage.numeroOrdre}`);
        const ticketsIds = [...new Set(lignes.map((l) => l.creditId).filter(Boolean))];
        for (const tid of ticketsIds) {
            const reste = await this.prisma.passagePrestation.count({
                where: { creditId: tid, statut: 'CREDIT' },
            });
            if (reste === 0) {
                await this.prisma.creditTicket.update({
                    where: { id: tid },
                    data: { statut: 'SOLDEE' },
                });
            }
        }
        let partAssurance = 0;
        let partPatient = montantTotal;
        let assuranceInfo = null;
        for (const l of lignes) {
            if (!l.prestationId)
                continue;
            const couv = await this.assurancesService.tauxApplicable(passage.patientId, l.prestationId);
            if (!couv)
                continue;
            if (!assuranceInfo)
                assuranceInfo = couv;
            const tauxApplique = dto.tauxApplique ?? couv.taux;
            let montantAss = Math.round((Number(l.montant) * tauxApplique) / 100);
            if (couv.plafond != null)
                montantAss = Math.min(montantAss, couv.plafond);
            const montantPat = Math.max(0, Number(l.montant) - montantAss);
            partAssurance += montantAss;
            partPatient -= montantAss;
            await this.prisma.priseEnCharge.create({
                data: {
                    paiementId: paiement.id,
                    ligneId: l.id,
                    assuranceId: couv.assurance.id,
                    formuleId: couv.formule.id,
                    tauxParametre: couv.taux,
                    tauxApplique,
                    montantTotal: l.montant,
                    montantAssurance: montantAss,
                    montantPatient: montantPat,
                    motifModification: dto.motifTaux ?? null,
                    utilisateurId,
                },
            });
        }
        if (assuranceInfo) {
            await this.prisma.paiement.update({
                where: { id: paiement.id },
                data: {
                    assuranceId: assuranceInfo.assurance.id,
                    formuleLibelle: `${assuranceInfo.assurance.libelle} — ${assuranceInfo.formule.libelle}`,
                    tauxParametre: assuranceInfo.taux,
                    tauxApplique: dto.tauxApplique ?? assuranceInfo.taux,
                    partAssurance,
                    partPatient: Math.max(0, partPatient),
                    motifTaux: dto.motifTaux ?? null,
                },
            });
        }
        await this.prisma.passage.update({
            where: { id: passage.id },
            data: { statut: 'ACTIF' },
        });
        const consultationPayee = await this.prisma.passagePrestation.findFirst({
            where: {
                id: { in: lignes.map((l) => l.id) },
                prestation: { type: 'CONSULTATION' },
            },
        });
        if (consultationPayee) {
            try {
                await this.affectationService.assignerPassage(passage.id);
            }
            catch (err) {
                this.logger.warn(`Affectation auto #${passage.id}: ${err.message}`);
            }
        }
        let impression = null;
        if ((await this.impressionService.getConfigPoste(passage.cliniqueId, 'RECU')).autoPrint) {
            try {
                impression = await this.impressionService.imprimerRecuPaiement(paiement.id);
                if (!impression.ok) {
                    this.logger.warn(`Impression auto reçu #${paiement.id}: ${impression.message}`);
                }
            }
            catch (err) {
                this.logger.error(`Erreur impression auto reçu #${paiement.id}: ${err.message}`);
            }
        }
        return {
            paiement: {
                ...paiement,
                montantTotal: formatMontant(paiement.montantTotal),
            },
            lignes: lignes.map((l) => ({
                id: l.id,
                libelle: l.libelle,
                montant: formatMontant(l.montant),
            })),
            passage: {
                id: passage.id,
                statut: 'ACTIF',
                numeroOrdre: passage.numeroOrdre,
            },
            patient: {
                nom: passage.patient?.nom ?? '',
                prenom: passage.patient?.prenom ?? '',
                code: passage.patient?.code ?? '',
            },
            impression,
        };
    }
    async fileAttente(cliniqueId, page = 1, perPage = 100, jour, filtres = {}) {
        const where = { cliniqueId, prestations: { some: { statut: 'EN_ATTENTE' } } };
        const periode = (0, filtre_periode_1.bornesJourOptionnel)(jour, filtres.heureDebut, filtres.heureFin);
        if (periode)
            where.createdAt = periode;
        if (filtres.utilisateurId)
            where.agentId = filtres.utilisateurId;
        const passages = await this.prisma.passage.findMany({
            where,
            include: {
                patient: { select: { nom: true, prenom: true, code: true } },
                service: { select: { nom: true } },
                prestations: { where: { statut: 'EN_ATTENTE' }, select: { montant: true } },
            },
            orderBy: { createdAt: 'asc' },
            skip: (page - 1) * perPage,
            take: perPage,
        });
        const total = await this.prisma.passage.count({ where });
        const data = passages.map((p) => ({
            id: p.id,
            numeroOrdre: p.numeroOrdre,
            patient: p.patient,
            service: p.service,
            totalAPayer: p.prestations.reduce((s, l) => s + Number(l.montant), 0),
            nbLignes: p.prestations.length,
        }));
        return { data, total, page, perPage, totalPages: Math.ceil(total / perPage) };
    }
    async payesDuJour(cliniqueId, page = 1, perPage = 100) {
        const debut = new Date();
        debut.setHours(0, 0, 0, 0);
        const [paiements, total] = await this.prisma.$transaction([
            this.prisma.paiement.findMany({
                where: { cliniqueId, statut: 'VALIDE', createdAt: { gte: debut } },
                include: {
                    passage: {
                        select: {
                            numeroOrdre: true,
                            patient: { select: { nom: true, prenom: true } },
                        },
                    },
                },
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * perPage,
                take: perPage,
            }),
            this.prisma.paiement.count({
                where: { cliniqueId, statut: 'VALIDE', createdAt: { gte: debut } },
            }),
        ]);
        const data = paiements.map((p) => ({
            id: p.id,
            numeroRecu: p.numeroRecu,
            modePaiement: p.modePaiement,
            montant: Number(p.montantTotal),
            createdAt: p.createdAt,
            numeroOrdre: p.passage.numeroOrdre,
            patient: p.passage.patient,
        }));
        return { data, total, page, perPage, totalPages: Math.ceil(total / perPage) };
    }
    async annulerPaiement(paiementId, motif, utilisateurId) {
        const paiement = await this.prisma.paiement.findUnique({
            where: { id: paiementId },
        });
        if (!paiement)
            throw new common_1.NotFoundException('Paiement introuvable.');
        if (paiement.statut === 'ANNULE') {
            throw new common_1.BadRequestException('Ce paiement est déjà annulé.');
        }
        await this.prisma.paiement.update({
            where: { id: paiementId },
            data: {
                statut: 'ANNULE',
                motifAnnulation: motif,
                dateAnnulation: new Date(),
            },
        });
        const lignesAnnulees = await this.prisma.passagePrestation.findMany({
            where: { paiementId },
            select: { id: true },
        });
        await this.prisma.passagePrestation.updateMany({
            where: { paiementId },
            data: { statut: 'EN_ATTENTE', paiementId: null },
        });
        await (0, stock_prestations_1.rendreStockPrestations)(this.prisma, lignesAnnulees.map((l) => l.id), utilisateurId ?? null, `Annulation ${paiement.numeroRecu}`);
        const valides = await this.prisma.paiement.count({
            where: { passageId: paiement.passageId, statut: 'VALIDE' },
        });
        if (valides === 0) {
            await this.prisma.passage.update({
                where: { id: paiement.passageId },
                data: { statut: 'EN_ATTENTE_PAIEMENT' },
            });
        }
        const consultation = await this.prisma.consultation.findUnique({
            where: { passageId: paiement.passageId },
        });
        if (!consultation || consultation.statut !== 'VALIDEE') {
            await this.affectationService.annulerAffectation(paiement.passageId);
        }
        return this.prisma.paiement.findUnique({ where: { id: paiementId } });
    }
    async creerCredit(passageId, dto, utilisateurId) {
        const passage = await this.prisma.passage.findUnique({ where: { id: passageId } });
        if (!passage)
            throw new common_1.NotFoundException('Passage introuvable.');
        const lignes = await this.prisma.passagePrestation.findMany({
            where: { id: { in: dto.lignesIds }, passageId, statut: 'EN_ATTENTE' },
        });
        if (lignes.length !== dto.lignesIds.length) {
            throw new common_1.BadRequestException('Certaines prestations ne sont pas en attente de paiement.');
        }
        const montantTotal = lignes.reduce((s, l) => s + Number(l.montant), 0);
        await (0, stock_prestations_1.verifierStockPrestations)(this.prisma, lignes);
        const prefixe = dto.type === 'CAS_SOCIAL' ? 'SOC' : 'CRE';
        const nb = await this.prisma.creditTicket.count({
            where: { cliniqueId: passage.cliniqueId, numero: { contains: `${prefixe}-` } },
        });
        const numero = `${prefixe}-${String(nb + 1).padStart(4, '0')}`;
        const ticket = await this.prisma.creditTicket.create({
            data: {
                cliniqueId: passage.cliniqueId,
                passageId,
                numero,
                type: dto.type,
                motif: dto.motif,
                montantTotal,
                agentId: utilisateurId,
            },
        });
        await this.prisma.passagePrestation.updateMany({
            where: { id: { in: lignes.map((l) => l.id) } },
            data: { statut: dto.type, creditId: ticket.id },
        });
        await (0, stock_prestations_1.sortirStockPrestations)(this.prisma, lignes, utilisateurId, `${numero} — ${passage.numeroOrdre}`);
        await this.prisma.passage.update({
            where: { id: passage.id },
            data: { statut: 'ACTIF' },
        });
        const consultationPriseEnCharge = await this.prisma.passagePrestation.findFirst({
            where: {
                id: { in: lignes.map((l) => l.id) },
                prestation: { type: 'CONSULTATION' },
            },
        });
        if (consultationPriseEnCharge) {
            try {
                await this.affectationService.assignerPassage(passage.id);
            }
            catch (err) {
                this.logger.warn(`Affectation auto #${passage.id}: ${err.message}`);
            }
        }
        return ticket;
    }
    async credits(cliniqueId, page = 1, perPage = 20) {
        page = Number.isInteger(page) && page > 0 ? page : 1;
        perPage = Number.isInteger(perPage) && perPage > 0 ? perPage : 20;
        const where = { cliniqueId, statut: 'EN_COURS' };
        const [data, total] = await Promise.all([
            this.prisma.creditTicket.findMany({
                where,
                include: {
                    passage: {
                        select: {
                            numeroOrdre: true,
                            patient: { select: { nom: true, prenom: true, code: true } },
                        },
                    },
                    agent: {
                        select: { matricule: true, personnel: { select: { nom: true, prenom: true } } },
                    },
                    lignes: { select: { libelle: true, montant: true, statut: true } },
                },
                orderBy: { createdAt: 'desc' },
                skip: (page - 1) * perPage,
                take: perPage,
            }),
            this.prisma.creditTicket.count({ where }),
        ]);
        return { data, total, page, perPage, totalPages: Math.ceil(total / perPage) };
    }
    async annulerCredit(id, utilisateurId) {
        const ticket = await this.prisma.creditTicket.findUnique({ where: { id } });
        if (!ticket)
            throw new common_1.NotFoundException('Ticket introuvable.');
        if (ticket.statut !== 'EN_COURS') {
            throw new common_1.BadRequestException('Seul un ticket en cours peut être annulé.');
        }
        const lignesAnnulees = await this.prisma.passagePrestation.findMany({
            where: { creditId: id, statut: { in: ['CREDIT', 'CAS_SOCIAL'] } },
            select: { id: true },
        });
        await this.prisma.passagePrestation.updateMany({
            where: { creditId: id, statut: { in: ['CREDIT', 'CAS_SOCIAL'] } },
            data: { statut: 'EN_ATTENTE', creditId: null },
        });
        await (0, stock_prestations_1.rendreStockPrestations)(this.prisma, lignesAnnulees.map((l) => l.id), utilisateurId ?? null, `Annulation ${ticket.numero}`);
        const consultationCouverte = await this.prisma.passagePrestation.count({
            where: {
                passageId: ticket.passageId,
                prestation: { type: 'CONSULTATION' },
                statut: { in: ['PAYEE', 'CREDIT', 'CAS_SOCIAL'] },
            },
        });
        const consultation = await this.prisma.consultation.findUnique({
            where: { passageId: ticket.passageId },
        });
        if (consultationCouverte === 0 && consultation?.statut !== 'VALIDEE') {
            await this.affectationService.annulerAffectation(ticket.passageId);
        }
        return this.prisma.creditTicket.update({
            where: { id },
            data: { statut: 'ANNULEE' },
        });
    }
};
exports.CaisseService = CaisseService;
exports.CaisseService = CaisseService = CaisseService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        impression_service_1.ImpressionService,
        affectation_service_1.AffectationService,
        assurances_service_1.AssurancesService])
], CaisseService);
//# sourceMappingURL=caisse.service.js.map