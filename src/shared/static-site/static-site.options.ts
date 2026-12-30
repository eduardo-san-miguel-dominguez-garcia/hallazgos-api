import type { ServeStaticModuleOptions } from '@nestjs/serve-static';

/**
 * Archivos de `public/` (logo de los correos, imágenes) y la portada de la
 * API solo en `/`. Antes cualquier ruta desconocida respondía 200 con la
 * portada: escáneres que buscan `/.env`, `/.git/config` o `/swagger.json`
 * creían haberlos encontrado (dic-2026). Ahora reciben 404.
 */
export const staticSiteOptions = (
  rootPath: string,
): ServeStaticModuleOptions => ({
  rootPath,
  renderPath: '/',
});
