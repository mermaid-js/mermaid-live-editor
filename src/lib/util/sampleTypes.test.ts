import { expect, it } from 'vitest';
import { describeDiagram } from './diagramTypes';
import { getSampleDiagrams, parse } from './mermaid';
import { sampleTypes } from './sampleTypes';

// Fails when mermaid ships or renames a sample: add its type and glyph to sampleTypes.
it('maps every sample diagram to a unique detected type and glyph', async () => {
  const samples = getSampleDiagrams();
  expect(Object.keys(sampleTypes).sort()).toEqual(Object.keys(samples).sort());
  const types = Object.values(sampleTypes).map(({ type }) => type);
  expect(new Set(types).size).toBe(types.length);

  for (const [name, examples] of Object.entries(samples)) {
    expect(sampleTypes[name]?.glyph, name).toBeTruthy();
    for (const { code, title } of examples) {
      const { diagramType } = await parse(code);
      expect(sampleTypes[name]?.type, `${name}: ${title}`).toBe(describeDiagram(diagramType)?.id);
    }
  }
});
