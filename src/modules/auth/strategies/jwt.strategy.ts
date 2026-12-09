import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { Role } from '@prisma/client';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { PrismaService } from '../../../prisma/prisma.service';

type SessionUser = {
  id: string;
  email: string;
  role: Role;
  isActive: boolean;
  deletedAt: Date | null;
};

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor(
    configService: ConfigService,
    private readonly prisma: PrismaService,
  ) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: configService.getOrThrow<string>('jwt.secret'),
    });
  }

  async validate(payload: { sub: string }) {
    const user = await this.findSessionUser(payload.sub);

    if (!user || !user.isActive || user.deletedAt) {
      throw new UnauthorizedException('Sesion no valida');
    }

    return {
      id: user.id,
      sub: user.id,
      role: user.role,
      email: user.email,
    };
  }

  private async findSessionUser(id: string): Promise<SessionUser | null> {
    // PrismaClient se instancia con require() y el servicio queda sin tipos.
    /* eslint-disable @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
    const found = (await this.prisma.user.findUnique({
      where: { id },
    })) as SessionUser | null;
    /* eslint-enable @typescript-eslint/no-unsafe-call, @typescript-eslint/no-unsafe-member-access */
    return found;
  }
}
