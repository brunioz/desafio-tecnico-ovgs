import { ValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { DocumentBuilder, SwaggerModule } from '@nestjs/swagger';
import { AppModule } from './app.module';
import { HttpExceptionFilter } from './common/filters/http-exception.filter';

async function bootstrap() {
  const app = await NestFactory.create(AppModule);

  app.setGlobalPrefix('api/v1');
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      transform: true,
      forbidNonWhitelisted: true,
    }),
  );
  app.useGlobalFilters(new HttpExceptionFilter());
  app.enableCors({
    origin: process.env.FRONTEND_URL ?? '*',
  });

  const swaggerConfig = new DocumentBuilder()
    .setTitle('OVGS API')
    .setDescription('API para gestao do ciclo de vida de Ordens de Venda.')
    .setVersion('1.0')
    .addTag('Clientes', 'Operacoes de cadastro e consulta de clientes.')
    .addTag('Tipos de Transporte', 'Operacoes de cadastro e consulta dos tipos de transporte.')
    .addTag('Itens', 'Operacoes de cadastro e consulta de itens.')
    .addTag('Ordens de Venda', 'Operacoes de criacao, consulta, monitoramento e atualizacao de OVs.')
    .addTag('Auditoria', 'Consulta de eventos de auditoria do sistema.')
    .addApiKey({ type: 'apiKey', name: 'x-actor-name', in: 'header' }, 'actor-name')
    .build();

  const document = SwaggerModule.createDocument(app, swaggerConfig);
  SwaggerModule.setup('api/docs', app, document);

  await app.listen(process.env.PORT ?? 3000);
}

bootstrap();
