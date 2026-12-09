import {
  ArgumentMetadata,
  BadRequestException,
  ValidationPipe,
} from '@nestjs/common';
import { CreateReviewDto } from './create-review.dto';

describe('CreateReviewDto', () => {
  const pipe = new ValidationPipe({
    whitelist: true,
    forbidNonWhitelisted: true,
    transform: true,
  });
  const metadata: ArgumentMetadata = {
    type: 'body',
    metatype: CreateReviewDto,
    data: '',
  };

  it('convierte el rating que llega como texto en el formulario', async () => {
    await expect(
      pipe.transform(
        { rating: '5', customerName: '  Ana  ', comment: '  Muy bien  ' },
        metadata,
      ),
    ).resolves.toMatchObject({
      rating: 5,
      customerName: 'Ana',
      comment: 'Muy bien',
    });
  });

  it('rechaza un estado enviado por el cliente', async () => {
    await expect(
      pipe.transform(
        {
          rating: 2,
          customerName: 'Ana',
          comment: 'No me gustó',
          status: 'PUBLIC',
          isPublished: true,
          visibility: 'PUBLIC',
        },
        metadata,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });

  it.each([0, 6, 'cero'])('rechaza el rating %s', async (rating) => {
    await expect(
      pipe.transform(
        { rating, customerName: 'Ana', comment: 'Hola' },
        metadata,
      ),
    ).rejects.toBeInstanceOf(BadRequestException);
  });
});
