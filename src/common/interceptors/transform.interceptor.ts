import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  StreamableFile,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  timestamp: string;
  path: string;
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<
  T,
  ApiResponse<T> | StreamableFile
> {
  intercept(
    context: ExecutionContext,
    next: CallHandler,
  ): Observable<ApiResponse<T> | StreamableFile> {
    const requestPath = readRequestPath(context.switchToHttp().getRequest());
    return next.handle().pipe(
      map((data: T | StreamableFile) => {
        // Las fotos se devuelven como archivo, sin el sobre JSON.
        if (data instanceof StreamableFile) {
          return data;
        }

        return {
          success: true,
          data,
          timestamp: new Date().toISOString(),
          path: requestPath,
        };
      }),
    );
  }
}

function readRequestPath(request: unknown): string {
  if (
    typeof request === 'object' &&
    request !== null &&
    'url' in request &&
    typeof request.url === 'string'
  ) {
    return request.url;
  }

  return '';
}
