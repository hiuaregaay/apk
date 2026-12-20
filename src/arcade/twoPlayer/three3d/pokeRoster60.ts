export interface PokePartSpec {
  kind: 'circle' | 'rect';
  dx: number;
  dy: number;
  rx: number;
  ry?: number;
}

export interface PokeSpecies {
  id: number;
  name: string;
  type: string;
  colorHex: string;
  colorNum: number;
  w: number;
  h: number;
  artUrl: string;
  fallbackParts: PokePartSpec[];
  silhouetteParts?: PokePartSpec[];
}

export const POKE_TYPE_COLORS: Record<string, { hex: string; num: number }> = {
  electric: { hex: '#FACC15', num: 0xfacc15 },
  fire: { hex: '#F97316', num: 0xf97316 },
  water: { hex: '#38BDF8', num: 0x38bdf8 },
  grass: { hex: '#22C55E', num: 0x22c55e },
  ghost: { hex: '#A855F7', num: 0xa855f7 },
  psychic: { hex: '#EC4899', num: 0xec4899 },
  dragon: { hex: '#F59E0B', num: 0xf59e0b },
  fairy: { hex: '#F472B6', num: 0xf472b6 },
  fighting: { hex: '#EF4444', num: 0xef4444 },
  normal: { hex: '#FDE68A', num: 0xfde68a },
  bug: { hex: '#84CC16', num: 0x84cc16 },
  ground: { hex: '#D97706', num: 0xd97706 },
  dark: { hex: '#475569', num: 0x475569 },
  rock: { hex: '#A8A29E', num: 0xa8a29e },
};

const spec = (
  id: number,
  name: string,
  type: string,
  w: number,
  h: number,
  fallbackParts?: PokePartSpec[],
): PokeSpecies => {
  const pal = POKE_TYPE_COLORS[type] ?? POKE_TYPE_COLORS.normal;
  return {
    id,
    name,
    type,
    colorHex: pal.hex,
    colorNum: pal.num,
    w,
    h,
    artUrl: `/assets/pokemon/${id}.png`,
    fallbackParts: fallbackParts ?? [
      { kind: 'rect', dx: 0, dy: 0.08, rx: 0.72, ry: 0.74 },
    ],
  };
};

/** 60 offline-bundled official Pokémon figures (loaded strictly from local /assets/pokemon/{id}.png) */
export const OFFLINE_POKE_ROSTER_60: PokeSpecies[] = [
  spec(25, 'PIKACHU', 'electric', 1.38, 1.44, [{ kind: 'rect', dx: 0, dy: 0.14, rx: 0.64, ry: 0.62 }, { kind: 'circle', dx: -0.22, dy: -0.32, rx: 0.15 }, { kind: 'circle', dx: 0.22, dy: -0.32, rx: 0.15 }]),
  spec(1, 'BULBASAUR', 'grass', 1.56, 1.3, [{ kind: 'rect', dx: 0, dy: 0.15, rx: 0.82, ry: 0.6 }, { kind: 'circle', dx: 0.1, dy: -0.22, rx: 0.26 }]),
  spec(4, 'CHARMANDER', 'fire', 1.38, 1.46, [{ kind: 'rect', dx: -0.04, dy: 0.12, rx: 0.62, ry: 0.66 }, { kind: 'circle', dx: 0.26, dy: 0.18, rx: 0.16 }]),
  spec(7, 'SQUIRTLE', 'water', 1.4, 1.4, [{ kind: 'circle', dx: 0, dy: 0.05, rx: 0.43 }]),
  spec(143, 'SNORLAX', 'normal', 1.92, 1.66, [{ kind: 'rect', dx: 0, dy: 0.12, rx: 0.86, ry: 0.7 }, { kind: 'circle', dx: 0, dy: -0.22, rx: 0.28 }]),
  spec(94, 'GENGAR', 'ghost', 1.6, 1.48, [{ kind: 'circle', dx: 0, dy: 0.08, rx: 0.42 }, { kind: 'circle', dx: -0.24, dy: -0.26, rx: 0.14 }, { kind: 'circle', dx: 0.24, dy: -0.26, rx: 0.14 }]),
  spec(39, 'JIGGLYPUFF', 'normal', 1.26, 1.26, [{ kind: 'circle', dx: 0, dy: 0.04, rx: 0.44 }]),
  spec(133, 'EEVEE', 'normal', 1.38, 1.44, [{ kind: 'rect', dx: 0, dy: 0.18, rx: 0.68, ry: 0.58 }, { kind: 'circle', dx: -0.22, dy: -0.26, rx: 0.15 }, { kind: 'circle', dx: 0.22, dy: -0.26, rx: 0.15 }]),
  spec(54, 'PSYDUCK', 'water', 1.36, 1.48, [{ kind: 'rect', dx: 0, dy: 0.14, rx: 0.64, ry: 0.66 }, { kind: 'circle', dx: 0, dy: -0.2, rx: 0.26 }]),
  spec(6, 'CHARIZARD', 'fire', 1.88, 1.72, [{ kind: 'rect', dx: 0, dy: 0.12, rx: 0.54, ry: 0.7 }, { kind: 'rect', dx: 0, dy: -0.18, rx: 0.88, ry: 0.34 }]),
  spec(149, 'DRAGONITE', 'dragon', 1.78, 1.78, [{ kind: 'rect', dx: 0, dy: 0.14, rx: 0.66, ry: 0.66 }, { kind: 'rect', dx: 0, dy: -0.14, rx: 0.82, ry: 0.3 }]),
  spec(150, 'MEWTWO', 'psychic', 1.42, 1.76, [{ kind: 'rect', dx: 0, dy: 0.04, rx: 0.54, ry: 0.84 }, { kind: 'circle', dx: 0.24, dy: 0.24, rx: 0.2 }]),
  spec(448, 'LUCARIO', 'fighting', 1.4, 1.72, [{ kind: 'rect', dx: 0, dy: 0.06, rx: 0.56, ry: 0.82 }]),
  spec(175, 'TOGEPI', 'fairy', 1.14, 1.28, [{ kind: 'circle', dx: 0, dy: 0.1, rx: 0.41 }, { kind: 'rect', dx: 0, dy: -0.26, rx: 0.48, ry: 0.24 }]),
  spec(79, 'SLOWPOKE', 'water', 1.76, 1.16, [{ kind: 'rect', dx: 0, dy: 0.06, rx: 0.88, ry: 0.7 }]),
  spec(68, 'MACHAMP', 'fighting', 1.72, 1.72, [{ kind: 'rect', dx: 0, dy: 0.06, rx: 0.74, ry: 0.74 }, { kind: 'rect', dx: 0, dy: -0.14, rx: 0.88, ry: 0.34 }]),
  spec(9, 'BLASTOISE', 'water', 1.72, 1.62, [{ kind: 'circle', dx: 0, dy: 0.08, rx: 0.44 }]),
  spec(12, 'BUTTERFREE', 'bug', 1.56, 1.48, [{ kind: 'rect', dx: 0, dy: 0.02, rx: 0.84, ry: 0.7 }]),
  spec(18, 'PIDGEOT', 'normal', 1.74, 1.66, [{ kind: 'rect', dx: 0, dy: 0.04, rx: 0.8, ry: 0.72 }]),
  spec(26, 'RAICHU', 'electric', 1.56, 1.52, [{ kind: 'rect', dx: 0, dy: 0.1, rx: 0.72, ry: 0.72 }]),
  spec(35, 'CLEFAIRY', 'fairy', 1.32, 1.32, [{ kind: 'circle', dx: 0, dy: 0.05, rx: 0.43 }]),
  spec(52, 'MEOWTH', 'normal', 1.32, 1.48, [{ kind: 'rect', dx: 0, dy: 0.1, rx: 0.66, ry: 0.74 }]),
  spec(58, 'GROWLITHE', 'fire', 1.44, 1.42, [{ kind: 'rect', dx: 0, dy: 0.1, rx: 0.74, ry: 0.72 }]),
  spec(59, 'ARCANINE', 'fire', 1.82, 1.68, [{ kind: 'rect', dx: 0, dy: 0.12, rx: 0.84, ry: 0.72 }]),
  spec(65, 'ALAKAZAM', 'psychic', 1.62, 1.66, [{ kind: 'rect', dx: 0, dy: 0.08, rx: 0.74, ry: 0.78 }]),
  spec(104, 'CUBONE', 'ground', 1.38, 1.42, [{ kind: 'rect', dx: 0, dy: 0.12, rx: 0.7, ry: 0.72 }]),
  spec(113, 'CHANSEY', 'normal', 1.66, 1.5, [{ kind: 'circle', dx: 0, dy: 0.06, rx: 0.45 }]),
  spec(129, 'MAGIKARP', 'water', 1.46, 1.36, [{ kind: 'rect', dx: 0, dy: 0.04, rx: 0.78, ry: 0.7 }]),
  spec(130, 'GYARADOS', 'water', 1.88, 1.72, [{ kind: 'rect', dx: 0, dy: 0.08, rx: 0.86, ry: 0.76 }]),
  spec(131, 'LAPRAS', 'water', 1.78, 1.62, [{ kind: 'rect', dx: 0, dy: 0.18, rx: 0.86, ry: 0.58 }, { kind: 'rect', dx: -0.22, dy: -0.18, rx: 0.34, ry: 0.56 }]),
  spec(134, 'VAPOREON', 'water', 1.58, 1.54, [{ kind: 'rect', dx: 0, dy: 0.1, rx: 0.78, ry: 0.72 }]),
  spec(135, 'JOLTEON', 'electric', 1.52, 1.48, [{ kind: 'rect', dx: 0, dy: 0.1, rx: 0.74, ry: 0.72 }]),
  spec(136, 'FLAREON', 'fire', 1.52, 1.5, [{ kind: 'rect', dx: 0, dy: 0.1, rx: 0.76, ry: 0.72 }]),
  spec(151, 'MEW', 'psychic', 1.34, 1.38, [{ kind: 'circle', dx: 0, dy: 0.04, rx: 0.4 }]),
  spec(152, 'CHIKORITA', 'grass', 1.32, 1.42, [{ kind: 'rect', dx: 0, dy: 0.12, rx: 0.66, ry: 0.72 }]),
  spec(155, 'CYNDAQUIL', 'fire', 1.38, 1.38, [{ kind: 'rect', dx: 0, dy: 0.1, rx: 0.7, ry: 0.68 }]),
  spec(158, 'TOTODILE', 'water', 1.42, 1.46, [{ kind: 'rect', dx: 0, dy: 0.1, rx: 0.68, ry: 0.74 }]),
  spec(196, 'ESPEON', 'psychic', 1.48, 1.5, [{ kind: 'rect', dx: 0, dy: 0.1, rx: 0.74, ry: 0.72 }]),
  spec(197, 'UMBREON', 'dark', 1.46, 1.52, [{ kind: 'rect', dx: 0, dy: 0.12, rx: 0.72, ry: 0.72 }]),
  spec(212, 'SCIZOR', 'bug', 1.68, 1.72, [{ kind: 'rect', dx: 0, dy: 0.06, rx: 0.78, ry: 0.8 }]),
  spec(248, 'TYRANITAR', 'rock', 1.74, 1.76, [{ kind: 'rect', dx: 0, dy: 0.08, rx: 0.78, ry: 0.82 }]),
  spec(249, 'LUGIA', 'psychic', 1.92, 1.74, [{ kind: 'rect', dx: 0, dy: 0.04, rx: 0.88, ry: 0.74 }]),
  spec(250, 'HO-OH', 'fire', 1.92, 1.74, [{ kind: 'rect', dx: 0, dy: 0.04, rx: 0.88, ry: 0.74 }]),
  spec(252, 'TREECKO', 'grass', 1.38, 1.52, [{ kind: 'rect', dx: 0, dy: 0.08, rx: 0.66, ry: 0.76 }]),
  spec(255, 'TORCHIC', 'fire', 1.24, 1.38, [{ kind: 'rect', dx: 0, dy: 0.1, rx: 0.6, ry: 0.7 }]),
  spec(257, 'BLAZIKEN', 'fire', 1.52, 1.78, [{ kind: 'rect', dx: 0, dy: 0.04, rx: 0.68, ry: 0.86 }]),
  spec(258, 'MUDKIP', 'water', 1.36, 1.36, [{ kind: 'rect', dx: 0, dy: 0.12, rx: 0.7, ry: 0.68 }]),
  spec(282, 'GARDEVOIR', 'psychic', 1.38, 1.78, [{ kind: 'rect', dx: 0, dy: 0.08, rx: 0.58, ry: 0.84 }]),
  spec(302, 'SABLEYE', 'dark', 1.32, 1.4, [{ kind: 'rect', dx: 0, dy: 0.08, rx: 0.68, ry: 0.7 }]),
  spec(359, 'ABSOL', 'dark', 1.62, 1.58, [{ kind: 'rect', dx: 0, dy: 0.1, rx: 0.78, ry: 0.74 }]),
  spec(384, 'RAYQUAZA', 'dragon', 1.88, 1.72, [{ kind: 'rect', dx: 0, dy: 0.06, rx: 0.86, ry: 0.78 }]),
  spec(393, 'PIPLUP', 'water', 1.26, 1.4, [{ kind: 'rect', dx: 0, dy: 0.1, rx: 0.62, ry: 0.72 }]),
  spec(445, 'GARCHOMP', 'dragon', 1.78, 1.74, [{ kind: 'rect', dx: 0, dy: 0.08, rx: 0.82, ry: 0.78 }]),
  spec(493, 'ARCEUS', 'normal', 1.72, 1.82, [{ kind: 'rect', dx: 0, dy: 0.06, rx: 0.76, ry: 0.84 }]),
  spec(658, 'GRENINJA', 'water', 1.68, 1.66, [{ kind: 'rect', dx: 0, dy: 0.1, rx: 0.78, ry: 0.78 }]),
  spec(700, 'SYLVEON', 'fairy', 1.56, 1.58, [{ kind: 'rect', dx: 0, dy: 0.1, rx: 0.74, ry: 0.76 }]),
  spec(722, 'ROWLET', 'grass', 1.26, 1.26, [{ kind: 'circle', dx: 0, dy: 0.04, rx: 0.44 }]),
  spec(778, 'MIMIKYU', 'ghost', 1.36, 1.52, [{ kind: 'rect', dx: 0, dy: 0.1, rx: 0.66, ry: 0.76 }]),
  spec(813, 'SCORBUNNY', 'fire', 1.28, 1.66, [{ kind: 'rect', dx: 0, dy: 0.1, rx: 0.58, ry: 0.82 }]),
  spec(887, 'DRAGAPULT', 'dragon', 1.86, 1.68, [{ kind: 'rect', dx: 0, dy: 0.08, rx: 0.86, ry: 0.74 }]),
];
