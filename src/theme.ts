export const C = {
  bg: '#02040B',
  bg2: '#060B1A',
  panel: 'rgba(14, 26, 54, 0.72)',
  panelBorder: 'rgba(64, 156, 255, 0.22)',
  blue: '#2E9BFF',
  cyan: '#5CE1FF',
  glow: 'rgba(46, 155, 255, 0.35)',
  text: '#E6F1FF',
  dim: '#8AA0C2',
  faint: '#4A5D7E',
  ok: '#3DDC97',
  warn: '#FFB547',
  bad: '#FF5C7A',
};

export const R = { sm: 10, md: 16, lg: 24 };

export const F = {
  mono: 'Menlo',
  title: { fontSize: 22, fontWeight: '700' as const, color: C.text, letterSpacing: 1.2 },
  h2: { fontSize: 15, fontWeight: '700' as const, color: C.cyan, letterSpacing: 2, textTransform: 'uppercase' as const },
  body: { fontSize: 15, color: C.text, lineHeight: 21 },
  small: { fontSize: 12.5, color: C.dim },
};
