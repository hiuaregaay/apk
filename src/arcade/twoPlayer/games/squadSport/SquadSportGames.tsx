import React from 'react';
import { TwoPlayerGameProps } from '../../TwoPlayerProps';
import { SquadCourtEngine } from './SquadCourtEngine';
import { SQUAD_SPORT_THEMES } from './squadSportThemes';

export const SquadBasketball4v4: React.FC<TwoPlayerGameProps> = (props) => (
  <SquadCourtEngine {...props} theme={SQUAD_SPORT_THEMES.squad_basketball_4v4} />
);

export const RuneRugby4v4: React.FC<TwoPlayerGameProps> = (props) => (
  <SquadCourtEngine {...props} theme={SQUAD_SPORT_THEMES.rune_rugby_4v4} />
);

export const HoverDiscs4v4: React.FC<TwoPlayerGameProps> = (props) => (
  <SquadCourtEngine {...props} theme={SQUAD_SPORT_THEMES.hover_discs_4v4} />
);

export const MagmaPoktapok4v4: React.FC<TwoPlayerGameProps> = (props) => (
  <SquadCourtEngine {...props} theme={SQUAD_SPORT_THEMES.magma_poktapok_4v4} />
);

export const AquaPolo4v4: React.FC<TwoPlayerGameProps> = (props) => (
  <SquadCourtEngine {...props} theme={SQUAD_SPORT_THEMES.aqua_polo_4v4} />
);

export const DragonEgg4v4: React.FC<TwoPlayerGameProps> = (props) => (
  <SquadCourtEngine {...props} theme={SQUAD_SPORT_THEMES.dragon_egg_4v4} />
);
