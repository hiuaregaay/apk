import { ChapterId, DialogueNode, EndingType, ObjectiveState, TimePhase } from '../types';

export const OBJECTIVES: Record<string, ObjectiveState> = {
  obj_talk_maya: {
    id: 'obj_talk_maya',
    chapter: 1,
    title: 'Talk to Maya in Classroom 104',
    detail: 'Check in with Maya Lin before heading to the main hallway.',
    completed: false,
  },
  obj_visit_vance: {
    id: 'obj_visit_vance',
    chapter: 1,
    title: 'Report to Mr. Vance & Grab Flashlight',
    detail: 'Visit Front Reception Office and pick up the spare flashlight in the South Vestibule.',
    completed: false,
  },
  obj_cafeteria_key: {
    id: 'obj_cafeteria_key',
    chapter: 2,
    title: 'Search Cafeteria for Science Lab Key',
    detail: 'Dusk is falling. Find the Room 106 key behind the Cafeteria counter.',
    completed: false,
  },
  obj_unlock_lab: {
    id: 'obj_unlock_lab',
    chapter: 2,
    title: 'Investigate Science Lab 106',
    detail: 'Unlock Room 106 across the Main Corridor and inspect the acoustic log.',
    completed: false,
  },
  obj_stairwell_archive: {
    id: 'obj_stairwell_archive',
    chapter: 3,
    title: 'Reach the 2nd Floor Archive Mezzanine',
    detail: 'Use the Stairwell Gate Key from Lab 106 to unlock the North Stairwell. Stay quiet.',
    completed: false,
  },
  obj_principal_override: {
    id: 'obj_principal_override',
    chapter: 4,
    title: "Breach Principal's Office (Lockdown Active)",
    detail: "Use the Principal's Keycard to enter his office and trigger Override — OR grab the Boiler Key for Containment.",
    completed: false,
  },
  obj_escape_courtyard: {
    id: 'obj_escape_courtyard',
    chapter: 5,
    title: 'Escape Through the Courtyard Gate',
    detail: 'Override active! Sprint to the North Evacuation Gate in the Outdoor Courtyard (or purge Storage Core with 4 Tapes).',
    completed: false,
  },
};

export const DIALOGUES: Record<string, DialogueNode> = {
  maya_intro: {
    id: 'maya_intro',
    speaker: 'Maya Lin',
    role: 'Senior · Yearbook Editor',
    text: "Hey Alex, glad you're still here. Did you hear that low metallic hum coming through the floor vents a minute ago? Everyone else cleared out already.",
    choices: [
      { label: 'Probably just the boiler kicking on. What do you need?', nextNodeId: 'maya_intro_2' },
      { label: 'Wait—it sounded like footsteps below us.', nextNodeId: 'maya_intro_2' },
    ],
  },
  maya_intro_2: {
    id: 'maya_intro_2',
    speaker: 'Maya Lin',
    role: 'Senior · Yearbook Editor',
    text: 'Check Locker 14 in the South Hall if you want my note, and grab the spare Security Flashlight by the Courtyard Vestibule desk. Mr. Vance is waiting in the Front Office.',
  },
  vance_office: {
    id: 'vance_office',
    speaker: 'Mr. Vance',
    role: 'History Teacher',
    text: "Alex. Good. The maintenance crew left early and the West Wing breakers are acting up. Could you check if Coach Miller is still by the Courtyard Exit before it gets dark?",
    choices: [
      { label: "I'll check the Courtyard and grab a flashlight.", nextNodeId: 'vance_office_2' },
      { label: 'Is there something going on with the lockdown shutters?', nextNodeId: 'vance_office_2' },
    ],
  },
  vance_office_2: {
    id: 'vance_office_2',
    speaker: 'Mr. Vance',
    role: 'History Teacher',
    text: "Just routine drills, I'm sure... though the phone lines have been dead since 3:00 PM. If the lights dip, the Science Lab key was left on the Cafeteria counter.",
  },
  coach_courtyard: {
    id: 'coach_courtyard',
    speaker: 'Coach Miller',
    role: 'Campus Security',
    text: "Whoa—you startled me, kid. Look at the treeline past the fence. Thought I saw something tall duck behind the boiler exhaust pipe. Grab that flashlight on my desk and stick indoors.",
  },
  maya_night: {
    id: 'maya_night',
    speaker: 'Maya Lin',
    role: 'Senior · Panicked',
    text: "Alex! Thank god—Coach Miller went toward the Boiler Room and never came back. Something is inside the school with us! It's blind to lockers if you stay still and kill your flashlight. Head up the North Stairwell to the Archive!",
  },
};

export const CHAPTER_TIMES: Record<ChapterId, { phase: TimePhase; clock: string }> = {
  1: { phase: 'day', clock: '02:45 PM' },
  2: { phase: 'evening', clock: '05:35 PM' },
  3: { phase: 'night', clock: '07:20 PM' },
  4: { phase: 'lockdown', clock: '08:05 PM' },
  5: { phase: 'lockdown', clock: '08:42 PM' },
};

export const ENDINGS: Record<
  EndingType,
  {
    title: string;
    subtitle: string;
    paragraphs: string[];
  }
> = {
  escape: {
    title: 'ENDING A — BREAK THE SEAL',
    subtitle: 'You survived the Oakridge Lockdown.',
    paragraphs: [
      'The magnetic gate latch snaps open with a shriek of stressed steel. Cold midnight air rushes across your face as you sprint past the chain-link perimeter into the pines.',
      'Behind you, the red emergency strobes of Oakridge High pulse against brick and shuttered glass. Something tall slams violently against the courtyard window—watching you vanish down the access road.',
      'Police sirens echo in the distance, but you know the steel shutters will not hold Ward-7 forever.',
    ],
  },
  containment: {
    title: 'ENDING B — TRUTH IN THE STATIC',
    subtitle: 'Secret Ending · All 4 Incident Tapes Recovered',
    paragraphs: [
      'With all four 1998 acoustic logs verified, the Boiler Thermal Core roars to life. Heavy blast doors drop across the sub-shaft just as Subject-09 lunges into the steam-filled room.',
      'Superheated vapor floods the containment chamber. Behind the reinforced glass, the creature shrieks once—then collapses as the magnetic seal locks permanently at 2,400 degrees.',
      'By dawn, Oakridge High stands silent. You walk out with the tapes in hand, ready to expose what was buried beneath your school twenty-eight years ago.',
    ],
  },
};
