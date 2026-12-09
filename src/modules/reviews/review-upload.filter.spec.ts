import {
  ArgumentsHost,
  BadRequestException,
  PayloadTooLargeException,
} from '@nestjs/common';
import { MulterError } from 'multer';
import {
  ReviewUploadExceptionFilter,
  messageForUpload,
} from './review-upload.filter';

describe('ReviewUploadExceptionFilter', () => {
  function host() {
    const json = jest.fn<void, [{ message: unknown }]>();
    const status = jest.fn(() => ({ json }));
    const argumentsHost = {
      switchToHttp: () => ({ getResponse: () => ({ status }) }),
    } as unknown as ArgumentsHost;
    return { argumentsHost, status, json };
  }

  it('traduce el error que Nest ya convirtió desde Multer', () => {
    const { argumentsHost, status, json } = host();
    new ReviewUploadExceptionFilter().catch(
      new PayloadTooLargeException('File too large'),
      argumentsHost,
    );

    expect(status).toHaveBeenCalledWith(400);
    expect(json).toHaveBeenCalledWith(
      expect.objectContaining({
        message: messageForUpload('File too large'),
      }),
    );
  });

  it('traduce un archivo de más y deja pasar la validación del formulario', () => {
    const filter = new ReviewUploadExceptionFilter();
    const tooMany = host();
    filter.catch(
      new BadRequestException('Too many files'),
      tooMany.argumentsHost,
    );
    expect(tooMany.json.mock.calls[0][0].message).toContain('adjuntar hasta');

    const validation = host();
    filter.catch(
      new BadRequestException(['customerName should not be empty']),
      validation.argumentsHost,
    );
    expect(validation.status).toHaveBeenCalledWith(400);
    expect(validation.json.mock.calls[0][0].message).toEqual([
      'customerName should not be empty',
    ]);
  });

  it('sigue cubriendo un MulterError si llega sin convertir', () => {
    const { argumentsHost, json } = host();
    const error = new MulterError('LIMIT_FILE_SIZE');
    new ReviewUploadExceptionFilter().catch(error, argumentsHost);
    expect(json.mock.calls[0][0].message).toContain('MB');
  });
});
