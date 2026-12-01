import { average } from "../award-math";
import { AwardCalculator } from "../award.types";

export const mrWardAward: AwardCalculator = {
  key: 'mr-ward',
  title: 'Mr. Ward',
  better: 'max',
  score: (games) => average(games.map((g) => g.visionScore)),
  describe: (value) => `${value.toFixed(1)} de visión por partida`
}