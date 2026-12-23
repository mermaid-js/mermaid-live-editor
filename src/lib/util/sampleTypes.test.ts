import { expect, it } from 'vitest';
import { describeDiagram } from './diagramTypes';
import { getSampleDiagrams, parse } from './mermaid';
import { sampleTypes } from './sampleTypes';

// Fails when mermaid ships or renames a sample: add its type and glyph to sampleTypes.
it('knows the detected type of every sample diagram', async () => {
  for (const [name, examples] of Object.entries(getSampleDiagrams())) {
    for (const { code, title } of examples) {
      const { diagramType } = await parse(code);
      expect(sampleTypes[name]?.type, `${name}: ${title}`).toBe(describeDiagram(diagramType)?.id);
    }
  }
});
