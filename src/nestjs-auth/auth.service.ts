import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

@Injectable()
export class AuthService {
  constructor(private jwtService: JwtService) {}

  async generateToken(user: { id: string; email: string; role: 'parent' | 'child' | 'admin' }) {
    const payload = { 
      sub: user.id, 
      email: user.email, 
      role: user.role 
    };
    return {
      access_token: this.jwtService.sign(payload),
      user: {
        id: user.id,
        email: user.email,
        role: user.role,
      }
    };
  }

  async validateUser(email: string, pass: string) {
    // Mimics our server-side secure evaluations
    if (pass === 'password') {
      if (email.toLowerCase() === 'parent@cms.com') {
        return { id: 'u-parent-1', email: 'parent@cms.com', role: 'parent' as const };
      } else if (email.toLowerCase() === 'john@cms.com') {
        return { id: 'u-child-1', email: 'john@cms.com', role: 'child' as const };
      } else if (email.toLowerCase() === 'admin@cms.com') {
        return { id: 'u-admin-1', email: 'admin@cms.com', role: 'admin' as const };
      }
    }
    throw new UnauthorizedException('Invalid email credentials or password');
  }
}
