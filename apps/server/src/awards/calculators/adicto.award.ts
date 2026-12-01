import { AwardCalculator } from "../award.types";

export const adictoAward: AwardCalculator = {
  key: 'adicto',
  title: 'El Adicto',
  better: 'max',
  score: (games) => games.reduce((sum, g) => sum + g.durationSec, 0) / 3600,
  describe: (value) => `${value.toFixed(1)} horas jugadas`
}