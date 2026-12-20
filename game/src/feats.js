// feats.js — 24 feats (achievements) tracked across every sortie.
export const FEATS = [
  { id: 'first-ring',   name: 'First Ring',        desc: 'Thread your first gold ring' },
  { id: 'ring-10',      name: 'Ring Runner',       desc: 'Thread 10 rings in total' },
  { id: 'ring-25',      name: 'Aurora Weaver',     desc: 'Thread 25 rings in total' },
  { id: 'first-land',   name: 'Ski Touch',         desc: 'Land on any fjord strip' },
  { id: 'land-5',       name: 'Strip Hopper',      desc: 'Land 5 times' },
  { id: 'land-18',      name: 'Chart Complete',    desc: 'Visit all 18 strips' },
  { id: 'butter',       name: 'Butter Landing',    desc: 'Touch down under 1 m/s sink' },
  { id: 'crosswind',    name: 'Crab Artist',       desc: 'Land in a 12+ m/s crosswind' },
  { id: 'flare',        name: 'Lightkeeper',       desc: 'Relight a lighthouse with a flare' },
  { id: 'drop-3',       name: 'Supply Angel',      desc: 'Land 3 cargo drops on pads' },
  { id: 'photo-4',      name: 'Ice Witness',       desc: 'Photograph 4 ice shelves' },
  { id: 'rescue',       name: 'Crew Saved',        desc: 'Complete a rescue pickup' },
  { id: 'medevac',      name: 'Gentle Hands',      desc: 'Finish a medevac above 80% hull' },
  { id: 'storm-ride',   name: 'Storm Rider',       desc: 'Spend 30 s inside a storm front' },
  { id: 'storm-clear',  name: 'Through the Violet',desc: 'Finish a storm sortie' },
  { id: 'high',         name: 'Thin Air',          desc: 'Climb above 1,500 m' },
  { id: 'fast',         name: 'Aurora Dash',       desc: 'Reach 260 km/h' },
  { id: 'slow',         name: 'Hang on the Prop',  desc: 'Fly 10 s just above the stall' },
  { id: 'fuel-saver',   name: 'Fumes',             desc: 'Land with under 8% fuel' },
  { id: 'refit-4',      name: 'Hangar Rat',        desc: 'Own 4 refits' },
  { id: 'refit-16',     name: 'Full Refit',        desc: 'Own all 16 refits' },
  { id: 'salvage-500',  name: 'Salvage Baron',     desc: 'Hold 500 salvage at once' },
  { id: 'sortie-6',     name: 'Half the Chart',    desc: 'Complete 6 sorties' },
  { id: 'crown',        name: 'Crown of Last Light', desc: 'Complete the Final Crown Run' },
];
export const featById = (id) => FEATS.find((f) => f.id === id);

// Check every feat against live stats; returns newly unlocked feat names.
export function checkFeats(state) {
  const s = state.stats, p = state.plane, fresh = [];
  const has = (id) => state.feats.includes(id);
  const unlock = (id, ok) => { if (ok && !has(id)) { state.feats.push(id); fresh.push(featById(id).name); } };
  unlock('first-ring', s.rings >= 1);
  unlock('ring-10', s.rings >= 10);
  unlock('ring-25', s.rings >= 25);
  unlock('first-land', s.landings >= 1);
  unlock('land-5', s.landings >= 5);
  unlock('land-18', s.stripsVisited.length >= 18);
  unlock('butter', s.bestTouchdown > 0 && s.bestTouchdown < 1);
  unlock('crosswind', s.crosswindLanding >= 12);
  unlock('flare', s.flares >= 1);
  unlock('drop-3', s.drops >= 3);
  unlock('photo-4', s.photos >= 4);
  unlock('rescue', s.rescues >= 1);
  unlock('medevac', s.medevacHull >= 80);
  unlock('storm-ride', s.stormSeconds >= 30);
  unlock('storm-clear', s.stormSorties >= 1);
  unlock('high', p.alt >= 1500);
  unlock('fast', p.speed >= 260);
  unlock('slow', s.slowSeconds >= 10);
  unlock('fuel-saver', s.lowFuelLanding);
  unlock('refit-4', state.owned.length >= 4);
  unlock('refit-16', state.owned.length >= 16);
  unlock('salvage-500', state.salvage >= 500);
  unlock('sortie-6', s.sortiesDone >= 6);
  unlock('crown', s.crownDone);
  return fresh;
}
