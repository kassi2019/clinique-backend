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
var ImpressionService_1;
Object.defineProperty(exports, "__esModule", { value: true });
exports.ImpressionService = void 0;
exports.normalizeText = normalizeText;
const common_1 = require("@nestjs/common");
const child_process_1 = require("child_process");
const fs = require("fs");
const net = require("net");
const os = require("os");
const path = require("path");
const util_1 = require("util");
const prisma_service_1 = require("../prisma/prisma.service");
const ticket_consultation_1 = require("../common/ticket-consultation");
const etiquettes_1 = require("./etiquettes");
const execAsync = (0, util_1.promisify)(child_process_1.exec);
const ESC = '\x1b';
const GS = '\x1d';
const CMDS = {
    INIT: ESC + '@',
    CP1252: ESC + 't' + '\x10',
    ALIGN_CENTER: ESC + 'a' + '\x01',
    ALIGN_LEFT: ESC + 'a' + '\x00',
    BOLD_ON: ESC + 'E' + '\x01',
    BOLD_OFF: ESC + 'E' + '\x00',
    DOUBLE_ON: GS + '!' + '\x11',
    DOUBLE_OFF: GS + '!' + '\x00',
    FEED_LINE: ESC + 'd' + '\x01',
    CUT_PARTIAL: GS + 'V' + '\x01',
    CUT_FULL: GS + 'V' + '\x00',
};
function dateEtHeure(d) {
    const p = (n) => String(n).padStart(2, '0');
    return {
        date: `${p(d.getDate())}/${p(d.getMonth() + 1)}/${d.getFullYear()}`,
        heure: `${p(d.getHours())}:${p(d.getMinutes())}`,
    };
}
function normalizeText(texte) {
    const MAP = {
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
let ImpressionService = ImpressionService_1 = class ImpressionService {
    constructor(prisma) {
        this.prisma = prisma;
        this.logger = new common_1.Logger(ImpressionService_1.name);
    }
    getConfigEnv() {
        return {
            type: process.env.PRINTER_TYPE || 'WINDOWS',
            ip: process.env.PRINTER_IP || '192.168.1.100',
            port: parseInt(process.env.PRINTER_PORT || '9100', 10),
            nom: process.env.PRINTER_NAME || 'POS-80C',
            partage: process.env.PRINTER_SHARE || 'RECU',
            largeur: parseInt(process.env.PRINTER_CHAR_WIDTH || '42', 10),
            autoPrint: process.env.PRINTER_AUTO_PRINT !== 'false',
            bluetooth: process.env.PRINTER_BLUETOOTH_DEVICE || '',
            formatEtiquette: (0, etiquettes_1.normaliserFormat)(null),
        };
    }
    async getConfigPoste(cliniqueId, poste) {
        const defaut = this.getConfigEnv();
        const row = await this.prisma.imprimante.findUnique({
            where: { cliniqueId_poste: { cliniqueId, poste } },
        });
        if (!row) {
            return poste === 'ETIQUETTE' ? { ...defaut, type: 'MEME_PHARMACIE' } : defaut;
        }
        return {
            type: row.type || defaut.type,
            ip: row.ip || defaut.ip,
            port: row.port || defaut.port,
            nom: row.nom || defaut.nom,
            partage: row.partage || defaut.partage,
            largeur: row.largeur || defaut.largeur,
            autoPrint: row.autoPrint,
            bluetooth: defaut.bluetooth,
            formatEtiquette: (0, etiquettes_1.normaliserFormat)(row.formatEtiquette),
        };
    }
    async getConfigs(cliniqueId) {
        const lignes = await this.prisma.imprimante.findMany({
            where: { cliniqueId },
        });
        return ImpressionService_1.POSTES.map((poste) => {
            const row = lignes.find((l) => l.poste === poste);
            return {
                poste,
                libelle: ImpressionService_1.LIBELLES_POSTES[poste],
                config: {
                    type: row?.type ?? (poste === 'ETIQUETTE' ? 'MEME_PHARMACIE' : 'WINDOWS'),
                    nom: row?.nom ?? '',
                    partage: row?.partage ?? '',
                    ip: row?.ip ?? '',
                    port: row?.port ?? 9100,
                    largeur: row?.largeur ?? 42,
                    autoPrint: row?.autoPrint ?? true,
                    formatEtiquette: (0, etiquettes_1.normaliserFormat)(row?.formatEtiquette),
                },
            };
        });
    }
    async updateConfig(cliniqueId, poste, updates) {
        let formatEtiquette;
        if (updates.formatEtiquette != null) {
            const f = (0, etiquettes_1.normaliserFormat)(updates.formatEtiquette);
            this.verifierFormat(f);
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
                libelle: ImpressionService_1.LIBELLES_POSTES[poste] ?? poste,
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
    async listWindowsPrinters() {
        try {
            const { stdout } = await execAsync(`powershell -NoProfile -Command "Get-Printer | Select-Object -ExpandProperty Name"`, { timeout: 8000 });
            return stdout
                .split('\n')
                .map((l) => l.trim())
                .filter((l) => l.length > 0);
        }
        catch (err) {
            this.logger.warn(`Impossible de lister les imprimantes: ${err.message}`);
            return [];
        }
    }
    async getConfigEtiquettes(cliniqueId) {
        const propre = await this.getConfigPoste(cliniqueId, 'ETIQUETTE');
        if (propre.type !== 'MEME_PHARMACIE')
            return { config: propre, poste: 'ETIQUETTE' };
        const pharmacie = await this.getConfigPoste(cliniqueId, 'PHARMACIE');
        return { config: { ...pharmacie, formatEtiquette: propre.formatEtiquette }, poste: 'PHARMACIE' };
    }
    async testPrinter(cliniqueId, poste) {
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
                await this.sendRawToNetwork(config, CMDS.INIT + CMDS.FEED_LINE + CMDS.FEED_LINE);
                return {
                    ok: true,
                    message: `Imprimante réseau OK — ${config.ip}:${config.port}`,
                };
            }
            catch (err) {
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
    async testWindowsPrinter(config) {
        const results = [];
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
        if (config.partage) {
            try {
                const cutCmd = '\x1d\x56\x01';
                fs.writeFileSync(tmpFile, testText + cutCmd, 'latin1');
                const sharePath = `\\\\localhost\\${config.partage}`;
                await execAsync(`cmd /c "copy /b \"${tmpFile}\" \"${sharePath}\""`, {
                    timeout: 10000,
                });
                results.push(`✅ Méthode 1 (copy /b \\\\localhost\\${config.partage}) OK`);
                try {
                    fs.unlinkSync(tmpFile);
                }
                catch { }
                return {
                    ok: true,
                    message: `Imprimante OK via partage \\\\localhost\\${config.partage}`,
                    debug: results.join(' | '),
                };
            }
            catch (err) {
                results.push(`❌ copy /b: ${err.message}`);
            }
        }
        try {
            fs.writeFileSync(tmpFile, testText, 'latin1');
            const psScript = `Get-Content -Path '${tmpFile.replace(/'/g, "''")}' -Encoding Default | Out-Printer -Name '${config.nom.replace(/'/g, "''")}'`;
            await execAsync(`powershell -NoProfile -Command "${psScript}"`, {
                timeout: 10000,
            });
            results.push('✅ Méthode 2 (Out-Printer) OK');
            try {
                fs.unlinkSync(tmpFile);
            }
            catch { }
            return {
                ok: true,
                message: `Imprimante OK via Out-Printer "${config.nom}"`,
                debug: results.join(' | '),
            };
        }
        catch (err) {
            results.push(`❌ Out-Printer: ${err.message}`);
        }
        try {
            fs.writeFileSync(tmpFile, testText, 'latin1');
            await execAsync(`print /d:"${config.nom}" "${tmpFile}"`, {
                timeout: 10000,
            });
            results.push('✅ Méthode 3 (print /d) OK');
            try {
                fs.unlinkSync(tmpFile);
            }
            catch { }
            return {
                ok: true,
                message: `Imprimante OK via print /d "${config.nom}"`,
                debug: results.join(' | '),
            };
        }
        catch (err) {
            results.push(`❌ print /d: ${err.message}`);
        }
        const printers = await this.listWindowsPrinters();
        results.push(`Imprimantes disponibles: ${printers.join(', ') || 'aucune'}`);
        return {
            ok: false,
            message: `Aucune méthode n'a fonctionné pour "${config.nom}". ` +
                `Vérifiez que l'imprimante est allumée et partagée (nom de partage: "${config.partage}"). ` +
                `Imprimantes trouvées: ${printers.slice(0, 5).join(', ') || 'aucune'}`,
            debug: results.join(' | '),
        };
    }
    genererTicketPassage(passage, largeur, controle) {
        const L = largeur;
        const trait = (c = '=') => c.repeat(L);
        const centrer = (t) => ' '.repeat(Math.max(0, Math.floor((L - t.length) / 2))) + t;
        const d = passage.createdAt;
        const dateHeure = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
        const COEUR = '\x03';
        const PUCE = '\x07';
        const lignes = [];
        lignes.push(centrer(passage.clinique.nom.toUpperCase()));
        if (passage.clinique.adresse) {
            lignes.push(centrer(passage.clinique.adresse));
        }
        lignes.push(trait('-'));
        lignes.push(centrer('TICKET DE PASSAGE'));
        const ordre = passage.numeroOrdre;
        const espaces = Math.max(0, Math.round((L - ordre.length * 2) / 4));
        lignes.push(CMDS.DOUBLE_ON +
            CMDS.BOLD_ON +
            ' '.repeat(espaces) +
            ordre +
            CMDS.BOLD_OFF +
            CMDS.DOUBLE_OFF);
        lignes.push(centrer(`${PUCE} ${passage.patient.nom} ${passage.patient.prenom}`.toUpperCase()));
        const infos = [];
        if (passage.patient.age)
            infos.push(`${passage.patient.age} ans`);
        if (passage.patient.sexe) {
            infos.push(passage.patient.sexe === 'M' ? 'Masculin' : 'Feminin');
        }
        if (infos.length)
            lignes.push(centrer(infos.join(' | ')));
        lignes.push(centrer(passage.service?.nom ?? '-'));
        if (controle) {
            lignes.push(trait('*'));
            lignes.push(CMDS.BOLD_ON + centrer('CONTROLE - CONSULTATION 0 FCFA') + CMDS.BOLD_OFF);
            if (controle.valableJusquau) {
                const v = controle.valableJusquau;
                lignes.push(centrer(`Ticket valable jusqu'au ${String(v.getDate()).padStart(2, '0')}/${String(v.getMonth() + 1).padStart(2, '0')}/${v.getFullYear()}`));
            }
            if (controle.numeroOrdre)
                lignes.push(centrer(`(paye au passage ${controle.numeroOrdre})`));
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
    async imprimerRecuPaiement(paiementId) {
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
        if (!paiement)
            throw new common_1.NotFoundException('Paiement introuvable.');
        const config = await this.getConfigPoste(paiement.cliniqueId, 'RECU');
        const L = config.largeur;
        const trait = (c = '-') => c.repeat(L);
        const centrer = (t) => ' '.repeat(Math.max(0, Math.floor((L - t.length) / 2))) + t;
        const deuxColonnes = (gauche, droite) => gauche + ' '.repeat(Math.max(1, L - gauche.length - droite.length)) + droite;
        const COEUR = '\x03';
        const { date, heure } = dateEtHeure(paiement.createdAt);
        const lignes = [];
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
        lignes.push(deuxColonnes('Patient', `${paiement.passage.patient.nom} ${paiement.passage.patient.prenom}`.toUpperCase()));
        lignes.push(deuxColonnes('Code', paiement.passage.patient.code));
        lignes.push(deuxColonnes('N ordre', paiement.passage.numeroOrdre));
        lignes.push(trait());
        for (const l of paiement.lignes) {
            lignes.push(deuxColonnes(l.libelle, `${Number(l.montant)} F`));
        }
        lignes.push(trait());
        lignes.push(CMDS.BOLD_ON +
            deuxColonnes('TOTAL', `${Number(paiement.montantTotal)} FCFA`) +
            CMDS.BOLD_OFF);
        if (paiement.partAssurance != null) {
            lignes.push(deuxColonnes('Part assurance', `${Number(paiement.partAssurance)} FCFA`));
            lignes.push(deuxColonnes('Part patient', `${Number(paiement.partPatient ?? 0)} FCFA`));
            lignes.push(deuxColonnes('Taux applique', `${paiement.tauxApplique ?? paiement.tauxParametre ?? 0} %`));
        }
        lignes.push(deuxColonnes('Mode', paiement.modePaiement));
        lignes.push(deuxColonnes('Caissier', `${paiement.caissier.personnel?.prenom ?? ''} ${paiement.caissier.personnel?.nom ?? ''}`.trim() ||
            paiement.caissier.matricule));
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
    async imprimerOrdonnance(consultationId, ordonnanceId) {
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
        if (!consultation)
            throw new common_1.NotFoundException('Consultation introuvable.');
        const config = await this.getConfigPoste(consultation.passage.cliniqueId, 'ORDONNANCE');
        const L = config.largeur;
        const trait = (c = '-') => c.repeat(L);
        const centrer = (t) => ' '.repeat(Math.max(0, Math.floor((L - t.length) / 2))) + t;
        const deuxColonnes = (gauche, droite) => gauche + ' '.repeat(Math.max(1, L - gauche.length - droite.length)) + droite;
        const COEUR = '\x03';
        const d = consultation.createdAt;
        const dateHeure = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`;
        const p = consultation.passage.patient;
        const lignes = [];
        lignes.push(centrer(consultation.passage.clinique.nom.toUpperCase()));
        if (consultation.passage.clinique.adresse) {
            lignes.push(centrer(consultation.passage.clinique.adresse));
        }
        lignes.push(trait());
        lignes.push(centrer('ORDONNANCE'));
        if (ordonnanceId && consultation.ordonnances[0])
            lignes.push(centrer(`N° ${consultation.ordonnances[0].numero}`));
        lignes.push(trait());
        lignes.push(deuxColonnes('Patient', `${p.nom} ${p.prenom}`.toUpperCase()));
        lignes.push(deuxColonnes('Code', p.code));
        if (p.age)
            lignes.push(deuxColonnes('Age', `${p.age} ans`));
        if (p.sexe) {
            lignes.push(deuxColonnes('Sexe', p.sexe === 'M' ? 'Masculin' : 'Feminin'));
        }
        if (consultation.passage.poids != null) {
            lignes.push(deuxColonnes('Poids', `${Number(consultation.passage.poids)} kg`));
        }
        lignes.push(deuxColonnes('Medecin', `Dr ${consultation.medecin.personnel?.nom ?? ''} ${consultation.medecin.personnel?.prenom ?? ''}`.trim()));
        lignes.push(deuxColonnes('Date', dateHeure));
        lignes.push(trait());
        if (consultation.medicaments.length === 0) {
            lignes.push(centrer('Aucun medicament prescrit.'));
        }
        else {
            let i = 1;
            for (const m of consultation.medicaments) {
                const nomComplet = `${m.medicamentNom}${m.forme ? ' (' + m.forme + ')' : ''}`;
                lignes.push(`${i}. ${nomComplet}`);
                if (m.posologie)
                    lignes.push(`   Posologie : ${m.posologie}`);
                if (m.quantite)
                    lignes.push(`   Quantite  : ${m.quantite}`);
                if (m.duree)
                    lignes.push(`   Duree     : ${m.duree}`);
                if (m.prixUnitaire != null) {
                    lignes.push(`   Prix      : ${String(Math.round(Number(m.prixUnitaire))).replace(/\B(?=(\d{3})+(?!\d))/g, ' ')} F`);
                }
                i++;
            }
        }
        const examens = consultation.passage.prestations.filter((x) => x.source !== 'ACCUEIL' || x.statut === 'PAYEE');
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
    async imprimerRecuPharmacie(paiementId) {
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
                        ordonnanceExterne: {
                            include: { patient: true, clinique: { select: { nom: true, adresse: true } } },
                        },
                        pharmacien: { select: { matricule: true, personnel: { select: { nom: true, prenom: true } } } },
                        lignes: true,
                    },
                },
            },
        });
        if (!paiement)
            throw new common_1.NotFoundException('Paiement introuvable.');
        const passage = paiement.dispensation.consultation?.passage;
        const externe = paiement.dispensation.ordonnanceExterne;
        const cliniqueId = passage?.cliniqueId ?? externe.cliniqueId;
        const config = await this.getConfigPoste(cliniqueId, 'PHARMACIE');
        const L = config.largeur;
        const trait = (c = '-') => c.repeat(L);
        const centrer = (t) => ' '.repeat(Math.max(0, Math.floor((L - t.length) / 2))) + t;
        const deuxColonnes = (gauche, droite) => gauche + ' '.repeat(Math.max(1, L - gauche.length - droite.length)) + droite;
        const COEUR = '\x03';
        const p = passage?.patient ?? externe?.patient ?? null;
        const clinique = passage?.clinique ?? externe.clinique;
        const lignes = [];
        lignes.push(centrer(clinique.nom.toUpperCase()));
        if (clinique.adresse)
            lignes.push(centrer(clinique.adresse));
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
        }
        else {
            lignes.push(deuxColonnes('Client', (externe?.clientNom || 'Client de passage').toUpperCase()));
        }
        if (externe)
            lignes.push(deuxColonnes('Ord. externe', externe.numero));
        lignes.push(trait());
        for (const l of paiement.dispensation.lignes) {
            const detail = `${Number(l.prixUnitaire)} F x ${l.quantiteDelivree} = ` +
                `${Number(l.montant)} F`;
            if (l.medicamentNom.length + detail.length + 2 <= L) {
                lignes.push(deuxColonnes(l.medicamentNom, detail));
            }
            else {
                lignes.push(deuxColonnes(l.medicamentNom, ''));
                lignes.push(deuxColonnes(`  ${detail}`, ''));
            }
        }
        lignes.push(trait());
        lignes.push(CMDS.BOLD_ON +
            deuxColonnes('TOTAL', `${Number(paiement.montantTotal)} FCFA`) +
            CMDS.BOLD_OFF);
        if (Number(paiement.montantAssurance) > 0) {
            lignes.push(deuxColonnes(`Assurance (${paiement.tauxAssurance ?? 0} %)`, `-${Number(paiement.montantAssurance)} FCFA`));
        }
        if (paiement.type === 'CAS_SOCIAL') {
            lignes.push(CMDS.BOLD_ON + deuxColonnes('CAS SOCIAL', 'PRIS EN CHARGE') + CMDS.BOLD_OFF);
        }
        else if (paiement.type === 'CREDIT') {
            lignes.push(CMDS.BOLD_ON +
                deuxColonnes(paiement.regleLe ? 'CREDIT REGLE' : 'CREDIT - RESTE DU', `${Number(paiement.montantPatient ?? 0)} FCFA`) +
                CMDS.BOLD_OFF);
        }
        else if (Number(paiement.montantAssurance) > 0) {
            lignes.push(CMDS.BOLD_ON + deuxColonnes('NET PAYE', `${Number(paiement.montantPatient ?? 0)} FCFA`) + CMDS.BOLD_OFF);
        }
        lignes.push(deuxColonnes('Mode', paiement.modePaiement));
        lignes.push(deuxColonnes('Caissière', `${paiement.dispensation.pharmacien.personnel?.prenom ?? ''} ${paiement.dispensation.pharmacien.personnel?.nom ?? ''}`.trim()));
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
    async donneesEtiquette(medicamentId) {
        const m = await this.prisma.medicament.findUnique({ where: { id: medicamentId } });
        if (!m)
            throw new common_1.NotFoundException('Médicament introuvable.');
        let prix;
        if (m.consommable)
            prix = 'CONSOMMABLE';
        else if (m.prixVente == null || Number(m.prixVente) <= 0) {
            throw new common_1.BadRequestException("Renseignez d'abord le prix de vente de ce médicament.");
        }
        else {
            const montant = Math.round(Number(m.prixVente))
                .toString()
                .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
            prix = m.uniteVente === 'PLAQUE' ? `${montant} F/PLAQUE` : `${montant} FCFA`;
        }
        const { config, poste } = await this.getConfigEtiquettes(m.cliniqueId);
        const nom = normalizeText(m.dosage && !m.nom.toUpperCase().includes(m.dosage.toUpperCase()) ? `${m.nom} ${m.dosage}` : m.nom);
        return { medicament: m, etiquette: { nom, code: m.code, prix }, config, poste };
    }
    async apercuEtiquettesMedicament(medicamentId) {
        const { medicament, etiquette, config } = await this.donneesEtiquette(medicamentId);
        return {
            medicamentId: medicament.id,
            nom: medicament.nom,
            typeImprimante: config.type,
            ...this.verifierFormat(config.formatEtiquette, etiquette),
        };
    }
    verifierFormat(f, etiquette = ImpressionService_1.ETIQUETTE_EXEMPLE) {
        try {
            return (0, etiquettes_1.apercuEtiquettes)(etiquette, f);
        }
        catch (err) {
            if (err instanceof etiquettes_1.FormatEtiquetteInvalide)
                throw new common_1.BadRequestException(err.message);
            throw err;
        }
    }
    apercuFormatEtiquette(format) {
        return this.verifierFormat((0, etiquettes_1.normaliserFormat)(format));
    }
    async imprimerEtiquetteTest(cliniqueId) {
        const { config, poste } = await this.getConfigEtiquettes(cliniqueId);
        const f = config.formatEtiquette;
        this.verifierFormat(f);
        return this.imprimer((0, etiquettes_1.genererEtiquettes)(ImpressionService_1.ETIQUETTE_EXEMPLE, f.parRangee, f), config, {
            poste,
            cliniqueId,
            libelle: "Étiquette de test (réglage du format)",
            brut: true,
        });
    }
    async imprimerEtiquettesMedicament(medicamentId, quantite) {
        const n = Math.floor(Number(quantite));
        if (!(n >= 1 && n <= 200)) {
            throw new common_1.BadRequestException("Nombre d'étiquettes : entre 1 et 200.");
        }
        const { medicament: m, etiquette, config, poste } = await this.donneesEtiquette(medicamentId);
        this.verifierFormat(config.formatEtiquette, etiquette);
        const contenu = (0, etiquettes_1.genererEtiquettes)(etiquette, n, config.formatEtiquette);
        return this.imprimer(contenu, config, {
            poste,
            cliniqueId: m.cliniqueId,
            libelle: `Étiquettes ${m.code} × ${n}`,
            brut: true,
        });
    }
    async imprimerTicketPassage(passageId) {
        const passage = await this.prisma.passage.findUnique({
            where: { id: passageId },
            include: {
                patient: true,
                service: { select: { id: true, code: true, nom: true } },
                clinique: { select: { id: true, code: true, nom: true, adresse: true } },
            },
        });
        if (!passage)
            throw new common_1.NotFoundException('Passage introuvable.');
        const ligneGratuite = await this.prisma.passagePrestation.findFirst({
            where: { passageId, gratuit: true },
            select: { id: true },
        });
        const ticket = ligneGratuite
            ? await (0, ticket_consultation_1.ticketConsultationValable)(this.prisma, passage.cliniqueId, passage.patientId, passage.id)
            : null;
        const controle = ligneGratuite
            ? { numeroOrdre: ticket?.numeroOrdre ?? null, valableJusquau: ticket?.valableJusquau ?? null }
            : null;
        const config = await this.getConfigPoste(passage.cliniqueId, 'TICKET');
        const texte = normalizeText(this.genererTicketPassage(passage, config.largeur, controle));
        return this.imprimer(texte, config, {
            poste: 'TICKET',
            cliniqueId: passage.cliniqueId,
            libelle: `Ticket de passage #${passageId}`,
        });
    }
    async imprimer(texte, config, infos) {
        if (config.type === 'AGENT') {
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
            }
            catch (err) {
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
            return {
                ok: true,
                message: 'Ticket prêt pour Bluetooth',
                contenu: texte,
                bluetooth: true,
            };
        }
        try {
            if (config.type === 'NETWORK') {
                await this.sendRawToNetwork(config, Buffer.from(infos?.brut ? texte : texte + '\r\n\r\n\r\n' + CMDS.CUT_PARTIAL, 'latin1'));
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
        }
        catch (err) {
            this.logger.error(`Erreur impression: ${err.message}`);
            return { ok: false, message: `Erreur impression: ${err.message}` };
        }
    }
    async getFileAttente(poste, cliniqueId) {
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
    async updateStatutFile(id, statut, erreur) {
        return this.prisma.impressionFile.update({
            where: { id },
            data: {
                statut,
                erreur: statut === 'ECHEC' ? erreur ?? 'Échec impression' : null,
                printedAt: statut === 'IMPRIMEE' ? new Date() : undefined,
            },
        });
    }
    normaliserPostes(postes) {
        if (!Array.isArray(postes))
            return [];
        return ImpressionService_1.POSTES_AGENT.filter((p) => postes.includes(p));
    }
    async signalAgent(nom, postesLocaux) {
        const nomPc = String(nom ?? '').trim().slice(0, 200);
        if (!nomPc)
            return { postes: this.normaliserPostes(postesLocaux) };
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
    async updateAgentPostes(id, postes) {
        const agent = await this.prisma.agentImpression.findUnique({ where: { id } });
        if (!agent)
            throw new common_1.NotFoundException('Agent introuvable');
        return this.prisma.agentImpression.update({
            where: { id },
            data: { postes: this.normaliserPostes(postes).join(',') },
        });
    }
    async deleteAgent(id) {
        const agent = await this.prisma.agentImpression.findUnique({ where: { id } });
        if (!agent)
            throw new common_1.NotFoundException('Agent introuvable');
        await this.prisma.agentImpression.delete({ where: { id } });
        return { ok: true };
    }
    sendRawToNetwork(config, data) {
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
    async sendTextToWindowsPrinter(config, texte, brut = false) {
        const tmpFile = path.join(os.tmpdir(), `ticket_${Date.now()}.txt`);
        const errors = [];
        if (brut && !config.partage) {
            throw new Error(`Aucun partage Windows configuré pour "${config.nom}" (Paramètres → Imprimantes, poste Pharmacie).`);
        }
        try {
            if (config.partage) {
                try {
                    const cutCmd = '\x1d\x56\x01';
                    fs.writeFileSync(tmpFile, texte + cutCmd, 'latin1');
                    const sharePath = `\\\\localhost\\${config.partage}`;
                    await execAsync(`cmd /c "copy /b \"${tmpFile}\" \"${sharePath}\""`, {
                        timeout: 15000,
                    });
                    return;
                }
                catch (err) {
                    errors.push(`copy /b: ${err.message}`);
                    this.logger.warn(`copy /b échoué: ${err.message}`);
                    if (brut)
                        throw new Error(errors.join(' | '));
                }
            }
            try {
                fs.writeFileSync(tmpFile, texte, 'latin1');
                const psScript = `Get-Content -Path '${tmpFile.replace(/'/g, "''")}' -Encoding Default | Out-Printer -Name '${config.nom.replace(/'/g, "''")}'`;
                await execAsync(`powershell -NoProfile -Command "${psScript}"`, {
                    timeout: 15000,
                });
                return;
            }
            catch (err) {
                errors.push(`Out-Printer: ${err.message}`);
                this.logger.warn(`Out-Printer échoué: ${err.message}`);
            }
            try {
                fs.writeFileSync(tmpFile, texte, 'latin1');
                await execAsync(`print /d:"${config.nom}" "${tmpFile}"`, {
                    timeout: 15000,
                });
                return;
            }
            catch (err) {
                errors.push(`print /d: ${err.message}`);
            }
            throw new Error(errors.join(' | '));
        }
        finally {
            try {
                fs.unlinkSync(tmpFile);
            }
            catch { }
        }
    }
};
exports.ImpressionService = ImpressionService;
ImpressionService.POSTES = ['TICKET', 'RECU', 'PHARMACIE', 'ETIQUETTE', 'ORDONNANCE', 'IMAGERIE'];
ImpressionService.LIBELLES_POSTES = {
    TICKET: 'Imprimante de tickets (accueil)',
    RECU: 'Imprimante des reçus (caisse)',
    PHARMACIE: 'Imprimante des reçus (pharmacie)',
    ETIQUETTE: 'Imprimante des étiquettes code-barres (médicaments)',
    ORDONNANCE: 'Imprimante des ordonnances (consultation)',
    IMAGERIE: 'Imprimante du service imagerie',
};
ImpressionService.ETIQUETTE_EXEMPLE = {
    nom: 'PARACETAMOL 500MG COMPRIME',
    code: 'MED000123',
    prix: '1 500 FCFA',
};
ImpressionService.POSTES_AGENT = ['TICKET', 'RECU', 'PHARMACIE', 'ETIQUETTE', 'ORDONNANCE', 'IMAGERIE'];
exports.ImpressionService = ImpressionService = ImpressionService_1 = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService])
], ImpressionService);
//# sourceMappingURL=impression.service.js.map