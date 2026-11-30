"use strict";
var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
    else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
    return c > 3 && r && Object.defineProperty(target, key, r), r;
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.FinancesModule = void 0;
const common_1 = require("@nestjs/common");
const affectation_module_1 = require("../affectation/affectation.module");
const finances_controller_1 = require("./finances.controller");
const finances_guard_1 = require("./finances.guard");
const finances_service_1 = require("./finances.service");
const paie_controller_1 = require("./paie.controller");
const paie_service_1 = require("./paie.service");
let FinancesModule = class FinancesModule {
};
exports.FinancesModule = FinancesModule;
exports.FinancesModule = FinancesModule = __decorate([
    (0, common_1.Module)({
        imports: [affectation_module_1.AffectationModule],
        controllers: [finances_controller_1.FinancesController, paie_controller_1.PaieController],
        providers: [finances_service_1.FinancesService, finances_guard_1.FinancesGuard, paie_service_1.PaieService],
    })
], FinancesModule);
//# sourceMappingURL=finances.module.js.map