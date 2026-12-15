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
exports.GardePharmacieGuard = void 0;
const common_1 = require("@nestjs/common");
const garde_pharmacie_service_1 = require("./garde-pharmacie.service");
let GardePharmacieGuard = class GardePharmacieGuard {
    constructor(gardeService) {
        this.gardeService = gardeService;
    }
    async canActivate(context) {
        const req = context.switchToHttp().getRequest();
        if (req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS')
            return true;
        if (!req.user)
            return false;
        if (await this.gardeService.peutEcrire(req.user))
            return true;
        throw new common_1.ForbiddenException({
            statusCode: 403,
            code: 'GARDE_NON_PRISE',
            message: 'Pharmacie verrouillée : validez la reprise de garde avant de vendre ou de sortir des produits (ou reconnectez-vous si votre garde est clôturée).',
        });
    }
};
exports.GardePharmacieGuard = GardePharmacieGuard;
exports.GardePharmacieGuard = GardePharmacieGuard = __decorate([
    (0, common_1.Injectable)(),
    __metadata("design:paramtypes", [garde_pharmacie_service_1.GardePharmacieService])
], GardePharmacieGuard);
//# sourceMappingURL=garde-pharmacie.guard.js.map