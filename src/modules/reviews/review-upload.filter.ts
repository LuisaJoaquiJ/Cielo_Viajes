import { ArgumentsHost, Catch, ExceptionFilter } from '@nestjs/common';
import { MulterError } from 'multer';
import type { Response } from 'express';
import { REVIEW_MAX_PHOTO_BYTES, REVIEW_MAX_PHOTOS } from './review.constants';

@Catch(MulterError)
export class ReviewUploadExceptionFilter implements ExceptionFilter {
  catch(exception: MulterError, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();
    const maxMb = Math.round(REVIEW_MAX_PHOTO_BYTES / (1024 * 1024));
    const message =
      exception.code === 'LIMIT_FILE_SIZE'
        ? `Cada foto puede pesar como máximo ${maxMb} MB.`
        : exception.code === 'LIMIT_FILE_COUNT' ||
            exception.code === 'LIMIT_UNEXPECTED_FILE'
          ? `Puedes adjuntar hasta ${REVIEW_MAX_PHOTOS} fotos.`
          : 'No pudimos recibir las fotos. Inténtalo de nuevo.';

    response.status(400).json({
      success: false,
      statusCode: 400,
      message,
    });
  }
}
