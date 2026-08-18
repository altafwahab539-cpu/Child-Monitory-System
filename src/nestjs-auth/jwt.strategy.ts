import { Injectable, UnauthorizedException } from '@nestjs/common';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy) {
  constructor() {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_SECRET || 'cms-guard-super-secret-jwt-key',
    });
  }

  async validate(payload: { sub: string; email: string; role: 'parent' | 'child' | 'admin' }) {
    if (!payload || !payload.sub || !payload.role) {
      throw new UnauthorizedException('Invalid JWT signature or payload format');
    }
    return {
      id: payload.sub,
      email: payload.email,
      role: payload.role,
    };
  }
}
