// refits.js — 16 hangar refits bought with salvage; each one changes how the ski-plane flies.
export const REFITS = [
  { id: 'engine2',  name: 'Twin-Spark Engine',   cost: 120, desc: '+12% thrust, climbs harder',        fx: { thrust: 1.12 } },
  { id: 'tank',     name: 'Long-Range Tank',     cost: 90,  desc: 'Fuel burns 30% slower',             fx: { fuelBurn: 0.70 } },
  { id: 'skis2',    name: 'Carbon Skis',         cost: 80,  desc: 'Softer landings, less hull damage', fx: { landingSoft: 0.55 } },
  { id: 'flaps2',   name: 'Fowler Flaps',        cost: 110, desc: 'Stall speed drops to 48 km/h',      fx: { stallBonus: -8 } },
  { id: 'hull2',    name: 'Riveted Hull Plating',cost: 140, desc: 'Storm and scrape damage halved',    fx: { damage: 0.50 } },
  { id: 'prop',     name: 'Feathering Prop',     cost: 100, desc: 'Brakes bite twice as hard',         fx: { brake: 2.0 } },
  { id: 'gyro',     name: 'Aurora Gyro',         cost: 130, desc: 'Roll answers faster, steadier nose',fx: { agility: 1.35 } },
  { id: 'deice',    name: 'De-Ice Boots',        cost: 95,  desc: 'No ice drag inside storm fronts',   fx: { deice: 1 } },
  { id: 'lights',   name: 'Floodlight Rig',      cost: 70,  desc: 'Runway lights read from farther',   fx: { lights: 1 } },
  { id: 'cargo',    name: 'Cargo Winch',         cost: 85,  desc: 'Drop / flare radius +60%',          fx: { actionRadius: 1.6 } },
  { id: 'camera',   name: 'Survey Camera',       cost: 85,  desc: 'Photo pads count from higher up',   fx: { camera: 1 } },
  { id: 'medbay',   name: 'Heated Medbay',       cost: 115, desc: 'Medevac bonus +50%, gentle bonus',  fx: { medbay: 1 } },
  { id: 'turbo',    name: 'Aurora Turbo',        cost: 220, desc: '+22% thrust, top speed 320 km/h',   fx: { thrust: 1.22, topSpeed: 320 } },
  { id: 'feather',  name: 'Feather Frame',       cost: 180, desc: 'Lighter: sink cut, glide forever',  fx: { sink: 0.65 } },
  { id: 'compass',  name: 'Storm Compass',       cost: 105, desc: 'Wind arrow + storm edge warning',   fx: { compass: 1 } },
  { id: 'crown',    name: 'Crown Livery',        cost: 160, desc: 'Gold trim; every sortie +15% pay',  fx: { pay: 1.15 } },
];
export const refitById = (id) => REFITS.find((r) => r.id === id);

// Fold owned refits into one modifier block the flight model reads.
export function refitModifiers(owned) {
  const m = { thrust: 1, fuelBurn: 1, landingSoft: 1, stallBonus: 0, damage: 1, brake: 1,
    agility: 1, deice: 0, lights: 0, actionRadius: 1, camera: 0, medbay: 0,
    topSpeed: 285, sink: 1, compass: 0, pay: 1 };
  for (const id of owned) {
    const r = refitById(id);
    if (!r) continue;
    for (const [k, v] of Object.entries(r.fx)) {
      if (k === 'stallBonus') m.stallBonus += v;
      else if (k === 'topSpeed') m.topSpeed = Math.max(m.topSpeed, v);
      else if (['deice', 'lights', 'camera', 'medbay', 'compass'].includes(k)) m[k] = 1;
      else m[k] *= v;
    }
  }
  return m;
}

export function buyRefit(state, id) {
  const r = refitById(id);
  if (!r || state.owned.includes(id)) return 'Already fitted.';
  if (state.salvage < r.cost) return `Need ${r.cost} salvage — fly more sorties.`;
  state.salvage -= r.cost;
  state.owned.push(id);
  state.mods = refitModifiers(state.owned);
  return `${r.name} fitted.`;
}
