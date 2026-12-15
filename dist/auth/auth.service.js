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
Object.defineProperty(exports, "__esModule", { value: true });
exports.AuthService = void 0;
const common_1 = require("@nestjs/common");
const jwt_1 = require("@nestjs/jwt");
const bcrypt = require("bcryptjs");
const prisma_service_1 = require("../prisma/prisma.service");
const affectation_service_1 = require("../affectation/affectation.service");
const garde_pharmacie_service_1 = require("../garde-pharmacie/garde-pharmacie.service");
const includeUtilisateur = {
    personnel: { include: { service: true, clinique: true } },
    role: { include: { habilitations: { include: { module: true } } } },
    onglets: { select: { onglet: true } },
};
let AuthService = class AuthService {
    constructor(prisma, jwt, affectationService, gardeService) {
        this.prisma = prisma;
        this.jwt = jwt;
        this.affectationService = affectationService;
        this.gardeService = gardeService;
    }
    buildUser(u) {
        return {
            id: u.id,
            matricule: u.matricule,
            onglets: u.onglets.map((o) => o.onglet),
            role: {
                code: u.role.code,
                nom: u.role.nom,
                signatureAutorisee: u.role.signatureAutorisee,
                modules: u.role.habilitations.map((h) => ({
                    code: h.module.code,
                    nom: h.module.nom,
                    lecture: h.lecture,
                    ecriture: h.ecriture,
                    validation: h.validation,
                })),
            },
            personnel: {
                id: u.personnel.id,
                matricule: u.personnel.matricule,
                nom: u.personnel.nom,
                prenom: u.personnel.prenom,
                photo: u.personnel.photo,
                fonction: u.personnel.fonction,
                service: u.personnel.service
                    ? { nom: u.personnel.service.nom, code: u.personnel.service.code }
                    : null,
            },
            clinique: {
                id: u.personnel.clinique.id,
                code: u.personnel.clinique.code,
                nom: u.personnel.clinique.nom,
            },
        };
    }
    async login(matricule, motDePasse, forcerDeconnexion = false) {
        const utilisateur = await this.prisma.utilisateur.findUnique({
            where: { matricule },
            include: includeUtilisateur,
        });
        if (!utilisateur || utilisateur.statut !== 'ACTIF') {
            throw new common_1.UnauthorizedException('Matricule ou mot de passe incorrect.');
        }
        const motDePasseValide = await bcrypt.compare(motDePasse, utilisateur.motDePasse);
        if (!motDePasseValide) {
            throw new common_1.UnauthorizedException('Matricule ou mot de passe incorrect.');
        }
        const garde = await this.gardeService.ouvrir(utilisateur, forcerDeconnexion);
        const estMedecin = utilisateur.role.code === 'MEDECIN';
        const enService = estMedecin &&
            (await this.prisma.serviceAgent.count({
                where: { utilisateurId: utilisateur.id, statut: 'EN_COURS' },
            })) > 0;
        await this.prisma.utilisateur.update({
            where: { id: utilisateur.id },
            data: {
                derniereConnexion: new Date(),
                disponibilite: estMedecin
                    ? enService
                        ? 'DISPONIBLE'
                        : 'INDISPONIBLE'
                    : utilisateur.disponibilite,
                derniereActivite: new Date(),
            },
        });
        if (enService && utilisateur.personnel?.cliniqueId) {
            try {
                await this.affectationService.redistribuerNonAffectees(utilisateur.personnel.cliniqueId);
            }
            catch {
            }
        }
        const payload = {
            sub: utilisateur.id,
            matricule: utilisateur.matricule,
            role: utilisateur.role.code,
        };
        return {
            access_token: await this.jwt.signAsync(payload),
            user: this.buildUser(utilisateur),
            gardePharmacie: garde ? { id: garde.id, statut: garde.statut } : null,
        };
    }
    async me(userId) {
        const utilisateur = await this.prisma.utilisateur.findUnique({
            where: { id: userId },
            include: includeUtilisateur,
        });
        if (!utilisateur) {
            throw new common_1.UnauthorizedException('Utilisateur introuvable.');
        }
        return this.buildUser(utilisateur);
    }
    async changerMotDePasse(userId, motDePasseActuel, nouveauMotDePasse) {
        const utilisateur = await this.prisma.utilisateur.findUnique({ where: { id: userId } });
        if (!utilisateur) {
            throw new common_1.UnauthorizedException('Utilisateur introuvable.');
        }
        const valide = await bcrypt.compare(motDePasseActuel, utilisateur.motDePasse);
        if (!valide) {
            throw new common_1.UnauthorizedException('Mot de passe actuel incorrect.');
        }
        await this.prisma.utilisateur.update({
            where: { id: userId },
            data: { motDePasse: await bcrypt.hash(nouveauMotDePasse, 10) },
        });
        return { message: 'Mot de passe modifié avec succès.' };
    }
};
exports.AuthService = AuthService;
exports.AuthService = AuthService = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [prisma_service_1.PrismaService,
        jwt_1.JwtService,
        affectation_service_1.AffectationService,
        garde_pharmacie_service_1.GardePharmacieService])
], AuthService);
//# sourceMappingURL=auth.service.js.map