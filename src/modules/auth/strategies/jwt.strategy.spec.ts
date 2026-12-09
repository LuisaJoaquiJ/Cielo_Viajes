import { UnauthorizedException } from '@nestjs/common';
import { Role } from '@prisma/client';
import { JwtStrategy } from './jwt.strategy';

describe('JwtStrategy', () => {
  const prisma = { user: { findUnique: jest.fn() } };
  const config = { getOrThrow: () => 'test-secret-value' };
  const strategy = new JwtStrategy(config as never, prisma as never);

  beforeEach(() => jest.clearAllMocks());

  it('usa el rol de la base y no el del token', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'ana@test.co',
      role: Role.CLIENT,
      isActive: true,
      deletedAt: null,
    });

    await expect(strategy.validate({ sub: 'u1' })).resolves.toMatchObject({
      id: 'u1',
      role: Role.CLIENT,
    });
  });

  it('rechaza usuarios inactivos o eliminados', async () => {
    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'ana@test.co',
      role: Role.ADMIN,
      isActive: false,
      deletedAt: null,
    });

    await expect(strategy.validate({ sub: 'u1' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );

    prisma.user.findUnique.mockResolvedValue({
      id: 'u1',
      email: 'ana@test.co',
      role: Role.ADMIN,
      isActive: true,
      deletedAt: new Date(),
    });

    await expect(strategy.validate({ sub: 'u1' })).rejects.toBeInstanceOf(
      UnauthorizedException,
    );
  });
});
