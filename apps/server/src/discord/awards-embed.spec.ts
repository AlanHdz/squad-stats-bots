import { ALL_AWARDS } from '../awards/calculators';
import { type AwardRow, buildAwardsEmbed } from './awards-embed';

const weekStart = new Date('2026-11-23T06:00:00Z');

const title = (key: string) => ALL_AWARDS.find((a) => a.key === key)!.title;

const row = (awardKey: string, discordId: string, value: number): AwardRow => ({
  awardKey,
  value,
  games: 5,
  player: { discordId },
});

describe('buildAwardsEmbed', () => {
  it('sigue el orden de ALL_AWARDS y omite premios sin ganador', () => {
    const embed = buildAwardsEmbed(weekStart, [row('feeder', '2', 8), row('carry', '1', 4.5)]);
    expect(embed.fields?.map((f) => f.name)).toEqual([title('carry'), title('feeder')]);
  });

  it('pone a los empatados en el mismo premio', () => {
    const embed = buildAwardsEmbed(weekStart, [row('feeder', '1', 8), row('feeder', '2', 8)]);
    expect(embed.fields).toHaveLength(1);
    expect(embed.fields![0].value).toContain('<@1>');
    expect(embed.fields![0].value).toContain('<@2>');
  });

  it('avisa cuando nadie calificó', () => {
    const embed = buildAwardsEmbed(weekStart, []);
    expect(embed.fields).toEqual([]);
    expect(embed.description).toContain('Nadie');
  });

  it('muestra de lunes a domingo en hora de Monterrey', () => {
    const embed = buildAwardsEmbed(weekStart, []);
    expect(embed.title).toMatch(/23.*al 29/);
  });
});