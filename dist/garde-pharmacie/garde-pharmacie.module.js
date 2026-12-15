"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.GardePharmacieModule = void 0;
const common_1 = require("@nestjs/common");
const garde_pharmacie_controller_1 = require("./garde-pharmacie.controller");
const garde_pharmacie_guard_1 = require("./garde-pharmacie.guard");
const garde_pharmacie_service_1 = require("./garde-pharmacie.service");
let GardePharmacieModule = class GardePharmacieModule {
};
exports.GardePharmacieModule = GardePharmacieModule;
exports.GardePharmacieModule = GardePharmacieModule = __decorate([
    (0, common_1.Module)({
        controllers: [garde_pharmacie_controller_1.GardePharmacieController],
        providers: [garde_pharmacie_service_1.GardePharmacieService, garde_pharmacie_guard_1.GardePharmacieGuard],
        exports: [garde_pharmacie_service_1.GardePharmacieService, garde_pharmacie_guard_1.GardePharmacieGuard],
    })
], GardePharmacieModule);
//# sourceMappingURL=garde-pharmacie.module.js.map