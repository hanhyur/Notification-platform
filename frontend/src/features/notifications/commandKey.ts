import { isRecord } from '../../shared/json.ts';

export function createCommandKey() {
  let previous: { payload: string; key: string } | undefined;
  return {
    for(payload: object): string {
      const encoded = JSON.stringify(payload, (_name, value: unknown) =>
        isRecord(value) ? Object.fromEntries(Object.keys(value).sort().map(key => [key, value[key]])) : value);
      if (previous?.payload !== encoded) previous = { payload: encoded, key: crypto.randomUUID() };
      return previous.key;
    },
    reset() { previous = undefined; },
  };
}
