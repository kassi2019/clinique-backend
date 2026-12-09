/**
 * Étiquettes code-barres des médicaments pour imprimante thermique 80 mm (ESC/POS).
 *
 * Deux étiquettes de ~40 × 25 mm côte à côte par rangée (séparées aux ciseaux),
 * coupe automatique après chaque rangée. Le texte est imprimé en mode texte
 * (2 colonnes), les codes-barres en image raster (GS v 0) : la commande
 * code-barres native des imprimantes ne sait pas en placer deux côte à côte.
 *
 * Le résultat est une chaîne « latin1 » (1 caractère = 1 octet), comme les
 * tickets : elle passe telle quelle par copy /b, le réseau et la file de l'agent.
 */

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

// ─── Construction ESC/POS ──────────────────────────────────────────

const ESC = '\x1b';
const GS = '\x1d';
const LARGEUR_CAR = 12; // largeur d'un caractère police A, en points
const HAUTEUR_CB = 56; // hauteur des barres : 56 points ≈ 7 mm à 203 dpi
const MARGE_MIN = 12; // zone blanche minimale de chaque côté du code-barres (points)
const INTERLIGNE = 26; // points entre deux lignes de texte (police A : 24 points de haut)
/**
 * Les étiquettes utilisent toute la largeur imprimable d'une 80 mm (576 points,
 * 48 caractères), quel que soit le réglage des reçus (souvent 42) : la limite
 * entre les deux étiquettes tombe ainsi au milieu du rouleau (40 mm + 40 mm).
 */
export const CARACTERES_80MM = 48;

export interface EtiquetteMedicament {
  nom: string; // nom + dosage, déjà sans accents
  code: string;
  prix: string; // ex. « 1 500 FCFA »
}

/** Coupe un texte en lignes de `largeur` caractères au plus (mots entiers si possible). */
function couperLignes(texte: string, largeur: number, maxLignes: number): string[] {
  const mots = texte.replace(/\s+/g, ' ').trim().split(' ');
  const lignes: string[] = [];
  let courante = '';
  for (let mot of mots) {
    while (mot.length > largeur) {
      // mot trop long : coupé net
      if (courante) {
        lignes.push(courante);
        courante = '';
      }
      lignes.push(mot.slice(0, largeur));
      mot = mot.slice(largeur);
    }
    if (!courante) courante = mot;
    else if (courante.length + 1 + mot.length <= largeur) courante += ' ' + mot;
    else {
      lignes.push(courante);
      courante = mot;
    }
  }
  if (courante) lignes.push(courante);
  return lignes.slice(0, maxLignes);
}

/** Centre un texte dans une colonne de `largeur` caractères. */
function centrer(texte: string, largeur: number): string {
  const t = texte.slice(0, largeur);
  const gauche = Math.floor((largeur - t.length) / 2);
  return ' '.repeat(gauche) + t + ' '.repeat(largeur - t.length - gauche);
}

/** Position du code-barres dans une étiquette de `moitie` points de large. */
function placerCodeBarres(code: string, moitie: number) {
  const modules = modulesCode128(code);
  // Module le plus large possible (2 à 3 points = lecture fiable), au moins 1
  const largeurModule = Math.max(1, Math.min(3, Math.floor((moitie - 2 * MARGE_MIN) / modules.length)));
  const debut = Math.max(0, Math.floor((moitie - modules.length * largeurModule) / 2));
  return { modules, largeurModule, debut };
}

/** Dimensions communes à l'impression et à l'aperçu. */
function gabarit(etiquette: EtiquetteMedicament, largeurCar: number) {
  const colonne = Math.floor(largeurCar / 2);
  const largeurPoints = colonne * 2 * LARGEUR_CAR; // = largeur des 2 colonnes de texte (multiple de 8)
  const texteUtile = colonne - 2; // marge d'un caractère de chaque côté (coup de ciseaux)
  const nomLignes = couperLignes(etiquette.nom.toUpperCase(), texteUtile, 2);
  while (nomLignes.length < 2) nomLignes.push('');
  return { colonne, largeurPoints, nomLignes };
}

/**
 * Données de l'aperçu à l'écran (mêmes calculs que l'impression) :
 * le navigateur dessine une étiquette à partir de ces mesures en points (203 dpi).
 */
export function apercuEtiquette(etiquette: EtiquetteMedicament, largeurCar = CARACTERES_80MM) {
  const { colonne, largeurPoints, nomLignes } = gabarit(etiquette, largeurCar);
  const moitie = largeurPoints / 2;
  const cb = placerCodeBarres(etiquette.code, moitie);
  return {
    largeurEtiquette: moitie, // points (1 point = 0,125 mm)
    caracteresParColonne: colonne,
    interligne: INTERLIGNE,
    hauteurCodeBarres: HAUTEUR_CB,
    nomLignes,
    code: etiquette.code,
    prix: etiquette.prix,
    barres: cb.modules.map((b) => (b ? '1' : '0')).join(''),
    largeurModule: cb.largeurModule,
    debutCodeBarres: cb.debut,
  };
}

/** Image raster (GS v 0) d'une rangée : un code-barres centré dans chaque moitié. */
function rasterCodesBarres(codes: (string | null)[], largeurPoints: number): string {
  const octetsParLigne = largeurPoints / 8;
  const ligne = new Uint8Array(octetsParLigne);
  const moitie = largeurPoints / 2;
  codes.forEach((code, col) => {
    if (!code) return;
    const place = placerCodeBarres(code, moitie);
    const { modules, largeurModule } = place;
    const debut = col * moitie + place.debut;
    modules.forEach((noir, m) => {
      if (!noir) return;
      for (let p = 0; p < largeurModule; p++) {
        const x = debut + m * largeurModule + p;
        if (x >= (col + 1) * moitie) return; // ne déborde jamais sur l'étiquette voisine
        ligne[x >> 3] |= 0x80 >> (x & 7);
      }
    });
  });
  // Toutes les lignes de l'image sont identiques (barres verticales)
  let donnees = '';
  const ligneTxt = String.fromCharCode(...ligne);
  for (let y = 0; y < HAUTEUR_CB; y++) donnees += ligneTxt;
  const entete =
    GS + 'v0' + '\x00' +
    String.fromCharCode(octetsParLigne & 0xff, octetsParLigne >> 8) +
    String.fromCharCode(HAUTEUR_CB & 0xff, HAUTEUR_CB >> 8);
  return entete + donnees;
}

/**
 * Flux ESC/POS complet : `quantite` étiquettes, 2 par rangée, coupe après chaque rangée.
 * `largeurCar` : caractères par ligne sur toute la largeur imprimable (48 en 80 mm).
 */
export function genererEtiquettes(
  etiquette: EtiquetteMedicament,
  quantite: number,
  largeurCar = CARACTERES_80MM,
): string {
  const { colonne, largeurPoints, nomLignes } = gabarit(etiquette, largeurCar);

  const deuxColonnes = (gauche: string, droite: string | null) =>
    centrer(gauche, colonne) + (droite === null ? '' : centrer(droite, colonne)) + '\n';

  let flux = ESC + '@' + ESC + '3' + String.fromCharCode(INTERLIGNE); // init + interligne serré
  const rangees = Math.ceil(quantite / 2);
  for (let r = 0; r < rangees; r++) {
    const deux = r * 2 + 1 < quantite; // dernière rangée d'un nombre impair : 1 seule étiquette
    const d = (t: string) => (deux ? t : null);
    flux += ESC + 'a\x00'; // aligné à gauche : les colonnes sont faites par espaces
    flux += ESC + 'E\x01';
    for (const l of nomLignes) flux += deuxColonnes(l, d(l));
    flux += ESC + 'E\x00';
    flux += rasterCodesBarres([etiquette.code, deux ? etiquette.code : null], largeurPoints);
    flux += deuxColonnes(etiquette.code, d(etiquette.code));
    flux += GS + '!\x01' + ESC + 'E\x01'; // prix en double hauteur, gras
    flux += deuxColonnes(etiquette.prix, d(etiquette.prix));
    flux += GS + '!\x00' + ESC + 'E\x00';
    flux += GS + 'VB\x00'; // avance jusqu'au couteau puis coupe
  }
  // Interligne par défaut rétabli : les tickets suivants ne sont pas tassés
  return flux + ESC + '2';
}
