import { type INestApplication, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ServeStaticModule } from '@nestjs/serve-static';
import { join } from 'node:path';
import request from 'supertest';

import { staticSiteOptions } from './static-site.options.js';

// NestFactory y no Test.createTestingModule: el módulo elige su cargador
// (Express) al compilar y el módulo de pruebas aún no tiene servidor HTTP.
@Module({
  imports: [
    ServeStaticModule.forRoot(staticSiteOptions(join(process.cwd(), 'public'))),
  ],
})
class StaticSiteTestModule {}

describe('staticSiteOptions', () => {
  let app: INestApplication;

  beforeAll(async () => {
    app = await NestFactory.create(StaticSiteTestModule, { logger: false });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('la portada sigue en /', async () => {
    const res = await request(app.getHttpServer()).get('/').expect(200);

    expect(res.headers['content-type']).toContain('text/html');
  });

  it('los archivos de public/ se siguen sirviendo', async () => {
    await request(app.getHttpServer()).get('/index.html').expect(200);
  });

  it.each([
    '/.env',
    '/.git/config',
    '/docker-compose.yml',
    '/swagger.json',
    '/api/v1/graphql',
  ])(
    'una ruta que no existe (%s) responde 404, no la portada',
    async (path) => {
      await request(app.getHttpServer()).get(path).expect(404);
    },
  );
});
