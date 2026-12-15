import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../prisma/prisma.service';

export interface JwtPayload {
  sub: number;
  matricule: string;
  role: string;
  iat?: number;
}

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET ?? 'clinique-dev-secret-2026-change-me',
    });
  }

  async validate(payload: JwtPayload) {
    // Déconnexion forcée (passation de garde pharmacie) : jetons émis avant la révocation refusés.
    const u = await this.prisma.utilisateur.findUnique({
      where: { id: payload.sub },
      select: { sessionsRevoqueesLe: true },
    });
    if (!u) throw new UnauthorizedException();
    if (u.sessionsRevoqueesLe && payload.iat && (payload.iat + 1) * 1000 <= u.sessionsRevoqueesLe.getTime()) {
      throw new UnauthorizedException('Session fermée : un autre utilisateur a pris la garde de la pharmacie.');
    }
    return { id: payload.sub, matricule: payload.matricule, role: payload.role };
  }
}
