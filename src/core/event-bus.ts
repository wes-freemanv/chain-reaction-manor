export class EventBus<E extends Record<string, unknown>> {
  on<K extends keyof E>(_name: K, _fn: (payload: E[K]) => void): () => void {
    throw new Error('not implemented');
  }
  emit<K extends keyof E>(_name: K, _payload: E[K]): void {
    throw new Error('not implemented');
  }
}
