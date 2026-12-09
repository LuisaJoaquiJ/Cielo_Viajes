import 'reflect-metadata';
import { ValidationPipe } from '@nestjs/common';
import { UpdateProfileDto } from './update-profile.dto';

describe('UpdateProfileDto', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });

  it('acepta nombre, telefono y avatar', async () => {
    await expect(
      pipe.transform(
        {
          firstName: 'Ana',
          lastName: 'Paz',
          phone: '300',
          avatar: 'https://img.test/a.png',
        },
        { type: 'body', metatype: UpdateProfileDto },
      ),
    ).resolves.toEqual({
      firstName: 'Ana',
      lastName: 'Paz',
      phone: '300',
      avatar: 'https://img.test/a.png',
    });
  });

  it('rechaza role, isActive y password', async () => {
    await expect(
      pipe.transform(
        {
          firstName: 'Ana',
          role: 'ADMIN',
          isActive: true,
          password: 'otra-clave',
        },
        { type: 'body', metatype: UpdateProfileDto },
      ),
    ).rejects.toThrow();
  });
});
