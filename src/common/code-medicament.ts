import { BadRequestException, ConflictException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';

/**
 * Code-barres des médicaments (étiquettes collées sur les boîtes, scan en pharmacie).
 *
 * Codes NUMÉRIQUES uniquement : aucune lettre, donc aucune inversion A/Q, Z/W
 * quand la douchette et le PC n'ont pas la même langue de clavier.
 *
 * - Code automatique : « 20 » + id sur 7 chiffres (200000123), attribué à la création.
 *   9 chiffres : aucune longueur EAN/UPC standard (8, 12, 13, 14) → jamais
 *   confondu avec un code fabricant.
 * - Code saisi à la main : code fabricant déjà imprimé sur la boîte (EAN…),
 *   chiffres uniquement.
 */

/** Code automatique d'un médicament. */
export function codeAuto(id: number): string {
  return '20' + String(id).padStart(7, '0');
}

/**
 * Nettoie et contrôle un code saisi à la main.
 * Renvoie null si vide (→ code automatique). Lève une erreur si invalide.
 * `id` : médicament modifié (son propre code automatique reste accepté).
 */
export function normaliserCodeSaisi(brut: unknown, id?: number): string | null {
  const code = String(brut ?? '').trim();
  if (!code) return null;
  if (!/^\d{3,30}$/.test(code)) {
    throw new BadRequestException(
      'Code invalide : 3 à 30 chiffres uniquement (sans lettre, espace ni tiret).',
    );
  }
  // Les codes de 9 chiffres commençant par 20 sont réservés aux codes automatiques
  if (/^20\d{7}$/.test(code) && (id === undefined || code !== codeAuto(id))) {
    throw new BadRequestException(
      'Les codes de 9 chiffres commençant par « 20 » sont réservés aux codes automatiques. Laissez le champ vide.',
    );
  }
  return code;
}

/** Erreur Prisma « code déjà utilisé » → message clair. */
export function erreurCodeDuplique(err: unknown): never {
  if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === 'P2002') {
    const cible = JSON.stringify(err.meta?.target ?? '');
    if (cible.includes('code')) {
      throw new ConflictException('Ce code est déjà attribué à un autre médicament.');
    }
    if (cible.includes('nom')) {
      throw new ConflictException('Un médicament porte déjà ce nom.');
    }
    // SQL Server : Prisma ne précise pas toujours la contrainte en cause
    throw new ConflictException('Un médicament porte déjà ce nom ou ce code.');
  }
  throw err;
}

/** Refuse un code déjà attribué à un autre médicament de la clinique. */
export async function verifierCodeLibre(
  prisma: PrismaService,
  cliniqueId: number,
  code: string,
  idActuel?: number,
) {
  const pris = await prisma.medicament.findFirst({
    where: { cliniqueId, code, ...(idActuel ? { NOT: { id: idActuel } } : {}) },
    select: { nom: true },
  });
  if (pris) {
    throw new ConflictException(`Ce code est déjà attribué à « ${pris.nom} ».`);
  }
}

/**
 * Crée un médicament avec son code : le code saisi s'il y en a un, sinon
 * le code automatique (qui dépend de l'id, d'où l'enregistrement en deux temps
 * dans une transaction avec un code provisoire unique).
 */
export async function creerMedicament(
  prisma: PrismaService,
  data: Omit<Prisma.MedicamentUncheckedCreateInput, 'code'>,
  codeSaisi?: string | null,
) {
  if (codeSaisi) await verifierCodeLibre(prisma, Number(data.cliniqueId), codeSaisi);
  try {
    return await prisma.$transaction(async (tx) => {
      if (codeSaisi) return tx.medicament.create({ data: { ...data, code: codeSaisi } });
      const provisoire = `TMP${Date.now()}${Math.floor(Math.random() * 1e6)}`;
      const cree = await tx.medicament.create({ data: { ...data, code: provisoire } });
      return tx.medicament.update({ where: { id: cree.id }, data: { code: codeAuto(cree.id) } });
    });
  } catch (err) {
    erreurCodeDuplique(err);
  }
}
