import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { AffectationModule } from '../affectation/affectation.module';
import { GardePharmacieModule } from '../garde-pharmacie/garde-pharmacie.module';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';

@Module({
  imports: [
    PassportModule,
    JwtModule.register({
      global: true,
      secret: process.env.JWT_SECRET ?? 'clinique-dev-secret-2026-change-me',
      signOptions: { expiresIn: '12h' },
    }),
    AffectationModule,
    GardePharmacieModule,
  ],
  controllers: [AuthController],
  providers: [AuthService, JwtStrategy],
  exports: [AuthService],
})
export class AuthModule {}
