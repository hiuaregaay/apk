import { TwoPlayerCatalogEntry } from '../types';
import { TWO_PLAYER_BONUS_GAMES } from './twoPlayerBonusCatalog';
import { TWO_PLAYER_EXTRA_GAMES } from './twoPlayerExtraCatalog';
import { TWO_PLAYER_UNIQUE_GAMES } from './twoPlayerUniqueCatalog';

function mixTwoPlayerOrder<T>(items: T[], seed: number): T[] {
  const arr = [...items];
  let s = seed >>> 0;
  for (let i = arr.length - 1; i > 0; i--) {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    const j = s % (i + 1);
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export const TWO_PLAYER_HERO_ARTS = {
  tugOfWar: '/assets/aistudio/unnamed__5__98a51151.webp',
  airHockey: '/assets/aistudio/71AJ6peWsdL_b260f8f4.png',
  pingPong: '/assets/aistudio/unnamed__4__389dbab7.webp',
};

const RAW_TWO_PLAYER_GAMES: TwoPlayerCatalogEntry[] = [
  {
    id: 'ping_pong',
    title: 'Ping Pong',
    tagline: 'Direct-Touch Table Rally',
    category: 'Sports & Physics',
    controlStyle: 'Drag Paddle',
    description:
      'Slide your paddle directly under your finger on a tournament green table. Slice spin curves and smash past your rival!',
    accentColor: '#10B981',
    cardBg: '#ECFDF5',
    winTarget: 'First to 7',
    previewImage: TWO_PLAYER_HERO_ARTS.pingPong,
    howToPlay: [
      'Drag anywhere in your half of the table to slide your paddle with zero lag.',
      'Swipe sideways as you hit the ball to whip fast spin angles past your opponent.',
      'First player to reach 7 points wins the match!',
    ],
  },
  {
    id: 'air_hockey',
    title: 'Air Hockey',
    tagline: '3D Tabletop Ice Rink',
    category: 'Sports & Physics',
    controlStyle: 'Drag Mallet',
    description:
      'Grip your striker mallet with your finger, defend your goal pocket, and rocket the puck across the slick white rink.',
    accentColor: '#0EA5E9',
    cardBg: '#EFF6FF',
    winTarget: 'First to 5',
    previewImage: TWO_PLAYER_HERO_ARTS.airHockey,
    howToPlay: [
      'Press and drag your striker anywhere inside your own half of the rink.',
      'Strike cleanly with momentum to fire fast bank shots off the side rails.',
      'First player to score 5 goals takes the trophy!',
    ],
  },
  {
    id: 'tug_of_war',
    title: 'Tug of War',
    tagline: 'Tap-Speed Rope Clash',
    category: 'Reflex & Duel',
    controlStyle: 'Rapid Tap',
    description:
      'Tap your end of the screen faster than your opponent to haul the braided rope and pull your rival across the center line!',
    accentColor: '#F59E0B',
    cardBg: '#FFFBEB',
    winTarget: 'Best of 3',
    previewImage: TWO_PLAYER_HERO_ARTS.tugOfWar,
    howToPlay: [
      'Rapidly tap your giant Pull Zone (P1 bottom / P2 top) as soon as the round starts.',
      'Hit rhythm streaks to unleash Power Yanks that pull extra rope.',
      'Pull the center ribbon onto your side to win each round—first to 2 wins!',
    ],
  },
  {
    id: 'chess',
    title: 'Chess',
    tagline: '3D Sculpted Royal Board',
    category: 'Board & Strategy',
    controlStyle: 'Tap Squares',
    description:
      'Full interactive tabletop chess with legal move highlights, castling, pawn promotion, captured piece trays, and checkmate detection.',
    accentColor: '#8B5CF6',
    cardBg: '#F5F3FF',
    winTarget: 'Checkmate',
    howToPlay: [
      'Tap any of your pieces to see glowing dots on every legal move and capture square.',
      'Includes check warnings, castling, automatic Queen promotion, and checkmate detection.',
      'Play face-to-face on one screen or test your strategy against the smart Chess Bot!',
    ],
  },
  {
    id: 'tic_tac_toe',
    title: 'Tic Tac Toe',
    tagline: 'Classic Grid Showdown',
    category: 'Board & Strategy',
    controlStyle: 'Tap Grid',
    description:
      'Fast best-of-5 X vs O duel with switchable 3x3 Classic or 4x4 Tactical Grid, crisp ink stamps, and instant round resets.',
    accentColor: '#EC4899',
    cardBg: '#FDF2F8',
    winTarget: 'Best of 5',
    howToPlay: [
      'Take turns tapping open tiles to stamp your Blue X or Red O marker.',
      'Line up 3 in a row (or 4 in 4x4 mode) horizontally, vertically, or diagonally.',
      'Switch between 3x3 Classic and 4x4 Grid anytime right above the board!',
    ],
  },
  {
    id: 'connect_four',
    title: 'Connect Four',
    tagline: '7x6 Gravity Disc Drop',
    category: 'Board & Strategy',
    controlStyle: 'Tap Column',
    description:
      'Tap any column to drop glossy Blue or Red discs into the vertical rack and connect 4 in a row before your rival blocks you.',
    accentColor: '#EF4444',
    cardBg: '#FEF2F2',
    winTarget: '4 in a Row',
    howToPlay: [
      'Tap any of the 7 vertical columns to drop your colored disc to the lowest open slot.',
      'Form an unbroken line of 4 discs horizontally, vertically, or diagonally to win.',
      'Keep track of round wins and jump straight into rematches!',
    ],
  },
  {
    id: 'spinner_war',
    title: 'Spinner War',
    tagline: 'Slingshot Blade Arena',
    category: 'Sports & Physics',
    controlStyle: 'Pull & Release',
    description:
      'Pull back and launch your heavy spinning battle top across the bowl dish to smash your opponent’s spinner out of the arena!',
    accentColor: '#F97316',
    cardBg: '#FFF7ED',
    winTarget: 'First to 3',
    howToPlay: [
      'Drag anywhere on your half to pull back a slingshot aim arrow and release to dash-ram!',
      'Time collisions while your spin speed is glowing to deal heavy knockback.',
      'Knock your opponent’s spinner out of the ring 3 times to win!',
    ],
  },
  {
    id: 'sumo_ring',
    title: 'Sumo Ring',
    tagline: 'Dohyo Pushout Clash',
    category: 'Reflex & Duel',
    controlStyle: 'Tap & Charge',
    description:
      'Hold to build heavy footing or tap rapidly to lunge-shove your rival out of the traditional wooden sumo ring!',
    accentColor: '#D97706',
    cardBg: '#FEF3C7',
    winTarget: 'First to 3',
    howToPlay: [
      'Tap Left/Right Footwork or Charge Shove buttons on your side—no joystick required!',
      'Shove when lined up center-on to send your rival sliding toward the straw rope.',
      'Push your opponent outside the ring 3 times to claim victory!',
    ],
  },
  {
    id: 'snakes_duel',
    title: 'Snakes Duel',
    tagline: 'Turn-Based Trail Hunt',
    category: 'Reflex & Duel',
    controlStyle: 'Left / Right Tap',
    description:
      'Steer glowing arcade serpents with crisp Left and Right turn paddles. Eat fruit to grow longer and wall off your rival!',
    accentColor: '#22C55E',
    cardBg: '#F0FDF4',
    winTarget: 'First to 3',
    howToPlay: [
      'Tap Turn Left or Turn Right on your side of the device to steer your snake cleanly.',
      'Grab golden apples to extend your tail and earn speed bursts.',
      'Force your opponent to crash into walls or tails—survive 3 rounds to win!',
    ],
  },
  {
    id: 'pool_duel',
    title: 'Pool / Billiards',
    tagline: 'Tabletop Pocket Shot',
    category: 'Sports & Physics',
    controlStyle: 'Drag Cue Aim',
    description:
      'Line up smooth bank shots and sink your target balls into mahogany pockets using pull-back cue stick aiming with guideline preview.',
    accentColor: '#059669',
    cardBg: '#ECFDF5',
    winTarget: 'Sink 8-Ball',
    howToPlay: [
      'Drag back anywhere from the white cue ball to aim with the dotted target line.',
      'Release to shoot! Sink all your colored balls (Solids or Stripes) then pocket the 8-Ball.',
      'Pocketed shots keep your turn alive—scratching hands ball-in-hand to your rival.',
    ],
  },
  {
    id: 'penalty_kicks',
    title: 'Penalty Kicks',
    tagline: 'Real-Time Flick & Keeper Save',
    category: 'Sports & Physics',
    controlStyle: 'Flick & Drag',
    description:
      'Swipe to curve & power-shot the ball past the goalkeeper in real time while the Keeper drags across the goal line to block!',
    accentColor: '#2563EB',
    cardBg: '#EFF6FF',
    winTarget: '5-Kick Shootout',
    howToPlay: [
      'Each turn one player is Striker and the other is Keeper—no predictable preset buttons!',
      'Striker drags & flicks the ball toward any corner with real curve and speed.',
      'Keeper slides their goalie glove left/right in real time to make the save. 5 kicks per match!',
    ],
  },
  {
    id: 'sword_duel',
    title: 'Sword Duel',
    tagline: 'Reflex Clash & Parry',
    category: 'Reflex & Duel',
    controlStyle: 'Strike / Parry',
    description:
      'Read your rival’s stance and tap Strike or Parry at the decisive instant! Deflect lunges with ringing sparks to land 3 clean hits.',
    accentColor: '#E11D48',
    cardBg: '#FFF1F2',
    winTarget: 'First to 3 Hits',
    howToPlay: [
      'Tap PARRY right as your rival swings to deflect their blade and stun them open!',
      'Tap STRIKE to lunge forward—wait for cooldown or catch your opponent mid-recovery.',
      'Land 3 clean sword strikes before your rival to win the duel!',
    ],
  },
  {
    id: 'mini_golf',
    title: 'Mini Golf',
    tagline: 'Simultaneous Green Putt',
    category: 'Sports & Physics',
    controlStyle: 'Pull & Putt',
    description:
      'Pull back and putt past wooden blocks and pinball bumpers into the flag cup—sink 3 holes faster than your rival!',
    accentColor: '#22C55E',
    cardBg: '#F0FDF4',
    winTarget: 'First to 3 Holes',
    howToPlay: [
      'Drag back from your colored ball to aim with the dotted bounce guide, then release to putt!',
      'Bank off yellow bumpers and wooden walls—and knock your rival’s ball off course.',
      'First player to sink 3 holes wins the trophy!',
    ],
  },
  {
    id: 'knife_hit',
    title: 'Knife Hit',
    tagline: 'Spinning Log Blade Clash',
    category: 'Reflex & Duel',
    controlStyle: 'Tap to Throw',
    description:
      'Fire blades from opposite sides into a spinning wooden log! Slice golden apples for bonus points without clashing stuck knives.',
    accentColor: '#F59E0B',
    cardBg: '#FFFBEB',
    winTarget: 'First to 12 Hits',
    howToPlay: [
      'Tap your half of the screen to launch a knife straight into the spinning center log.',
      'Avoid hitting knives already stuck in the wood or you’ll clang and lose momentum!',
      'Slice green bonus apples (+2) and reach 12 clean hits first to win!',
    ],
  },
  {
    id: 'slap_hands',
    title: 'Slap Hands',
    tagline: 'Classic Red Hands Reflex',
    category: 'Reflex & Duel',
    controlStyle: 'Slap / Pull Back',
    description:
      'Bait your opponent with sneaky Feints or lunge-slap their hand before they yank it back across the table!',
    accentColor: '#EF4444',
    cardBg: '#FEF2F2',
    winTarget: 'First to 5 Slaps',
    howToPlay: [
      'Attacker taps FEINT to trick the defender into flinching, or taps SLAP! to lunge forward.',
      'Defender taps PULL BACK! right as the slap lunges to dodge and steal the attacking turn!',
      'First player to land 5 clean slaps wins!',
    ],
  },
  {
    id: 'basketball_2p',
    title: 'Basketball 2P',
    tagline: 'GTA-1 Top-View 3D Duel',
    category: 'Sports & Physics',
    controlStyle: '3D Top-View Phone Split',
    description:
      'True GTA-1 style overhead 3D basketball made for sharing a phone in portrait! P2 sits at the top, P1 at the bottom—aim real 3D parabolic shot arcs, break ankles with crossover jukes, drive for layups & slam dunks, and battle for rebounds.',
    accentColor: '#F97316',
    cardBg: '#FFF7ED',
    winTarget: 'First to 15 Pts',
    howToPlay: [
      'Hold opposite ends of the phone in portrait! P2 Red uses the top controls (flipped 180°), P1 Blue uses the bottom.',
      'Steer with your joystick and hold SHOOT to project a live 3D curved arc—release as the landing ring drops over the hoop (+2 inside, +3 beyond the arc)!',
      'Tap JUKE while dribbling to crossover past the defender, drive inside for automatic layups & SLAM DUNKS, and tap STEAL or JUMP on defense. First to 15 wins!',
    ],
  },
  {
    id: 'tank_duel_2p',
    title: 'Tank Duel',
    tagline: 'Ricochet Bunker Brawl',
    category: 'Reflex & Duel',
    controlStyle: 'Drag & Fire',
    description:
      'Steer armored tanks behind steel bunkers and release bouncing cannon shells off walls to blast your rival 3 times!',
    accentColor: '#0EA5E9',
    cardBg: '#EFF6FF',
    winTarget: 'First to 3 KOs',
    howToPlay: [
      'Drag anywhere in your half to steer and aim your tank’s turret around steel bunkers.',
      'Release your finger to fire a fast shell that bounces up to twice off arena walls!',
      'Land 3 direct tank hits to win the match!',
    ],
  },
  {
    id: 'bowling_2p',
    title: 'Bowling Alley',
    tagline: '3D Lane, Spin & Strikes',
    category: 'Sports & Physics',
    controlStyle: '2-Tap Aim & Bowl',
    description:
      'Lock your angle across the polished wooden lane, nail the green spin sweet-spot, and scatter all 10 pins for a thunderous Strike!',
    accentColor: '#F59E0B',
    cardBg: '#FEF3C7',
    winTarget: '3 Frames High Score',
    howToPlay: [
      'Tap once to lock your starting position and angle along the sliding arrow.',
      'Tap a second time to stop the spin meter in the green center sweet-spot and launch!',
      'Knock all 10 pins for a 15-point STRIKE bonus! Highest total after 3 frames wins.',
    ],
  },
  {
    id: 'neon_darts',
    title: 'Neon Darts',
    tagline: 'Crosshair Bullseye Duel',
    category: 'Sports & Physics',
    controlStyle: '2-Tap Crosshair',
    description:
      'Stop the horizontal and vertical sway guides to fire darts straight into the Bullseye or Triple 20 on an authentic 20-wedge board!',
    accentColor: '#22C55E',
    cardBg: '#DCFCE7',
    winTarget: '5 Darts High Score',
    howToPlay: [
      'Tap once to lock the vertical line horizontally across the dartboard.',
      'Tap a second time to lock height and hurl your dart straight into the ring!',
      'Hit Double/Triple wedges or 50-point Bullseyes. Highest score after 5 darts wins!',
    ],
  },
  {
    id: 'finger_joust',
    title: 'Finger Joust',
    tagline: 'Knight Lance Clash',
    category: 'Reflex & Duel',
    controlStyle: 'Rapid Tap',
    description:
      'Blue Knight vs Red Knight! Tap rapidly to charge your shining lance, spark the clash zone, and shove your rival off their castle edge!',
    accentColor: '#EF4444',
    cardBg: '#FEE2E2',
    winTarget: 'First to 3 Bouts',
    howToPlay: [
      'Rapidly tap your colored Joust button (P1 Blue bottom / P2 Red top).',
      'Every clash triggers sparks and knockback pushing the slower knight backward!',
      'Force your rival past their castle line to win each bout—first to 3 wins!',
    ],
  },
  ...TWO_PLAYER_BONUS_GAMES,
  ...TWO_PLAYER_EXTRA_GAMES,
];

const POKE_STACK_ENTRY: TwoPlayerCatalogEntry = {
  id: 'poke_stack_2p',
  title: 'PokéStack 2D',
  tagline: '2D Creature Stacker',
  category: 'Reflex & Duel',
  controlStyle: 'Move, Rotate & Drop',
  description:
    'Balance 60 offline Pokémon in crisp 2D on a floating green beam! Slide, rotate, and drop wild Pokémon—each one sticks where it lands while still bumpable, and the board rotates 180° each turn!',
  accentColor: '#74D61E',
  cardBg: '#DBEAFE',
  winTarget: 'Best of 3',
  howToPlay: [
    'Drag anywhere or tap ◀ ▶ to position your hovering Pokémon above the stack.',
    'Tap ↻ ROTATE to tilt angles cleanly and press DROP!—every Pokémon sticks on impact yet can still be bumped by new drops.',
    'The whole board rotates 180° on your rival’s turn so both players always see it upright!',
  ],
};

const NEW_CREATIVE_ENTRIES: TwoPlayerCatalogEntry[] = [
  POKE_STACK_ENTRY,
  {
    id: 'block_blast_2p',
    title: 'Block Blast 2D',
    tagline: '8×8 Survival Block Duel',
    category: 'Board & Strategy',
    controlStyle: 'Drag or Tap Blocks',
    description:
      'One-round 8×8 survival duel with no points! Take turns placing glossy jewel blocks—clear rows & columns to stay alive. First player stuck with no legal move loses!',
    accentColor: '#38BDF8',
    cardBg: '#DBEAFE',
    winTarget: 'Stuck = Lose',
    howToPlay: [
      'Take turns dragging (or tapping) one block from the 3-piece tray onto the 8×8 grid.',
      'Fill a full row or column to blast it clear and keep the board open.',
      'No points—one match! The first player who cannot fit any remaining block loses immediately.',
    ],
  },
  {
    id: 'mlbb_stack_2p',
    title: 'Hero Stack 2D',
    tagline: 'MOBA Squad Tower Stacker',
    category: 'Reflex & Duel',
    controlStyle: 'Move, Rotate & Drop',
    description:
      'Stack 16 stylized MOBA-inspired lane heroes (Tank, Mage, Assassin, Marksman, Lord & Turret) on a Dawn Battlefield beam! Sticks on landing yet still bumpable—rotates 180° each turn!',
    accentColor: '#F59E0B',
    cardBg: '#FEF3C7',
    winTarget: 'Best of 3',
    howToPlay: [
      'Slide or drag to position your hovering MOBA hero above the golden turret beam.',
      'Tap ↻ ROTATE to tilt angles cleanly and press DROP! to stack your squad.',
      'Whoever drops the hero that topples the stack off the beam loses the round!',
    ],
  },
  {
    id: 'fruit_slice_2p',
    title: 'Fruit Slice 2D',
    tagline: 'Dojo Katana Slash Duel',
    category: 'Reflex & Duel',
    controlStyle: 'Swipe to Slice',
    description:
      'Juicy head-to-head fruit slicing duel! Slash flying melons, oranges, berries, and golden starfruits on your side while dodging bombs—first to 20 slices wins!',
    accentColor: '#EC4899',
    cardBg: '#FCE7F3',
    winTarget: 'First to 20',
    howToPlay: [
      'Swipe across your half of the wooden dojo wall to slice flying fruit in half.',
      'Golden starfruits award +2 bonus slices—watch out for spiky black bombs (−2)!',
      'First ninja to reach 20 slices wins the duel!',
    ],
  },
  {
    id: 'dino_sprint_2p',
    title: 'Dino Sprint 2D',
    tagline: 'Desert Cactus Race',
    category: 'Reflex & Duel',
    controlStyle: 'Jump & Duck',
    description:
      'Classic desert endless runner turned split-screen duel! Leap over cacti and duck beneath swooping pterodactyls faster and longer than your rival.',
    accentColor: '#22C55E',
    cardBg: '#DCFCE7',
    winTarget: 'Best of 3',
    howToPlay: [
      'Tap JUMP to clear cacti and hold DUCK to slip safely beneath flying birds.',
      'Speed ramps up as your distance climbs—don’t clip a single obstacle!',
      'Win 2 out of 3 desert rounds to take the crown!',
    ],
  },
  {
    id: 'block_drop_2p',
    title: 'Block Drop 2D',
    tagline: 'Twin Falling Block Battle',
    category: 'Board & Strategy',
    controlStyle: 'Rotate, Slide & Drop',
    description:
      'Head-to-head falling block duel! Rotate and drop glossy tetrominoes to clear lines and send surprise garbage rows straight into your rival’s well.',
    accentColor: '#A855F7',
    cardBg: '#F3E8FF',
    winTarget: 'First to 5 Lines',
    howToPlay: [
      'Use ◀ ▶ to slide, ↻ to rotate, and DROP to slam each piece into place.',
      'Clearing a full horizontal row scores +1 and pushes a garbage row onto your rival!',
      'Clear 5 lines first or force your rival to top out to win!',
    ],
  },
  {
    id: 'flappy_race_2p',
    title: 'Flappy Race 2D',
    tagline: 'Twin Pipe Sky Sprint',
    category: 'Reflex & Duel',
    controlStyle: 'Tap to Flap',
    description:
      'Split-screen sky flap race! Tap to flutter through emerald warp pipes side-by-side—clear 10 pipes first or stay airborne longer to win Best of 3!',
    accentColor: '#38BDF8',
    cardBg: '#E0F2FE',
    winTarget: 'Best of 3',
    howToPlay: [
      'Tap your FLAP button (or your half of the sky) to bounce upward smoothly.',
      'Thread through the pipe gaps without grazing the pipes, ceiling, or grass.',
      'Clear 10 pipes first or outlast your rival in 2 of 3 rounds to win!',
    ],
  },
];

const GUESS_THE_SONG_ENTRY: TwoPlayerCatalogEntry = {
  id: 'guess_the_song_2p',
  title: 'Guess the Song',
  tagline: '30s Deezer Audio Duel',
  category: 'Reflex & Duel',
  controlStyle: '3-Choice Tap',
  description:
    'Online-only music duel! Stream free 30-second previews live from Deezer across 42 Genres, Eras (2020s–70s), and Artists (Taylor Swift, BTS, Drake & more)—or search any artist live!',
  accentColor: '#A855F7',
  cardBg: '#F3E8FF',
  winTarget: 'First to 5',
  howToPlay: [
    'Requires an internet connection to stream free 30-second song previews from Deezer (no downloads).',
    'Browse 12 Genres, 6 Eras (like 2010s, 2000s, 90s, 80s), and 24 Artists (like Taylor Swift & Olivia Rodrigo)—or search any artist or genre!',
    'Played songs are saved so rematches stay fresh. Tap the right track out of 3 choices first—a wrong pick lets your rival steal!',
  ],
};

const GUESS_THE_FLAG_ENTRY: TwoPlayerCatalogEntry = {
  id: 'guess_the_flag_2p',
  title: 'Guess the Flag',
  tagline: '110+ World Flag Blitz',
  category: 'Reflex & Duel',
  controlStyle: '4-Choice Tap',
  description:
    'Fast-paced world geography duel! Spot crisp national flags from 7 region & difficulty packs across 2P, 3P Live FFA, 4P FFA, and 4P 2v2 Teams.',
  accentColor: '#0EA5E9',
  cardBg: '#E0F2FE',
  winTarget: 'First to 7',
  howToPlay: [
    'Pick a region pack (All World, Famous Flags, Europe, Asia, Americas, Africa, or Oceania).',
    'Race to tap the matching country out of 4 choices before your rivals.',
    'Wrong guesses lock you out for the round so opponents or teammates can steal!',
  ],
};

const REAL_FAKE_FLAG_ENTRY: TwoPlayerCatalogEntry = {
  id: 'real_fake_flag_2p',
  title: 'Real or Fake Flag',
  tagline: 'Vexillology Quiz Duel',
  category: 'Board & Strategy',
  controlStyle: 'REAL / FAKE Tap',
  description:
    'Test your flag IQ 100% offline with 200+ flags! Spot authentic country flags from clever fakes, inverted stripes, and color traps—with fun 1-line vexillology facts after every reveal.',
  accentColor: '#22C55E',
  cardBg: '#DCFCE7',
  winTarget: 'First to 7',
  howToPlay: [
    'Choose Full Mix (200+ flags), Classic, or Tricky Vexillology mode.',
    'Decide fast and tap REAL or FAKE—every reveal shows the name and a quick flag fact!',
    'Playable in 2P, vs CPU, 3P Live FFA, 4P Live FFA, and 4P 2v2 Teams.',
  ],
};

const SQUAD_SPORT_ENTRIES: TwoPlayerCatalogEntry[] = [
  {
    id: 'squad_basketball_4v4',
    title: 'Court Switch 4v4',
    tagline: '4v4 Squad Basketball · Pass to Take Control',
    category: 'Sports & Physics',
    controlStyle: 'Joystick + Shoot / Pass Switch',
    description:
      'Full 4v4 hardwood basketball! Each team fields 1 active star and 3 smart AI teammates—fire a pass to any teammate to instantly take control of their character.',
    accentColor: '#F97316',
    cardBg: '#FFF7ED',
    winTarget: 'First to 15',
    howToPlay: [
      'Move with the joystick (WASD / Arrows). Your 3 AI teammates cut open across the court lanes.',
      'Press PASS (Q / L) to whip the ball to the green-ringed AI teammate and immediately take control of them!',
      'Hold SHOOT (E / Enter) near the arc to aim 2s & 3s, tap close to dunk, or press PASS on defense to switch to the nearest defender.',
    ],
  },
  {
    id: 'rune_rugby_4v4',
    title: 'Crystal Blitz 4v4',
    tagline: '4v4 Arcane Relic Blitz · Pass to Take Control',
    category: 'Sports & Physics',
    controlStyle: 'Joystick + Hurl / Pass Switch',
    description:
      'High-fantasy 4v4 relic rugby! Pass the glowing chaos orb between your 3 AI knights to take control and either snipe Rune Portals or rush the endzone for a +3 Blitz Slam.',
    accentColor: '#A855F7',
    cardBg: '#F3E8FF',
    winTarget: 'First to 16',
    howToPlay: [
      'Relay the glowing orb across your 4-knight squad—every pass swaps your control straight to the receiver!',
      'Hurl into floating Rune Portals for +2/+3, or carry all the way into the enemy gate zone and tap action for a +3 Blitz Slam.',
      'Juke tackles with Dash (Space / /) and steal on defense or switch to your closest AI defender with PASS.',
    ],
  },
  {
    id: 'hover_discs_4v4',
    title: 'Cyber Disc 4v4',
    tagline: '4v4 Ultimate Cyber Disc · Pass to Advance',
    category: 'Sports & Physics',
    controlStyle: 'Joystick + Throw / Pass Switch',
    description:
      'Futuristic 4v4 Ultimate Cyber Disc! Carrying the disc slows you down, so zip crisp flat-flight passes between your 3 AI runners to take control and slice through the neon defense.',
    accentColor: '#06B6D4',
    cardBg: '#ECFEFF',
    winTarget: 'First to 15',
    howToPlay: [
      'Holding the plasma disc slows your runner—chain passes to your cutting AI teammates to advance down the cyber grid!',
      'Each pass immediately switches your control to the catching teammate so you keep driving the attack.',
      'Launch low, flat-trajectory throws into the Plasma Pylon goal (+2 inside, +3 from deep) or flick a close Core Dive.',
    ],
  },
  {
    id: 'magma_poktapok_4v4',
    title: 'Volcano Crownball',
    tagline: '4v4 Aztec Ringball · Pass Around Pillars',
    category: 'Sports & Physics',
    controlStyle: 'Joystick + Fire / Pass Switch',
    description:
      'Ancient volcanic temple 4v4! Pass the obsidian fireball between your 4 feathered sun warriors to navigate two mid-court stone pillars and snipe the elevated temple rings.',
    accentColor: '#EA580C',
    cardBg: '#FFEDD5',
    winTarget: 'First to 15',
    howToPlay: [
      'Two massive obsidian pillars stand in mid-court—use quick passes to your AI wingmates to open clean shooting lanes!',
      'Passing to any teammate immediately gives you control of them to dodge pillars and blockers.',
      'Fire the obsidian orb through the Stone Ring for +2/+3 or soar in for a close Meteor Slam.',
    ],
  },
  {
    id: 'aqua_polo_4v4',
    title: 'Splash Polo 4v4',
    tagline: '4v4 Hydro Pool Squads · Pass & Skip Shots',
    category: 'Sports & Physics',
    controlStyle: 'Joystick + Skip Shot / Pass Switch',
    description:
      'Olympic 4v4 water polo with smooth aquatic glide physics! Pass across the turquoise pool to take control of open AI swimmers and rip skip shots into the floating polo cage.',
    accentColor: '#0EA5E9',
    cardBg: '#E0F2FE',
    winTarget: 'First to 14',
    howToPlay: [
      'Swim with smooth hydro momentum; tap PASS to zip the ball to an open AI swimmer and take control right away.',
      'Aim skip shots into the wide floating net from mid-pool (+2) or behind the 5-meter line (+3)!',
      'On defense, tap PASS to switch straight to the swimmer closest to the loose or carried ball.',
    ],
  },
  {
    id: 'dragon_egg_4v4',
    title: 'Dragon Egg Dash',
    tagline: '4v4 Sky-Galleon Raid · Pass & Nest the Egg',
    category: 'Sports & Physics',
    controlStyle: 'Joystick + Toss / Pass Switch',
    description:
      'Swashbuckling 4v4 airship deck raid! Toss the golden Dragon Egg across your 4 pirate crewmates to swap control, leap past rivals, and bank shots into the elevated Dragon Nest.',
    accentColor: '#F59E0B',
    cardBg: '#FEF3C7',
    winTarget: 'First to 15',
    howToPlay: [
      'Toss the glowing Dragon Egg to any AI crewmate to take instant control of them across the sky-galleon deck!',
      'Hold SHOOT to arc the egg into the golden Dragon Nest (+2 mid-deck, +3 long raid) or leap in for a close Nest Drop.',
      'Plunder steals on defense or press PASS to hop into the crewmate closest to the egg.',
    ],
  },
];

export const TWO_PLAYER_GAMES: TwoPlayerCatalogEntry[] = [
  ...SQUAD_SPORT_ENTRIES,
  GUESS_THE_SONG_ENTRY,
  GUESS_THE_FLAG_ENTRY,
  REAL_FAKE_FLAG_ENTRY,
  ...TWO_PLAYER_UNIQUE_GAMES,
  ...NEW_CREATIVE_ENTRIES,
  ...mixTwoPlayerOrder(RAW_TWO_PLAYER_GAMES, 0x2026a73d),
];
