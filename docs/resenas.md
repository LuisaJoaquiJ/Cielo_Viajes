# Opiniones de clientes

El cliente deja una calificación, su nombre y un comentario. Puede adjuntar hasta 4 fotos. El servidor decide si la opinión se publica. El formulario no envía, y la API no acepta, un campo de estado.

| Estrellas | Qué pasa | Quién la ve |
|---|---|---|
| 4 o 5 | Se guarda con `visibility = PUBLIC` y `isPublished = true` | La sección de opiniones de la página de inicio |
| 1, 2 o 3 | Se guarda con `visibility = INTERNAL` y `isPublished = false` | Solo administradores y agentes, en Reseñas |

En los dos casos el cliente ve el mismo mensaje de agradecimiento. La respuesta no dice si la opinión quedó pública o interna.

No hace falta iniciar sesión para opinar. Si la petición trae un JWT válido, la opinión queda ligada a esa cuenta. Un token vencido no bloquea el envío. Para frenar spam hay un límite por IP (por defecto 5 opiniones por hora, en memoria de ese proceso) y un campo oculto `company`: si viene con texto, no se guarda nada y la respuesta sigue siendo el agradecimiento.

La IP es la que Express ya resolvió (`req.ip`), nunca el primer valor de `X-Forwarded-For`, porque ese lo puede inventar quien envía el formulario. El límite se comprueba antes de leer las fotos, así un envío de más no reserva memoria. En local no hace falta nada más. En Render hay un proxy delante: pon `TRUST_PROXY=1` para que Express use el salto que añade la plataforma (el de la derecha) y ignore los que vengan escritos por delante. `TRUST_PROXY=true` no se acepta, porque confiaría en todos los saltos.

## Dónde está cada parte

| Pieza | Ruta |
|---|---|
| Regla de estrellas → estado | `src/modules/reviews/review-visibility.ts` |
| API | `src/modules/reviews/reviews.controller.ts` y `reviews.service.ts` |
| Validación del formulario | `src/modules/reviews/dto/create-review.dto.ts` |
| Guardar fotos | `src/modules/reviews/storage/` |
| Formulario | `mi-frontend/components/reviews/ReviewForm.tsx` |
| Lista pública | `mi-frontend/components/reviews/PublicReviewList.tsx` |
| Sección del inicio | `mi-frontend/components/reviews/HomeReviewsSection.tsx` |
| Bandeja interna | `mi-frontend/components/reviews/InternalReviewsPanel.tsx` |
| Páginas del equipo | `mi-frontend/app/admin/resenas/page.tsx` y `mi-frontend/app/agente/resenas/page.tsx` |
| Cliente HTTP | `mi-frontend/lib/api.ts` (`reviewsApi`) |

La página de inicio (`mi-frontend/app/page.tsx`) importa `HomeReviewsSection` y se la pasa a `PublicHomePage` en la prop `reviewsSlot`. Esa sección queda arriba del pie de página. Dentro junta la lista pública y el formulario.

## Fotos

El navegador manda las fotos en `multipart/form-data`, campo `photos`. Antes de guardar, el API mira los primeros bytes del archivo. Solo acepta JPEG, PNG, WEBP y GIF. Un `.jpg` que en realidad es HTML se rechaza. El tope por archivo es `REVIEW_MAX_PHOTO_BYTES` (5 MB) y el tope de cantidad es `REVIEW_MAX_PHOTOS` (4).

Hay dos formas de guardarlas. El código elige con `STORAGE_DRIVER`.

### Local (tu computador)

```
STORAGE_DRIVER=local
APP_PUBLIC_URL=http://localhost:3001
LOCAL_UPLOAD_DIR=uploads/reviews
```

`APP_PUBLIC_URL` es el origen del API, sin `/api` al final. Los archivos quedan en `uploads/reviews` y se sirven en `/api/reviews/media/<archivo>`. La carpeta `uploads` no se sube a git.

En Render este modo no sirve para producción: el disco del servicio se borra en cada deploy y las fotos desaparecen.

### Objeto persistente (Render, Vercel no guarda estos archivos)

Usa `STORAGE_DRIVER=s3`. Sirve para Supabase Storage, Amazon S3, Cloudflare R2 o MinIO, porque todos hablan el protocolo S3.

Recomendación: un bucket público en Supabase Storage. El plan gratuito alcanza para las fotos de la agencia y no se borra cuando Render vuelve a desplegar.

1. En Supabase crea un bucket, por ejemplo `review-photos`, y márcalo como público.
2. En Storage → S3 Access Keys crea una access key. No uses la `service_role` del proyecto en el frontend. Estas claves solo van en el servicio del API, en Render.
3. En el servicio del API (Render) define:

```
STORAGE_DRIVER=s3
S3_ENDPOINT=https://<project-ref>.supabase.co/storage/v1/s3
S3_REGION=us-east-1
S3_BUCKET=review-photos
S3_ACCESS_KEY_ID=...
S3_SECRET_ACCESS_KEY=...
S3_PUBLIC_BASE_URL=https://<project-ref>.supabase.co/storage/v1/object/public/review-photos
S3_FORCE_PATH_STYLE=true
APP_PUBLIC_URL=https://<tu-api>.onrender.com
```

`S3_REGION` es la región del proyecto de Supabase si no es `us-east-1`. `S3_PUBLIC_BASE_URL` es la URL pública del bucket, sin barra al final. La foto queda en `reviews/<id>.jpg` dentro de ese bucket.

Para Amazon S3 suele hacer falta `S3_FORCE_PATH_STYLE=false` y, si el bucket no es público por política, `S3_OBJECT_ACL=public-read`. En Supabase deja `S3_OBJECT_ACL` vacía.

El frontend no necesita variables nuevas. Las fotos llegan con una URL absoluta. `NEXT_PUBLIC_API_URL` sigue apuntando al API.

## Qué hay que hacer a mano

1. En la base de datos del API: `npx prisma migrate deploy`. Esto crea `customerName`, `visibility`, el seguimiento interno y la tabla `review_photos`.
2. En Render, variables del API: las de la tabla de arriba. Sin `STORAGE_DRIVER=s3` las fotos se pierden en el próximo deploy.
3. Vercel no guarda las fotos. No hace falta una variable nueva allí, salvo que la URL del API cambie.
4. Reinicia el API después de cambiar las variables. `REVIEW_MAX_PHOTOS` y el límite de peso se leen al arrancar.

El límite de envíos vive en la memoria del proceso y usa la IP de la conexión (o la que deja el proxy si `TRUST_PROXY=1`). Si más adelante hay varias instancias del API, cada una cuenta por separado. Para este tamaño de agencia, con una instancia, es suficiente.
