import { describe, expect, it } from 'vitest';
import { serializeState, deserializeState, type SerdeType } from './serde';
import { defaultState } from './state.svelte';
import type { State } from '#lib/types.js';

const verifySerde = (state: State, serde?: SerdeType): string => {
  const serialized = serializeState(state, serde);
  const deserialized = deserializeState(serialized);
  expect(deserialized).to.deep.equal(state);
  return serialized;
};

describe('Serde tests', () => {
  it('should serialize and deserialize with default serde', () => {
    expect(verifySerde(defaultState)).toMatchInlineSnapshot(
      `"pako:eNpVy8Fqg0AQxvFXGebUgL6Ah0Ji0lyE9pBTjYfBjO7S7M4yrkhxffdgQiA5fvz-34ytXBgL7K4ytYY0wml_9gAA27o0aofoaGggzz_TkSM48fyfYPdxFBiMhGB9v3n0uzWCcq7WjCEa6_-WB5X3_7fnBPu6ohAlNK9ymiTBobY_Rjy_i1HmBF91R0VHeUsKJWlz9phhr_aCRdSRM3SsjtaJ84IZBvK_Iu6pKmNvsOjoOvByA9VwTiM"`
    );
  });

  it('should serialize and deserialize with base64 serde', () => {
    expect(verifySerde(defaultState, 'base64')).toMatchInlineSnapshot(
      `"base64:eyJjb2RlIjoiZmxvd2NoYXJ0IFREXG4gICAgQVtDaHJpc3RtYXNdIC0tPnxHZXQgbW9uZXl8IEIoR28gc2hvcHBpbmcpXG4gICAgQiAtLT4gQ3tMZXQgbWUgdGhpbmt9XG4gICAgQyAtLT58T25lfCBEW0xhcHRvcF1cbiAgICBDIC0tPnxUd298IEVbaVBob25lXVxuICAgIEMgLS0-fFRocmVlfCBGW2ZhOmZhLWNhciBDYXJdXG4iLCJncmlkIjp0cnVlLCJtZXJtYWlkIjoie30iLCJwYW5ab29tIjp0cnVlLCJyb3VnaCI6ZmFsc2V9"`
    );
  });

  it('should serialize and deserialize with pako serde', () => {
    expect(verifySerde(defaultState, 'pako')).toMatchInlineSnapshot(
      `"pako:eNpVy8Fqg0AQxvFXGebUgL6Ah0Ji0lyE9pBTjYfBjO7S7M4yrkhxffdgQiA5fvz-34ytXBgL7K4ytYY0wml_9gAA27o0aofoaGggzz_TkSM48fyfYPdxFBiMhGB9v3n0uzWCcq7WjCEa6_-WB5X3_7fnBPu6ohAlNK9ymiTBobY_Rjy_i1HmBF91R0VHeUsKJWlz9phhr_aCRdSRM3SsjtaJ84IZBvK_Iu6pKmNvsOjoOvByA9VwTiM"`
    );
  });

  it('should throw error for unrecognized serde', () => {
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-expect-error
    expect(() => serializeState(defaultState, 'unknown')).toThrowError(
      'Unknown serde type: unknown'
    );
    expect(() => deserializeState('unknown:hello')).toThrowError('Unknown serde type: unknown');
  });
});
