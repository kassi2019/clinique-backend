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
var __param = (this && this.__param) || function (paramIndex, decorator) {
    return function (target, key) { decorator(target, key, paramIndex); }
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.CaisseController = void 0;
const filtre_periode_1 = require("../common/filtre-periode");
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
const onglet_decorator_1 = require("../auth/onglet.decorator");
const onglet_guard_1 = require("../auth/onglet.guard");
const roles_decorator_1 = require("../auth/roles.decorator");
const roles_guard_1 = require("../auth/roles.guard");
const caisse_service_1 = require("./caisse.service");
const encaisser_dto_1 = require("./dto/encaisser.dto");
let CaisseController = class CaisseController {
    constructor(caisseService) {
        this.caisseService = caisseService;
    }
    rechercher(search, cliniqueId) {
        if (!cliniqueId)
            return [];
        return this.caisseService.rechercher(search ?? '', cliniqueId);
    }
    fileAttente(cliniqueId, jour, page, perPage, heureDebut, heureFin, utilisateurId) {
        return this.caisseService.fileAttente(cliniqueId, page ? Number(page) : 1, perPage ? Number(perPage) : 100, jour, { heureDebut, heureFin, utilisateurId: (0, filtre_periode_1.utilisateurFiltre)(utilisateurId) });
    }
    payesDuJour(cliniqueId, page, perPage) {
        return this.caisseService.payesDuJour(cliniqueId, page ? Number(page) : 1, perPage ? Number(perPage) : 100);
    }
    detail(id) {
        return this.caisseService.detailPassage(id);
    }
    detailPaiement(id) {
        return this.caisseService.detailPaiement(id);
    }
    ajouterPrestation(id, dto, req) {
        return this.caisseService.ajouterPrestation(id, dto.prestationId, req.user?.id);
    }
    retirerPrestation(id) {
        return this.caisseService.retirerPrestation(id);
    }
    encaisser(id, dto, req) {
        return this.caisseService.encaisser(id, dto, req.user.id);
    }
    annuler(id, dto, req) {
        return this.caisseService.annulerPaiement(id, dto.motif, req.user?.id);
    }
    creerCredit(id, dto, req) {
        return this.caisseService.creerCredit(id, dto, req.user.id);
    }
    credits(cliniqueId, page, perPage) {
        return this.caisseService.credits(cliniqueId, page ? Number(page) : 1, perPage ? Number(perPage) : 20);
    }
    annulerCredit(id, req) {
        return this.caisseService.annulerCredit(id, req.user?.id);
    }
};
exports.CaisseController = CaisseController;
__decorate([
    (0, common_1.Get)('recherche'),
    __param(0, (0, common_1.Query)('search')),
    __param(1, (0, common_1.Query)('cliniqueId', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [String, Number]),
    __metadata("design:returntype", void 0)
], CaisseController.prototype, "rechercher", null);
__decorate([
    (0, common_1.Get)('file-attente'),
    __param(0, (0, common_1.Query)('cliniqueId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Query)('jour')),
    __param(2, (0, common_1.Query)('page')),
    __param(3, (0, common_1.Query)('perPage')),
    __param(4, (0, common_1.Query)('heureDebut')),
    __param(5, (0, common_1.Query)('heureFin')),
    __param(6, (0, common_1.Query)('utilisateurId')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, String, String, String, String, String, String]),
    __metadata("design:returntype", void 0)
], CaisseController.prototype, "fileAttente", null);
__decorate([
    (0, common_1.Get)('payes'),
    __param(0, (0, common_1.Query)('cliniqueId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Query)('page')),
    __param(2, (0, common_1.Query)('perPage')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, String, String]),
    __metadata("design:returntype", void 0)
], CaisseController.prototype, "payesDuJour", null);
__decorate([
    (0, common_1.Get)('passages/:id'),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", void 0)
], CaisseController.prototype, "detail", null);
__decorate([
    (0, common_1.Get)('paiements/:id'),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", void 0)
], CaisseController.prototype, "detailPaiement", null);
__decorate([
    (0, common_1.Post)('passages/:id/prestations'),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, encaisser_dto_1.AjouterPrestationDto, Object]),
    __metadata("design:returntype", void 0)
], CaisseController.prototype, "ajouterPrestation", null);
__decorate([
    (0, common_1.Delete)('prestations/:id'),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", void 0)
], CaisseController.prototype, "retirerPrestation", null);
__decorate([
    (0, common_1.Post)('passages/:id/encaisser'),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, encaisser_dto_1.EncaisserDto, Object]),
    __metadata("design:returntype", void 0)
], CaisseController.prototype, "encaisser", null);
__decorate([
    (0, common_1.UseGuards)(roles_guard_1.RolesGuard),
    (0, roles_decorator_1.Roles)('ADMINISTRATEUR'),
    (0, common_1.Post)('paiements/:id/annuler'),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, encaisser_dto_1.AnnulerPaiementDto, Object]),
    __metadata("design:returntype", void 0)
], CaisseController.prototype, "annuler", null);
__decorate([
    (0, common_1.Post)('passages/:id/credits'),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)()),
    __param(2, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object, Object]),
    __metadata("design:returntype", void 0)
], CaisseController.prototype, "creerCredit", null);
__decorate([
    (0, onglet_decorator_1.Onglet)('CAISSE.CREDITS'),
    (0, common_1.Get)('credits'),
    __param(0, (0, common_1.Query)('cliniqueId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Query)('page')),
    __param(2, (0, common_1.Query)('perPage')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, String, String]),
    __metadata("design:returntype", void 0)
], CaisseController.prototype, "credits", null);
__decorate([
    (0, onglet_decorator_1.Onglet)('CAISSE.CREDITS'),
    (0, common_1.Post)('credits/:id/annuler'),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, Object]),
    __metadata("design:returntype", void 0)
], CaisseController.prototype, "annulerCredit", null);
exports.CaisseController = CaisseController = __decorate([
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, onglet_guard_1.OngletGuard),
    (0, common_1.Controller)('caisse'),
    __metadata("design:paramtypes", [caisse_service_1.CaisseService])
], CaisseController);
//# sourceMappingURL=caisse.controller.js.map