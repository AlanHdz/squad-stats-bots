import type { GameView, PlayerLine } from '../../lib/api';

export interface TeamView {
  id: number;
  name: string;
  win: boolean;
  players: PlayerLine[];
  kills: number;
  damage: number;
  gold: number;
}

export function teamName(id: number): string {
  return id === 100 ? 'Equipo azul' : id === 200 ? 'Equipo rojo' : `Equipo ${id}`;
}

export function teamsOf(game: GameView): TeamView[] {
  const ids = [...new Set(game.players.map((p) => p.teamId))].sort((a, b) => a - b);
  return ids.map((id) => {
    const players = game.players.filter((p) => p.teamId === id);
    return {
      id,
      name: teamName(id),
      win: players.some((p) => p.win),
      players,
      kills: players.reduce((acc, p) => acc + p.kills, 0),
      damage: players.reduce((acc, p) => acc + p.damage, 0),
      gold: players.reduce((acc, p) => acc + p.gold, 0),
    };
  });
}

const PALETTE = ['#f2c24f', '#33d6f2', '#3ee59b', '#9b6bff', '#ff8a4c', '#ff5f7a', '#6fa8ff', '#e48cff', '#b6f24f', '#ffdf86'];

export function playerColor(index: number): string {
  return PALETTE[index % PALETTE.length];
}
