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
exports.GardePharmacieController = void 0;
const common_1 = require("@nestjs/common");
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
const prisma_service_1 = require("../prisma/prisma.service");
const garde_pharmacie_service_1 = require("./garde-pharmacie.service");
let GardePharmacieController = class GardePharmacieController {
    constructor(gardeService, prisma) {
        this.gardeService = gardeService;
        this.prisma = prisma;
    }
    etat(req) {
        return this.gardeService.etat(req.user.id);
    }
    ouvrir(req, dto) {
        return this.gardeService.ouvrirPourUtilisateur(req.user.id, dto?.forcer === true);
    }
    cloturer(req) {
        return this.gardeService.cloturer(req.user.id);
    }
    valider(req, dto) {
        return this.gardeService.validerReprise(req.user.id, dto?.lignes ?? []);
    }
    async rapport(req, debut, fin) {
        if (req.user.role !== 'ADMINISTRATEUR') {
            throw new common_1.ForbiddenException("Rapport réservé à l'administrateur.");
        }
        const u = await this.prisma.utilisateur.findUnique({
            where: { id: req.user.id },
            select: { personnel: { select: { cliniqueId: true } } },
        });
        return this.gardeService.rapport(u?.personnel.cliniqueId ?? 0, debut, fin);
    }
    fiche(req, id) {
        return this.gardeService.fiche(id, req.user);
    }
};
exports.GardePharmacieController = GardePharmacieController;
__decorate([
    (0, common_1.Get)('etat'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], GardePharmacieController.prototype, "etat", null);
__decorate([
    (0, common_1.Post)('ouvrir'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], GardePharmacieController.prototype, "ouvrir", null);
__decorate([
    (0, common_1.Post)('cloturer'),
    __param(0, (0, common_1.Req)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object]),
    __metadata("design:returntype", void 0)
], GardePharmacieController.prototype, "cloturer", null);
__decorate([
    (0, common_1.Post)('reprise/valider'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Object]),
    __metadata("design:returntype", void 0)
], GardePharmacieController.prototype, "valider", null);
__decorate([
    (0, common_1.Get)('rapport'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Query)('debut')),
    __param(2, (0, common_1.Query)('fin')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, String, String]),
    __metadata("design:returntype", Promise)
], GardePharmacieController.prototype, "rapport", null);
__decorate([
    (0, common_1.Get)(':id/fiche'),
    __param(0, (0, common_1.Req)()),
    __param(1, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Object, Number]),
    __metadata("design:returntype", void 0)
], GardePharmacieController.prototype, "fiche", null);
exports.GardePharmacieController = GardePharmacieController = __decorate([
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard),
    (0, common_1.Controller)('pharmacie-garde'),
    __metadata("design:paramtypes", [garde_pharmacie_service_1.GardePharmacieService,
        prisma_service_1.PrismaService])
], GardePharmacieController);
//# sourceMappingURL=garde-pharmacie.controller.js.map