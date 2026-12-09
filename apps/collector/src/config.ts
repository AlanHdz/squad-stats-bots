function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Falta la variable ${name}`);
  return value;
}

export const SERVER_URL = required('COLLECTOR_SERVER_URL').replace(/\/+$/, '');
export const APP_KEY = required('COLLECTOR_APP_KEY');
export const VERSION = '0.1.0';
export const IS_RELEASE = process.env.COLLECTOR_BUILD === 'release';