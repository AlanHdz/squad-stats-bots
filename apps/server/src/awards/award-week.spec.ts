import { previousWeekStart, weekEndOf, weekStartOf } from './award-week';

const mty = (iso: string) => new Date(`${iso}-06:00`);

describe('weekStartOf', () => {
  it('un miércoles cae en el lunes 00:00 de Monterrey de esa semana', () => {
    expect(weekStartOf(mty('2026-12-02T15:00:00'))).toEqual(mty('2026-11-30T00:00:00'));
  });

  it('el lunes justo a las 00:00 es el inicio de su propia semana', () => {
    expect(weekStartOf(mty('2026-12-07T00:00:00'))).toEqual(mty('2026-12-07T00:00:00'));
  });

  it('domingo 23:30 en Monterrey sigue siendo la semana anterior aunque en UTC ya sea lunes', () => {
    expect(weekStartOf(mty('2026-12-13T23:30:00'))).toEqual(mty('2026-12-07T00:00:00'));
  });
});

describe('previousWeekStart', () => {
  it('el cron del lunes 14 a las 10:00 premia la semana del lunes 7', () => {
    const weekStart = previousWeekStart(mty('2026-12-14T10:00:00'));
    expect(weekStart).toEqual(mty('2026-12-07T00:00:00'));
    expect(weekEndOf(weekStart)).toEqual(mty('2026-12-14T00:00:00'));
  });

  it('un martes también premia la semana anterior completa, no la que está en curso', () => {
    expect(previousWeekStart(mty('2026-12-15T10:00:00'))).toEqual(mty('2026-12-07T00:00:00'));
  });
});