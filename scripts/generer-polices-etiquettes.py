"""Génère src/impression/police-etiquettes.ts (polices bitmap des étiquettes code-barres).

À lancer sur un PC Windows (polices dans C:/Windows/Fonts), avec Pillow installé :
    python scripts/generer-polices-etiquettes.py src/impression/police-etiquettes.ts
Pour ajouter une police : l'ajouter à FAMILLES ici, puis à FamillePolice/FAMILLES dans
etiquettes.ts et à la liste de l'écran Paramètres.
"""
import sys, json, base64
from PIL import Image, ImageDraw, ImageFont
F = 'C:/Windows/Fonts/'
FAMILLES = {  # nom: (normal, gras)
    'CONSOLAS': ('consola.ttf', 'consolab.ttf'),
    'ARIAL': ('arial.ttf', 'arialbd.ttf'),
    'ARIAL_ETROITE': ('ARIALN.TTF', 'ARIALNB.TTF'),
    'COURIER': ('cour.ttf', 'courbd.ttf'),
    'TAHOMA': ('tahoma.ttf', 'tahomabd.ttf'),
}
HAUTEURS = [16, 22, 30, 44]  # hauteur de ligne en points d'imprimante (8 points = 1 mm)
donnees = {}
for fam, fichiers in FAMILLES.items():
    donnees[fam] = {}
    for gras, fichier in zip(('N', 'G'), fichiers):
        ref = ImageFont.truetype(F + fichier, 100)
        b = ref.getbbox('H', anchor='ls')
        ratio_cap = (b[3] - b[1]) / 100  # hauteur des majuscules / taille
        donnees[fam][gras] = {}
        for H in HAUTEURS:
            base = round(H * 0.78)
            taille = H * 0.62 / ratio_cap
            font = ImageFont.truetype(F + fichier, round(taille))
            glyphes = {}
            for c in range(32, 127):
                ch = chr(c)
                W = max(1, round(font.getlength(ch)))
                im = Image.new('1', (W, H), 1)
                ImageDraw.Draw(im).text((0, base), ch, font=font, fill=0, anchor='ls')
                bits = [1 if im.getpixel((x, y)) == 0 else 0 for y in range(H) for x in range(W)]
                octets = bytearray((len(bits) + 7) // 8)
                for i, v in enumerate(bits):
                    if v: octets[i >> 3] |= 0x80 >> (i & 7)
                glyphes[ch] = [W, base64.b64encode(bytes(octets)).decode()]
            donnees[fam][gras][H] = glyphes
entete = '''/**
 * Polices bitmap des étiquettes (générées depuis les polices Windows par un script :
 * ne pas modifier à la main). Le serveur en ligne n'a pas ces polices : les lettres
 * sont donc dessinées ici, point par point, à la résolution de l'imprimante.
 *
 * POLICES[famille][N|G (gras)][hauteur de ligne en points][caractère] = [largeur, bits en base64]
 */
export type DonneesPolices = Record<string, Record<'N' | 'G', Record<number, Record<string, [number, string]>>>>;

export const HAUTEURS_POLICE = %s;

export const POLICES: DonneesPolices = ''' % json.dumps(HAUTEURS)
open(sys.argv[1], 'w', encoding='utf-8').write(entete + json.dumps(donnees, separators=(',', ':')) + ';\n')
