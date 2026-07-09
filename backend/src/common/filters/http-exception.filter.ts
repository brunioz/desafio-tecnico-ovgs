import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { Response } from 'express';

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();

    if (exception instanceof Prisma.PrismaClientKnownRequestError) {
      if (exception.code === 'P2002') {
        response.status(HttpStatus.CONFLICT).json({
          statusCode: HttpStatus.CONFLICT,
          message: 'Conflito de unicidade: ja existe um registro com os mesmos dados.',
          error: 'Conflito',
          timestamp: new Date().toISOString(),
        });
        return;
      }
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const exceptionResponse = exception.getResponse();
      response.status(status).json({
        statusCode: status,
        message: this.normalizeMessage(exceptionResponse),
        error: this.translateErrorName(exception.name),
        timestamp: new Date().toISOString(),
      });
      return;
    }

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      message: 'Erro interno do servidor.',
      error: 'ErroInternoDoServidor',
      timestamp: new Date().toISOString(),
    });
  }

  private normalizeMessage(exceptionResponse: string | object) {
    if (typeof exceptionResponse === 'string') {
      return exceptionResponse;
    }

    const message = (exceptionResponse as { message?: string | string[] }).message;
    return Array.isArray(message) ? message.join(', ') : (message ?? 'Erro na requisicao.');
  }

  private translateErrorName(errorName: string) {
    const translations: Record<string, string> = {
      BadRequestException: 'RequisicaoInvalida',
      NotFoundException: 'RecursoNaoEncontrado',
      ConflictException: 'Conflito',
      InternalServerErrorException: 'ErroInternoDoServidor',
      UnauthorizedException: 'NaoAutorizado',
      ForbiddenException: 'AcessoNegado',
    };

    return translations[errorName] ?? 'ErroNaAplicacao';
  }
}
