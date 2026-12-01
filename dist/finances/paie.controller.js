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
exports.PaieController = void 0;
const common_1 = require("@nestjs/common");
const class_transformer_1 = require("class-transformer");
const class_validator_1 = require("class-validator");
const jwt_auth_guard_1 = require("../auth/jwt-auth.guard");
const onglet_decorator_1 = require("../auth/onglet.decorator");
const onglet_guard_1 = require("../auth/onglet.guard");
const finances_guard_1 = require("./finances.guard");
const paie_service_1 = require("./paie.service");
const MESSAGE_MOIS = 'Mois invalide (AAAA-MM).';
class MoisDto {
}
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)({ message: 'Clinique non précisée.' }),
    __metadata("design:type", Number)
], MoisDto.prototype, "cliniqueId", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(paie_service_1.MOIS_PAIE, { message: MESSAGE_MOIS }),
    __metadata("design:type", String)
], MoisDto.prototype, "mois", void 0);
class NouveauBulletinDto {
}
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsInt)({ message: 'Choisissez le membre du personnel.' }),
    __metadata("design:type", Number)
], NouveauBulletinDto.prototype, "personnelId", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.Matches)(paie_service_1.MOIS_PAIE, { message: MESSAGE_MOIS }),
    __metadata("design:type", String)
], NouveauBulletinDto.prototype, "mois", void 0);
class SalaireDto {
}
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)({}, { message: 'Salaire invalide.' }),
    (0, class_validator_1.Min)(0, { message: 'Salaire négatif.' }),
    __metadata("design:type", Number)
], SalaireDto.prototype, "salaireBase", void 0);
class LigneDto {
}
__decorate([
    (0, class_validator_1.IsIn)(['PRIME', 'RETENUE'], { message: 'Type de ligne inconnu.' }),
    __metadata("design:type", String)
], LigneDto.prototype, "type", void 0);
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)({ message: 'Le libellé de chaque prime ou retenue est obligatoire.' }),
    (0, class_validator_1.MaxLength)(100),
    __metadata("design:type", String)
], LigneDto.prototype, "libelle", void 0);
__decorate([
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)({}, { message: 'Montant invalide.' }),
    (0, class_validator_1.Min)(0, { message: 'Montant négatif.' }),
    __metadata("design:type", Number)
], LigneDto.prototype, "montant", void 0);
class ModifierBulletinDto {
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_transformer_1.Type)(() => Number),
    (0, class_validator_1.IsNumber)(),
    (0, class_validator_1.Min)(0),
    __metadata("design:type", Number)
], ModifierBulletinDto.prototype, "salaireBase", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsArray)(),
    (0, class_validator_1.ArrayMaxSize)(50),
    (0, class_validator_1.ValidateNested)({ each: true }),
    (0, class_transformer_1.Type)(() => LigneDto),
    __metadata("design:type", Array)
], ModifierBulletinDto.prototype, "lignes", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.MaxLength)(255),
    __metadata("design:type", String)
], ModifierBulletinDto.prototype, "observation", void 0);
class LibelleDto {
}
__decorate([
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)({ message: 'Le libellé est obligatoire.' }),
    (0, class_validator_1.MaxLength)(100, { message: 'Libellé trop long (100 caractères au maximum).' }),
    __metadata("design:type", String)
], LibelleDto.prototype, "libelle", void 0);
__decorate([
    (0, class_validator_1.IsIn)(['PRIME', 'RETENUE'], { message: 'Choisissez le type : prime ou retenue.' }),
    __metadata("design:type", String)
], LibelleDto.prototype, "type", void 0);
class ModifierLibelleDto {
}
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsString)(),
    (0, class_validator_1.IsNotEmpty)({ message: 'Le libellé est obligatoire.' }),
    (0, class_validator_1.MaxLength)(100, { message: 'Libellé trop long (100 caractères au maximum).' }),
    __metadata("design:type", String)
], ModifierLibelleDto.prototype, "libelle", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsIn)(['PRIME', 'RETENUE'], { message: 'Choisissez le type : prime ou retenue.' }),
    __metadata("design:type", String)
], ModifierLibelleDto.prototype, "type", void 0);
__decorate([
    (0, class_validator_1.IsOptional)(),
    (0, class_validator_1.IsBoolean)(),
    __metadata("design:type", Boolean)
], ModifierLibelleDto.prototype, "actif", void 0);
class PaiementDto {
}
__decorate([
    (0, class_validator_1.IsDateString)({}, { message: 'Date de paiement invalide.' }),
    __metadata("design:type", String)
], PaiementDto.prototype, "datePaiement", void 0);
__decorate([
    (0, class_validator_1.IsIn)(paie_service_1.MODES_PAIEMENT_PAIE, { message: 'Mode de paiement inconnu.' }),
    __metadata("design:type", String)
], PaiementDto.prototype, "modePaiement", void 0);
const MOIS_ = 'FINANCES.PAIE_MOIS';
const SALAIRES = 'FINANCES.PAIE_SALAIRES';
const HISTORIQUE = 'FINANCES.PAIE_HISTORIQUE';
const PARAMETRES = 'FINANCES.PAIE_PARAMETRES';
let PaieController = class PaieController {
    constructor(paie) {
        this.paie = paie;
    }
    salaires(cliniqueId) {
        return this.paie.salaires(cliniqueId);
    }
    modifierSalaire(id, dto) {
        return this.paie.modifierSalaire(id, dto.salaireBase);
    }
    bulletins(cliniqueId, mois, personnelId, annee) {
        if (mois && !paie_service_1.MOIS_PAIE.test(mois))
            throw new common_1.BadRequestException(MESSAGE_MOIS);
        return this.paie.bulletins(cliniqueId, {
            mois: mois || undefined,
            personnelId: personnelId ? Number(personnelId) : undefined,
            annee: /^\d{4}$/.test(annee ?? '') ? annee : undefined,
        });
    }
    preparer(dto) {
        return this.paie.preparer(dto.cliniqueId, dto.mois);
    }
    nouveau(dto) {
        return this.paie.nouveau(dto.personnelId, dto.mois);
    }
    modifier(id, dto) {
        return this.paie.modifier(id, dto);
    }
    supprimer(id) {
        return this.paie.supprimer(id);
    }
    valider(id) {
        return this.paie.changerStatut(id, 'valider');
    }
    brouillon(id) {
        return this.paie.changerStatut(id, 'brouillon');
    }
    payer(id, dto) {
        return this.paie.changerStatut(id, 'payer', dto);
    }
    validerMois(dto) {
        return this.paie.validerMois(dto.cliniqueId, dto.mois);
    }
    libelles() {
        return this.paie.libelles();
    }
    creerLibelle(dto) {
        return this.paie.creerLibelle(dto);
    }
    modifierLibelle(id, dto) {
        return this.paie.modifierLibelle(id, dto);
    }
    supprimerLibelle(id) {
        return this.paie.supprimerLibelle(id);
    }
};
exports.PaieController = PaieController;
__decorate([
    (0, common_1.Get)('salaires'),
    __param(0, (0, common_1.Query)('cliniqueId', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", void 0)
], PaieController.prototype, "salaires", null);
__decorate([
    (0, onglet_decorator_1.Onglet)(SALAIRES),
    (0, common_1.Patch)('salaires/:personnelId'),
    __param(0, (0, common_1.Param)('personnelId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, SalaireDto]),
    __metadata("design:returntype", void 0)
], PaieController.prototype, "modifierSalaire", null);
__decorate([
    (0, onglet_decorator_1.Onglet)(MOIS_, HISTORIQUE),
    (0, common_1.Get)('bulletins'),
    __param(0, (0, common_1.Query)('cliniqueId', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Query)('mois')),
    __param(2, (0, common_1.Query)('personnelId')),
    __param(3, (0, common_1.Query)('annee')),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, String, String, String]),
    __metadata("design:returntype", void 0)
], PaieController.prototype, "bulletins", null);
__decorate([
    (0, onglet_decorator_1.Onglet)(MOIS_),
    (0, common_1.Post)('preparer'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [MoisDto]),
    __metadata("design:returntype", void 0)
], PaieController.prototype, "preparer", null);
__decorate([
    (0, onglet_decorator_1.Onglet)(MOIS_),
    (0, common_1.Post)('bulletins'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [NouveauBulletinDto]),
    __metadata("design:returntype", void 0)
], PaieController.prototype, "nouveau", null);
__decorate([
    (0, onglet_decorator_1.Onglet)(MOIS_, HISTORIQUE),
    (0, common_1.Patch)('bulletins/:id'),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, ModifierBulletinDto]),
    __metadata("design:returntype", void 0)
], PaieController.prototype, "modifier", null);
__decorate([
    (0, onglet_decorator_1.Onglet)(MOIS_),
    (0, common_1.Delete)('bulletins/:id'),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", void 0)
], PaieController.prototype, "supprimer", null);
__decorate([
    (0, onglet_decorator_1.Onglet)(MOIS_, HISTORIQUE),
    (0, common_1.Post)('bulletins/:id/valider'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", void 0)
], PaieController.prototype, "valider", null);
__decorate([
    (0, onglet_decorator_1.Onglet)(MOIS_, HISTORIQUE),
    (0, common_1.Post)('bulletins/:id/brouillon'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", void 0)
], PaieController.prototype, "brouillon", null);
__decorate([
    (0, onglet_decorator_1.Onglet)(MOIS_, HISTORIQUE),
    (0, common_1.Post)('bulletins/:id/payer'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, PaiementDto]),
    __metadata("design:returntype", void 0)
], PaieController.prototype, "payer", null);
__decorate([
    (0, onglet_decorator_1.Onglet)(MOIS_),
    (0, common_1.Post)('valider'),
    (0, common_1.HttpCode)(200),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [MoisDto]),
    __metadata("design:returntype", void 0)
], PaieController.prototype, "validerMois", null);
__decorate([
    (0, onglet_decorator_1.Onglet)(MOIS_, HISTORIQUE, PARAMETRES),
    (0, common_1.Get)('libelles'),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", []),
    __metadata("design:returntype", void 0)
], PaieController.prototype, "libelles", null);
__decorate([
    (0, onglet_decorator_1.Onglet)(PARAMETRES),
    (0, common_1.Post)('libelles'),
    __param(0, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [LibelleDto]),
    __metadata("design:returntype", void 0)
], PaieController.prototype, "creerLibelle", null);
__decorate([
    (0, onglet_decorator_1.Onglet)(PARAMETRES),
    (0, common_1.Patch)('libelles/:id'),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __param(1, (0, common_1.Body)()),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number, ModifierLibelleDto]),
    __metadata("design:returntype", void 0)
], PaieController.prototype, "modifierLibelle", null);
__decorate([
    (0, onglet_decorator_1.Onglet)(PARAMETRES),
    (0, common_1.Delete)('libelles/:id'),
    __param(0, (0, common_1.Param)('id', common_1.ParseIntPipe)),
    __metadata("design:type", Function),
    __metadata("design:paramtypes", [Number]),
    __metadata("design:returntype", void 0)
], PaieController.prototype, "supprimerLibelle", null);
exports.PaieController = PaieController = __decorate([
    (0, common_1.UseGuards)(jwt_auth_guard_1.JwtAuthGuard, finances_guard_1.FinancesGuard, onglet_guard_1.OngletGuard),
    (0, onglet_decorator_1.Onglet)(MOIS_, SALAIRES, HISTORIQUE),
    (0, common_1.Controller)('finances/paie'),
    __metadata("design:paramtypes", [paie_service_1.PaieService])
], PaieController);
//# sourceMappingURL=paie.controller.js.map