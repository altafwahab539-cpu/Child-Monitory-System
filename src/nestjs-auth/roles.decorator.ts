import { SetMetadata } from '@nestjs/common';

export const ROLES_KEY = 'roles';
export const Roles = (...roles: ('parent' | 'child' | 'admin')[]) => SetMetadata(ROLES_KEY, roles);
