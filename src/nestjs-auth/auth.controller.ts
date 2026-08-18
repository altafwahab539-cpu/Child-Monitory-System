import { Controller, Post, Get, Body, UseGuards, Req } from '@nestjs/common';
import { AuthService } from './auth.service';
import { JwtAuthGuard } from './jwt-auth.guard';
import { RolesGuard } from './roles.guard';
import { Roles } from './roles.decorator';

@Controller('auth')
export class AuthController {
  constructor(private authService: AuthService) {}

  @Post('login')
  async login(@Body() body: any) {
    const user = await this.authService.validateUser(body.email, body.password);
    return this.authService.generateToken(user);
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Get('profile')
  getProfile(@Req() req: any) {
    return req.user;
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('parent')
  @Get('parent-only-metrics')
  getParentData() {
    return {
      status: 'success',
      scope: 'parent',
      message: 'Access Granted: Successfully verified Parent-level RBAC role.'
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('child')
  @Get('child-telemetry-ping')
  getChildData() {
    return {
      status: 'success',
      scope: 'child',
      message: 'Access Granted: Successfully verified Child-level RBAC role.'
    };
  }

  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles('admin')
  @Get('admin-root-metrics')
  getAdminData() {
    return {
      status: 'success',
      scope: 'admin',
      message: 'Access Granted: Root console access verified for Admin role.'
    };
  }
}
