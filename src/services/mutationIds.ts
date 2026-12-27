/**
 * Tracks client-originated mutation IDs to prevent circular onSnapshot write/hydrate loops.
 */
const pendingMutationIds = new Set<string>();

export function createMutationId(): string {
  const id = `mut_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  pendingMutationIds.add(id);
  // Bounded memory cleanup
  if (pendingMutationIds.size > 300) {
    const first = pendingMutationIds.values().next().value;
    if (first) pendingMutationIds.delete(first);
  }
  return id;
}

export function isLocalMutationEcho(mutationId?: string): boolean {
  if (!mutationId) return false;
  return pendingMutationIds.has(mutationId);
}
