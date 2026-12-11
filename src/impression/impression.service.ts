import { BadRequestException, Injectable, Logger, NotFoundException } from '@nestjs/common';
import { exec } from 'child_process';
import * as fs from 'fs';
import * as net from 'net';
import * as os from 'os';
import * as path from 'path';
import { promisify } from 'util';
import { PrismaService } from '../prisma/prisma.service';
import { ticketConsultationValable } from '../common/ticket-consultation';
import {
  apercuEtiquettes,
  EtiquetteMedicament,
  FormatEtiquette,
  FormatEtiquetteInvalide,
  genererEtiquettes,
  normaliserFormat,
} from './etiquettes';

const execAsync = promisify(exec);

// ─── Commandes ESC/POS ─────────────────────────────────────────────
const ESC = '\x1b';
const GS = '\x1d';

const CMDS = {
  INIT: ESC + '@',
  CP1252: ESC + 't' + '\x10', // Code page Windows-1252 (accents français)
  ALIGN_CENTER: ESC + 'a' + '\x01',
  ALIGN_LEFT: ESC + 'a' + '\x00',
  BOLD_ON: ESC + 'E' + '\x01',
  BOLD_OFF: ESC + 'E' + '\x00',
  DOUBLE_ON: GS + '!' + '\x11', // double largeur + hauteur (imprimantes compatibles Epson)
  DOUBLE_OFF: GS + '!' + '\x00',
  FEED_LINE: ESC + 'd' + '\x01',
  CUT_PARTIAL: GS + 'V' + '\x01',
  CUT_FULL: GS + 'V' + '\x00',
};

/** Date (JJ/MM/AAAA) et heure (HH:MM) séparées, pour les tickets thermiques. */
function dateEtHeure(d: Date): { date: string; heure: string } {
  const p = (n: number) => String(n).padStart(2, '0');
  return {
    date: `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`,
    heure: `${p(d.getHours())}:${p(d.getMinutes())}`,
  };
}

export interface ConfigImprimante {
  /** MEME_PHARMACIE : poste ETIQUETTE seulement, imprime sur l'imprimante de la pharmacie. */
  type: 'WINDOWS' | 'NETWORK' | 'BLUETOOTH' | 'AGENT' | 'NONE' | 'MEME_PHARMACIE';
  ip: string;
  port: number;
  nom: string;
  partage: string;
  largeur: number;
  autoPrint: boolean;
  bluetooth?: string;
  /** Format des étiquettes code-barres (utilisé par le poste PHARMACIE). */
  formatEtiquette: FormatEtiquette;
}

export interface ResultatImpression {
  ok: boolean;
  message: string;
  contenu?: string;
  bluetooth?: boolean;
}

/** Remplace les caractères accentués pour les imprimantes thermiques. */
export function normalizeText(texte: string): string {
  const MAP: Record<string, string> = {
    À: 'A', Á: 'A', Â: 'A', Ã: 'A', Ä: 'A', Å: 'A',
    à: 'a', á: 'a', â: 'a', ã: 'a', ä: 'a', å: 'a',
    Ç: 'C', ç: 'c',
    È: 'E', É: 'E', Ê: 'E', Ë: 'E',
    è: 'e', é: 'e', ê: 'e', ë: 'e',
    Ì: 'I', Í: 'I', Î: 'I', Ï: 'I',
    ì: 'i', í: 'i', î: 'i', ï: 'i',
    Ò: 'O', Ó: 'O', Ô: 'O', Õ: 'O', Ö: 'O',
    ò: 'o', ó: 'o', ô: 'o', õ: 'o', ö: 'o',
    Ù: 'U', Ú: 'U', Û: 'U', Ü: 'U',
    ù: 'u', ú: 'u', û: 'u', ü: 'u',
    Ñ: 'N', ñ: 'n',
    Œ: 'OE', œ: 'oe', ß: 'ss', ÿ: 'y', Ÿ: 'Y',
  };
  return texte
    .split('')
    .map((c) => MAP[c] || c)
    .join('');
}

@Injectable()
export class ImpressionService {
  private readonly logger = new Logger(ImpressionService.name);

  constructor(private prisma: PrismaService) {}

  // ─── Configuration (.env = valeurs par défaut, base = imprimantes par poste) ───

  /** Postes d'impression gérés (une imprimante paramétrable par poste). */
  static POSTES = ['TICKET', 'RECU', 'PHARMACIE', 'ETIQUETTE', 'ORDONNANCE', 'IMAGERIE'] as const;

  static LIBELLES_POSTES: Record<string, string> = {
    TICKET: 'Imprimante de tickets (accueil)',
    RECU: 'Imprimante des reçus (caisse)',
    PHARMACIE: 'Imprimante des reçus (pharmacie)',
    ETIQUETTE: 'Imprimante des étiquettes code-barres (médicaments)',
    ORDONNANCE: 'Imprimante des ordonnances (consultation)',
    IMAGERIE: 'Imprimante du service imagerie',
  };

  /** Valeurs par défaut issues du fichier .env. */
  getConfigEnv(): ConfigImprimante {
    return {
      type: (process.env.PRINTER_TYPE as ConfigImprimante['type']) || 'WINDOWS',
      ip: process.env.PRINTER_IP || '192.168.1.100',
      port: parseInt(process.env.PRINTER_PORT || '9100', 10),
      nom: process.env.PRINTER_NAME || 'POS-80C',
      partage: process.env.PRINTER_SHARE || 'RECU',
      largeur: parseInt(process.env.PRINTER_CHAR_WIDTH || '42', 10),
      autoPrint: process.env.PRINTER_AUTO_PRINT !== 'false',
      bluetooth: process.env.PRINTER_BLUETOOTH_DEVICE || '',
      formatEtiquette: normaliserFormat(null),
    };
  }

  /** Configuration d'un poste : base de données, sinon valeurs .env. */
  async getConfigPoste(cliniqueId: number, poste: string): Promise<ConfigImprimante> {
    const defaut = this.getConfigEnv();
    const row = await this.prisma.imprimante.findUnique({
      where: { cliniqueId_poste: { cliniqueId, poste } },
    });
    if (!row) {
      // Pas d'imprimante d'étiquettes dédiée : celle de la pharmacie sert
      return poste === 'ETIQUETTE' ? { ...defaut, type: 'MEME_PHARMACIE' } : defaut;
    }
    return {
      type: (row.type as ConfigImprimante['type']) || defaut.type,
      ip: row.ip || defaut.ip,
      port: row.port || defaut.port,
      nom: row.nom || defaut.nom,
      partage: row.partage || defaut.partage,
      largeur: row.largeur || defaut.largeur,
      autoPrint: row.autoPrint,
      bluetooth: defaut.bluetooth,
      formatEtiquette: normaliserFormat(row.formatEtiquette),
    };
  }

  /** Toutes les configurations des postes (pour l'écran Paramètres). */
  async getConfigs(cliniqueId: number) {
    const lignes = await this.prisma.imprimante.findMany({
      where: { cliniqueId },
    });
    return ImpressionService.POSTES.map((poste) => {
      const row = lignes.find((l) => l.poste === poste);
      return {
        poste,
        libelle: ImpressionService.LIBELLES_POSTES[poste],
        config: {
          type: row?.type ?? (poste === 'ETIQUETTE' ? 'MEME_PHARMACIE' : 'WINDOWS'),
          nom: row?.nom ?? '',
          partage: row?.partage ?? '',
          ip: row?.ip ?? '',
          port: row?.port ?? 9100,
          largeur: row?.largeur ?? 42,
          autoPrint: row?.autoPrint ?? true,
          formatEtiquette: normaliserFormat(row?.formatEtiquette),
        },
      };
    });
  }

  /** Enregistre la configuration d'un poste en base (appliquée immédiatement). */
  async updateConfig(
    cliniqueId: number,
    poste: string,
    updates: {
      type?: string;
      nom?: string;
      partage?: string;
      ip?: string;
      port?: number;
      largeur?: number;
      autoPrint?: boolean;
      formatEtiquette?: unknown;
    },
  ) {
    let formatEtiquette: string | undefined;
    if (updates.formatEtiquette != null) {
      const f = normaliserFormat(updates.formatEtiquette);
      this.verifierFormat(f); // refuse un format impossible (étiquettes plus larges que le rouleau…)
      formatEtiquette = JSON.stringify(f);
    }
    return this.prisma.imprimante.upsert({
      where: { cliniqueId_poste: { cliniqueId, poste } },
      update: {
        type: updates.type,
        nom: updates.nom,
        partage: updates.partage,
        ip: updates.ip,
        port: updates.port,
        largeur: updates.largeur,
        autoPrint: updates.autoPrint,
        formatEtiquette,
      },
      create: {
        cliniqueId,
        poste,
        libelle: ImpressionService.LIBELLES_POSTES[poste] ?? poste,
        type: updates.type ?? 'WINDOWS',
        nom: updates.nom,
        partage: updates.partage,
        ip: updates.ip,
        port: updates.port ?? 9100,
        largeur: updates.largeur ?? 42,
        autoPrint: updates.autoPrint ?? true,
        formatEtiquette,
      },
    });
  }

  /** Liste les imprimantes installées sur ce poste Windows. */
  async listWindowsPrinters(): Promise<string[]> {
    try {
      const { stdout } = await execAsync(
        `powershell -NoProfile -Command "Get-Printer | Select-Object -ExpandProperty Name"`,
        { timeout: 8000 },
      );
      return stdout
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l.length > 0);
    } catch (err: any) {
      this.logger.warn(`Impossible de lister les imprimantes: ${err.message}`);
      return [];
    }
  }

  /**
   * Imprimante des étiquettes : la sienne si elle est paramétrée, sinon celle de
   * la pharmacie (le format des étiquettes reste celui du poste ETIQUETTE).
   * `poste` = file d'attente à utiliser (agent du PC qui imprime).
   */
  async getConfigEtiquettes(cliniqueId: number): Promise<{ config: ConfigImprimante; poste: string }> {
    const propre = await this.getConfigPoste(cliniqueId, 'ETIQUETTE');
    if (propre.type !== 'MEME_PHARMACIE') return { config: propre, poste: 'ETIQUETTE' };
    const pharmacie = await this.getConfigPoste(cliniqueId, 'PHARMACIE');
    return { config: { ...pharmacie, formatEtiquette: propre.formatEtiquette }, poste: 'PHARMACIE' };
  }

  /** Teste la connexion à l'imprimante d'un poste. */
  async testPrinter(
    cliniqueId: number,
    poste: string,
  ): Promise<{ ok: boolean; message: string; debug?: string }> {
    if (poste === 'ETIQUETTE') {
      const cible = await this.getConfigEtiquettes(cliniqueId);
      if (cible.poste !== 'ETIQUETTE') {
        const r = await this.testPrinter(cliniqueId, cible.poste);
        return { ...r, message: `Imprimante de la pharmacie (utilisée pour les étiquettes) : ${r.message}` };
      }
    }
    const config = await this.getConfigPoste(cliniqueId, poste);

    if (config.type === 'NONE') {
      return {
        ok: false,
        message: 'Aucune imprimante configurée (PRINTER_TYPE=NONE)',
      };
    }

    if (config.type === 'NETWORK') {
      try {
        await this.sendRawToNetwork(
          config,
          CMDS.INIT + CMDS.FEED_LINE + CMDS.FEED_LINE,
        );
        return {
          ok: true,
          message: `Imprimante réseau OK — ${config.ip}:${config.port}`,
        };
      } catch (err: any) {
        return {
          ok: false,
          message: `Échec connexion ${config.ip}:${config.port} — ${err.message}`,
        };
      }
    }

    if (config.type === 'BLUETOOTH') {
      return {
        ok: true,
        message: `Imprimante Bluetooth "${config.bluetooth || 'Non spécifiée'}" — le test doit être fait depuis le navigateur (Web Bluetooth)`,
      };
    }

    // Site en ligne : le serveur (Linux) n'a pas accès aux imprimantes de la clinique,
    // le ticket test passe par la file d'attente et l'agent local l'imprime.
    if (config.type === 'AGENT') {
      const texte = [
        '',
        '===== TEST IMPRESSION =====',
        '',
        'Si vous voyez ce ticket,',
        `l'imprimante "${config.nom}"`,
        `(partage "${config.partage}")`,
        'est bien configuree !',
        '',
        new Date().toLocaleString('fr-FR'),
        '',
        '',
      ].join('\r\n');
      const r = await this.imprimer(texte, config, {
        poste,
        cliniqueId,
        libelle: `Test impression ${poste}`,
      });
      return {
        ok: r.ok,
        message: r.ok
          ? `Ticket test envoyé à l'agent d'impression : il doit sortir dans quelques secondes sur "${config.nom}" (partage "${config.partage}"). Sinon, vérifiez que l'agent tourne sur le PC de l'imprimante avec le poste ${poste} coché.`
          : r.message,
      };
    }

    return this.testWindowsPrinter(config);
  }

  private async testWindowsPrinter(
    config: ConfigImprimante,
  ): Promise<{ ok: boolean; message: string; debug?: string }> {
    const results: string[] = [];
    const testText = [
      '',
      '===== TEST IMPRESSION =====',
      '',
      'Si vous voyez ce ticket,',
      `l'imprimante "${config.nom}"`,
      'est bien configuree !',
      '',
      new Date().toLocaleString('fr-FR'),
      '',
      '',
    ].join('\r\n');

    const tmpFile = path.join(os.tmpdir(), `test_ticket_${Date.now()}.txt`);

    // Méthode 1 : partage (copy /b) avec commande de coupe ESC/POS
    if (config.partage) {
      try {
        const cutCmd = '\x1d\x56\x01'; // GS V 1 = coupe partielle
        fs.writeFileSync(tmpFile, testText + cutCmd, 'latin1');
        const sharePath = `\\\\localhost\\${config.partage}`;
        await execAsync(`cmd /c "copy /b \"${tmpFile}\" \"${sharePath}\""`, {
          timeout: 10000,
        });
        results.push(`✅ Méthode 1 (copy /b \\\\localhost\\${config.partage}) OK`);
        try { fs.unlinkSync(tmpFile); } catch {}
        return {
          ok: true,
          message: `Imprimante OK via partage \\\\localhost\\${config.partage}`,
          debug: results.join(' | '),
        };
      } catch (err: any) {
        results.push(`❌ copy /b: ${err.message}`);
      }
    }

    // Méthode 2 : Out-Printer
    try {
      fs.writeFileSync(tmpFile, testText, 'latin1');
      const psScript = `Get-Content -Path '${tmpFile.replace(/'/g, "''")}' -Encoding Default | Out-Printer -Name '${config.nom.replace(/'/g, "''")}'`;
      await execAsync(`powershell -NoProfile -Command "${psScript}"`, {
        timeout: 10000,
      });
      results.push('✅ Méthode 2 (Out-Printer) OK');
      try { fs.unlinkSync(tmpFile); } catch {}
      return {
        ok: true,
        message: `Imprimante OK via Out-Printer "${config.nom}"`,
        debug: results.join(' | '),
      };
    } catch (err: any) {
      results.push(`❌ Out-Printer: ${err.message}`);
    }

    // Méthode 3 : print /d
    try {
      fs.writeFileSync(tmpFile, testText, 'latin1');
      await execAsync(`print /d:"${config.nom}" "${tmpFile}"`, {
        timeout: 10000,
      });
      results.push('✅ Méthode 3 (print /d) OK');
      try { fs.unlinkSync(tmpFile); } catch {}
      return {
        ok: true,
        message: `Imprimante OK via print /d "${config.nom}"`,
        debug: results.join(' | '),
      };
    } catch (err: any) {
      results.push(`❌ print /d: ${err.message}`);
    }

    const printers = await this.listWindowsPrinters();
    results.push(`Imprimantes disponibles: ${printers.join(', ') || 'aucune'}`);

    return {
      ok: false,
      message:
        `Aucune méthode n'a fonctionné pour "${config.nom}". ` +
        `Vérifiez que l'imprimante est allumée et partagée (nom de partage: "${config.partage}"). ` +
        `Imprimantes trouvées: ${printers.slice(0, 5).join(', ') || 'aucune'}`,
      debug: results.join(' | '),
    };
  }

  // ─── Ticket de passage ───────────────────────────────────────────

  /** Génère le texte brut du ticket (largeur configurée, 80 mm = 42 car.). */
  genererTicketPassage(passage: {
    numeroOrdre: string;
    motif: string | null;
    typePatient: string;
    createdAt: Date;
    patient: {
      nom: string;
      prenom: string;
      age: string | null;
      sexe: string | null;
      code: string;
    };
    service: { nom: string } | null;
    clinique: { nom: string; adresse: string | null };
  }, largeur: number, controle?: { numeroOrdre: string | null; valableJusquau: Date | null } | null): string {
    const L = largeur;
    const trait = (c = '=') => c.repeat(L);
    const centrer = (t: string) => ' '.repeat(Math.max(0, Math.floor((L - t.length) / 2))) + t;

    const d = passage.createdAt;
    const dateHeure = `${String(d.getDate()).padStart(2, '0')}/${String(
      d.getMonth() + 1,
    ).padStart(2, '0')}/${d.getFullYear()} ${String(d.getHours()).padStart(
      2,
      '0',
    )}:${String(d.getMinutes()).padStart(2, '0')}`;

    // Symboles CP437 sûrs pour imprimantes thermiques (aucune fonction de contrôle)
    const COEUR = '\x03'; // ♥
    const PUCE = '\x07'; // •

    const lignes: string[] = [];
    lignes.push(centrer(passage.clinique.nom.toUpperCase()));
    if (passage.clinique.adresse) {
      lignes.push(centrer(passage.clinique.adresse));
    }
    lignes.push(trait('-'));
    lignes.push(centrer('TICKET DE PASSAGE'));
    // N° d'ordre en double taille (largeur+hauteur) + gras : le centrage tient
    // compte du doublement de largeur des caractères (espaces doublés aussi).
    const ordre = passage.numeroOrdre;
    const espaces = Math.max(0, Math.round((L - ordre.length * 2) / 4));
    lignes.push(
      CMDS.DOUBLE_ON +
        CMDS.BOLD_ON +
        ' '.repeat(espaces) +
        ordre +
        CMDS.BOLD_OFF +
        CMDS.DOUBLE_OFF,
    );
    lignes.push(
      centrer(`${PUCE} ${passage.patient.nom} ${passage.patient.prenom}`.toUpperCase()),
    );
    const infos: string[] = [];
    if (passage.patient.age) infos.push(`${passage.patient.age} ans`);
    if (passage.patient.sexe) {
      infos.push(passage.patient.sexe === 'M' ? 'Masculin' : 'Feminin');
    }
    if (infos.length) lignes.push(centrer(infos.join(' | ')));
    lignes.push(centrer(passage.service?.nom ?? '-'));
    if (controle) {
      // Ticket de consultation encore valable : le patient ne paie pas la consultation
      lignes.push(trait('*'));
      lignes.push(CMDS.BOLD_ON + centrer('CONTROLE - CONSULTATION 0 FCFA') + CMDS.BOLD_OFF);
      if (controle.valableJusquau) {
        const v = controle.valableJusquau;
        lignes.push(
          centrer(
            `Ticket valable jusqu'au ${String(v.getDate()).padStart(2, '0')}/${String(
              v.getMonth() + 1,
            ).padStart(2, '0')}/${v.getFullYear()}`,
          ),
        );
      }
      if (controle.numeroOrdre) lignes.push(centrer(`(paye au passage ${controle.numeroOrdre})`));
      lignes.push(trait('*'));
    }
    lignes.push('');
    lignes.push(centrer('Date de passage'));
    lignes.push(CMDS.BOLD_ON + centrer(dateHeure) + CMDS.BOLD_OFF);
    lignes.push(trait('-'));
    lignes.push(centrer(`${COEUR} Merci de votre visite ${COEUR}`));
    lignes.push('');
    return lignes.join('\n');
  }

  /** Imprime le reçu d'un paiement (données récupérées en base, §6 caisse). */
  async imprimerRecuPaiement(paiementId: number): Promise<ResultatImpression> {
    const paiement = await this.prisma.paiement.findUnique({
      where: { id: paiementId },
      include: {
        passage: {
          include: {
            patient: true,
            service: { select: { nom: true } },
          },
        },
        clinique: { select: { nom: true, adresse: true } },
        caissier: {
          select: {
            matricule: true,
            personnel: { select: { nom: true, prenom: true } },
          },
        },
        lignes: true,
      },
    });
    if (!paiement) throw new NotFoundException('Paiement introuvable.');

    const config = await this.getConfigPoste(paiement.cliniqueId, 'RECU');
    const L = config.largeur;
    const trait = (c = '-') => c.repeat(L);
    const centrer = (t: string) =>
      ' '.repeat(Math.max(0, Math.floor((L - t.length) / 2))) + t;
    const deuxColonnes = (gauche: string, droite: string) =>
      gauche + ' '.repeat(Math.max(1, L - gauche.length - droite.length)) + droite;

    const COEUR = '\x03'; // ♥
    const { date, heure } = dateEtHeure(paiement.createdAt);

    const lignes: string[] = [];
    lignes.push(centrer(paiement.clinique.nom.toUpperCase()));
    if (paiement.clinique.adresse) {
      lignes.push(centrer(paiement.clinique.adresse));
    }
    lignes.push(trait());
    lignes.push(centrer('RECU DE LA CAISSE'));
    lignes.push(CMDS.BOLD_ON + centrer(paiement.numeroRecu) + CMDS.BOLD_OFF);
    lignes.push(deuxColonnes('Date', date));
    lignes.push(deuxColonnes('Heure', heure));
    lignes.push(trait());
    lignes.push(
      deuxColonnes(
        'Patient',
        `${paiement.passage.patient.nom} ${paiement.passage.patient.prenom}`.toUpperCase(),
      ),
    );
    lignes.push(deuxColonnes('Code', paiement.passage.patient.code));
    lignes.push(deuxColonnes('N ordre', paiement.passage.numeroOrdre));
    lignes.push(trait());
    for (const l of paiement.lignes) {
      lignes.push(deuxColonnes(l.libelle, `${Number(l.montant)} F`));
    }
    lignes.push(trait());
    lignes.push(
      CMDS.BOLD_ON +
        deuxColonnes('TOTAL', `${Number(paiement.montantTotal)} FCFA`) +
        CMDS.BOLD_OFF,
    );
    // Prise en charge assurance (reçu caisse)
    if (paiement.partAssurance != null) {
      lignes.push(deuxColonnes('Part assurance', `${Number(paiement.partAssurance)} FCFA`));
      lignes.push(deuxColonnes('Part patient', `${Number(paiement.partPatient ?? 0)} FCFA`));
      lignes.push(
        deuxColonnes(
          'Taux applique',
          `${paiement.tauxApplique ?? paiement.tauxParametre ?? 0} %`,
        ),
      );
    }
    lignes.push(deuxColonnes('Mode', paiement.modePaiement));
    lignes.push(
      deuxColonnes(
        'Caissier',
        `${paiement.caissier.personnel?.prenom ?? ''} ${paiement.caissier.personnel?.nom ?? ''}`.trim() ||
          paiement.caissier.matricule,
      ),
    );
    lignes.push(trait());
    lignes.push(centrer(`${COEUR} Merci de votre visite ${COEUR}`));
    lignes.push('');

    const texte = normalizeText(lignes.join('\n'));
    return this.imprimer(texte, config, {
      poste: 'RECU',
      cliniqueId: paiement.cliniqueId,
      libelle: `Reçu de la caisse ${paiement.numeroRecu}`,
    });
  }

  /** Imprime l'ordonnance d'une consultation (§7). */
  async imprimerOrdonnance(consultationId: number, ordonnanceId?: number): Promise<ResultatImpression> {
    const consultation = await this.prisma.consultation.findUnique({
      where: { id: consultationId },
      include: {
        passage: {
          include: {
            patient: true,
            service: { select: { nom: true } },
            clinique: { select: { nom: true, adresse: true } },
            prestations: {
              where: { statut: { in: ['EN_ATTENTE', 'PAYEE'] } },
              include: { service: { select: { nom: true } } },
            },
          },
        },
        medecin: {
          select: {
            matricule: true,
            personnel: { select: { nom: true, prenom: true } },
          },
        },
        medicaments: ordonnanceId ? { where: { ordonnanceId }, orderBy: { id: 'asc' } } : { orderBy: { id: 'asc' } },
        ordonnances: ordonnanceId ? { where: { id: ordonnanceId } } : { orderBy: { id: 'asc' } },
      },
    });
    if (!consultation) throw new NotFoundException('Consultation introuvable.');

    const config = await this.getConfigPoste(consultation.passage.cliniqueId, 'ORDONNANCE');
    const L = config.largeur;
    const trait = (c = '-') => c.repeat(L);
    const centrer = (t: string) =>
      ' '.repeat(Math.max(0, Math.floor((L - t.length) / 2))) + t;
    const deuxColonnes = (gauche: string, droite: string) =>
      gauche + ' '.repeat(Math.max(1, L - gauche.length - droite.length)) + droite;

    const COEUR = '\x03';
    const d = consultation.createdAt;
    const dateHeure = `${String(d.getDate()).padStart(2, '0')}/${String(
      d.getMonth() + 1,
    ).padStart(2, '0')}/${d.getFullYear()}`;

    const p = consultation.passage.patient;
    const lignes: string[] = [];
    lignes.push(centrer(consultation.passage.clinique.nom.toUpperCase()));
    if (consultation.passage.clinique.adresse) {
      lignes.push(centrer(consultation.passage.clinique.adresse));
    }
    lignes.push(trait());
    lignes.push(centrer('ORDONNANCE'));
    if (ordonnanceId && consultation.ordonnances[0]) lignes.push(centrer(`N° ${consultation.ordonnances[0].numero}`));
    lignes.push(trait());
    lignes.push(
      deuxColonnes('Patient', `${p.nom} ${p.prenom}`.toUpperCase()),
    );
    lignes.push(deuxColonnes('Code', p.code));
    if (p.age) lignes.push(deuxColonnes('Age', `${p.age} ans`));
    if (p.sexe) {
      lignes.push(deuxColonnes('Sexe', p.sexe === 'M' ? 'Masculin' : 'Feminin'));
    }
    // Poids du patient sur l'ordonnance (§ cahier des charges)
    if (consultation.passage.poids != null) {
      lignes.push(deuxColonnes('Poids', `${Number(consultation.passage.poids)} kg`));
    }
    lignes.push(
      deuxColonnes(
        'Medecin',
        `Dr ${consultation.medecin.personnel?.nom ?? ''} ${consultation.medecin.personnel?.prenom ?? ''}`.trim(),
      ),
    );
    lignes.push(deuxColonnes('Date', dateHeure));
    lignes.push(trait());

    if (consultation.medicaments.length === 0) {
      lignes.push(centrer('Aucun medicament prescrit.'));
    } else {
      let i = 1;
      for (const m of consultation.medicaments) {
        const nomComplet = `${m.medicamentNom}${m.forme ? ' (' + m.forme + ')' : ''}`;
        lignes.push(`${i}. ${nomComplet}`);
        if (m.posologie) lignes.push(`   Posologie : ${m.posologie}`);
        if (m.quantite) lignes.push(`   Quantite  : ${m.quantite}`);
        if (m.duree) lignes.push(`   Duree     : ${m.duree}`);
        if (m.prixUnitaire != null) {
          lignes.push(`   Prix      : ${String(Math.round(Number(m.prixUnitaire))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} F`);
        }
        i++;
      }
    }

    const examens = consultation.passage.prestations.filter(
      (x) => x.source !== 'ACCUEIL' || x.statut === 'PAYEE',
    );
    if (examens.length > 0) {
      lignes.push(trait());
      lignes.push(centrer('Examens demandes'));
      for (const e of examens) {
        lignes.push(centrer(`- ${e.libelle}`));
      }
    }

    if (consultation.diagnostic) {
      lignes.push(trait());
      lignes.push(centrer('Diagnostic'));
      lignes.push(deuxColonnes('', consultation.diagnostic));
    }

    lignes.push(trait());
    lignes.push(centrer(`${COEUR} Merci de votre visite ${COEUR}`));
    lignes.push('');

    const texte = normalizeText(lignes.join('\n'));
    return this.imprimer(texte, config, {
      poste: 'ORDONNANCE',
      cliniqueId: consultation.passage.cliniqueId,
      libelle: `Ordonnance consultation #${consultation.id}`,
    });
  }

  /** Imprime le reçu de la caisse pharmacie. */
  async imprimerRecuPharmacie(paiementId: number): Promise<ResultatImpression> {
    const paiement = await this.prisma.pharmaciePaiement.findUnique({
      where: { id: paiementId },
      include: {
        dispensation: {
          include: {
            consultation: {
              include: {
                passage: { include: { patient: true, clinique: { select: { nom: true, adresse: true } } } },
              },
            },
            // Ordonnance externe : pas de passage, patient facultatif (client de passage)
            ordonnanceExterne: {
              include: { patient: true, clinique: { select: { nom: true, adresse: true } } },
            },
            pharmacien: { select: { matricule: true, personnel: { select: { nom: true, prenom: true } } } },
            lignes: true,
          },
        },
      },
    });
    if (!paiement) throw new NotFoundException('Paiement introuvable.');

    const passage = paiement.dispensation.consultation?.passage;
    const externe = paiement.dispensation.ordonnanceExterne;
    const cliniqueId = passage?.cliniqueId ?? externe!.cliniqueId;
    const config = await this.getConfigPoste(cliniqueId, 'PHARMACIE');
    const L = config.largeur;
    const trait = (c = '-') => c.repeat(L);
    const centrer = (t: string) =>
      ' '.repeat(Math.max(0, Math.floor((L - t.length) / 2))) + t;
    const deuxColonnes = (gauche: string, droite: string) =>
      gauche + ' '.repeat(Math.max(1, L - gauche.length - droite.length)) + droite;

    const COEUR = '\x03';
    const p = passage?.patient ?? externe?.patient ?? null;
    const clinique = passage?.clinique ?? externe!.clinique;

    const lignes: string[] = [];
    lignes.push(centrer(clinique.nom.toUpperCase()));
    if (clinique.adresse) lignes.push(centrer(clinique.adresse));
    lignes.push(trait());
    lignes.push(centrer('RECU PHARMACIE'));
    lignes.push(CMDS.BOLD_ON + centrer(paiement.numeroRecu) + CMDS.BOLD_OFF);
    const { date, heure } = dateEtHeure(paiement.createdAt);
    lignes.push(deuxColonnes('Date', date));
    lignes.push(deuxColonnes('Heure', heure));
    lignes.push(trait());
    if (p) {
      lignes.push(deuxColonnes('Patient', `${p.nom} ${p.prenom}`.toUpperCase()));
      lignes.push(deuxColonnes('Code', p.code));
    } else {
      lignes.push(deuxColonnes('Client', (externe?.clientNom || 'Client de passage').toUpperCase()));
    }
    if (externe) lignes.push(deuxColonnes('Ord. externe', externe.numero));
    lignes.push(trait());
    for (const l of paiement.dispensation.lignes) {
      // Prix unitaire × quantité = total, sur la même ligne que le médicament
      const detail =
        `${Number(l.prixUnitaire)} F x ${l.quantiteDelivree} = ` +
        `${Number(l.montant)} F`;
      if (l.medicamentNom.length + detail.length + 2 <= L) {
        lignes.push(deuxColonnes(l.medicamentNom, detail));
      } else {
        // Nom trop long : le détail passe à la ligne suivante
        lignes.push(deuxColonnes(l.medicamentNom, ''));
        lignes.push(deuxColonnes(`  ${detail}`, ''));
      }
    }
    lignes.push(trait());
    lignes.push(
      CMDS.BOLD_ON +
        deuxColonnes('TOTAL', `${Number(paiement.montantTotal)} FCFA`) +
        CMDS.BOLD_OFF,
    );
    // Part assurance, crédit ou cas social : le patient voit ce qu'il doit réellement
    if (Number(paiement.montantAssurance) > 0) {
      lignes.push(deuxColonnes(`Assurance (${paiement.tauxAssurance ?? 0} %)`, `-${Number(paiement.montantAssurance)} FCFA`));
    }
    if (paiement.type === 'CAS_SOCIAL') {
      lignes.push(CMDS.BOLD_ON + deuxColonnes('CAS SOCIAL', 'PRIS EN CHARGE') + CMDS.BOLD_OFF);
    } else if (paiement.type === 'CREDIT') {
      lignes.push(
        CMDS.BOLD_ON +
          deuxColonnes(paiement.regleLe ? 'CREDIT REGLE' : 'CREDIT - RESTE DU', `${Number(paiement.montantPatient ?? 0)} FCFA`) +
          CMDS.BOLD_OFF,
      );
    } else if (Number(paiement.montantAssurance) > 0) {
      lignes.push(
        CMDS.BOLD_ON + deuxColonnes('NET PAYE', `${Number(paiement.montantPatient ?? 0)} FCFA`) + CMDS.BOLD_OFF,
      );
    }
    lignes.push(deuxColonnes('Mode', paiement.modePaiement));
    lignes.push(
      deuxColonnes(
        'Caissière',
        `${paiement.dispensation.pharmacien.personnel?.prenom ?? ''} ${paiement.dispensation.pharmacien.personnel?.nom ?? ''}`.trim(),
      ),
    );
    lignes.push(trait());
    lignes.push(centrer(`${COEUR} Merci de votre visite ${COEUR}`));
    lignes.push('');

    const texte = normalizeText(lignes.join('\n'));
    return this.imprimer(texte, config, {
      poste: 'PHARMACIE',
      cliniqueId,
      libelle: `Reçu pharmacie ${paiement.numeroRecu}`,
    });
  }

  /** Contenu d'une étiquette (nom, code, prix) et imprimante de la pharmacie. */
  private async donneesEtiquette(medicamentId: number) {
    const m = await this.prisma.medicament.findUnique({ where: { id: medicamentId } });
    if (!m) throw new NotFoundException('Médicament introuvable.');

    let prix: string;
    if (m.consommable) prix = 'CONSOMMABLE';
    else if (m.prixVente == null || Number(m.prixVente) <= 0) {
      throw new BadRequestException("Renseignez d'abord le prix de vente de ce médicament.");
    } else {
      const montant = Math.round(Number(m.prixVente))
        .toString()
        .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
      prix = m.uniteVente === 'PLAQUE' ? `${montant} F/PLAQUE` : `${montant} FCFA`;
    }

    const { config, poste } = await this.getConfigEtiquettes(m.cliniqueId);
    const nom = normalizeText(
      m.dosage && !m.nom.toUpperCase().includes(m.dosage.toUpperCase()) ? `${m.nom} ${m.dosage}` : m.nom,
    );
    return { medicament: m, etiquette: { nom, code: m.code, prix }, config, poste };
  }

  /** Aperçu à l'écran d'une étiquette (imprimante non nécessaire). */
  async apercuEtiquettesMedicament(medicamentId: number) {
    const { medicament, etiquette, config } = await this.donneesEtiquette(medicamentId);
    return {
      medicamentId: medicament.id,
      nom: medicament.nom,
      typeImprimante: config.type,
      ...this.verifierFormat(config.formatEtiquette, etiquette),
    };
  }

  /** Étiquette d'exemple pour régler le format (écran Paramètres). */
  private static ETIQUETTE_EXEMPLE: EtiquetteMedicament = {
    nom: 'PARACETAMOL 500MG COMPRIME',
    code: '200000123',
    prix: '1 500 FCFA',
  };

  /**
   * Calcule l'aperçu d'un format (erreur 400 lisible s'il est impossible).
   * Sans étiquette : exemple de réglage.
   */
  verifierFormat(f: FormatEtiquette, etiquette = ImpressionService.ETIQUETTE_EXEMPLE) {
    try {
      return apercuEtiquettes(etiquette, f);
    } catch (err) {
      if (err instanceof FormatEtiquetteInvalide) throw new BadRequestException(err.message);
      throw err;
    }
  }

  /** Aperçu d'un format en cours de réglage (pas encore enregistré). */
  apercuFormatEtiquette(format: unknown) {
    return this.verifierFormat(normaliserFormat(format));
  }

  /** Imprime une rangée d'étiquettes d'exemple avec le format enregistré (réglage sur le vrai rouleau). */
  async imprimerEtiquetteTest(cliniqueId: number): Promise<ResultatImpression> {
    const { config, poste } = await this.getConfigEtiquettes(cliniqueId);
    const f = config.formatEtiquette;
    this.verifierFormat(f);
    return this.imprimer(genererEtiquettes(ImpressionService.ETIQUETTE_EXEMPLE, f.parRangee, f), config, {
      poste,
      cliniqueId,
      libelle: "Étiquette de test (réglage du format)",
      brut: true,
    });
  }

  /**
   * Étiquettes code-barres d'un médicament (code + nom + prix) sur l'imprimante des
   * étiquettes (ou de la pharmacie), au format réglé dans Paramètres.
   */
  async imprimerEtiquettesMedicament(medicamentId: number, quantite: number): Promise<ResultatImpression> {
    const n = Math.floor(Number(quantite));
    if (!(n >= 1 && n <= 200)) {
      throw new BadRequestException("Nombre d'étiquettes : entre 1 et 200.");
    }
    const { medicament: m, etiquette, config, poste } = await this.donneesEtiquette(medicamentId);
    this.verifierFormat(config.formatEtiquette, etiquette);
    const contenu = genererEtiquettes(etiquette, n, config.formatEtiquette);
    return this.imprimer(contenu, config, {
      poste,
      cliniqueId: m.cliniqueId,
      libelle: `Étiquettes ${m.code} × ${n}`,
      brut: true,
    });
  }

  /** Imprime le ticket d'un passage (données récupérées en base). */
  async imprimerTicketPassage(passageId: number): Promise<ResultatImpression> {
    const passage = await this.prisma.passage.findUnique({
      where: { id: passageId },
      include: {
        patient: true,
        service: { select: { id: true, code: true, nom: true } },
        clinique: { select: { id: true, code: true, nom: true, adresse: true } },
      },
    });
    if (!passage) throw new NotFoundException('Passage introuvable.');

    // Consultation gratuite (ticket encore valable ≤ 10 jours) : mention sur le ticket
    const ligneGratuite = await this.prisma.passagePrestation.findFirst({
      where: { passageId, gratuit: true },
      select: { id: true },
    });
    const ticket = ligneGratuite
      ? await ticketConsultationValable(
          this.prisma,
          passage.cliniqueId,
          passage.patientId,
          passage.id,
        )
      : null;
    const controle = ligneGratuite
      ? { numeroOrdre: ticket?.numeroOrdre ?? null, valableJusquau: ticket?.valableJusquau ?? null }
      : null;

    const config = await this.getConfigPoste(passage.cliniqueId, 'TICKET');
    const texte = normalizeText(
      this.genererTicketPassage(passage, config.largeur, controle),
    );
    return this.imprimer(texte, config, {
      poste: 'TICKET',
      cliniqueId: passage.cliniqueId,
      libelle: `Ticket de passage #${passageId}`,
    });
  }

  /** Envoie le texte à l'imprimante selon la configuration fournie. */
  async imprimer(
    texte: string,
    config: ConfigImprimante,
    infos?: {
      poste?: string;
      cliniqueId?: number;
      libelle?: string;
      /** Flux binaire (images) : seul l'envoi brut ESC/POS convient. */
      brut?: boolean;
    },
  ): Promise<ResultatImpression> {

    if (config.type === 'AGENT') {
      // Site en ligne (VPS) : le backend ne peut pas atteindre les
      // imprimantes de la clinique. Le ticket est déposé dans la file
      // d'attente ; un « agent » local (PC de la clinique) le récupère
      // et l'imprime. Le partage/nom sont figés au moment de l'ajout
      // pour que l'agent imprime sur la bonne imprimante.
      try {
        await this.prisma.impressionFile.create({
          data: {
            cliniqueId: infos?.cliniqueId ?? 0,
            poste: infos?.poste ?? 'TICKET',
            libelle: infos?.libelle ?? `Impression ${infos?.poste ?? ''}`.trim(),
            contenu: texte,
            partage: config.partage,
            nom: config.nom,
          },
        });
        return {
          ok: true,
          message: "Envoyé à la file d'impression (l'agent local imprimera)",
        };
      } catch (err: any) {
        this.logger.error(`Erreur file d'impression: ${err.message}`);
        return { ok: false, message: `Erreur file d'impression: ${err.message}` };
      }
    }

    if (config.type === 'NONE') {
      return {
        ok: false,
        message: 'Impression désactivée (PRINTER_TYPE=NONE)',
        contenu: texte,
      };
    }

    if (config.type === 'BLUETOOTH' && infos?.brut) {
      return {
        ok: false,
        message: "Les étiquettes ne s'impriment pas en Bluetooth : utilisez une imprimante Windows, réseau ou l'agent.",
      };
    }

    if (config.type === 'BLUETOOTH') {
      // Retourne le contenu : le frontend l'envoie via Web Bluetooth
      return {
        ok: true,
        message: 'Ticket prêt pour Bluetooth',
        contenu: texte,
        bluetooth: true,
      };
    }

    try {
      if (config.type === 'NETWORK') {
        // Réseau : flux TCP brut (port 9100)
        await this.sendRawToNetwork(
          config,
          // Étiquettes : le flux contient déjà ses coupes (pas de chute blanche en plus)
          Buffer.from(infos?.brut ? texte : texte + '\r\n\r\n\r\n' + CMDS.CUT_PARTIAL, 'latin1'),
        );
        return {
          ok: true,
          message: `Ticket envoyé à l'imprimante réseau ${config.ip}:${config.port}`,
        };
      }

      if (config.type === 'WINDOWS') {
        await this.sendTextToWindowsPrinter(config, texte, infos?.brut);
        return {
          ok: true,
          message: `Ticket envoyé à "${config.nom}"`,
        };
      }

      return { ok: false, message: "Type d'imprimante inconnu" };
    } catch (err: any) {
      this.logger.error(`Erreur impression: ${err.message}`);
      return { ok: false, message: `Erreur impression: ${err.message}` };
    }
  }

  // ─── File d'attente (agent local, site en ligne) ────────────────

  /** Prochains tickets en attente pour un poste (consommés par l'agent). */
  async getFileAttente(poste: string, cliniqueId?: number) {
    // Repêchage : si un agent précédent a planté après avoir pris des
    // tickets (EN_COURS depuis plus de 5 minutes), on les remet en attente.
    await this.prisma.impressionFile.updateMany({
      where: {
        poste,
        statut: 'EN_COURS',
        createdAt: { lt: new Date(Date.now() - 5 * 60 * 1000) },
        ...(cliniqueId ? { cliniqueId } : {}),
      },
      data: { statut: 'EN_ATTENTE' },
    });

    const jobs = await this.prisma.impressionFile.findMany({
      where: {
        statut: 'EN_ATTENTE',
        poste,
        ...(cliniqueId ? { cliniqueId } : {}),
      },
      orderBy: { createdAt: 'asc' },
      take: 50,
    });

    // Verrouillage : on marque immédiatement les tickets comme « pris »
    // pour qu'un autre agent (ou le même après un redémarrage) ne les
    // imprime pas une seconde fois.
    if (jobs.length > 0) {
      await this.prisma.impressionFile.updateMany({
        where: { id: { in: jobs.map((j) => j.id) }, statut: 'EN_ATTENTE' },
        data: { statut: 'EN_COURS' },
      });
    }

    return jobs.map((j) => ({
      id: j.id,
      poste: j.poste,
      libelle: j.libelle,
      contenu: j.contenu,
      partage: j.partage,
      nom: j.nom,
      createdAt: j.createdAt,
    }));
  }

  /** L'agent local confirme le résultat d'une impression. */
  async updateStatutFile(id: number, statut: 'IMPRIMEE' | 'ECHEC', erreur?: string) {
    return this.prisma.impressionFile.update({
      where: { id },
      data: {
        statut,
        erreur: statut === 'ECHEC' ? erreur ?? 'Échec impression' : null,
        printedAt: statut === 'IMPRIMEE' ? new Date() : undefined,
      },
    });
  }

  // ─── Agents d'impression (postes gérés par chaque PC) ────────────

  private static readonly POSTES_AGENT = ['TICKET', 'RECU', 'PHARMACIE', 'ETIQUETTE', 'ORDONNANCE', 'IMAGERIE'];

  private normaliserPostes(postes: unknown): string[] {
    if (!Array.isArray(postes)) return [];
    return ImpressionService.POSTES_AGENT.filter((p) => postes.includes(p));
  }

  /**
   * Signal de vie d'un agent : à son premier contact, l'agent est
   * enregistré avec les postes de son config.json ; ensuite c'est la
   * liste en base (modifiable dans le Paramétrage) qui fait foi.
   */
  async signalAgent(nom: string, postesLocaux: unknown) {
    const nomPc = String(nom ?? '').trim().slice(0, 200);
    if (!nomPc) return { postes: this.normaliserPostes(postesLocaux) };
    const existant = await this.prisma.agentImpression.findUnique({ where: { nom: nomPc } });
    const agent = existant
      ? await this.prisma.agentImpression.update({
          where: { id: existant.id },
          data: { dernierContact: new Date() },
        })
      : await this.prisma.agentImpression.create({
          data: { nom: nomPc, postes: this.normaliserPostes(postesLocaux).join(',') },
        });
    return { postes: agent.postes ? agent.postes.split(',') : [] };
  }

  async listAgents() {
    const agents = await this.prisma.agentImpression.findMany({ orderBy: { nom: 'asc' } });
    return agents.map((a) => ({
      id: a.id,
      nom: a.nom,
      postes: a.postes ? a.postes.split(',') : [],
      dernierContact: a.dernierContact,
    }));
  }

  async updateAgentPostes(id: number, postes: unknown) {
    const agent = await this.prisma.agentImpression.findUnique({ where: { id } });
    if (!agent) throw new NotFoundException('Agent introuvable');
    return this.prisma.agentImpression.update({
      where: { id },
      data: { postes: this.normaliserPostes(postes).join(',') },
    });
  }

  async deleteAgent(id: number) {
    const agent = await this.prisma.agentImpression.findUnique({ where: { id } });
    if (!agent) throw new NotFoundException('Agent introuvable');
    await this.prisma.agentImpression.delete({ where: { id } });
    return { ok: true };
  }

  // ─── Envoi réseau TCP brut ───────────────────────────────────────

  private sendRawToNetwork(
    config: ConfigImprimante,
    data: string | Buffer,
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      const client = new net.Socket();
      const timeout = setTimeout(() => {
        client.destroy();
        reject(new Error('Timeout connexion imprimante'));
      }, 5000);

      client.connect(config.port, config.ip, () => {
        clearTimeout(timeout);
        client.write(data, (err) => {
          if (err) {
            client.destroy();
            reject(err);
            return;
          }
          setTimeout(() => {
            client.destroy();
            resolve();
          }, 1000);
        });
      });

      client.on('error', (err) => {
        clearTimeout(timeout);
        reject(err);
      });
    });
  }

  // ─── Envoi vers imprimante Windows (3 méthodes de repli) ─────────

  private async sendTextToWindowsPrinter(
    config: ConfigImprimante,
    texte: string,
    brut = false,
  ): Promise<void> {
    const tmpFile = path.join(os.tmpdir(), `ticket_${Date.now()}.txt`);
    const errors: string[] = [];

    // Flux binaire (étiquettes) : les méthodes 2 et 3 imprimeraient des caractères illisibles
    if (brut && !config.partage) {
      throw new Error(
        `Aucun partage Windows configuré pour "${config.nom}" (Paramètres → Imprimantes, poste Pharmacie).`,
      );
    }

    try {
      // Méthode 1 : partage Windows (copy /b) — envoi brut + coupe ESC/POS
      if (config.partage) {
        try {
          const cutCmd = '\x1d\x56\x01'; // GS V 1 = coupe partielle
          fs.writeFileSync(tmpFile, texte + cutCmd, 'latin1');
          const sharePath = `\\\\localhost\\${config.partage}`;
          await execAsync(`cmd /c "copy /b \"${tmpFile}\" \"${sharePath}\""`, {
            timeout: 15000,
          });
          return;
        } catch (err: any) {
          errors.push(`copy /b: ${err.message}`);
          this.logger.warn(`copy /b échoué: ${err.message}`);
          if (brut) throw new Error(errors.join(' | '));
        }
      }

      // Méthode 2 : Out-Printer PowerShell
      try {
        fs.writeFileSync(tmpFile, texte, 'latin1');
        const psScript = `Get-Content -Path '${tmpFile.replace(/'/g, "''")}' -Encoding Default | Out-Printer -Name '${config.nom.replace(/'/g, "''")}'`;
        await execAsync(`powershell -NoProfile -Command "${psScript}"`, {
          timeout: 15000,
        });
        return;
      } catch (err: any) {
        errors.push(`Out-Printer: ${err.message}`);
        this.logger.warn(`Out-Printer échoué: ${err.message}`);
      }

      // Méthode 3 : commande print
      try {
        fs.writeFileSync(tmpFile, texte, 'latin1');
        await execAsync(`print /d:"${config.nom}" "${tmpFile}"`, {
          timeout: 15000,
        });
        return;
      } catch (err: any) {
        errors.push(`print /d: ${err.message}`);
      }

      throw new Error(errors.join(' | '));
    } finally {
      try {
        fs.unlinkSync(tmpFile);
      } catch {}
    }
  }
}
