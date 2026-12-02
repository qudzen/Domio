import helmet from 'helmet';

type HelmetOptions = Parameters<typeof helmet>[0];

export const helmetOptions: HelmetOptions = {
  crossOriginResourcePolicy: { policy: 'cross-origin' },
};

export const docsHelmetOptions: HelmetOptions = {
  contentSecurityPolicy: false,
  crossOriginResourcePolicy: { policy: 'cross-origin' },
};

export function helmetForPath(path: string): HelmetOptions {
  const isDocs = path.startsWith('/api/docs') || path.startsWith('/docs');
  return isDocs ? docsHelmetOptions : helmetOptions;
}
