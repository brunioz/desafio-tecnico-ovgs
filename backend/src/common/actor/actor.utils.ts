export interface ActorContext {
  actorId?: string;
  actorName: string;
}

export function extractActor(headers: Record<string, unknown>): ActorContext {
  const actorName = String(headers['x-actor-name'] ?? '').trim();
  const actorId = String(headers['x-actor-id'] ?? '').trim() || undefined;

  if (!actorName) {
    return { actorName: 'sistema' };
  }

  return { actorId, actorName };
}
