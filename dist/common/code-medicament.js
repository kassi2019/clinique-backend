"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.codeAuto = codeAuto;
exports.normaliserCodeSaisi = normaliserCodeSaisi;
exports.erreurCodeDuplique = erreurCodeDuplique;
exports.verifierCodeLibre = verifierCodeLibre;
exports.creerMedicament = creerMedicament;
const common_1 = require("@nestjs/common");
const client_1 = require("@prisma/client");
function codeAuto(id) {
    return 'MED' + String(id).padStart(6, '0');
}
function normaliserCodeSaisi(brut, id) {
    const code = String(brut ?? '')
        .trim()
        .toUpperCase();
    if (!code)
        return null;
    if (!/^[A-Z0-9]{3,30}$/.test(code)) {
        throw new common_1.BadRequestException('Code invalide : 3 à 30 caractères, lettres et chiffres uniquement (sans espace ni tiret).');
    }
    if (/^MED\d+$/.test(code) && (id === undefined || code !== codeAuto(id))) {
        throw new common_1.BadRequestException('Les codes « MED » suivis de chiffres sont réservés aux codes automatiques. Laissez le champ vide.');
    }
    return code;
}
function erreurCodeDuplique(err) {
    if (err instanceof client_1.Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
        const cible = JSON.stringify(err.meta?.target ?? '');
        if (cible.includes('code')) {
            throw new common_1.ConflictException('Ce code est déjà attribué à un autre médicament.');
        }
        if (cible.includes('nom')) {
            throw new common_1.ConflictException('Un médicament porte déjà ce nom.');
        }
        throw new common_1.ConflictException('Un médicament porte déjà ce nom ou ce code.');
    }
    throw err;
}
async function verifierCodeLibre(prisma, cliniqueId, code, idActuel) {
    const pris = await prisma.medicament.findFirst({
        where: { cliniqueId, code, ...(idActuel ? { NOT: { id: idActuel } } : {}) },
        select: { nom: true },
    });
    if (pris) {
        throw new common_1.ConflictException(`Ce code est déjà attribué à « ${pris.nom} ».`);
    }
}
async function creerMedicament(prisma, data, codeSaisi) {
    if (codeSaisi)
        await verifierCodeLibre(prisma, Number(data.cliniqueId), codeSaisi);
    try {
        return await prisma.$transaction(async (tx) => {
            if (codeSaisi)
                return tx.medicament.create({ data: { ...data, code: codeSaisi } });
            const provisoire = `TMP${Date.now()}${Math.floor(Math.random() * 1e6)}`;
            const cree = await tx.medicament.create({ data: { ...data, code: provisoire } });
            return tx.medicament.update({ where: { id: cree.id }, data: { code: codeAuto(cree.id) } });
        });
    }
    catch (err) {
        erreurCodeDuplique(err);
    }
}
//# sourceMappingURL=code-medicament.js.map