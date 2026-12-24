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
      `"pako:eNpVy7sKwkAQheFXGaZSSF4ghaDx0ghaWBkthjjJLro7y2RFJJt3lyiClofvPz3WcmEssLnJozakEQ7LkwcAmFelUdtFR90Z8nyWNhzBiedngsVkI9AZCcH6dvrpF2MEZb8dM4ZorL8OHyrf_53nBMtqSyFKOP_K4SEJVpXdG_H8L0aZE6yrhoqG8poUStJ3ghm2ai9YRL1zho7V0TixHzDDQP4o4r6qcm8NFg3dOh5eWW1OYw"`
    );
  });

  it('should serialize and deserialize with base64 serde', () => {
    expect(verifySerde(defaultState, 'base64')).toMatchInlineSnapshot(
      `"base64:eyJjb2RlIjoiZmxvd2NoYXJ0IFREXG4gICAgQVtDaHJpc3RtYXNdIC0tPnxHZXQgbW9uZXl8IEIoR28gc2hvcHBpbmcpXG4gICAgQiAtLT4gQ3tMZXQgbWUgdGhpbmt9XG4gICAgQyAtLT58T25lfCBEW0xhcHRvcF1cbiAgICBDIC0tPnxUd298IEVbaVBob25lXVxuICAgIEMgLS0-fFRocmVlfCBGW2ZhOmZhLWNhciBDYXJdXG4gICIsImdyaWQiOnRydWUsIm1lcm1haWQiOiJ7fSIsInBhblpvb20iOnRydWUsInJvdWdoIjpmYWxzZX0"`
    );
  });

  it('should serialize and deserialize with pako serde', () => {
    expect(verifySerde(defaultState, 'pako')).toMatchInlineSnapshot(
      `"pako:eNpVy7sKwkAQheFXGaZSSF4ghaDx0ghaWBkthjjJLro7y2RFJJt3lyiClofvPz3WcmEssLnJozakEQ7LkwcAmFelUdtFR90Z8nyWNhzBiedngsVkI9AZCcH6dvrpF2MEZb8dM4ZorL8OHyrf_53nBMtqSyFKOP_K4SEJVpXdG_H8L0aZE6yrhoqG8poUStJ3ghm2ai9YRL1zho7V0TixHzDDQP4o4r6qcm8NFg3dOh5eWW1OYw"`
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
