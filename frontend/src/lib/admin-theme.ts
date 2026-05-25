import { createTheme, MantineColorsTuple } from '@mantine/core';

const teal: MantineColorsTuple = [
  '#e0faf8', '#b3f3ee', '#80ebe3', '#4de3d8',
  '#26dcce', '#00c5b5', '#00b0a2', '#00968a',
  '#007d73', '#00635c',
];

const navy: MantineColorsTuple = [
  '#e8ecf5', '#c5cfе5', '#9fb0d3', '#7891c0',
  '#5878b2', '#3a60a3', '#2d5094', '#234285',
  '#1a3370', '#0f1c3a',
];

export const theme = createTheme({
  primaryColor: 'teal',
  colors: { teal, navy },
  fontFamily: "'Golos Text', 'Inter', sans-serif",
  headings: {
    fontFamily: "'Golos Text', 'Inter', sans-serif",
    fontWeight: '600',
  },
  radius: { sm: '6px', md: '10px', lg: '14px', xl: '20px' },
  shadows: {
    sm: '0 1px 4px rgba(15,28,58,0.08)',
    md: '0 4px 16px rgba(15,28,58,0.10)',
    lg: '0 8px 32px rgba(15,28,58,0.12)',
  },
  components: {
    Button: {
      defaultProps: { radius: 'md' },
    },
    Card: {
      defaultProps: { radius: 'md', shadow: 'sm' },
    },
    TextInput: {
      defaultProps: { radius: 'md' },
    },
    Select: {
      defaultProps: { radius: 'md' },
    },
    Textarea: {
      defaultProps: { radius: 'md' },
    },
  },
});
