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
var GardePharmacieService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.GardePharmacieService = void 0;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
const prisma_service_1 = require("../prisma/prisma.service");
const N = (v) => Number(v ?? 0);
const nomComplet = (u) => u ? `${u.personnel.prenom} ${u.personnel.nom}`.trim() : null;
const selectNom = { select: { id: true, matricule: true, personnel: { select: { nom: true, prenom: true } } } };
let GardePharmacieService = GardePharmacieService_1 = class GardePharmacieService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    static estSoumis(u) {
        if (u.role.code === 'ADMINISTRATEUR')
            return false;
        const modules = u.role.habilitations.map((h) => h.module.code);
        return modules.length === 0 || modules.includes('PHARMACIE');
    }
    async chargerUtilisateur(utilisateurId) {
        const u = await this.prisma.utilisateur.findUnique({
            where: { id: utilisateurId },
            select: {
                id: true,
                role: { select: { code: true, habilitations: { select: { module: { select: { code: true } } } } } },
                personnel: { select: { cliniqueId: true, nom: true, prenom: true } },
            },
        });
        if (!u)
            throw new common_1.NotFoundException('Utilisateur introuvable.');
        return u;
    }
    async ouvrir(utilisateur, forcer = false) {
        if (!GardePharmacieService_1.estSoumis(utilisateur))
            return null;
        const cliniqueId = utilisateur.personnel.cliniqueId;
        return this.prisma.$transaction(async (tx) => {
            const ouverte = await tx.gardePharmacie.findFirst({
                where: { cliniqueId, statut: { in: ['REPRISE', 'EN_COURS'] } },
                include: { titulaire: selectNom },
                orderBy: { id: 'desc' },
            });
            if (ouverte?.utilisateurId === utilisateur.id)
                return ouverte;
            if (ouverte) {
                const titulaire = nomComplet(ouverte.titulaire) ?? ouverte.titulaire.matricule;
                if (!forcer) {
                    throw new common_1.ConflictException({
                        statusCode: 409,
                        code: 'GARDE_EN_COURS',
                        titulaire,
                        message: ouverte.statut === 'EN_COURS'
                            ? `${titulaire} est en garde à la pharmacie et n'a pas clôturé. Voulez-vous le déconnecter ?`
                            : `${titulaire} est connecté à la pharmacie (reprise de garde en cours). Voulez-vous le déconnecter ?`,
                    });
                }
                if (ouverte.statut === 'EN_COURS') {
                    await this.cloturerDansTx(tx, ouverte.id, 'AUTOMATIQUE', utilisateur.id);
                }
                else {
                    await tx.gardePharmacie.delete({ where: { id: ouverte.id } });
                }
                await tx.utilisateur.update({
                    where: { id: ouverte.utilisateurId },
                    data: { sessionsRevoqueesLe: new Date() },
                });
            }
            const aReprendre = await tx.gardePharmacie.findFirst({
                where: { cliniqueId, statut: 'CLOTUREE', passationStatut: 'A_FAIRE' },
                orderBy: { id: 'desc' },
            });
            return tx.gardePharmacie.create({
                data: aReprendre
                    ? { cliniqueId, utilisateurId: utilisateur.id, statut: 'REPRISE', gardePrecedenteId: aReprendre.id }
                    : { cliniqueId, utilisateurId: utilisateur.id, statut: 'EN_COURS', priseLe: new Date() },
                include: { titulaire: selectNom },
            });
        }, { isolationLevel: client_1.Prisma.TransactionIsolationLevel.Serializable, timeout: 30000 });
    }
    async ouvrirPourUtilisateur(utilisateurId, forcer = false) {
        await this.ouvrir(await this.chargerUtilisateur(utilisateurId), forcer);
        return this.etat(utilisateurId);
    }
    gardeOuverte(utilisateurId) {
        return this.prisma.gardePharmacie.findFirst({
            where: { utilisateurId, statut: { in: ['REPRISE', 'EN_COURS'] } },
            orderBy: { id: 'desc' },
        });
    }
    async peutEcrire(user) {
        if (user.role === 'ADMINISTRATEUR')
            return true;
        const n = await this.prisma.gardePharmacie.count({
            where: { utilisateurId: user.id, statut: 'EN_COURS' },
        });
        return n > 0;
    }
    async etat(utilisateurId) {
        const u = await this.chargerUtilisateur(utilisateurId);
        if (!GardePharmacieService_1.estSoumis(u))
            return { soumis: false, statut: 'EXEMPTE', garde: null };
        const garde = await this.gardeOuverte(utilisateurId);
        if (!garde)
            return { soumis: true, statut: 'AUCUNE', garde: null };
        let passation = null;
        if (garde.statut === 'REPRISE' && garde.gardePrecedenteId) {
            passation = await this.resumeGarde(garde.gardePrecedenteId);
        }
        return {
            soumis: true,
            statut: garde.statut,
            garde: { id: garde.id, statut: garde.statut, debut: garde.debut, priseLe: garde.priseLe },
            passation,
        };
    }
    async resumeGarde(id) {
        const g = await this.prisma.gardePharmacie.findUnique({
            where: { id },
            include: { titulaire: selectNom, cloturePar: selectNom, _count: { select: { lignes: true } } },
        });
        if (!g)
            return null;
        return {
            id: g.id,
            titulaire: nomComplet(g.titulaire),
            debut: g.priseLe ?? g.debut,
            clotureLe: g.clotureLe,
            clotureMode: g.clotureMode,
            cloturePar: nomComplet(g.cloturePar),
            nbLignes: g._count.lignes,
        };
    }
    async cloturer(utilisateurId) {
        const garde = await this.prisma.gardePharmacie.findFirst({
            where: { utilisateurId, statut: { in: ['REPRISE', 'EN_COURS'] } },
            orderBy: { id: 'desc' },
        });
        if (!garde)
            throw new common_1.BadRequestException("Vous n'avez pas de garde ouverte.");
        if (garde.statut === 'REPRISE') {
            await this.prisma.gardePharmacie.delete({ where: { id: garde.id } });
            return { cloturee: false, message: "Reprise non validée : aucune garde à clôturer." };
        }
        await this.prisma.$transaction((tx) => this.cloturerDansTx(tx, garde.id, 'MANUELLE', null), {
            timeout: 60000,
        });
        return { cloturee: true, gardeId: garde.id, message: 'Garde clôturée.' };
    }
    async cloturerDansTx(tx, gardeId, mode, parId) {
        const garde = await tx.gardePharmacie.findUniqueOrThrow({ where: { id: gardeId } });
        const fin = new Date();
        const lignes = await this.photoStock(tx, garde.cliniqueId);
        if (lignes.length) {
            await tx.ligneGardePharmacie.createMany({
                data: lignes.map((l, i) => ({ ...l, gardeId, ordre: i + 1 })),
            });
        }
        const recap = await this.calculerRecap(tx, garde.cliniqueId, garde.priseLe ?? garde.debut, fin);
        await tx.gardePharmacie.update({
            where: { id: gardeId },
            data: {
                statut: 'CLOTUREE',
                clotureLe: fin,
                clotureMode: mode,
                clotureParId: parId,
                passationStatut: 'A_FAIRE',
                recap: JSON.stringify(recap),
            },
        });
    }
    async photoStock(tx, cliniqueId) {
        const medicaments = await tx.medicament.findMany({
            where: { cliniqueId },
            include: {
                lots: {
                    where: { quantiteRestante: { gt: 0 } },
                    orderBy: [{ datePeremption: 'asc' }, { id: 'asc' }],
                },
            },
            orderBy: [{ nom: 'asc' }, { dosage: 'asc' }],
        });
        const lignes = [];
        for (const m of medicaments) {
            const base = { medicamentId: m.id, medicamentNom: m.nom, forme: m.forme, dosage: m.dosage };
            for (const l of m.lots) {
                lignes.push({
                    ...base,
                    lotId: l.id,
                    numeroLot: l.numeroLot,
                    datePeremption: l.datePeremption,
                    stockSysteme: l.quantiteRestante,
                });
            }
            const sansLot = m.stock - m.lots.reduce((s, l) => s + l.quantiteRestante, 0);
            if (sansLot > 0)
                lignes.push({ ...base, stockSysteme: sansLot });
        }
        return lignes;
    }
    async calculerRecap(tx, cliniqueId, debut, fin) {
        const periode = { gte: debut, lte: fin };
        const deLaClinique = {
            OR: [{ consultation: { passage: { cliniqueId } } }, { ordonnanceExterne: { cliniqueId } }],
        };
        const mouvements = await tx.mouvementStock.groupBy({
            by: ['type'],
            where: { createdAt: periode, medicament: { cliniqueId } },
            _sum: { quantite: true },
            _count: { _all: true },
        });
        const mvt = (type) => mouvements.find((m) => m.type === type);
        const ventes = await tx.pharmaciePaiement.findMany({
            where: { createdAt: periode, dispensation: deLaClinique },
            select: { type: true, statut: true, montantTotal: true, montantAssurance: true },
        });
        const valides = ventes.filter((v) => v.statut === 'VALIDE');
        const somme = (l) => l.reduce((s, v) => s + N(v.montantTotal), 0);
        const parType = (t) => valides.filter((v) => v.type === t);
        const encaisses = await tx.pharmaciePaiement.findMany({
            where: { regleLe: periode, statut: 'VALIDE', dispensation: deLaClinique },
            select: { modePaiement: true, montantEncaisse: true, type: true },
        });
        const parMode = {};
        for (const e of encaisses) {
            parMode[e.modePaiement] = (parMode[e.modePaiement] ?? 0) + N(e.montantEncaisse);
        }
        const annules = await tx.pharmaciePaiement.findMany({
            where: { dateAnnulation: periode, statut: 'ANNULE', dispensation: deLaClinique },
            select: { montantTotal: true },
        });
        return {
            debut,
            fin,
            stock: {
                sortiesDispensees: Math.abs(N(mvt('SORTIE')?._sum.quantite)),
                retraits: Math.abs(N(mvt('RETRAIT')?._sum.quantite)),
                entrees: N(mvt('ENTREE')?._sum.quantite),
                ajustementsInventaire: N(mvt('INVENTAIRE')?._sum.quantite),
            },
            ventes: {
                nombre: valides.length,
                montantTotal: somme(valides),
                partAssurance: valides.reduce((s, v) => s + N(v.montantAssurance), 0),
                comptant: somme(parType('COMPTANT')),
                credit: somme(parType('CREDIT')),
                casSocial: somme(parType('CAS_SOCIAL')),
            },
            recettes: {
                total: Object.values(parMode).reduce((s, v) => s + v, 0),
                parMode,
                dontCreditsRegles: encaisses
                    .filter((e) => e.type === 'CREDIT')
                    .reduce((s, e) => s + N(e.montantEncaisse), 0),
            },
            annulations: { nombre: annules.length, montant: somme(annules) },
        };
    }
    async fiche(gardeId, user) {
        if (user.role !== 'ADMINISTRATEUR') {
            const maGarde = await this.gardeOuverte(user.id);
            if (maGarde?.statut !== 'REPRISE' || maGarde.gardePrecedenteId !== gardeId) {
                throw new common_1.ForbiddenException("Vous n'avez pas accès à cette fiche de passation.");
            }
        }
        const g = await this.prisma.gardePharmacie.findUnique({
            where: { id: gardeId },
            include: {
                titulaire: selectNom,
                cloturePar: selectNom,
                reprisePar: selectNom,
                lignes: { orderBy: { ordre: 'asc' } },
            },
        });
        if (!g || g.statut !== 'CLOTUREE')
            throw new common_1.NotFoundException('Garde clôturée introuvable.');
        return {
            id: g.id,
            titulaire: nomComplet(g.titulaire),
            titulaireMatricule: g.titulaire.matricule,
            debut: g.priseLe ?? g.debut,
            clotureLe: g.clotureLe,
            clotureMode: g.clotureMode,
            cloturePar: nomComplet(g.cloturePar),
            passationStatut: g.passationStatut,
            reprisePar: nomComplet(g.reprisePar),
            repriseLe: g.repriseLe,
            nbEcarts: g.nbEcarts,
            duplicata: g.passationStatut === 'VALIDEE',
            recap: g.recap ? JSON.parse(g.recap) : null,
            lignes: g.lignes.map((l) => ({
                id: l.id,
                ordre: l.ordre,
                medicamentId: l.medicamentId,
                lotId: l.lotId,
                medicament: l.medicamentNom,
                forme: l.forme,
                dosage: l.dosage,
                numeroLot: l.numeroLot,
                datePeremption: l.datePeremption,
                stockSysteme: l.stockSysteme,
                stockVerifie: l.stockVerifie,
                ecart: l.ecart,
                observation: l.observation,
            })),
        };
    }
    async validerReprise(utilisateurId, saisies) {
        return this.prisma.$transaction(async (tx) => {
            const garde = await tx.gardePharmacie.findFirst({
                where: { utilisateurId, statut: 'REPRISE' },
                orderBy: { id: 'desc' },
            });
            if (!garde)
                throw new common_1.BadRequestException("Vous n'avez pas de reprise de garde en attente.");
            const precedente = garde.gardePrecedenteId
                ? await tx.gardePharmacie.findUnique({
                    where: { id: garde.gardePrecedenteId },
                    include: { lignes: true },
                })
                : null;
            if (!precedente || precedente.passationStatut !== 'A_FAIRE') {
                throw new common_1.BadRequestException('Cette passation a déjà été validée.');
            }
            const lignesParId = new Map(precedente.lignes.map((l) => [l.id, l]));
            const vues = new Set();
            let nbEcarts = 0;
            for (const s of saisies ?? []) {
                const ligne = lignesParId.get(Number(s.ligneId));
                if (!ligne)
                    throw new common_1.BadRequestException('Ligne de la fiche introuvable.');
                if (vues.has(ligne.id))
                    throw new common_1.BadRequestException('Une même ligne est saisie deux fois.');
                vues.add(ligne.id);
                const aQuantite = s.stockVerifie !== null && s.stockVerifie !== undefined && `${s.stockVerifie}` !== '';
                const verifie = aQuantite ? Number(s.stockVerifie) : null;
                if (verifie !== null && (!Number.isInteger(verifie) || verifie < 0)) {
                    throw new common_1.BadRequestException(`Stock vérifié invalide pour ${ligne.medicamentNom}.`);
                }
                const observation = s.observation?.toString().trim().slice(0, 500) || null;
                if (verifie === null && !observation)
                    continue;
                const ecart = verifie === null ? 0 : verifie - ligne.stockSysteme;
                if (ecart !== 0)
                    nbEcarts++;
                await tx.ligneGardePharmacie.update({
                    where: { id: ligne.id },
                    data: { stockVerifie: verifie, ecart, observation },
                });
            }
            const maintenant = new Date();
            await tx.gardePharmacie.update({
                where: { id: precedente.id },
                data: { passationStatut: 'VALIDEE', repriseParId: utilisateurId, repriseLe: maintenant, nbEcarts },
            });
            await tx.gardePharmacie.update({
                where: { id: garde.id },
                data: { statut: 'EN_COURS', priseLe: maintenant },
            });
            return { valide: true, gardeId: garde.id, passationId: precedente.id, nbEcarts };
        }, { timeout: 60000 });
    }
    async rapport(cliniqueId, debut, fin) {
        const where = { cliniqueId, statut: 'CLOTUREE' };
        const bornes = {};
        if (debut)
            bornes.gte = new Date(`${debut}T00:00:00`);
        if (fin)
            bornes.lte = new Date(`${fin}T23:59:59.999`);
        if (debut || fin)
            where.clotureLe = bornes;
        const gardes = await this.prisma.gardePharmacie.findMany({
            where,
            include: {
                titulaire: selectNom,
                cloturePar: selectNom,
                reprisePar: selectNom,
                lignes: { where: { OR: [{ ecart: { not: 0 } }, { observation: { not: null } }] }, orderBy: { ordre: 'asc' } },
            },
            orderBy: { clotureLe: 'desc' },
        });
        const enCours = await this.prisma.gardePharmacie.findFirst({
            where: { cliniqueId, statut: { in: ['REPRISE', 'EN_COURS'] } },
            include: { titulaire: selectNom },
            orderBy: { id: 'desc' },
        });
        const lignes = gardes.map((g) => {
            const recap = g.recap ? JSON.parse(g.recap) : null;
            const manquants = g.lignes.filter((l) => l.ecart < 0).reduce((s, l) => s + l.ecart, 0);
            const excedents = g.lignes.filter((l) => l.ecart > 0).reduce((s, l) => s + l.ecart, 0);
            return {
                id: g.id,
                titulaire: nomComplet(g.titulaire),
                debut: g.priseLe ?? g.debut,
                clotureLe: g.clotureLe,
                clotureMode: g.clotureMode,
                cloturePar: nomComplet(g.cloturePar),
                passationStatut: g.passationStatut,
                reprisePar: nomComplet(g.reprisePar),
                repriseLe: g.repriseLe,
                nbEcarts: g.nbEcarts,
                manquants,
                excedents,
                recettes: recap?.recettes?.total ?? 0,
                ventes: recap?.ventes?.montantTotal ?? 0,
                ecarts: g.lignes.map((l) => ({
                    medicament: [l.medicamentNom, l.forme, l.dosage].filter(Boolean).join(' '),
                    numeroLot: l.numeroLot,
                    stockSysteme: l.stockSysteme,
                    stockVerifie: l.stockVerifie,
                    ecart: l.ecart,
                    observation: l.observation,
                })),
            };
        });
        const parAgent = new Map();
        for (const l of lignes) {
            const cle = l.titulaire ?? '?';
            const a = parAgent.get(cle) ?? { titulaire: cle, gardes: 0, nonCloturees: 0, ecarts: 0, manquants: 0, excedents: 0 };
            a.gardes++;
            if (l.clotureMode === 'AUTOMATIQUE')
                a.nonCloturees++;
            a.ecarts += l.nbEcarts;
            a.manquants += l.manquants;
            a.excedents += l.excedents;
            parAgent.set(cle, a);
        }
        return {
            enCours: enCours
                ? { id: enCours.id, titulaire: nomComplet(enCours.titulaire), statut: enCours.statut, debut: enCours.priseLe ?? enCours.debut }
                : null,
            gardes: lignes,
            parAgent: [...parAgent.values()].sort((a, b) => a.titulaire.localeCompare(b.titulaire)),
        };
    }
};
exports.GardePharmacieService = GardePharmacieService;
exports.GardePharmacieService = GardePharmacieService = GardePharmacieService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], GardePharmacieService);
//# sourceMappingURL=garde-pharmacie.service.js.map