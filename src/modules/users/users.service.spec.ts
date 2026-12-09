import { Role } from '@prisma/client';
import { UsersService } from './users.service';

describe('UsersService.create', () => {
  const prisma = {
    user: {
      findUnique: jest.fn(),
      findFirst: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
  };
  const service = new UsersService(prisma as never);

  beforeEach(() => {
    jest.clearAllMocks();
    prisma.user.findUnique.mockResolvedValue(null);
    prisma.user.create.mockImplementation(
      ({ data }: { data: { role: Role } }) => data,
    );
    prisma.user.findFirst.mockResolvedValue({ id: 'u1' });
    prisma.user.update.mockImplementation(({ data }: { data: object }) => data);
  });

  it('un agente solo puede crear clientes, aunque pida rol ADMIN', async () => {
    await service.create(
      {
        email: 'ana@test.co',
        password: 'Secreta1',
        firstName: 'Ana',
        lastName: 'Paz',
        role: Role.ADMIN,
      },
      Role.AGENT,
    );

    const created = prisma.user.create.mock.calls[0] as
      | [{ data: { role: Role } }]
      | undefined;
    expect(created?.[0].data.role).toBe(Role.CLIENT);
  });

  it('un admin puede crear otro admin', async () => {
    await service.create(
      {
        email: 'admin2@test.co',
        password: 'Secreta1',
        firstName: 'Ada',
        lastName: 'Admin',
        role: Role.ADMIN,
      },
      Role.ADMIN,
    );

    const created = prisma.user.create.mock.calls[0] as
      | [{ data: { role: Role } }]
      | undefined;
    expect(created?.[0].data.role).toBe(Role.ADMIN);
  });

  it('el perfil solo guarda nombre, telefono y avatar', async () => {
    await service.updateProfile('u1', { firstName: 'Ana', phone: '300' });

    expect(prisma.user.update).toHaveBeenCalledWith(
      expect.objectContaining({
        data: { firstName: 'Ana', phone: '300' },
      }),
    );
  });
});
