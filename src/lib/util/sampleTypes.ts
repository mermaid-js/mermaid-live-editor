/**
 * The diagram type and line drawing for each sample, keyed by its display name.
 * Glyphs are stroked paths in a 32×24 viewBox that sketch what the diagram looks like.
 */
export const sampleTypes: Record<string, { type: string; glyph: string }> = {
  Architecture: {
    glyph: 'M3 3h26v18H3zM7 9h6v6H7zM19 9h6v6h-6zM13 12h6',
    type: 'architecture'
  },
  Block: {
    glyph: 'M3 4h12v7H3zM18 4h11v7H18zM3 14h7v7H3zM13 14h16v7H13z',
    type: 'block'
  },
  C4: {
    glyph:
      'M4 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0M2 19v-3a3 3 0 0 1 3-3h4a3 3 0 0 1 3 3v3zM12 16h6M18 8h12v12H18zM21 12h6M21 15h4',
    type: 'c4'
  },
  Class: {
    glyph: 'M8 2h16v20H8zM8 7h16M8 14h16M13 4.5h6M11 10.5h7M11 18h9',
    type: 'class'
  },
  'Cynefin Framework': {
    glyph:
      'M3 3h26v18H3zM16 3c-2 3 1 4 0 6M16 15c-1 2 2 3 0 6M3 12h9M20 12h9M12 12a4 3 0 1 0 8 0 4 3 0 1 0-8 0',
    type: 'cynefin'
  },
  'Entity Relationship': {
    glyph: 'M2 6h9v12H2zM2 10h9M21 6h9v12h-9zM21 10h9M11 14h10M17 14l4-3M17 14l4 3',
    type: 'er'
  },
  'Event Modeling': {
    glyph: 'M2 8.3h28M2 15.7h28M4 2h6v4H4zM12 10h6v4h-6zM20 18h6v4h-6zM10 4h5v6M18 12h5v6',
    type: 'eventmodeling'
  },
  Flowchart: {
    glyph: 'M11 3h10v5H11zM16 8v4M6 16v-4h20v4M2 16h8v5H2zM22 16h8v5h-8z',
    type: 'flowchart'
  },
  Gantt: {
    glyph: 'M3 3h12v4H3zM10 10h11v4H10zM18 17h11v4H18z',
    type: 'gantt'
  },
  Git: {
    glyph:
      'M4 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M14 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M24 7a2 2 0 1 0 4 0 2 2 0 1 0-4 0M14 18a2 2 0 1 0 4 0 2 2 0 1 0-4 0M8 7h6M18 7h6M7 8.7c2 5 3 9.3 7 9.3M18 18c4 0 5-4.3 7-9.3',
    type: 'gitGraph'
  },
  Ishikawa: {
    glyph: 'M2 12h22M24 8l6 4-6 4zM7 4l4 8M15 4l4 8M7 20l4-8M15 20l4-8',
    type: 'ishikawa'
  },
  JSON: {
    glyph:
      'M9 3H8a3 3 0 0 0-3 3v3a3 3 0 0 1-2 3 3 3 0 0 1 2 3v3a3 3 0 0 0 3 3h1M23 3h1a3 3 0 0 1 3 3v3a3 3 0 0 0 2 3 3 3 0 0 0-2 3v3a3 3 0 0 1-3 3h-1M11 9h10M11 15h6',
    type: 'json'
  },
  Kanban: {
    glyph:
      'M3 3h7v18H3zM12.5 3h7v18h-7zM22 3h7v18h-7zM5 7h3M5 11h3M14.5 7h3M24 7h3M24 11h3M24 15h3',
    type: 'kanban'
  },
  Mindmap: {
    glyph:
      'M12 12a4 3 0 1 0 8 0 4 3 0 1 0-8 0M13 10c-3-2-3-5-9-5M13 14c-3 2-3 5-9 5M19 10c3-2 3-5 9-5M19 14c3 2 3 5 9 5M20 12h8',
    type: 'mindmap'
  },
  Packet: {
    glyph: 'M2 5h28v14H2zM2 12h28M9 5v7M16 5v14M23 12v7',
    type: 'packet'
  },
  Pie: {
    glyph: 'M15 13V4a9 9 0 1 0 9 9zM19 9V2.5A7 7 0 0 1 25.5 9z',
    type: 'pie'
  },
  Quadrant: {
    glyph: 'M5 3h22v18H5zM16 3v18M5 12h22M10 8h.01M20 6h.01M20 17h.01M23 8.5h.01',
    type: 'quadrantChart'
  },
  Radar: {
    glyph: 'M16 2l10 7.3L22.2 21H9.8L6 9.3zM16 7l6 4-3 6h-6l-2-6z',
    type: 'radar'
  },
  'Railroad (ABNF)': {
    glyph: 'M2 15h8M10 11h12v8H10zM22 15h8M25 15c3 0 3-9 0-9H7c-3 0-3 9 0 9',
    type: 'railroadAbnf'
  },
  'Railroad (EBNF)': {
    glyph: 'M2 6h9M11 3h10v6H11zM21 6h9M5 6c3 0 1 12 4 12h2M11 15h10v6H11zM21 18h2c3 0 1-12 4-12',
    type: 'railroadEbnf'
  },
  'Railroad (IR)': {
    glyph: 'M2 12h5M7 8h7v8H7zM14 12h4M18 8h7v8h-7zM25 12h5',
    type: 'railroad'
  },
  'Railroad (PEG)': {
    glyph:
      'M2 9h8M14 5h4a4 4 0 0 1 0 8h-4a4 4 0 0 1 0-8zM22 9h8M5 9c3 0 1 10 4 10h14c3 0 1-10 4-10',
    type: 'railroadPeg'
  },
  Requirement: {
    glyph: 'M3 5h12v14H3zM6 12l2 2.5 4-5M15 12h6M21 7h8v10h-8z',
    type: 'requirement'
  },
  Sankey: {
    glyph: 'M3 3v18M29 3v7M29 14v7M3 5h26M3 10c13 0 13-2 26-2M3 14c13 0 13 2 26 2M3 19h26',
    type: 'sankey'
  },
  Sequence: {
    glyph:
      'M4 3h6v4H4zM22 3h6v4h-6zM7 7v15M25 7v15M7 12h18M22 9.5l3 2.5-3 2.5M25 18H7M10 15.5L7 18l3 2.5',
    type: 'sequence'
  },
  State: {
    glyph:
      'M2 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 12h4M13 8h6a3 3 0 0 1 3 3v2a3 3 0 0 1-3 3h-6a3 3 0 0 1-3-3v-2a3 3 0 0 1 3-3zM22 12h2M24 12a3 3 0 1 0 6 0 3 3 0 1 0-6 0M27 12h.01',
    type: 'state'
  },
  Swimlane: {
    glyph: 'M2 3h28v18H2zM7 3v18M2 12h28M10 5.5h6v4h-6zM20 14.5h6v4h-6zM16 7.5h7v7',
    type: 'swimlane'
  },
  Timeline: {
    glyph: 'M2 12h28M7 12V7M16 12v5M25 12V7M4 3h6v4H4zM13 17h6v4h-6zM22 3h6v4h-6z',
    type: 'timeline'
  },
  TreeView: {
    glyph: 'M3 4h10M6 4v14h6M6 11h6M15 11h12M15 18h9',
    type: 'treeView'
  },
  Treemap: {
    glyph: 'M3 3h26v18H3zM16 3v18M16 11h13M22 11v10M3 15h13',
    type: 'treemap'
  },
  'Use Case': {
    glyph:
      'M4 6a2 2 0 1 0 4 0 2 2 0 1 0-4 0M6 8v6M2.5 10.5h7M6 14l-3 5M6 14l3 5M11 12h4M15 12a7.5 5 0 1 0 15 0 7.5 5 0 1 0-15 0',
    type: 'usecase'
  },
  'User Journey': {
    glyph: 'M9 9a7 7 0 1 0 14 0 7 7 0 1 0-14 0M13.5 7h.01M18.5 7h.01M13 11c2 2 4 2 6 0M3 21h26',
    type: 'journey'
  },
  Venn: {
    glyph: 'M5 12a7 7 0 1 0 14 0 7 7 0 1 0-14 0M13 12a7 7 0 1 0 14 0 7 7 0 1 0-14 0',
    type: 'venn'
  },
  'Wardley Maps': {
    glyph:
      'M4 3v18h25M12.5 6a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M8.5 14a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M19.5 12a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M24.5 17a1.5 1.5 0 1 0 3 0 1.5 1.5 0 1 0-3 0M13.4 7.4l-2.8 5.2M15.1 7l4.8 4M22.1 13l2.8 3',
    type: 'wardley'
  },
  XY: {
    glyph: 'M4 3v18h25M8 21v-6h4v6M15 21V10h4v11M22 21V6h4v15',
    type: 'xychart'
  },
  YAML: {
    glyph: 'M4 5h9M8 12h5M16 12h11M8 19h5M16 19h8',
    type: 'yaml'
  },
  ZenUML: {
    glyph:
      'M3 2h8v4H3zM21 2h8v4h-8zM7 6v3M25 6v5M5.5 9h3v13h-3zM23.5 11h3v7h-3zM8.5 14h15M20.5 11.5l3 2.5-3 2.5',
    type: 'zenuml'
  }
};
