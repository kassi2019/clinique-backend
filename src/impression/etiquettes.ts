/**
 * Étiquettes code-barres des médicaments pour imprimante thermique (ESC/POS).
 *
 * Le format est réglable (Paramètres > imprimante de la pharmacie) : rouleau 58 ou
 * 80 mm, continu ou prédécoupé, 1 à 3 étiquettes par rangée, largeur et hauteur.
 * Chaque rangée est dessinée en image (texte compris) au point près, puis envoyée en
 * raster (GS v 0) : l'aperçu, les fichiers PNG/PDF et l'impression sont identiques.
 *
 * Le flux est une chaîne « latin1 » (1 caractère = 1 octet), comme les tickets :
 * elle passe telle quelle par copy /b, le réseau et la file de l'agent.
 */
import { deflateSync } from 'zlib';
import { POLICES } from './police-etiquettes';

// ─── Code 128 (jeux B et C) ─────────────────────────────────────────

/** Largeurs barre/espace des 107 symboles Code 128 (106 = stop, 7 éléments). */
const MOTIFS_128 = [
  '212222', '222122', '222221', '121223', '121322', '131222', '122213', '122312', '132212', '221213',
  '221312', '231212', '112232', '122132', '122231', '113222', '123122', '123221', '223211', '221132',
  '221231', '213212', '223112', '312131', '311222', '321122', '321221', '312212', '322112', '322211',
  '212123', '212321', '232121', '111323', '131123', '131321', '112313', '132113', '132311', '211313',
  '231113', '231311', '112133', '112331', '132131', '113123', '113321', '133121', '313121', '211331',
  '231131', '213113', '213311', '213131', '311123', '311321', '331121', '312113', '312311', '332111',
  '314111', '221411', '431111', '111224', '111422', '121124', '121421', '141122', '141221', '112214',
  '112412', '122114', '122411', '142112', '142211', '241211', '221114', '413111', '241112', '134111',
  '111242', '121142', '121241', '114212', '124112', '124211', '411212', '421112', '421211', '212141',
  '214121', '412121', '111143', '111341', '131141', '114113', '114311', '411113', '411311', '113141',
  '114131', '311141', '411131', '211412', '211214', '211232', '2331112',
];
const START_B = 104;
const START_C = 105;
const VERS_C = 99; // depuis le jeu B
const VERS_B = 100; // depuis le jeu C
const STOP = 106;

/** Longueur de la suite de chiffres qui commence en i. */
function suiteChiffres(texte: string, i: number): number {
  let n = 0;
  while (i + n < texte.length && texte[i + n] >= '0' && texte[i + n] <= '9') n++;
  return n;
}

/**
 * Valeurs des symboles (départ + données + contrôle + stop) : jeu C (2 chiffres
 * par symbole) pour les longues suites de chiffres, jeu B pour le reste.
 */
export function valeursCode128(texte: string): number[] {
  if (!texte) throw new Error('Code vide');
  const valeurs: number[] = [];
  let jeu: 'B' | 'C' | null = null;
  let i = 0;
  while (i < texte.length) {
    const run = suiteChiffres(texte, i);
    const finDeTexte = i + run === texte.length;
    const passerEnC = jeu === 'C' ? run >= 2 : run >= (i === 0 || finDeTexte ? 4 : 6);
    // Suite impaire : son premier chiffre part en jeu B, le reste (pair) en jeu C
    if (passerEnC && jeu !== 'C' && run % 2 === 1) {
      if (jeu === null) valeurs.push(START_B);
      jeu = 'B';
      valeurs.push(texte.charCodeAt(i) - 32);
      i++;
      continue;
    }
    if (passerEnC) {
      if (jeu === null) valeurs.push(START_C);
      else if (jeu === 'B') valeurs.push(VERS_C);
      jeu = 'C';
      let reste = run;
      while (reste >= 2) {
        valeurs.push(Number(texte.slice(i, i + 2)));
        i += 2;
        reste -= 2;
      }
      continue; // un chiffre isolé restant passera en jeu B
    }
    if (jeu === null) valeurs.push(START_B);
    else if (jeu === 'C') valeurs.push(VERS_B);
    jeu = 'B';
    const c = texte.charCodeAt(i);
    if (c < 32 || c > 126) throw new Error(`Caractère non encodable : ${texte[i]}`);
    valeurs.push(c - 32);
    i++;
  }
  const controle = valeurs.reduce((s, v, k) => s + v * (k === 0 ? 1 : k), 0) % 103;
  valeurs.push(controle, STOP);
  return valeurs;
}

/** Modules du code-barres : true = barre noire (1 module = 1 unité de largeur). */
export function modulesCode128(texte: string): boolean[] {
  const modules: boolean[] = [];
  for (const v of valeursCode128(texte)) {
    const motif = MOTIFS_128[v];
    for (let k = 0; k < motif.length; k++) {
      for (let r = 0; r < Number(motif[k]); r++) modules.push(k % 2 === 0); // barre, espace, barre…
    }
  }
  return modules;
}

// ─── Format réglable ───────────────────────────────────────────────

export type TypeRouleau = 'CONTINU' | 'PREDECOUPE';
/** RANGEE : coupe après chaque rangée (rouleau continu) ; FIN : une coupe après la série. */
export type ModeCoupe = 'RANGEE' | 'FIN' | 'AUCUNE';
export type FamillePolice = 'CONSOLAS' | 'ARIAL' | 'ARIAL_ETROITE' | 'COURIER' | 'TAHOMA';
const FAMILLES: FamillePolice[] = ['CONSOLAS', 'ARIAL', 'ARIAL_ETROITE', 'COURIER', 'TAHOMA'];
/** Hauteur de ligne (points) de chaque taille d'écriture. */
const TAILLES = { PETITE: 16, NORMALE: 22, GRANDE: 30, TRES_GRANDE: 44 } as const;
export type TailleNom = 'AUTO' | 'PETITE' | 'NORMALE' | 'GRANDE';
export type TailleCode = 'AUTO' | 'PETITE' | 'NORMALE' | 'MASQUE';
export type TaillePrix = 'AUTO' | 'NORMALE' | 'GRANDE' | 'TRES_GRANDE';

/** Toutes les mesures sont en millimètres. */
export interface FormatEtiquette {
  rouleau: 58 | 80; // largeur du rouleau
  type: TypeRouleau;
  parRangee: number; // étiquettes côte à côte (1 à 3)
  largeur: number; // largeur d'une étiquette
  hauteur: number; // hauteur d'une étiquette
  ecartColonnes: number; // espace horizontal entre 2 étiquettes (prédécoupé)
  espace: number; // espace vertical entre 2 rangées (prédécoupé)
  coupe: ModeCoupe;
  margeCoupe: number; // blanc ajouté par la coupe en haut de la rangée suivante (continu)
  decalageX: number; // réglage fin horizontal (+ = vers la droite)
  avanceDebut: number; // avance du papier avant la 1re rangée (prédécoupé)
  police: FamillePolice;
  gras: boolean;
  tailleNom: TailleNom; // AUTO : selon la place
  tailleCode: TailleCode; // texte sous le code-barres
  taillePrix: TaillePrix;
}

/** Format historique : 2 étiquettes de 40 × 25 mm sur rouleau continu 80 mm. */
export const FORMAT_DEFAUT: FormatEtiquette = {
  rouleau: 80,
  type: 'CONTINU',
  parRangee: 2,
  largeur: 40,
  hauteur: 25,
  ecartColonnes: 0,
  espace: 0,
  coupe: 'RANGEE',
  margeCoupe: 0,
  decalageX: 0,
  avanceDebut: 0,
  police: 'CONSOLAS',
  gras: true,
  tailleNom: 'AUTO',
  tailleCode: 'AUTO',
  taillePrix: 'AUTO',
};

const PT_MM = 8; // 203 dpi : 8 points par millimètre
/** Largeur imprimable (points) d'une tête thermique 80 mm / 58 mm, centrée sur le rouleau. */
const IMPRIMABLE: Record<number, number> = { 80: 576, 58: 384 };

function nombre(v: unknown, defaut: number, min: number, max: number, pas = 0.5): number {
  const n = Number(v);
  if (v === null || v === '' || !Number.isFinite(n)) return defaut;
  return Math.min(max, Math.max(min, Math.round(n / pas) * pas));
}

/** Format complet et borné, à partir de ce qui est en base (JSON) ou envoyé par l'écran. */
export function normaliserFormat(brut: unknown): FormatEtiquette {
  let b: any = brut;
  if (typeof b === 'string') {
    try {
      b = JSON.parse(b);
    } catch {
      b = null;
    }
  }
  if (!b || typeof b !== 'object') return { ...FORMAT_DEFAUT };
  const d = FORMAT_DEFAUT;
  const rouleau: 58 | 80 = Number(b.rouleau) === 58 ? 58 : 80;
  const type: TypeRouleau = b.type === 'PREDECOUPE' ? 'PREDECOUPE' : 'CONTINU';
  let coupe: ModeCoupe = ['RANGEE', 'FIN', 'AUCUNE'].includes(b.coupe) ? b.coupe : d.coupe;
  // Prédécoupé : couper entre deux rangées décalerait les étiquettes suivantes
  if (type === 'PREDECOUPE' && coupe === 'RANGEE') coupe = 'FIN';
  return {
    rouleau,
    type,
    parRangee: nombre(b.parRangee, d.parRangee, 1, 3, 1),
    largeur: nombre(b.largeur, rouleau / 2, 10, rouleau),
    hauteur: nombre(b.hauteur, d.hauteur, 10, 100),
    ecartColonnes: nombre(b.ecartColonnes, 0, 0, 20),
    espace: type === 'PREDECOUPE' ? nombre(b.espace, 3, 0, 20) : 0,
    coupe,
    margeCoupe: type === 'CONTINU' && coupe === 'RANGEE' ? nombre(b.margeCoupe, 0, 0, 30) : 0,
    decalageX: nombre(b.decalageX, 0, -20, 20),
    avanceDebut: nombre(b.avanceDebut, 0, 0, 50),
    police: FAMILLES.includes(b.police) ? b.police : d.police,
    gras: b.gras === undefined ? d.gras : b.gras === true || b.gras === 'true',
    tailleNom: ['AUTO', 'PETITE', 'NORMALE', 'GRANDE'].includes(b.tailleNom) ? b.tailleNom : 'AUTO',
    tailleCode: ['AUTO', 'PETITE', 'NORMALE', 'MASQUE'].includes(b.tailleCode) ? b.tailleCode : 'AUTO',
    taillePrix: ['AUTO', 'NORMALE', 'GRANDE', 'TRES_GRANDE'].includes(b.taillePrix) ? b.taillePrix : 'AUTO',
  };
}

/** Erreur de format : message lisible destiné à l'écran. */
export class FormatEtiquetteInvalide extends Error {}

interface Colonne {
  x0: number; // partie imprimable de l'étiquette, en points (bornée à la tête)
  x1: number;
  mm0: number; // position réelle de l'étiquette sur le rouleau, en mm
}

/** Géométrie d'une rangée : position des étiquettes sous la tête d'impression. */
function geometrie(f: FormatEtiquette) {
  const largeurTete = IMPRIMABLE[f.rouleau];
  const margeTeteMm = (f.rouleau * PT_MM - largeurTete) / 2 / PT_MM; // marge non imprimable
  const totalMm = f.parRangee * f.largeur + (f.parRangee - 1) * f.ecartColonnes;
  if (totalMm > f.rouleau + 0.01) {
    throw new FormatEtiquetteInvalide(
      `Les étiquettes (${totalMm} mm au total) dépassent la largeur du rouleau (${f.rouleau} mm).`,
    );
  }
  const gaucheMm = (f.rouleau - totalMm) / 2 + f.decalageX;
  const colonnes: Colonne[] = [];
  for (let i = 0; i < f.parRangee; i++) {
    const mm0 = gaucheMm + i * (f.largeur + f.ecartColonnes);
    const x0 = Math.max(0, Math.round((mm0 - margeTeteMm) * PT_MM));
    const x1 = Math.min(largeurTete, Math.round((mm0 + f.largeur - margeTeteMm) * PT_MM));
    if (x1 - x0 < 10 * PT_MM) {
      throw new FormatEtiquetteInvalide(
        `L'étiquette n° ${i + 1} sort presque entièrement de la zone imprimable : réduisez la largeur ou le décalage.`,
      );
    }
    colonnes.push({ x0, x1, mm0 });
  }
  // Rouleau continu coupé à chaque rangée : la coupe ajoute un blanc en haut de la suivante
  const hauteurContenu = Math.round((f.hauteur - f.margeCoupe) * PT_MM);
  if (hauteurContenu < 10 * PT_MM) {
    throw new FormatEtiquetteInvalide('Hauteur utile trop petite (10 mm minimum, marge de coupe déduite).');
  }
  return { largeurTete, margeTeteMm, colonnes, hauteurContenu };
}

// ─── Polices (bitmap, voir police-etiquettes.ts) ─────────────────────

interface Glyphe {
  largeur: number;
  bits: Uint8Array; // 1 = noir, ligne par ligne
}

class Police {
  private cache = new Map<string, Glyphe>();
  constructor(
    readonly hauteur: number,
    private readonly donnees: Record<string, [number, string]>,
  ) {}
  glyphe(c: string): Glyphe {
    let g = this.cache.get(c);
    if (!g) {
      const [largeur, b64] = this.donnees[c] ?? this.donnees['?'];
      const octets = Buffer.from(b64, 'base64');
      const bits = new Uint8Array(largeur * this.hauteur);
      for (let i = 0; i < bits.length; i++) bits[i] = (octets[i >> 3] >> (7 - (i & 7))) & 1;
      g = { largeur, bits };
      this.cache.set(c, g);
    }
    return g;
  }
  mesurer(t: string): number {
    let l = 0;
    for (const c of t) l += this.glyphe(c).largeur;
    return l;
  }
}

const policesChargees = new Map<string, Police>();
function police(famille: FamillePolice, gras: boolean, hauteur: number): Police {
  const cle = `${famille}-${gras}-${hauteur}`;
  let p = policesChargees.get(cle);
  if (!p) {
    p = new Police(hauteur, POLICES[famille][gras ? 'G' : 'N'][hauteur]);
    policesChargees.set(cle, p);
  }
  return p;
}

// ─── Dessin (image 1 bit, 1 octet par point pour la simplicité) ─────

class Image1Bit {
  readonly px: Uint8Array;
  constructor(
    readonly largeur: number,
    readonly hauteur: number,
  ) {
    this.px = new Uint8Array(largeur * hauteur);
  }
  rect(x: number, y: number, l: number, h: number, xMin = 0, xMax = this.largeur) {
    for (let j = Math.max(0, y); j < Math.min(this.hauteur, y + h); j++) {
      for (let i = Math.max(xMin, x); i < Math.min(xMax, x + l); i++) this.px[j * this.largeur + i] = 1;
    }
  }
}

/** Texte centré sur `xCentre`, coupé aux bords [xMin, xMax). */
function texte(img: Image1Bit, police: Police, t: string, xCentre: number, y: number, xMin: number, xMax: number) {
  const s = ajuster(police, t, xMax - xMin);
  let x = Math.round(xCentre - police.mesurer(s) / 2);
  for (const c of s) {
    const g = police.glyphe(c);
    for (let r = 0; r < police.hauteur; r++) {
      for (let k = 0; k < g.largeur; k++) {
        if (g.bits[r * g.largeur + k]) img.rect(x + k, y + r, 1, 1, xMin, xMax);
      }
    }
    x += g.largeur;
  }
}

/** Raccourcit un texte (par la fin) pour qu'il tienne dans `largeur` points. */
function ajuster(police: Police, t: string, largeur: number): string {
  let s = t;
  while (s.length > 1 && police.mesurer(s) > largeur) s = s.slice(0, -1);
  return s;
}

/** Coupe un texte en lignes d'au plus `largeur` points (mots entiers si possible). */
function couperLignes(police: Police, t: string, largeur: number, maxLignes: number): string[] {
  const tient = (x: string) => police.mesurer(x) <= largeur;
  const mots = t.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
  const lignes: string[] = [];
  let courante = '';
  for (let mot of mots) {
    while (!tient(mot)) {
      // mot trop long : coupé net
      if (courante) {
        lignes.push(courante);
        courante = '';
      }
      const debut = ajuster(police, mot, largeur);
      lignes.push(debut);
      mot = mot.slice(debut.length);
    }
    if (!mot) continue;
    if (!courante) courante = mot;
    else if (tient(courante + ' ' + mot)) courante += ' ' + mot;
    else {
      lignes.push(courante);
      courante = mot;
    }
  }
  if (courante) lignes.push(courante);
  return lignes.slice(0, maxLignes);
}

export interface EtiquetteMedicament {
  nom: string; // nom + dosage, déjà sans accents
  code: string;
  prix: string; // ex. « 1 500 FCFA »
}

const MARGE_X = 8; // 1 mm de blanc à gauche et à droite du contenu
const MARGE_Y = 6;
const ECART = 4; // entre deux blocs (nom, code-barres, code, prix)
const CB_MIN = 40; // 5 mm : en dessous, le code-barres devient difficile à scanner
const CB_MAX = 120; // 15 mm : au-delà, la place va plutôt aux marges

interface Mise {
  nom: string[];
  police: Police; // police du nom
  code: Police | null;
  prix: Police;
  cb: number; // hauteur restante pour le code-barres
}

/**
 * Dessine une étiquette dans la colonne [x0, x1) : le contenu s'adapte à la place
 * (lignes du nom, tailles automatiques, hauteur du code-barres), dans la police choisie.
 */
function dessinerEtiquette(
  img: Image1Bit,
  e: EtiquetteMedicament,
  f: FormatEtiquette,
  x0: number,
  x1: number,
  largeurRef: number,
  avertissements: Set<string>,
) {
  // Décisions prises sur la colonne la plus étroite : même mise en page pour toute la rangée
  const largeurUtile = largeurRef - 2 * MARGE_X;
  const centre = (x0 + x1) / 2;
  const pol = (h: number) => police(f.police, f.gras, h);
  const nomMaj = e.nom.toUpperCase();

  // Code-barres : module de 1 à 3 points selon la largeur
  const modules = modulesCode128(e.code);
  const lm = Math.max(1, Math.min(3, Math.floor(largeurUtile / modules.length)));
  if (modules.length > largeurUtile) {
    avertissements.add(
      'Le code-barres est plus large que l’étiquette : il risque de ne pas être lu (élargissez l’étiquette ou raccourcissez le code).',
    );
  } else if (lm === 1) {
    avertissements.add(
      'Code-barres très fin (1 point par barre) : vérifiez qu’il se scanne bien sur l’étiquette de test.',
    );
  }

  // Tailles possibles de chaque texte, de la plus grande à la plus petite
  const tient = (p: Police, t: string) => p.mesurer(t) <= largeurUtile;
  // Auto : police normale si au moins ~14 lettres tiennent sur une ligne, sinon petite
  const nomAuto = tient(pol(TAILLES.NORMALE), 'ABCDEFGHIJKLMN') ? [TAILLES.NORMALE, TAILLES.PETITE] : [TAILLES.PETITE];
  const nomTailles = f.tailleNom === 'AUTO' ? nomAuto : [TAILLES[f.tailleNom]];
  const prixTailles =
    f.taillePrix === 'AUTO'
      ? [TAILLES.TRES_GRANDE, TAILLES.GRANDE, TAILLES.NORMALE].filter(
          (h, i, l) => tient(pol(h), e.prix) || i === l.length - 1,
        )
      : [TAILLES[f.taillePrix]];
  const codeTailles = (nomT: number): (number | null)[] =>
    f.tailleCode === 'MASQUE' ? [null] : f.tailleCode === 'AUTO' ? [nomT, null] : [TAILLES[f.tailleCode]];

  // Première mise en page (la plus riche) qui laisse assez de hauteur au code-barres
  const dispo = img.hauteur - 2 * MARGE_Y;
  let choix: Mise | null = null;
  essais: for (const nomMax of [2, 1]) {
    for (const prixT of prixTailles) {
      for (const nomT of nomTailles) {
        for (const codeT of codeTailles(nomT)) {
          const p = pol(nomT);
          const nom = couperLignes(p, nomMaj, largeurUtile, nomMax);
          const code = codeT ? pol(codeT) : null;
          const prix = pol(prixT);
          const blocs = (nom.length ? 1 : 0) + 1 + (code ? 1 : 0) + 1;
          const fixe = nom.length * p.hauteur + (code?.hauteur ?? 0) + prix.hauteur + ECART * (blocs - 1);
          choix = { nom, police: p, code, prix, cb: dispo - fixe };
          if (choix.cb >= CB_MIN) break essais;
        }
      }
    }
  }
  if (!choix) return;
  if (choix.cb < CB_MIN) {
    // Dernier recours : sans le nom ni le code, plus petit prix
    const prix = pol(prixTailles[prixTailles.length - 1]);
    const cb = dispo - prix.hauteur - ECART;
    if (cb > choix.cb) choix = { nom: [], police: choix.police, code: null, prix, cb };
    avertissements.add('Étiquette trop basse pour tout afficher : textes réduits ou masqués (augmentez la hauteur ou réduisez les tailles).');
    choix.cb = Math.max(16, choix.cb);
  }
  if (choix.nom.length && choix.nom.length < couperLignes(choix.police, nomMaj, largeurUtile, 9).length) {
    avertissements.add('Nom trop long pour l’étiquette : il est raccourci.');
  }
  if (!tient(choix.prix, e.prix)) {
    avertissements.add('Le prix ne tient pas en largeur dans cette taille : choisissez une taille de prix plus petite.');
  }
  if (choix.code && !tient(choix.code, e.code)) {
    avertissements.add('Le code ne tient pas en largeur sous le code-barres : choisissez une taille plus petite.');
  }

  const hauteurCb = Math.min(choix.cb, CB_MAX);
  let y = MARGE_Y + Math.floor((choix.cb - hauteurCb) / 2); // surplus réparti haut / bas

  for (const l of choix.nom) {
    texte(img, choix.police, l, centre, y, x0, x1);
    y += choix.police.hauteur;
  }
  if (choix.nom.length) y += ECART;
  const debut = Math.round(centre - (modules.length * lm) / 2);
  modules.forEach((noir, m) => {
    if (noir) img.rect(debut + m * lm, y, lm, hauteurCb, x0, x1);
  });
  y += hauteurCb + ECART;
  if (choix.code) {
    texte(img, choix.code, e.code, centre, y, x0, x1);
    y += choix.code.hauteur + ECART;
  }
  texte(img, choix.prix, e.prix, centre, y, x0, x1);
}

/** Image d'une rangée de `nb` étiquettes (la dernière rangée peut être incomplète). */
function dessinerRangee(e: EtiquetteMedicament, f: FormatEtiquette, nb: number) {
  const g = geometrie(f);
  const img = new Image1Bit(g.largeurTete, g.hauteurContenu);
  const avertissements = new Set<string>();
  const largeurRef = Math.min(...g.colonnes.map((c) => c.x1 - c.x0));
  g.colonnes.slice(0, nb).forEach((c) => dessinerEtiquette(img, e, f, c.x0, c.x1, largeurRef, avertissements));
  if (f.type === 'CONTINU') {
    // Repères de coupe aux ciseaux (pointillés) : entre les étiquettes…
    for (let i = 1; i < nb; i++) {
      const x = f.ecartColonnes
        ? Math.round((g.colonnes[i - 1].x1 + g.colonnes[i].x0) / 2)
        : g.colonnes[i].x0;
      for (let y = 0; y < img.hauteur; y += 8) img.rect(x, y, 1, 4);
    }
    // … et sous la rangée quand l'imprimante ne coupe pas à chaque rangée
    if (f.coupe !== 'RANGEE') {
      const xa = g.colonnes[0].x0;
      const xb = g.colonnes[nb - 1].x1;
      for (let x = xa; x < xb; x += 8) img.rect(x, img.hauteur - 1, 4, 1);
    }
  }
  return { img, avertissements, g };
}

// ─── Sorties : ESC/POS et PNG ──────────────────────────────────────

const ESC = '\x1b';
const GS = '\x1d';

/** Lignes de l'image regroupées en octets (bit 7 = point de gauche, 1 = noir). */
function octetsLigne(img: Image1Bit, y: number): Uint8Array {
  const o = new Uint8Array(img.largeur / 8);
  for (let x = 0; x < img.largeur; x++) if (img.px[y * img.largeur + x]) o[x >> 3] |= 0x80 >> (x & 7);
  return o;
}

/** Image raster ESC/POS (GS v 0), par bandes pour rester dans les limites des imprimantes. */
function raster(img: Image1Bit): string {
  const l = img.largeur / 8;
  let flux = '';
  for (let y0 = 0; y0 < img.hauteur; y0 += 240) {
    const h = Math.min(240, img.hauteur - y0);
    flux += GS + 'v0\x00' + String.fromCharCode(l & 0xff, l >> 8, h & 0xff, h >> 8);
    for (let y = y0; y < y0 + h; y++) flux += String.fromCharCode(...octetsLigne(img, y));
  }
  return flux;
}

/** Avance du papier de `points` (ESC J, 255 au plus par commande). */
function avance(points: number): string {
  let flux = '';
  for (let p = Math.round(points); p > 0; p -= 255) flux += ESC + 'J' + String.fromCharCode(Math.min(255, p));
  return flux;
}

/**
 * Flux ESC/POS complet : `quantite` étiquettes selon le format, coupe selon le réglage.
 */
export function genererEtiquettes(e: EtiquetteMedicament, quantite: number, f: FormatEtiquette): string {
  const rangees = Math.ceil(quantite / f.parRangee);
  const pleine = raster(dessinerRangee(e, f, f.parRangee).img);
  const reste = quantite % f.parRangee;
  let flux = ESC + '@' + avance(f.avanceDebut * PT_MM);
  for (let r = 0; r < rangees; r++) {
    const derniere = r === rangees - 1;
    flux += derniere && reste ? raster(dessinerRangee(e, f, reste).img) : pleine;
    if (f.type === 'PREDECOUPE') flux += avance(f.espace * PT_MM); // saute l'espace entre étiquettes
    if (f.coupe === 'RANGEE' || (derniere && f.coupe === 'FIN')) flux += GS + 'VB\x00'; // avance au couteau + coupe
  }
  return flux + ESC + '@';
}

// PNG minimal (niveaux de gris 1 bit) pour l'aperçu et l'enregistrement
const TABLE_CRC = Array.from({ length: 256 }, (_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c >>> 0;
});
function crc32(b: Buffer): number {
  let c = 0xffffffff;
  for (const o of b) c = TABLE_CRC[(c ^ o) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function bloc(type: string, donnees: Buffer): Buffer {
  const t = Buffer.concat([Buffer.from(type, 'ascii'), donnees]);
  const l = Buffer.alloc(4);
  l.writeUInt32BE(donnees.length);
  const c = Buffer.alloc(4);
  c.writeUInt32BE(crc32(t));
  return Buffer.concat([l, t, c]);
}
function png(img: Image1Bit): string {
  const lignes: Buffer[] = [];
  for (let y = 0; y < img.hauteur; y++) {
    // En PNG gris 1 bit, 1 = blanc : on inverse
    lignes.push(Buffer.from([0, ...octetsLigne(img, y).map((o) => ~o & 0xff)]));
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(img.largeur, 0);
  ihdr.writeUInt32BE(img.hauteur, 4);
  ihdr[8] = 1; // 1 bit
  ihdr[9] = 0; // niveaux de gris
  const fichier = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    bloc('IHDR', ihdr),
    bloc('tRNS', Buffer.from([0, 1])), // blanc transparent : l'aperçu montre le support dessous
    bloc('IDAT', deflateSync(Buffer.concat(lignes))),
    bloc('IEND', Buffer.alloc(0)),
  ]);
  return 'data:image/png;base64,' + fichier.toString('base64');
}

/**
 * Aperçu à l'écran : images PNG des rangées (pleine et incomplètes) et mesures en mm
 * pour les placer sur le rouleau. Mêmes images que celles envoyées à l'imprimante.
 */
export function apercuEtiquettes(e: EtiquetteMedicament, f: FormatEtiquette) {
  const images: Record<number, string> = {};
  const avertissements = new Set<string>();
  let g: ReturnType<typeof geometrie> | null = null;
  for (let nb = 1; nb <= f.parRangee; nb++) {
    const r = dessinerRangee(e, f, nb);
    images[nb] = png(r.img);
    r.avertissements.forEach((a) => avertissements.add(a));
    g = r.g;
  }
  return {
    format: f,
    code: e.code,
    prix: e.prix,
    images, // nombre d'étiquettes dans la rangée → image
    imprimableMm: g!.largeurTete / PT_MM,
    margeTeteMm: g!.margeTeteMm,
    hauteurImageMm: g!.hauteurContenu / PT_MM,
    colonnesMm: g!.colonnes.map((c) => c.mm0), // bord gauche réel de chaque étiquette
    /** Distance entre le haut de deux rangées successives sur le rouleau. */
    pasMm: f.type === 'PREDECOUPE' ? f.hauteur + f.espace : f.hauteur,
    avertissements: [...avertissements],
  };
}
