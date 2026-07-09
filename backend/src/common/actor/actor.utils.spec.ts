import { extractActor } from './actor.utils';

describe('extractActor', () => {
  it('retorna ator sistema quando o header x-actor-name nao e enviado', () => {
    expect(extractActor({})).toEqual({ actorName: 'sistema' });
  });

  it('retorna ator sistema quando o header x-actor-name vem vazio', () => {
    expect(extractActor({ 'x-actor-name': '   ' })).toEqual({ actorName: 'sistema' });
  });

  it('extrai actorName e actorId quando enviados', () => {
    expect(extractActor({ 'x-actor-name': ' usuario-teste ', 'x-actor-id': ' 42 ' })).toEqual({
      actorName: 'usuario-teste',
      actorId: '42',
    });
  });
});
