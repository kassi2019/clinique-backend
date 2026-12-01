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
exports.PaieService = exports.MODES_PAIEMENT_PAIE = exports.MOIS_PAIE = void 0;
const common_1 = require("@nestjs/common");
const prisma_service_1 = require("../prisma/prisma.service");
exports.MOIS_PAIE = /^\d{4}-(0[1-9]|1[0-2])$/;
exports.MODES_PAIEMENT_PAIE = ['ESPECES', 'VIREMENT', 'MOBILE_MONEY', 'CHEQUE'];
const arrondi = (n) => Math.round(n * 100) / 100;
const INCLURE = {
    personnel: {
        select: {
            id: true,
            matricule: true,
            nom: true,
            prenom: true,
            fonction: true,
            dateEmbauche: true,
            service: { select: { nom: true } },
        },
    },
    lignes: { orderBy: [{ type: 'asc' }, { ordre: 'asc' }] },
};
function formater(b) {
    return {
        ...b,
        salaireBase: Number(b.salaireBase),
        totalPrimes: Number(b.totalPrimes),
        totalRetenues: Number(b.totalRetenues),
        netAPayer: Number(b.netAPayer),
        lignes: b.lignes.map((l) => ({ ...l, montant: Number(l.montant) })),
    };
}
const nomComplet = (p) => `${p.nom} ${p.prenom}`.trim();
let PaieService = class PaieService {
    constructor(prisma) {
        this.prisma = prisma;
    }
    async salaires(cliniqueId) {
        const liste = await this.prisma.personnel.findMany({
            where: { cliniqueId },
            select: {
                id: true,
                matricule: true,
                nom: true,
                prenom: true,
                fonction: true,
                photo: true,
                statut: true,
                dateEmbauche: true,
                salaireBase: true,
                service: { select: { nom: true } },
            },
            orderBy: [{ nom: 'asc' }, { prenom: 'asc' }],
        });
        return liste.map((p) => ({ ...p, actif: p.statut === 'ACTIF', salaireBase: Number(p.salaireBase) }));
    }
    async modifierSalaire(personnelId, salaireBase) {
        const p = await this.prisma.personnel.findUnique({ where: { id: personnelId } });
        if (!p)
            throw new common_1.NotFoundException('Membre du personnel introuvable.');
        const nouveau = arrondi(salaireBase);
        await this.prisma.personnel.update({ where: { id: personnelId }, data: { salaireBase: nouveau } });
        const brouillons = await this.prisma.bulletinPaie.findMany({
            where: { personnelId, statut: 'BROUILLON', salaireBase: p.salaireBase },
            select: { id: true },
        });
        for (const b of brouillons)
            await this.appliquerBase(b.id, nouveau);
        return { ok: true, brouillonsMisAJour: brouillons.length };
    }
    async appliquerBase(bulletinId, salaireBase) {
        const b = await this.prisma.bulletinPaie.findUnique({ where: { id: bulletinId } });
        if (!b)
            return;
        const netAPayer = arrondi(salaireBase + Number(b.totalPrimes) - Number(b.totalRetenues));
        await this.prisma.bulletinPaie.update({
            where: { id: bulletinId },
            data: { salaireBase, netAPayer: Math.max(0, netAPayer) },
        });
    }
    async bulletins(cliniqueId, filtres) {
        const where = { cliniqueId };
        if (filtres.mois)
            where.mois = filtres.mois;
        else if (filtres.annee)
            where.mois = { startsWith: `${filtres.annee}-` };
        if (filtres.personnelId)
            where.personnelId = filtres.personnelId;
        const liste = await this.prisma.bulletinPaie.findMany({
            where,
            include: INCLURE,
            orderBy: [{ mois: 'desc' }, { personnel: { nom: 'asc' } }],
        });
        return liste.map(formater);
    }
    async preparer(cliniqueId, mois) {
        const [personnes, existants] = await Promise.all([
            this.prisma.personnel.findMany({
                where: { cliniqueId, statut: 'ACTIF' },
                select: { id: true, salaireBase: true },
            }),
            this.prisma.bulletinPaie.findMany({
                where: { cliniqueId, mois },
                select: { id: true, personnelId: true, statut: true, salaireBase: true },
            }),
        ]);
        const dejaFaits = new Set(existants.map((b) => b.personnelId));
        const aCreer = personnes.filter((p) => !dejaFaits.has(p.id));
        for (const p of aCreer)
            await this.creerBulletin(cliniqueId, p.id, mois, Number(p.salaireBase));
        const salaires = new Map(personnes.map((p) => [p.id, Number(p.salaireBase)]));
        let misAJour = 0;
        for (const b of existants) {
            const salaire = salaires.get(b.personnelId);
            if (b.statut !== 'BROUILLON' || salaire === undefined || salaire === Number(b.salaireBase))
                continue;
            await this.appliquerBase(b.id, salaire);
            misAJour++;
        }
        const nonModifiables = existants.filter((b) => b.statut !== 'BROUILLON' && salaires.has(b.personnelId) && salaires.get(b.personnelId) !== Number(b.salaireBase)).length;
        return { crees: aCreer.length, existants: existants.length, misAJour, nonModifiables };
    }
    async nouveau(personnelId, mois) {
        const p = await this.prisma.personnel.findUnique({ where: { id: personnelId } });
        if (!p)
            throw new common_1.NotFoundException('Membre du personnel introuvable.');
        const existe = await this.prisma.bulletinPaie.findUnique({
            where: { personnelId_mois: { personnelId, mois } },
        });
        if (existe)
            throw new common_1.BadRequestException(`${nomComplet(p)} a déjà un bulletin pour ce mois.`);
        const b = await this.creerBulletin(p.cliniqueId, personnelId, mois, Number(p.salaireBase));
        return this.trouver(b.id);
    }
    async modifier(id, dto) {
        const avant = await this.trouver(id);
        if (avant.statut !== 'BROUILLON') {
            throw new common_1.BadRequestException('Seul un bulletin en brouillon se modifie (remettez-le en brouillon).');
        }
        const salaireBase = arrondi(dto.salaireBase ?? avant.salaireBase);
        const lignes = (dto.lignes ?? avant.lignes.map((l) => ({ type: l.type, libelle: l.libelle, montant: l.montant }))).map((l) => ({ type: l.type, libelle: l.libelle.trim().toUpperCase(), montant: arrondi(Number(l.montant)) }));
        if (dto.lignes)
            await this.verifierLibelles(lignes, avant.lignes);
        const totalPrimes = arrondi(lignes.filter((l) => l.type === 'PRIME').reduce((s, l) => s + l.montant, 0));
        const totalRetenues = arrondi(lignes.filter((l) => l.type === 'RETENUE').reduce((s, l) => s + l.montant, 0));
        const netAPayer = arrondi(salaireBase + totalPrimes - totalRetenues);
        if (netAPayer < 0) {
            throw new common_1.BadRequestException('Le net à payer ne peut pas être négatif : vérifiez les retenues.');
        }
        await this.prisma.$transaction(async (tx) => {
            if (dto.lignes) {
                await tx.ligneBulletin.deleteMany({ where: { bulletinId: id } });
                if (lignes.length) {
                    await tx.ligneBulletin.createMany({
                        data: lignes.map((l, ordre) => ({ bulletinId: id, type: l.type, libelle: l.libelle, montant: l.montant, ordre })),
                    });
                }
            }
            await tx.bulletinPaie.update({
                where: { id },
                data: {
                    salaireBase,
                    totalPrimes,
                    totalRetenues,
                    netAPayer,
                    ...(dto.observation !== undefined
                        ? { observation: dto.observation?.trim() ? dto.observation.trim().toUpperCase() : null }
                        : {}),
                },
            });
        });
        return this.trouver(id);
    }
    async supprimer(id) {
        const b = await this.trouver(id);
        if (b.statut !== 'BROUILLON')
            throw new common_1.BadRequestException('Seul un bulletin en brouillon peut être supprimé.');
        await this.prisma.bulletinPaie.delete({ where: { id } });
        return { message: 'Bulletin supprimé.' };
    }
    async changerStatut(id, action, paiement) {
        const b = await this.trouver(id);
        const attendu = action === 'valider' ? 'BROUILLON' : 'VALIDE';
        if (b.statut !== attendu) {
            const messages = {
                valider: 'Seul un bulletin en brouillon peut être validé.',
                brouillon: 'Seul un bulletin validé (non payé) peut être remis en brouillon.',
                payer: 'Validez le bulletin avant d’enregistrer son paiement.',
            };
            throw new common_1.BadRequestException(messages[action]);
        }
        const data = action === 'valider'
            ? { statut: 'VALIDE' }
            : action === 'brouillon'
                ? { statut: 'BROUILLON' }
                : { statut: 'PAYE', datePaiement: new Date(paiement.datePaiement), modePaiement: paiement.modePaiement };
        await this.prisma.bulletinPaie.update({ where: { id }, data });
        return this.trouver(id);
    }
    async validerMois(cliniqueId, mois) {
        const r = await this.prisma.bulletinPaie.updateMany({
            where: { cliniqueId, mois, statut: 'BROUILLON' },
            data: { statut: 'VALIDE' },
        });
        return { valides: r.count };
    }
    libelles() {
        return this.prisma.libellePaie.findMany({ orderBy: [{ type: 'asc' }, { libelle: 'asc' }] });
    }
    async creerLibelle(dto) {
        const libelle = await this.libelleDisponible(dto.libelle);
        return this.prisma.libellePaie.create({ data: { libelle, type: dto.type } });
    }
    async modifierLibelle(id, dto) {
        await this.trouverLibelle(id);
        const libelle = dto.libelle === undefined ? undefined : await this.libelleDisponible(dto.libelle, id);
        return this.prisma.libellePaie.update({ where: { id }, data: { libelle, type: dto.type, actif: dto.actif } });
    }
    async supprimerLibelle(id) {
        await this.trouverLibelle(id);
        await this.prisma.libellePaie.delete({ where: { id } });
        return { message: 'Libellé supprimé.' };
    }
    async trouverLibelle(id) {
        const l = await this.prisma.libellePaie.findUnique({ where: { id } });
        if (!l)
            throw new common_1.NotFoundException('Libellé introuvable.');
        return l;
    }
    async libelleDisponible(saisi, saufId) {
        const libelle = saisi.trim().replace(/\s+/g, ' ').toUpperCase();
        if (!libelle)
            throw new common_1.BadRequestException('Le libellé est obligatoire.');
        const existe = await this.prisma.libellePaie.findUnique({ where: { libelle } });
        if (existe && existe.id !== saufId) {
            throw new common_1.BadRequestException(`« ${existe.libelle} » existe déjà, rattaché au type ${existe.type === 'PRIME' ? 'Prime' : 'Retenue'}` +
                `${existe.actif ? '' : ' (inactif : réactivez-le)'}.`);
        }
        return libelle;
    }
    async verifierLibelles(lignes, avant) {
        const cle = (l) => `${l.type}|${l.libelle}`;
        const actifs = await this.prisma.libellePaie.findMany({ where: { actif: true } });
        const permis = new Set([...actifs, ...avant].map(cle));
        const refusee = lignes.find((l) => !permis.has(cle(l)));
        if (!refusee)
            return;
        const type = refusee.type === 'PRIME' ? 'primes' : 'retenues';
        throw new common_1.BadRequestException(refusee.libelle
            ? `« ${refusee.libelle} » ne fait pas partie des ${type} paramétrées (Paie → Paramètres).`
            : 'Le libellé de chaque prime ou retenue est obligatoire.');
    }
    async trouver(id) {
        const b = await this.prisma.bulletinPaie.findUnique({ where: { id }, include: INCLURE });
        if (!b)
            throw new common_1.NotFoundException('Bulletin introuvable.');
        return formater(b);
    }
    async creerBulletin(cliniqueId, personnelId, mois, salaireBase) {
        const prefixe = `PAIE-${mois}-`;
        const dernier = await this.prisma.bulletinPaie.findFirst({
            where: { cliniqueId, numero: { startsWith: prefixe } },
            orderBy: { numero: 'desc' },
            select: { numero: true },
        });
        const suivant = dernier ? Number(dernier.numero.slice(prefixe.length)) + 1 : 1;
        return this.prisma.bulletinPaie.create({
            data: {
                cliniqueId,
                numero: `${prefixe}${String(suivant).padStart(4, '0')}`,
                personnelId,
                mois,
                salaireBase,
                netAPayer: salaireBase,
            },
        });
    }
};
exports.PaieService = PaieService;
exports.PaieService = PaieService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], PaieService);
//# sourceMappingURL=paie.service.js.map