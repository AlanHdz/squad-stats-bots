import { AwardCalculator } from "../award.types";
import { adictoAward } from "./adicto.award";
import { carryAward } from "./carry.award";
import { feederAward } from "./feeder.award";
import { mrWardAward } from "./mr-ward.award";
import { oneTrickAward } from "./one-trick.award";
import { rachaMalditaAward } from "./racha-maldita.award";
import { turistaAward } from "./turista.award";

export const ALL_AWARDS: readonly AwardCalculator[] = [
  carryAward,
  feederAward,
  mrWardAward,
  turistaAward,
  rachaMalditaAward,
  oneTrickAward,
  adictoAward,
];