"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.FormatEtiquetteInvalide = exports.FORMAT_DEFAUT = void 0;
exports.valeursCode128 = valeursCode128;
exports.modulesCode128 = modulesCode128;
exports.normaliserFormat = normaliserFormat;
exports.genererEtiquettes = genererEtiquettes;
exports.apercuEtiquettes = apercuEtiquettes;
const zlib_1 = require("zlib");
const police_etiquettes_1 = require("./police-etiquettes");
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
const FAMILLES = ['CONSOLAS', 'ARIAL', 'ARIAL_ETROITE', 'COURIER', 'TAHOMA'];
const TAILLES = { PETITE: 16, NORMALE: 22, GRANDE: 30, TRES_GRANDE: 44 };
exports.FORMAT_DEFAUT = {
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
const PT_MM = 8;
const IMPRIMABLE = { 80: 576, 58: 384 };
function nombre(v, defaut, min, max, pas = 0.5) {
    const n = Number(v);
    if (v === null || v === '' || !Number.isFinite(n))
        return defaut;
    return Math.min(max, Math.max(min, Math.round(n / pas) * pas));
}
function normaliserFormat(brut) {
    let b = brut;
    if (typeof b === 'string') {
        try {
            b = JSON.parse(b);
        }
        catch {
            b = null;
        }
    }
    if (!b || typeof b !== 'object')
        return { ...exports.FORMAT_DEFAUT };
    const d = exports.FORMAT_DEFAUT;
    const rouleau = Number(b.rouleau) === 58 ? 58 : 80;
    const type = b.type === 'PREDECOUPE' ? 'PREDECOUPE' : 'CONTINU';
    let coupe = ['RANGEE', 'FIN', 'AUCUNE'].includes(b.coupe) ? b.coupe : d.coupe;
    if (type === 'PREDECOUPE' && coupe === 'RANGEE')
        coupe = 'FIN';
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
class FormatEtiquetteInvalide extends Error {
}
exports.FormatEtiquetteInvalide = FormatEtiquetteInvalide;
function geometrie(f) {
    const largeurTete = IMPRIMABLE[f.rouleau];
    const margeTeteMm = (f.rouleau * PT_MM - largeurTete) / 2 / PT_MM;
    const totalMm = f.parRangee * f.largeur + (f.parRangee - 1) * f.ecartColonnes;
    if (totalMm > f.rouleau + 0.01) {
        throw new FormatEtiquetteInvalide(`Les étiquettes (${totalMm} mm au total) dépassent la largeur du rouleau (${f.rouleau} mm).`);
    }
    const gaucheMm = (f.rouleau - totalMm) / 2 + f.decalageX;
    const colonnes = [];
    for (let i = 0; i < f.parRangee; i++) {
        const mm0 = gaucheMm + i * (f.largeur + f.ecartColonnes);
        const x0 = Math.max(0, Math.round((mm0 - margeTeteMm) * PT_MM));
        const x1 = Math.min(largeurTete, Math.round((mm0 + f.largeur - margeTeteMm) * PT_MM));
        if (x1 - x0 < 10 * PT_MM) {
            throw new FormatEtiquetteInvalide(`L'étiquette n° ${i + 1} sort presque entièrement de la zone imprimable : réduisez la largeur ou le décalage.`);
        }
        colonnes.push({ x0, x1, mm0 });
    }
    const hauteurContenu = Math.round((f.hauteur - f.margeCoupe) * PT_MM);
    if (hauteurContenu < 10 * PT_MM) {
        throw new FormatEtiquetteInvalide('Hauteur utile trop petite (10 mm minimum, marge de coupe déduite).');
    }
    return { largeurTete, margeTeteMm, colonnes, hauteurContenu };
}
class Police {
    constructor(hauteur, donnees) {
        this.hauteur = hauteur;
        this.donnees = donnees;
        this.cache = new Map();
    }
    glyphe(c) {
        let g = this.cache.get(c);
        if (!g) {
            const [largeur, b64] = this.donnees[c] ?? this.donnees['?'];
            const octets = Buffer.from(b64, 'base64');
            const bits = new Uint8Array(largeur * this.hauteur);
            for (let i = 0; i < bits.length; i++)
                bits[i] = (octets[i >> 3] >> (7 - (i & 7))) & 1;
            g = { largeur, bits };
            this.cache.set(c, g);
        }
        return g;
    }
    mesurer(t) {
        let l = 0;
        for (const c of t)
            l += this.glyphe(c).largeur;
        return l;
    }
}
const policesChargees = new Map();
function police(famille, gras, hauteur) {
    const cle = `${famille}-${gras}-${hauteur}`;
    let p = policesChargees.get(cle);
    if (!p) {
        p = new Police(hauteur, police_etiquettes_1.POLICES[famille][gras ? 'G' : 'N'][hauteur]);
        policesChargees.set(cle, p);
    }
    return p;
}
class Image1Bit {
    constructor(largeur, hauteur) {
        this.largeur = largeur;
        this.hauteur = hauteur;
        this.px = new Uint8Array(largeur * hauteur);
    }
    rect(x, y, l, h, xMin = 0, xMax = this.largeur) {
        for (let j = Math.max(0, y); j < Math.min(this.hauteur, y + h); j++) {
            for (let i = Math.max(xMin, x); i < Math.min(xMax, x + l); i++)
                this.px[j * this.largeur + i] = 1;
        }
    }
}
function texte(img, police, t, xCentre, y, xMin, xMax) {
    const s = ajuster(police, t, xMax - xMin);
    let x = Math.round(xCentre - police.mesurer(s) / 2);
    for (const c of s) {
        const g = police.glyphe(c);
        for (let r = 0; r < police.hauteur; r++) {
            for (let k = 0; k < g.largeur; k++) {
                if (g.bits[r * g.largeur + k])
                    img.rect(x + k, y + r, 1, 1, xMin, xMax);
            }
        }
        x += g.largeur;
    }
}
function ajuster(police, t, largeur) {
    let s = t;
    while (s.length > 1 && police.mesurer(s) > largeur)
        s = s.slice(0, -1);
    return s;
}
function couperLignes(police, t, largeur, maxLignes) {
    const tient = (x) => police.mesurer(x) <= largeur;
    const mots = t.replace(/\s+/g, ' ').trim().split(' ').filter(Boolean);
    const lignes = [];
    let courante = '';
    for (let mot of mots) {
        while (!tient(mot)) {
            if (courante) {
                lignes.push(courante);
                courante = '';
            }
            const debut = ajuster(police, mot, largeur);
            lignes.push(debut);
            mot = mot.slice(debut.length);
        }
        if (!mot)
            continue;
        if (!courante)
            courante = mot;
        else if (tient(courante + ' ' + mot))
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
const MARGE_X = 8;
const MARGE_Y = 6;
const ECART = 4;
const CB_MIN = 40;
const CB_MAX = 120;
function dessinerEtiquette(img, e, f, x0, x1, largeurRef, avertissements) {
    const largeurUtile = largeurRef - 2 * MARGE_X;
    const centre = (x0 + x1) / 2;
    const pol = (h) => police(f.police, f.gras, h);
    const nomMaj = e.nom.toUpperCase();
    const modules = modulesCode128(e.code);
    const lm = Math.max(1, Math.min(3, Math.floor(largeurUtile / modules.length)));
    if (modules.length > largeurUtile) {
        avertissements.add('Le code-barres est plus large que l’étiquette : il risque de ne pas être lu (élargissez l’étiquette ou raccourcissez le code).');
    }
    else if (lm === 1) {
        avertissements.add('Code-barres très fin (1 point par barre) : vérifiez qu’il se scanne bien sur l’étiquette de test.');
    }
    const tient = (p, t) => p.mesurer(t) <= largeurUtile;
    const nomAuto = tient(pol(TAILLES.NORMALE), 'ABCDEFGHIJKLMN') ? [TAILLES.NORMALE, TAILLES.PETITE] : [TAILLES.PETITE];
    const nomTailles = f.tailleNom === 'AUTO' ? nomAuto : [TAILLES[f.tailleNom]];
    const prixTailles = f.taillePrix === 'AUTO'
        ? [TAILLES.TRES_GRANDE, TAILLES.GRANDE, TAILLES.NORMALE].filter((h, i, l) => tient(pol(h), e.prix) || i === l.length - 1)
        : [TAILLES[f.taillePrix]];
    const codeTailles = (nomT) => f.tailleCode === 'MASQUE' ? [null] : f.tailleCode === 'AUTO' ? [nomT, null] : [TAILLES[f.tailleCode]];
    const dispo = img.hauteur - 2 * MARGE_Y;
    let choix = null;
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
                    if (choix.cb >= CB_MIN)
                        break essais;
                }
            }
        }
    }
    if (!choix)
        return;
    if (choix.cb < CB_MIN) {
        const prix = pol(prixTailles[prixTailles.length - 1]);
        const cb = dispo - prix.hauteur - ECART;
        if (cb > choix.cb)
            choix = { nom: [], police: choix.police, code: null, prix, cb };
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
    let y = MARGE_Y + Math.floor((choix.cb - hauteurCb) / 2);
    for (const l of choix.nom) {
        texte(img, choix.police, l, centre, y, x0, x1);
        y += choix.police.hauteur;
    }
    if (choix.nom.length)
        y += ECART;
    const debut = Math.round(centre - (modules.length * lm) / 2);
    modules.forEach((noir, m) => {
        if (noir)
            img.rect(debut + m * lm, y, lm, hauteurCb, x0, x1);
    });
    y += hauteurCb + ECART;
    if (choix.code) {
        texte(img, choix.code, e.code, centre, y, x0, x1);
        y += choix.code.hauteur + ECART;
    }
    texte(img, choix.prix, e.prix, centre, y, x0, x1);
}
function dessinerRangee(e, f, nb) {
    const g = geometrie(f);
    const img = new Image1Bit(g.largeurTete, g.hauteurContenu);
    const avertissements = new Set();
    const largeurRef = Math.min(...g.colonnes.map((c) => c.x1 - c.x0));
    g.colonnes.slice(0, nb).forEach((c) => dessinerEtiquette(img, e, f, c.x0, c.x1, largeurRef, avertissements));
    if (f.type === 'CONTINU') {
        for (let i = 1; i < nb; i++) {
            const x = f.ecartColonnes
                ? Math.round((g.colonnes[i - 1].x1 + g.colonnes[i].x0) / 2)
                : g.colonnes[i].x0;
            for (let y = 0; y < img.hauteur; y += 8)
                img.rect(x, y, 1, 4);
        }
        if (f.coupe !== 'RANGEE') {
            const xa = g.colonnes[0].x0;
            const xb = g.colonnes[nb - 1].x1;
            for (let x = xa; x < xb; x += 8)
                img.rect(x, img.hauteur - 1, 4, 1);
        }
    }
    return { img, avertissements, g };
}
const ESC = '\x1b';
const GS = '\x1d';
function octetsLigne(img, y) {
    const o = new Uint8Array(img.largeur / 8);
    for (let x = 0; x < img.largeur; x++)
        if (img.px[y * img.largeur + x])
            o[x >> 3] |= 0x80 >> (x & 7);
    return o;
}
function raster(img) {
    const l = img.largeur / 8;
    let flux = '';
    for (let y0 = 0; y0 < img.hauteur; y0 += 240) {
        const h = Math.min(240, img.hauteur - y0);
        flux += GS + 'v0\x00' + String.fromCharCode(l & 0xff, l >> 8, h & 0xff, h >> 8);
        for (let y = y0; y < y0 + h; y++)
            flux += String.fromCharCode(...octetsLigne(img, y));
    }
    return flux;
}
function avance(points) {
    let flux = '';
    for (let p = Math.round(points); p > 0; p -= 255)
        flux += ESC + 'J' + String.fromCharCode(Math.min(255, p));
    return flux;
}
function genererEtiquettes(e, quantite, f) {
    const rangees = Math.ceil(quantite / f.parRangee);
    const pleine = raster(dessinerRangee(e, f, f.parRangee).img);
    const reste = quantite % f.parRangee;
    let flux = ESC + '@' + avance(f.avanceDebut * PT_MM);
    for (let r = 0; r < rangees; r++) {
        const derniere = r === rangees - 1;
        flux += derniere && reste ? raster(dessinerRangee(e, f, reste).img) : pleine;
        if (f.type === 'PREDECOUPE')
            flux += avance(f.espace * PT_MM);
        if (f.coupe === 'RANGEE' || (derniere && f.coupe === 'FIN'))
            flux += GS + 'VB\x00';
    }
    return flux + ESC + '@';
}
const TABLE_CRC = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++)
        c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
});
function crc32(b) {
    let c = 0xffffffff;
    for (const o of b)
        c = TABLE_CRC[(c ^ o) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
}
function bloc(type, donnees) {
    const t = Buffer.concat([Buffer.from(type, 'ascii'), donnees]);
    const l = Buffer.alloc(4);
    l.writeUInt32BE(donnees.length);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc32(t));
    return Buffer.concat([l, t, c]);
}
function png(img) {
    const lignes = [];
    for (let y = 0; y < img.hauteur; y++) {
        lignes.push(Buffer.from([0, ...octetsLigne(img, y).map((o) => ~o & 0xff)]));
    }
    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(img.largeur, 0);
    ihdr.writeUInt32BE(img.hauteur, 4);
    ihdr[8] = 1;
    ihdr[9] = 0;
    const fichier = Buffer.concat([
        Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
        bloc('IHDR', ihdr),
        bloc('tRNS', Buffer.from([0, 1])),
        bloc('IDAT', (0, zlib_1.deflateSync)(Buffer.concat(lignes))),
        bloc('IEND', Buffer.alloc(0)),
    ]);
    return 'data:image/png;base64,' + fichier.toString('base64');
}
function apercuEtiquettes(e, f) {
    const images = {};
    const avertissements = new Set();
    let g = null;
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
        images,
        imprimableMm: g.largeurTete / PT_MM,
        margeTeteMm: g.margeTeteMm,
        hauteurImageMm: g.hauteurContenu / PT_MM,
        colonnesMm: g.colonnes.map((c) => c.mm0),
        pasMm: f.type === 'PREDECOUPE' ? f.hauteur + f.espace : f.hauteur,
        avertissements: [...avertissements],
    };
}
//# sourceMappingURL=etiquettes.js.map