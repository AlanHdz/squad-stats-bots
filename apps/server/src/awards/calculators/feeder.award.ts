import { average } from "../award-math";
import { AwardCalculator } from "../award.types";

export const feederAward: AwardCalculator = {
  key: 'feeder',
  title: 'El Feeder',
  better: 'max',
  score: (games) => average(games.map((g) => g.deaths)),
  describe: (value) => `${value.toFixed(1)} muertes por partida`
}