import {
  ArgumentsHost,
  Catch,
  ExceptionFilter,
  HttpException,
} from '@nestjs/common';
import type { Response } from 'express';
import { MulterError } from 'multer';
import { REVIEW_MAX_PHOTO_BYTES, REVIEW_MAX_PHOTOS } from './review.constants';

@Catch(HttpException, MulterError)
export class ReviewUploadExceptionFilter implements ExceptionFilter {
  catch(exception: HttpException | MulterError, host: ArgumentsHost) {
    const response = host.switchToHttp().getResponse<Response>();

    if (exception instanceof MulterError) {
      const message = messageForUpload(exception.code);
      response.status(400).json({ success: false, statusCode: 400, message });
      return;
    }

    const status = exception.getStatus();
    const body = exception.getResponse();
    const raw =
      typeof body === 'string'
        ? body
        : ((body as { message?: string | string[] }).message ??
          exception.message);
    const text = Array.isArray(raw) ? raw.join(' ') : String(raw);
    const localized = messageForUpload(text);

    response.status(localized ? 400 : status).json({
      success: false,
      statusCode: localized ? 400 : status,
      message: localized ?? raw,
    });
  }
}

export function messageForUpload(codeOrMessage: string): string | null {
  const maxMb = Math.round(REVIEW_MAX_PHOTO_BYTES / (1024 * 1024));
  if (
    codeOrMessage === 'LIMIT_FILE_SIZE' ||
    codeOrMessage.startsWith('File too large')
  ) {
    return `Cada foto puede pesar como máximo ${maxMb} MB.`;
  }
  if (
    codeOrMessage === 'LIMIT_FILE_COUNT' ||
    codeOrMessage === 'LIMIT_UNEXPECTED_FILE' ||
    codeOrMessage.startsWith('Too many files') ||
    codeOrMessage.startsWith('Unexpected field')
  ) {
    return `Puedes adjuntar hasta ${REVIEW_MAX_PHOTOS} fotos.`;
  }
  if (codeOrMessage.startsWith('LIMIT_')) {
    return 'No pudimos recibir las fotos. Inténtalo de nuevo.';
  }
  return null;
}
