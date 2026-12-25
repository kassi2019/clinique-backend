"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.verifierStockPrestations = verifierStockPrestations;
exports.sortirStockPrestations = sortirStockPrestations;
exports.rendreStockPrestations = rendreStockPrestations;
const common_1 = require("@nestjs/common");
async function lignesAvecProduit(prisma, lignes) {
    const ids = [...new Set(lignes.map((l) => l.prestationId).filter(Boolean))];
    if (!ids.length)
        return [];
    const prestations = await prisma.prestation.findMany({
        where: { id: { in: ids }, medicamentId: { not: null } },
        select: { id: true, medicamentId: true },
    });
    const produitDe = new Map(prestations.map((p) => [p.id, p.medicamentId]));
    return lignes
        .filter((l) => l.prestationId && produitDe.has(l.prestationId))
        .map((l) => ({ ...l, medicamentId: produitDe.get(l.prestationId) }));
}
async function soldeParLigne(prisma, lignesIds) {
    if (!lignesIds.length)
        return new Map();
    const g = await prisma.mouvementStock.groupBy({
        by: ['passagePrestationId'],
        where: { passagePrestationId: { in: lignesIds } },
        _sum: { quantite: true },
    });
    return new Map(g.map((x) => [x.passagePrestationId, x._sum.quantite ?? 0]));
}
async function lignesASortir(prisma, lignes) {
    const liees = await lignesAvecProduit(prisma, lignes);
    const solde = await soldeParLigne(prisma, liees.map((l) => l.id));
    return liees.filter((l) => (solde.get(l.id) ?? 0) >= 0);
}
async function verifierStockPrestations(prisma, lignes) {
    const aSortir = await lignesASortir(prisma, lignes);
    if (!aSortir.length)
        return;
    const besoin = new Map();
    for (const l of aSortir)
        besoin.set(l.medicamentId, (besoin.get(l.medicamentId) ?? 0) + 1);
    const produits = await prisma.medicament.findMany({
        where: { id: { in: [...besoin.keys()] } },
        select: { id: true, nom: true, stock: true },
    });
    for (const p of produits) {
        const q = besoin.get(p.id) ?? 0;
        if (p.stock < q) {
            throw new common_1.BadRequestException(`Stock pharmacie insuffisant pour « ${p.nom} » (disponible : ${Math.max(0, p.stock)}, demandé : ${q}). ` +
                'Prévenez la pharmacie avant d’encaisser.');
        }
    }
}
async function sortirStockPrestations(prisma, lignes, utilisateurId, reference) {
    const aSortir = await lignesASortir(prisma, lignes);
    for (const l of aSortir) {
        const commentaire = `Vente caisse : ${l.libelle}`;
        const lot = await prisma.lot.findFirst({
            where: { medicamentId: l.medicamentId, quantiteRestante: { gt: 0 } },
            orderBy: [{ datePeremption: 'asc' }, { id: 'asc' }],
        });
        if (lot) {
            await prisma.lot.update({
                where: { id: lot.id },
                data: { quantiteRestante: { decrement: 1 } },
            });
        }
        await prisma.mouvementStock.create({
            data: {
                medicamentId: l.medicamentId,
                type: 'SORTIE',
                quantite: -1,
                lotId: lot?.id ?? null,
                reference,
                utilisateurId,
                commentaire,
                passagePrestationId: l.id,
            },
        });
        await prisma.medicament.update({
            where: { id: l.medicamentId },
            data: { stock: { decrement: 1 } },
        });
    }
    return aSortir.length;
}
async function rendreStockPrestations(prisma, lignesIds, utilisateurId, reference) {
    if (!lignesIds.length)
        return 0;
    const mouvements = await prisma.mouvementStock.findMany({
        where: { passagePrestationId: { in: lignesIds } },
        orderBy: { id: 'asc' },
    });
    const parLigne = new Map();
    for (const m of mouvements) {
        const id = m.passagePrestationId;
        if (!parLigne.has(id))
            parLigne.set(id, []);
        parLigne.get(id).push(m);
    }
    let rendus = 0;
    for (const [ligneId, mvts] of parLigne) {
        const solde = mvts.reduce((s, m) => s + m.quantite, 0);
        if (solde >= 0)
            continue;
        const sortie = [...mvts].reverse().find((m) => m.quantite < 0);
        if (sortie.lotId) {
            await prisma.lot.update({
                where: { id: sortie.lotId },
                data: { quantiteRestante: { increment: -solde } },
            });
        }
        await prisma.mouvementStock.create({
            data: {
                medicamentId: sortie.medicamentId,
                type: 'SORTIE',
                quantite: -solde,
                lotId: sortie.lotId,
                reference,
                utilisateurId,
                commentaire: `Annulation caisse : retour en stock (${sortie.commentaire?.replace(/^Vente caisse : /, '') ?? ''})`,
                passagePrestationId: ligneId,
            },
        });
        await prisma.medicament.update({
            where: { id: sortie.medicamentId },
            data: { stock: { increment: -solde } },
        });
        rendus++;
    }
    return rendus;
}
//# sourceMappingURL=stock-prestations.js.map