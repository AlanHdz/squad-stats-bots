import { deviceAccess } from './device-access';

const verified = { playerId: 'p1', verifiedAt: new Date(), revokedAt: null };

describe('deviceAccess', () => {
  it('deja pasar a un dispositivo verificado de ese jugador', () => {
    expect(deviceAccess(verified, 'p1')).toBe('ok');
  });

  it('pide verificación si el dispositivo no existe o no está verificado', () => {
    expect(deviceAccess(null, 'p1')).toBe('unverified');
    expect(deviceAccess({ ...verified, verifiedAt: null }, 'p1')).toBe('unverified');
  });

  it('rechaza un dispositivo verificado de otro jugador', () => {
    expect(deviceAccess(verified, 'p2')).toBe('other-player');
  });

  it('el bloqueo gana aunque no esté verificado', () => {
    expect(deviceAccess({ ...verified, verifiedAt: null, revokedAt: new Date() }, 'p1')).toBe('revoked');
  });
});