import { APIEmbed } from "discord.js";
import { ALL_AWARDS } from "../awards/calculators";

export interface AwardRow {
  awardKey: string;
  value: number;
  games: number;
  player: { discordId: string };
}

const TIMEZONE = 'America/Monterrey';
const DAY_MS = 24 * 60 * 60 * 1000;

const shortDate = (date: Date) => date.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', timeZone: TIMEZONE });

export function buildAwardsEmbed(weekStart: Date, rows: AwardRow[]): APIEmbed {

  const sunday = new Date(weekStart.getTime() + 6 * DAY_MS);

  const fields = ALL_AWARDS.flatMap((award) => {
    const winners = rows.filter((r) => r.awardKey === award.key);
    if (winners.length === 0) return [];

    return [
      {
        name: award.title,
        value: winners
          .map((w) => `<@${w.player.discordId}> · ${award.describe(w.value)} (${w.games} partidas)`)
          .join('\n'),
      },
    ];
  });

  return {
    title: `Premios de la semana · ${shortDate(weekStart)} al ${shortDate(sunday)}`,
    description:
      fields.length > 0
        ? 'Para entrar hay que jugar mínimo 3 partidas en la semana.'
        : 'Nadie jugó 3 partidas o más esta semana. 😴',
    fields,
    color: 0xc89b3c,
  };

}