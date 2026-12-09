"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.CARACTERES_80MM = void 0;
exports.valeursCode128 = valeursCode128;
exports.modulesCode128 = modulesCode128;
exports.apercuEtiquette = apercuEtiquette;
exports.genererEtiquettes = genererEtiquettes;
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
const VERS_C = 99;
const VERS_B = 100;
const STOP = 106;
function suiteChiffres(texte, i) {
    let n = 0;
    while (i + n < texte.length && texte[i + n] >= '0' && texte[i + n] <= '9')
        n++;
    return n;
}
function valeursCode128(texte) {
    if (!texte)
        throw new Error('Code vide');
    const valeurs = [];
    let jeu = null;
    let i = 0;
    while (i < texte.length) {
        const run = suiteChiffres(texte, i);
        const finDeTexte = i + run === texte.length;
        const passerEnC = jeu === 'C' ? run >= 2 : run >= (i === 0 || finDeTexte ? 4 : 6);
        if (passerEnC && jeu !== 'C' && run % 2 === 1) {
            if (jeu === null)
                valeurs.push(START_B);
            jeu = 'B';
            valeurs.push(texte.charCodeAt(i) - 32);
            i++;
            continue;
        }
        if (passerEnC) {
            if (jeu === null)
                valeurs.push(START_C);
            else if (jeu === 'B')
                valeurs.push(VERS_C);
            jeu = 'C';
            let reste = run;
            while (reste >= 2) {
                valeurs.push(Number(texte.slice(i, i + 2)));
                i += 2;
                reste -= 2;
            }
            continue;
        }
        if (jeu === null)
            valeurs.push(START_B);
        else if (jeu === 'C')
            valeurs.push(VERS_B);
        jeu = 'B';
        const c = texte.charCodeAt(i);
        if (c < 32 || c > 126)
            throw new Error(`Caractère non encodable : ${texte[i]}`);
        valeurs.push(c - 32);
        i++;
    }
    const controle = valeurs.reduce((s, v, k) => s + v * (k === 0 ? 1 : k), 0) % 103;
    valeurs.push(controle, STOP);
    return valeurs;
}
function modulesCode128(texte) {
    const modules = [];
    for (const v of valeursCode128(texte)) {
        const motif = MOTIFS_128[v];
        for (let k = 0; k < motif.length; k++) {
            for (let r = 0; r < Number(motif[k]); r++)
                modules.push(k % 2 === 0);
        }
    }
    return modules;
}
const ESC = '\x1b';
const GS = '\x1d';
const LARGEUR_CAR = 12;
const HAUTEUR_CB = 56;
const MARGE_MIN = 12;
const INTERLIGNE = 26;
exports.CARACTERES_80MM = 48;
function couperLignes(texte, largeur, maxLignes) {
    const mots = texte.replace(/\s+/g, ' ').trim().split(' ');
    const lignes = [];
    let courante = '';
    for (let mot of mots) {
        while (mot.length > largeur) {
            if (courante) {
                lignes.push(courante);
                courante = '';
            }
            lignes.push(mot.slice(0, largeur));
            mot = mot.slice(largeur);
        }
        if (!courante)
            courante = mot;
        else if (courante.length + 1 + mot.length <= largeur)
            courante += ' ' + mot;
        else {
            lignes.push(courante);
            courante = mot;
        }
    }
    if (courante)
        lignes.push(courante);
    return lignes.slice(0, maxLignes);
}
function centrer(texte, largeur) {
    const t = texte.slice(0, largeur);
    const gauche = Math.floor((largeur - t.length) / 2);
    return ' '.repeat(gauche) + t + ' '.repeat(largeur - t.length - gauche);
}
function placerCodeBarres(code, moitie) {
    const modules = modulesCode128(code);
    const largeurModule = Math.max(1, Math.min(3, Math.floor((moitie - 2 * MARGE_MIN) / modules.length)));
    const debut = Math.max(0, Math.floor((moitie - modules.length * largeurModule) / 2));
    return { modules, largeurModule, debut };
}
function gabarit(etiquette, largeurCar) {
    const colonne = Math.floor(largeurCar / 2);
    const largeurPoints = colonne * 2 * LARGEUR_CAR;
    const texteUtile = colonne - 2;
    const nomLignes = couperLignes(etiquette.nom.toUpperCase(), texteUtile, 2);
    while (nomLignes.length < 2)
        nomLignes.push('');
    return { colonne, largeurPoints, nomLignes };
}
function apercuEtiquette(etiquette, largeurCar = exports.CARACTERES_80MM) {
    const { colonne, largeurPoints, nomLignes } = gabarit(etiquette, largeurCar);
    const moitie = largeurPoints / 2;
    const cb = placerCodeBarres(etiquette.code, moitie);
    return {
        largeurEtiquette: moitie,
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
function rasterCodesBarres(codes, largeurPoints) {
    const octetsParLigne = largeurPoints / 8;
    const ligne = new Uint8Array(octetsParLigne);
    const moitie = largeurPoints / 2;
    codes.forEach((code, col) => {
        if (!code)
            return;
        const place = placerCodeBarres(code, moitie);
        const { modules, largeurModule } = place;
        const debut = col * moitie + place.debut;
        modules.forEach((noir, m) => {
            if (!noir)
                return;
            for (let p = 0; p < largeurModule; p++) {
                const x = debut + m * largeurModule + p;
                if (x >= (col + 1) * moitie)
                    return;
                ligne[x >> 3] |= 0x80 >> (x & 7);
            }
        });
    });
    let donnees = '';
    const ligneTxt = String.fromCharCode(...ligne);
    for (let y = 0; y < HAUTEUR_CB; y++)
        donnees += ligneTxt;
    const entete = GS + 'v0' + '\x00' +
        String.fromCharCode(octetsParLigne & 0xff, octetsParLigne >> 8) +
        String.fromCharCode(HAUTEUR_CB & 0xff, HAUTEUR_CB >> 8);
    return entete + donnees;
}
function genererEtiquettes(etiquette, quantite, largeurCar = exports.CARACTERES_80MM) {
    const { colonne, largeurPoints, nomLignes } = gabarit(etiquette, largeurCar);
    const deuxColonnes = (gauche, droite) => centrer(gauche, colonne) + (droite === null ? '' : centrer(droite, colonne)) + '\n';
    let flux = ESC + '@' + ESC + '3' + String.fromCharCode(INTERLIGNE);
    const rangees = Math.ceil(quantite / 2);
    for (let r = 0; r < rangees; r++) {
        const deux = r * 2 + 1 < quantite;
        const d = (t) => (deux ? t : null);
        flux += ESC + 'a\x00';
        flux += ESC + 'E\x01';
        for (const l of nomLignes)
            flux += deuxColonnes(l, d(l));
        flux += ESC + 'E\x00';
        flux += rasterCodesBarres([etiquette.code, deux ? etiquette.code : null], largeurPoints);
        flux += deuxColonnes(etiquette.code, d(etiquette.code));
        flux += GS + '!\x01' + ESC + 'E\x01';
        flux += deuxColonnes(etiquette.prix, d(etiquette.prix));
        flux += GS + '!\x00' + ESC + 'E\x00';
        flux += GS + 'VB\x00';
    }
    return flux + ESC + '2';
}
//# sourceMappingURL=etiquettes.js.map