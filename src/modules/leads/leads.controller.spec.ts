import 'reflect-metadata';
import { Reflector } from '@nestjs/core';
import { Role } from '@prisma/client';
import { ROLES_KEY } from '../../common/decorators/roles.decorator';
import { LeadsController } from './leads.controller';

describe('LeadsController roles', () => {
  const reflector = new Reflector();

  it('el listado y el cambio de estado son solo de admin', () => {
    const expectAdmin = (method: string) => {
      const handler = Object.getOwnPropertyDescriptor(
        LeadsController.prototype,
        method,
      )?.value as object;
      expect(reflector.get<string[]>(ROLES_KEY, handler)).toEqual([Role.ADMIN]);
    };

    expectAdmin('list');
    expectAdmin('adminList');
    expectAdmin('updateStatus');
  });
});
