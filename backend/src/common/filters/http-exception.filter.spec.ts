import { BadRequestException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { HttpExceptionFilter } from './http-exception.filter';

function createHost(response: { status: jest.Mock; json: jest.Mock }) {
  return {
    switchToHttp: () => ({
      getResponse: () => response,
    }),
  } as any;
}

describe('HttpExceptionFilter', () => {
  it('mapeia P2002 (unicidade) para 409 com formato padrao', () => {
    const filter = new HttpExceptionFilter();
    const response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };

    const prismaError = new Prisma.PrismaClientKnownRequestError('Unique constraint', {
      code: 'P2002',
      clientVersion: 'test',
      meta: {},
    } as any);

    filter.catch(prismaError, createHost(response as any));

    expect(response.status).toHaveBeenCalledWith(409);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 409,
        error: 'Conflito',
        message: expect.any(String),
        timestamp: expect.any(String),
      }),
    );
  });

  it('formata BadRequestException no padrao da API', () => {
    const filter = new HttpExceptionFilter();
    const response = {
      status: jest.fn().mockReturnThis(),
      json: jest.fn(),
    };

    filter.catch(new BadRequestException(['campo A obrigatorio', 'campo B invalido']), createHost(response as any));

    expect(response.status).toHaveBeenCalledWith(400);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({
        statusCode: 400,
        error: 'RequisicaoInvalida',
        message: 'campo A obrigatorio, campo B invalido',
        timestamp: expect.any(String),
      }),
    );
  });
});

