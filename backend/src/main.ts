import * as dotenv from 'dotenv';
dotenv.config();

import { apiDocsEnabled, corsOrigins } from './config/runtime-policy';
import type { Request, Response, NextFunction } from 'express';
import { NestFactory } from '@nestjs/core';
import { ValidationPipe } from '@nestjs/common';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { NestExpressApplication } from '@nestjs/platform-express';

export async function bootstrap(port: number | string = process.env.PORT || 3000, host?: string) {
  const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });
  app.disable('x-powered-by');
  app.use((_req:Request,res:Response,next:NextFunction)=>{
    res.set({
      'X-Content-Type-Options':'nosniff',
      'Referrer-Policy':'no-referrer',
      'X-Frame-Options':'SAMEORIGIN',
      'Cache-Control':'private, no-store',
      'Permissions-Policy':'camera=(), microphone=(), geolocation=()',
    });
    next();
  });
  app.useBodyParser('json', { limit: '1mb' });
  app.useBodyParser('urlencoded', { limit: '100kb', extended: false });

  app.setGlobalPrefix('api/v1');

  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: false,
    }),
  );

  app.enableCors({
    origin: corsOrigins(),
    credentials: true,
  });

  if (apiDocsEnabled()) {
  const swaggerConfig = new DocumentBuilder()
    .setTitle('Hệ thống Quản lý Đào tạo Sau Đại học API')
    .setDescription('Tài liệu RESTful API cho phân hệ Đào tạo Sau Đại học & AI Tutor')
    .setVersion('1.0')
    .addBearerAuth()
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);
  }

  if (host) await app.listen(port, host);
  else await app.listen(port);
  const address = await app.getUrl();
  console.log(`Backend API đang chạy tại: ${address}/api/v1`);
  if (apiDocsEnabled()) console.log(`Swagger Documentation tại: ${address}/api/docs`);
  return app;
}

if (require.main === module) void bootstrap();
