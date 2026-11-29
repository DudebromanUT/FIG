// ===================== content.js : Doom (1993), reimagined for Fig =====================
const GAME_VERSION = '1.0.0';

// texture registries (art.js draws a bitmap for every name, in this order)
const WALL_TEX = ['wallpaper', 'floral', 'wood', 'subway', 'brick', 'concrete', 'pegboard', 'insulation', 'bathtile', 'stone',
  'fence', 'hedge', 'siding', 'window', 'bedroom', 'panelDark', 'pillow',
  'cabinet', 'bookshelf', 'fridge', 'washer', 'boxes', 'dresser', 'tv', 'furnace', 'toolchest', 'shed',
  'door', 'doorB', 'doorY', 'doorR', 'frame', 'exit', 'sexit', 'chuteWall'];
const FLAT_TEX = ['hardwood', 'carpet', 'rug', 'checker', 'lino', 'concreteF', 'grass', 'patio', 'bathF', 'planks', 'bedF',
  'water', 'sauce', 'sludge', 'chute', 'plaster', 'beams', 'joists', 'acoustic', 'rafters', 'sky'];
const WT = {}; WALL_TEX.forEach((n, i) => { WT[n] = i; });
const FT = {}; FLAT_TEX.forEach((n, i) => { FT[n] = i; });
const SKY = FT.sky;

const THEMES = {
  mudroom: { walls: ['wood', 'wallpaper'], floors: ['planks', 'lino'], ceil: ['plaster'], furn: ['dresser', 'boxes'] },
  living: { walls: ['wallpaper', 'window', 'wallpaper'], floors: ['carpet', 'rug', 'hardwood'], ceil: ['plaster', 'beams'], furn: ['bookshelf', 'tv'] },
  hall: { walls: ['floral'], floors: ['hardwood'], ceil: ['plaster'], furn: ['dresser', 'bookshelf'] },
  kitchen: { walls: ['subway'], floors: ['checker'], ceil: ['plaster', 'acoustic'], furn: ['cabinet', 'fridge'] },
  laundry: { walls: ['bathtile', 'concrete'], floors: ['lino'], ceil: ['acoustic'], furn: ['washer', 'boxes'] },
  bath: { walls: ['bathtile'], floors: ['bathF'], ceil: ['plaster'], furn: ['cabinet'] },
  office: { walls: ['panelDark', 'wood'], floors: ['carpet'], ceil: ['acoustic'], furn: ['bookshelf', 'dresser'] },
  bedroom: { walls: ['bedroom', 'floral'], floors: ['carpet', 'bedF'], ceil: ['plaster'], furn: ['dresser', 'boxes'] },
  basement: { walls: ['concrete', 'brick'], floors: ['concreteF'], ceil: ['joists'], furn: ['boxes', 'washer'] },
  garage: { walls: ['pegboard', 'brick'], floors: ['concreteF'], ceil: ['joists'], furn: ['toolchest', 'boxes'] },
  attic: { walls: ['insulation'], floors: ['planks'], ceil: ['rafters'], furn: ['boxes'] },
  furnace: { walls: ['stone', 'brick'], floors: ['concreteF'], ceil: ['joists'], furn: ['furnace'], dark: true },
  yard: { walls: ['fence', 'hedge', 'siding'], floors: ['grass', 'patio'], ceil: ['sky'], furn: ['hedge', 'shed'], outdoor: true },
  fort: { walls: ['pillow', 'bedroom'], floors: ['bedF'], ceil: ['plaster'], furn: ['pillow', 'boxes'] },
};

// ---------- ammo (Doom: bullets, shells, rockets, cells) ----------
const AMMO = {
  hair: { name: 'HEARTS', short: 'HRTS', max: 200 },
  kibble: { name: 'HUGS', short: 'HUGS', max: 50 },
  tuna: { name: 'BIG HEARTS', short: 'BIGS', max: 50 },
  batt: { name: 'SPARKLE', short: 'SPRK', max: 300 },
};
const AMMO_KEYS = ['hair', 'kibble', 'tuna', 'batt'];

// ---------- weapons (Doom slots 1 to 7) ----------
const WEAPONS = {
  claws: { slot: 1, name: 'PAW PATS', melee: true, rate: 0.486, dmg: [2, 20], range: 1.05, snd: 'swipe', icon: 'claws' },
  clippers: { slot: 1, name: 'THE GROOMER', melee: true, rate: 0.114, dmg: [2, 20], range: 1.0, snd: 'clip', msg: 'THE GROOMER! NOBODY STAYS GRUMPY AFTER A GOOD BRUSH.', icon: 'clippers' },
  blaster: { slot: 2, name: 'LOVE BLASTER', ammo: 'hair', use: 1, rate: 0.40, pellets: 1, dmg: [5, 15], spread: 0.03, snd: 'blaster', give: 20, msg: 'PICKED UP THE LOVE BLASTER.', icon: 'blaster' },
  shotgun: { slot: 3, name: 'HUG SHOTGUN', ammo: 'kibble', use: 1, rate: 1.057, pellets: 7, dmg: [5, 15], spread: 0.1, snd: 'shotgun', give: 8, msg: 'YOU GOT THE HUG SHOTGUN! SEVEN HUGS AT ONCE.', icon: 'shotgun' },
  gatling: { slot: 4, name: 'CUDDLE GATLING', ammo: 'hair', use: 1, rate: 0.114, pellets: 1, dmg: [5, 15], spread: 0.055, snd: 'gatling', give: 20, msg: 'YOU GOT THE CUDDLE GATLING!', icon: 'gatling' },
  tuna: { slot: 5, name: 'BIG HEART LAUNCHER', ammo: 'tuna', use: 1, rate: 0.571, proj: 'tunacan', snd: 'tuna', give: 2, msg: 'YOU GOT THE BIG HEART LAUNCHER! LOVE GOES BOOM.', icon: 'tuna' },
  laser: { slot: 6, name: 'LOVE LASER', ammo: 'batt', use: 1, rate: 0.086, proj: 'laserdot', snd: 'laser', give: 40, msg: 'YOU GOT THE LOVE LASER! THE RED DOT WORKS FOR YOU NOW.', icon: 'laser' },
  bfg: { slot: 7, name: 'B.F.G. (BIG FLUFFY GLOW)', ammo: 'batt', use: 40, rate: 1.143, charge: 0.857, proj: 'furball', snd: 'bfg', give: 40, msg: 'THE BIG FLUFFY GLOW! OH YES. OH YES.', icon: 'bfg' },
};
const WEAPON_ORDER = ['claws', 'clippers', 'blaster', 'shotgun', 'gatling', 'tuna', 'laser', 'bfg'];

// ---------- monsters (every Doom 1993 monster, as a fly, a mouse or a spider) ----------
// tier: how deep in a level it shows up (1 weak .. 5 strong)
const MONS = {
  fly: { name: 'HOUSEFLY', doom: 'Zombieman', hp: 20, spd: 1.09, r: 0.2, fly: true, z: 0.26, spr: 'fly', proj: 'spit', cd: [1.4, 2.8], windup: 0.4, pain: 0.78, pts: 10, gib: 'fly', drop: 'hairclump', dropP: 0.5, sight: 'buzz', tier: 1 },
  horsefly: { name: 'HORSEFLY', doom: 'Shotgun guy', hp: 30, spd: 1.46, r: 0.24, fly: true, z: 0.24, spr: 'horsefly', proj: 'spit', burst: 1, pellets: 3, spread: 0.12, cd: [1.6, 3.0], windup: 0.45, pain: 0.67, pts: 20, gib: 'fly', drop: 'kibblescoop', dropP: 0.6, sight: 'buzzbig', tier: 1 },
  mouse: { name: 'HOUSE MOUSE', doom: 'Imp', hp: 60, spd: 1.46, r: 0.26, spr: 'mouse', proj: 'cheese', cd: [1.5, 3.0], windup: 0.5, melee: [3, 24], mrange: 0.7, pain: 0.78, pts: 30, gib: 'mouse', sight: 'squeak', tier: 2 },
  pinkie: { name: 'PINKIE', doom: 'Demon', hp: 150, spd: 2.73, r: 0.32, spr: 'pinkie', melee: [4, 40], mrange: 0.8, mcd: 0.75, pain: 0.70, pts: 60, gib: 'mouse', sight: 'squeakbig', tier: 3 },
  shadow: { name: 'SHADOW MOUSE', doom: 'Spectre', hp: 150, spd: 2.73, r: 0.32, spr: 'pinkie', fuzz: true, melee: [4, 40], mrange: 0.8, mcd: 0.75, pain: 0.70, pts: 80, gib: 'mouse', sight: 'squeakbig', tier: 3 },
  bluebottle: { name: 'BLUEBOTTLE', doom: 'Lost Soul', hp: 100, spd: 0.73, r: 0.22, fly: true, z: 0.3, spr: 'bluebottle', bright: true, charge: { spd: 7.5, dmg: [3, 24] }, cd: [1.3, 2.6], windup: 0.35, pain: 1.0, pts: 15, gib: 'blue', count: false, sight: 'zzz', tier: 2 },
  bloatfly: { name: 'BLOATFLY', doom: 'Cacodemon', hp: 400, spd: 1.46, r: 0.42, fly: true, z: 0.16, spr: 'bloatfly', proj: 'goo', cd: [1.8, 3.2], windup: 0.5, melee: [10, 60], mrange: 0.9, pain: 0.5, pts: 150, gib: 'goo', sight: 'buzzbig', tier: 4 },
  wolfspider: { name: 'WOLF SPIDER', doom: 'Baron of Hell', hp: 1000, spd: 1.46, r: 0.42, spr: 'wolfspider', proj: 'venom', cd: [1.6, 2.8], windup: 0.55, melee: [10, 80], mrange: 0.95, pain: 0.2, pts: 400, gib: 'spider', sight: 'hissbig', tier: 5 },
  bigcheese: { name: 'THE BIG CHEESE', doom: 'Cyberdemon', hp: 4000, spd: 2.19, r: 0.55, spr: 'bigcheese', proj: 'cheeserocket', burst: 3, burstGap: 0.3, cd: [1.4, 2.4], windup: 0.45, pain: 0.08, pts: 3000, gib: 'mousebig', boss: true, noSplash: true, sight: 'roar', tier: 6 },
  longlegs: { name: 'MAMA LONGLEGS', doom: 'Spider Mastermind', hp: 3000, spd: 1.64, r: 0.7, spr: 'longlegs', proj: 'web', burst: 14, burstGap: 0.11, pellets: 3, spread: 0.08, cd: [1.6, 2.6], windup: 0.5, pain: 0.16, pts: 3000, gib: 'spiderbig', boss: true, noSplash: true, sight: 'hissbig', tier: 6 },
};

const PROJS = {
  spit: { spd: 7.0, dmg: [3, 15], spr: 'p_spit', r: 0.1, z: 0.3, bright: true, hit: 'goo' },
  cheese: { spd: 5.47, dmg: [3, 24], spr: 'p_cheese', r: 0.12, z: 0.3, bright: true, hit: 'fire' },
  goo: { spd: 5.47, dmg: [5, 40], spr: 'p_goo', r: 0.15, z: 0.26, bright: true, hit: 'goo' },
  venom: { spd: 8.2, dmg: [8, 64], spr: 'p_venom', r: 0.15, z: 0.3, bright: true, hit: 'venom' },
  cheeserocket: { spd: 10.94, dmg: [20, 160], splash: 128, spr: 'p_crocket', r: 0.15, z: 0.42, bright: true, hit: 'boom' },
  web: { spd: 11, dmg: [3, 15], spr: 'p_web', r: 0.08, z: 0.34, bright: true, hit: 'puff' },
  tunacan: { spd: 10.94, dmg: [20, 160], splash: 128, spr: 'p_tuna', r: 0.12, z: 0.3, hit: 'boom', fromPlayer: true },
  laserdot: { spd: 13.67, dmg: [5, 40], spr: 'p_laser', r: 0.08, z: 0.32, bright: true, hit: 'laser', fromPlayer: true },
  furball: { spd: 13.67, dmg: [100, 800], spr: 'p_furball', r: 0.22, z: 0.26, bright: true, hit: 'bfg', fromPlayer: true, bfg: true },
};

// ---------- items (health, armor, powerups, keys, ammo, weapons) ----------
const ITEMS = {
  treat: { spr: 'i_treat', type: 'health', amt: 10, max: 100, msg: 'PICKED UP A CAT TREAT.' },
  wetfood: { spr: 'i_wetfood', type: 'health', amt: 25, max: 100, msg: 'PICKED UP A CAN OF WET FOOD.', low: 'PICKED UP WET FOOD YOU REALLY NEEDED!' },
  crumb: { spr: 'i_crumb', type: 'health', amt: 1, max: 200, always: true, count: true, msg: 'PICKED UP A TREAT CRUMB.' },
  sock: { spr: 'i_sock', type: 'armorbonus', amt: 1, count: true, msg: 'PICKED UP A STOLEN SOCK.' },
  box: { spr: 'i_box', type: 'armor', amt: 100, cls: 1, msg: 'PICKED UP A CARDBOARD BOX. IF I FITS, I SITS.' },
  basket: { spr: 'i_basket', type: 'armor', amt: 200, cls: 2, msg: 'PICKED UP THE LAUNDRY BASKET! MEGA ARMOR.' },
  sunbeam: { spr: 'i_sunbeam', type: 'soul', amt: 100, count: true, msg: 'A SUNBEAM! FIG FEELS WARM AND MIGHTY.' },
  catnip: { spr: 'i_catnip', type: 'berserk', count: true, msg: 'CATNIP!!! CLAWS OUT.' },
  ninelives: { spr: 'i_nine', type: 'invuln', dur: 30, count: true, msg: 'NINE LIVES! NOTHING CAN TOUCH FIG.' },
  stripes: { spr: 'i_stripes', type: 'invis', dur: 60, count: true, msg: 'SHADOW STRIPES! THEY CAN BARELY SEE YOU.' },
  booties: { spr: 'i_booties', type: 'suit', dur: 60, msg: 'RUBBER BOOTIES. NO WET PAWS.' },
  floorplan: { spr: 'i_plan', type: 'map', count: true, msg: 'THE FLOOR PLAN! NOW YOU KNOW EVERY ROOM.' },
  cateyes: { spr: 'i_eyes', type: 'visor', dur: 120, count: true, msg: 'CAT EYES. EVEN MORE NIGHT VISION.' },
  pouch: { spr: 'i_pouch', type: 'backpack', msg: 'PICKED UP A TREAT POUCH FULL OF AMMO!' },
  bell1: { spr: 'k_1', type: 'key', key: 1, msg: 'PICKED UP THE BLUE BELL.' },
  bell2: { spr: 'k_2', type: 'key', key: 2, msg: 'PICKED UP THE YELLOW BELL.' },
  bell3: { spr: 'k_3', type: 'key', key: 3, msg: 'PICKED UP THE RED BELL.' },
  hairclump: { spr: 'a_hair', type: 'ammo', ammo: 'hair', amt: 10, msg: 'PICKED UP A FEW HEARTS.' },
  hairbox: { spr: 'a_hairbox', type: 'ammo', ammo: 'hair', amt: 50, msg: 'PICKED UP A BOX OF HEARTS.' },
  kibblescoop: { spr: 'a_kibble', type: 'ammo', ammo: 'kibble', amt: 4, msg: 'PICKED UP FOUR HUGS.' },
  kibblebag: { spr: 'a_kibblebag', type: 'ammo', ammo: 'kibble', amt: 20, msg: 'PICKED UP A BOX OF HUGS.' },
  tunacan: { spr: 'a_tuna', type: 'ammo', ammo: 'tuna', amt: 1, msg: 'PICKED UP A BIG HEART.' },
  tunacrate: { spr: 'a_tunacrate', type: 'ammo', ammo: 'tuna', amt: 5, msg: 'PICKED UP A CRATE OF BIG HEARTS.' },
  battery: { spr: 'a_batt', type: 'ammo', ammo: 'batt', amt: 20, msg: 'PICKED UP SOME SPARKLE.' },
  battpack: { spr: 'a_battpack', type: 'ammo', ammo: 'batt', amt: 100, msg: 'PICKED UP A JAR OF SPARKLE.' },
  w_clippers: { spr: 'w_clippers', type: 'weapon', weapon: 'clippers' },
  w_shotgun: { spr: 'w_shotgun', type: 'weapon', weapon: 'shotgun' },
  w_gatling: { spr: 'w_gatling', type: 'weapon', weapon: 'gatling' },
  w_tuna: { spr: 'w_tuna', type: 'weapon', weapon: 'tuna' },
  w_laser: { spr: 'w_laser', type: 'weapon', weapon: 'laser' },
  w_bfg: { spr: 'w_bfg', type: 'weapon', weapon: 'bfg' },
};
const KEY_NAMES = ['', 'BLUE', 'YELLOW', 'RED'];
const KEY_COLORS = ['', '#3a78ff', '#ffd21e', '#ff2d2d'];

// ---------- props: things Fig knocks over (and the soda that explodes, Doom's barrel) ----------
const PROPS = {
  vase: { spr: 'pr_vase', hp: 4, r: 0.17, pts: 25, shards: ['#3f6fb0', '#e8e4d8'] },
  mug: { spr: 'pr_mug', hp: 2, r: 0.12, pts: 25, shards: ['#e8e4d8', '#c0392b'] },
  plant: { spr: 'pr_plant', hp: 6, r: 0.2, pts: 25, shards: ['#b5643a', '#3c8a3a'] },
  lamp: { spr: 'pr_lamp', hp: 6, r: 0.16, pts: 25, shards: ['#e8d8a8', '#5a4a3a'] },
  soda: { spr: 'pr_soda', hp: 20, r: 0.18, pts: 25, explode: true, shards: ['#2e8b3e', '#6b3d1e'] },
};

// ---------- skill levels (Doom: I'm Too Young To Die .. Nightmare!) ----------
const SKILLS = [
  { name: "I'M TOO CUTE TO DIE", short: 'TOO CUTE', dmg: 0.5, ammo: 2, mul: 0.5, flag: 1 },
  { name: 'HEY, NOT TOO RUFF', short: 'NOT TOO RUFF', dmg: 1, ammo: 1, mul: 0.75, flag: 1 },
  { name: 'SCRATCH ME PLENTY', short: 'PLENTY', dmg: 1, ammo: 1, mul: 1, flag: 2 },
  { name: 'ULTRA FERAL', short: 'ULTRA FERAL', dmg: 1, ammo: 1, mul: 1.5, flag: 4 },
  { name: 'NIGHTMEOW!', short: 'NIGHTMEOW', dmg: 1, ammo: 2, mul: 2, flag: 4, fast: true, respawn: true, nocheat: true },
];

// ---------- episodes and maps ----------
// roster weights by monster id; d = monster density; k = keys; s = secrets; sz = map size
function M(name, o) { return Object.assign({ name, sz: 40, minLeaf: 5, maxLeaf: 11, k: 1, s: 2, d: 0.05, themes: ['hall'], light: [0.72, 1], dark: 0.15, flicker: 0.12, hazard: 0, hz: 'water', roster: { fly: 5, horsefly: 2, mouse: 2 }, weapons: [], secret: [], powers: [], soda: 0.25, furn: 0.6, tele: false }, o); }
const EPISODES = [
  {
    name: 'KNEE DEEP IN THE KIBBLE', doom: 'Knee Deep in the Dead', blurb: 'The ground floor. The flies got in first.',
    maps: [
      M('COAT HANGAR', { sz: 34, k: 0, s: 2, d: 0.035, themes: ['mudroom', 'hall', 'yard'], roster: { fly: 6, horsefly: 2, mouse: 1 }, weapons: ['w_shotgun'], secret: ['box', 'sunbeam'], powers: [], hazard: 0.2, hz: 'water', doom: 'E1M1: Hangar' }),
      M('HOUSEPLANT', { sz: 40, k: 2, s: 3, themes: ['living', 'hall'], roster: { fly: 5, horsefly: 3, mouse: 3, pinkie: 1 }, weapons: ['w_shotgun', 'w_gatling'], secret: ['w_clippers', 'pouch', 'box'], powers: ['catnip'], doom: 'E1M2: Nuclear Plant' }),
      M('LITTER BOX REFINERY', { sz: 42, k: 2, s: 3, themes: ['laundry', 'basement'], hazard: 0.55, hz: 'sludge', roster: { fly: 4, horsefly: 3, mouse: 4, pinkie: 1 }, weapons: ['w_gatling'], secret: ['booties', 'sunbeam', 'basket'], powers: ['booties'], secretExit: true, doom: 'E1M3: Toxin Refinery' }),
      M('REMOTE CONTROL', { sz: 42, k: 2, s: 3, themes: ['living', 'office'], roster: { fly: 3, horsefly: 3, mouse: 4, pinkie: 2 }, weapons: ['w_shotgun', 'w_tuna'], secret: ['sunbeam', 'box', 'cateyes'], powers: ['catnip'], doom: 'E1M4: Command Control' }),
      M('FOOD BOWL LAB', { sz: 44, k: 2, s: 3, themes: ['kitchen', 'hall'], hazard: 0.3, hz: 'water', roster: { fly: 3, horsefly: 3, mouse: 4, pinkie: 2, shadow: 2 }, weapons: ['w_gatling', 'w_tuna'], secret: ['basket', 'stripes', 'sunbeam'], powers: ['catnip', 'booties'], doom: 'E1M5: Phobos Lab' }),
      M('CENTRAL PURRCESSING', { sz: 50, k: 3, s: 4, d: 0.055, themes: ['hall', 'kitchen', 'living', 'laundry'], roster: { fly: 3, horsefly: 3, mouse: 5, pinkie: 2, shadow: 1, bluebottle: 2 }, weapons: ['w_tuna', 'w_gatling'], secret: ['sunbeam', 'basket', 'catnip', 'pouch'], powers: ['floorplan'], tele: true, doom: 'E1M6: Central Processing' }),
      M('COMPUTER DESK', { sz: 48, k: 3, s: 3, themes: ['office', 'hall'], roster: { fly: 2, horsefly: 3, mouse: 5, pinkie: 3, shadow: 2, bluebottle: 3 }, weapons: ['w_tuna'], secret: ['ninelives', 'sunbeam', 'basket'], powers: ['catnip'], doom: 'E1M7: Computer Station' }),
      M('ARACHNOPHOBIA ANOMALY', { sz: 38, k: 0, s: 2, d: 0.03, themes: ['kitchen', 'hall'], arena: true, bosses: ['wolfspider', 'wolfspider'], bossName: 'THE BRUISER SPIDERS', roster: { mouse: 4, pinkie: 2, fly: 2 }, weapons: ['w_tuna', 'w_gatling', 'w_shotgun'], secret: ['sunbeam', 'basket'], powers: ['catnip'], doom: 'E1M8: Phobos Anomaly' }),
      M('PILLOW FORT BASE', { sz: 46, k: 3, s: 4, d: 0.065, themes: ['fort', 'bedroom'], roster: { fly: 3, horsefly: 4, mouse: 5, pinkie: 3, shadow: 2, bluebottle: 2 }, weapons: ['w_tuna', 'w_gatling'], secret: ['sunbeam', 'basket', 'ninelives', 'pouch'], powers: ['catnip', 'cateyes'], secretLevel: true, doom: 'E1M9: Military Base' }),
    ],
    secretFrom: 2, secretReturn: 3,
    end: "The two wolf spiders pop in a splash of green Gloom, and two tiny winged spiders float up through the kitchen ceiling, waving all sixteen legs. They used to guard the pantry crumbs for everyone. They remember that now. Fig licks one paw, very slowly. Down in the laundry room, something buzzes like a thousand sad wings. Maple sneezes. The night is not over.",
  },
  {
    name: 'THE CHORES OF HELL', doom: 'The Shores of Hell', blurb: 'Laundry, basement, garage. It smells like lint and bad ideas.',
    maps: [
      M('LAUNDRY ANOMALY', { sz: 42, k: 2, s: 3, themes: ['laundry', 'basement'], roster: { fly: 3, horsefly: 3, mouse: 4, pinkie: 2, bloatfly: 1 }, weapons: ['w_shotgun', 'w_gatling', 'w_laser'], secret: ['sunbeam', 'box', 'pouch'], powers: ['catnip'], doom: 'E2M1: Deimos Anomaly' }),
      M('HAMPER CONTAINMENT AREA', { sz: 46, k: 3, s: 3, themes: ['laundry', 'bath', 'hall'], roster: { horsefly: 3, mouse: 5, pinkie: 3, shadow: 1, bloatfly: 2, bluebottle: 2 }, weapons: ['w_gatling', 'w_tuna'], secret: ['basket', 'sunbeam', 'cateyes'], powers: ['catnip'], doom: 'E2M2: Containment Area' }),
      M('LINT REFINERY', { sz: 46, k: 2, s: 3, themes: ['laundry', 'basement'], hazard: 0.45, hz: 'sludge', roster: { fly: 2, horsefly: 3, mouse: 5, pinkie: 3, bloatfly: 2 }, weapons: ['w_tuna', 'w_laser'], secret: ['booties', 'sunbeam', 'basket'], powers: ['booties'], doom: 'E2M3: Refinery' }),
      M('DUST BUNNY LAB', { sz: 48, k: 3, s: 4, themes: ['basement', 'garage'], hazard: 0.3, hz: 'water', roster: { horsefly: 3, mouse: 5, pinkie: 3, shadow: 2, bloatfly: 2, wolfspider: 1 }, weapons: ['w_laser', 'w_tuna'], secret: ['sunbeam', 'stripes', 'basket', 'booties'], powers: ['catnip'], tele: true, doom: 'E2M4: Deimos Lab' }),
      M('JUNK DRAWER COMMAND', { sz: 48, k: 3, s: 4, themes: ['garage', 'office'], roster: { horsefly: 3, mouse: 5, pinkie: 3, bloatfly: 3, bluebottle: 2, wolfspider: 1 }, weapons: ['w_laser', 'w_gatling'], secret: ['w_bfg', 'sunbeam', 'battpack', 'ninelives'], powers: ['floorplan'], secretExit: true, doom: 'E2M5: Command Center' }),
      M('HALLS OF THE DAMP', { sz: 50, k: 3, s: 3, d: 0.058, themes: ['bath', 'hall', 'basement'], hazard: 0.35, hz: 'water', dark: 0.35, roster: { mouse: 5, pinkie: 3, shadow: 3, bloatfly: 3, bluebottle: 3, wolfspider: 1 }, weapons: ['w_laser', 'w_tuna'], secret: ['sunbeam', 'basket', 'cateyes'], powers: ['catnip', 'booties'], doom: 'E2M6: Halls of the Damned' }),
      M('SPAWNING DRAINS', { sz: 50, k: 3, s: 3, d: 0.062, themes: ['basement', 'bath', 'garage'], hazard: 0.5, hz: 'sludge', roster: { fly: 3, horsefly: 4, mouse: 5, pinkie: 3, bloatfly: 4, wolfspider: 2 }, weapons: ['w_laser', 'w_tuna'], secret: ['ninelives', 'sunbeam', 'basket'], powers: ['booties', 'catnip'], tele: true, doom: 'E2M7: Spawning Vats' }),
      M('TOWER OF KIBBLE', { sz: 40, k: 0, s: 2, d: 0.03, themes: ['garage', 'basement'], arena: true, bosses: ['bigcheese'], bossName: 'THE BIG CHEESE', roster: { mouse: 3, bloatfly: 2 }, weapons: ['w_tuna', 'w_laser', 'w_bfg'], secret: ['sunbeam', 'battpack'], powers: ['ninelives'], doom: 'E2M8: Tower of Babel' }),
      M('FORT MYSTERY MEAT', { sz: 44, k: 2, s: 3, d: 0.07, themes: ['basement', 'furnace'], roster: { pinkie: 4, shadow: 3, bloatfly: 3, wolfspider: 2, mouse: 3 }, weapons: ['w_laser', 'w_tuna'], secret: ['sunbeam', 'basket', 'battpack'], powers: ['catnip'], secretLevel: true, doom: 'E2M9: Fortress of Mystery' }),
    ],
    secretFrom: 4, secretReturn: 5,
    end: "The Big Cheese was only ever a small mouse who got told he was too little to matter, so the Gloom made him enormous. Now he is little again, with wings, and he looks delighted about it. He salutes Fig on the way up. The house goes quiet in the wrong way. In the attic, something with a lot of legs is knitting. Up the stairs.",
  },
  {
    name: 'INFURNO', doom: 'Inferno', blurb: 'The attic, the furnace room, the bedrooms. Hot, dusty, crawling.',
    maps: [
      M('FURNACE KEEP', { sz: 44, k: 2, s: 3, themes: ['furnace', 'basement'], roster: { mouse: 6, pinkie: 3, bloatfly: 2, bluebottle: 3 }, weapons: ['w_shotgun', 'w_gatling', 'w_tuna'], secret: ['sunbeam', 'basket', 'catnip'], powers: [], hazard: 0.35, hz: 'sauce', doom: 'E3M1: Hell Keep' }),
      M('COUCH OF DESPAIR', { sz: 46, k: 2, s: 3, themes: ['living', 'hall'], roster: { mouse: 5, pinkie: 3, shadow: 2, bloatfly: 3, bluebottle: 2 }, weapons: ['w_tuna', 'w_laser'], secret: ['sunbeam', 'basket', 'cateyes'], powers: ['catnip'], doom: 'E3M2: Slough of Despair' }),
      M('PANDEMEOWNIUM', { sz: 48, k: 3, s: 3, themes: ['attic', 'bedroom'], roster: { mouse: 5, pinkie: 3, shadow: 2, bloatfly: 3, bluebottle: 3, wolfspider: 1 }, weapons: ['w_laser', 'w_tuna', 'w_gatling'], secret: ['ninelives', 'sunbeam', 'pouch'], powers: ['floorplan'], tele: true, doom: 'E3M3: Pandemonium' }),
      M('HOUSE OF PAINT', { sz: 48, k: 3, s: 4, themes: ['garage', 'furnace'], hazard: 0.4, hz: 'sauce', roster: { mouse: 5, pinkie: 3, bloatfly: 3, bluebottle: 3, wolfspider: 2 }, weapons: ['w_laser', 'w_tuna'], secret: ['booties', 'sunbeam', 'basket', 'catnip'], powers: ['booties', 'ninelives'], doom: 'E3M4: House of Pain' }),
      M('UNHOLY CAT TREE', { sz: 50, k: 3, s: 3, d: 0.06, themes: ['attic', 'living', 'bedroom'], roster: { mouse: 5, pinkie: 3, shadow: 3, bloatfly: 4, wolfspider: 2 }, weapons: ['w_laser', 'w_tuna', 'w_bfg'], secret: ['sunbeam', 'basket', 'battpack'], powers: ['catnip'], doom: 'E3M5: Unholy Cathedral' }),
      M('MT. LAUNDRY', { sz: 50, k: 2, s: 4, d: 0.06, themes: ['laundry', 'yard', 'attic'], hazard: 0.35, hz: 'sauce', roster: { mouse: 6, pinkie: 3, bloatfly: 4, bluebottle: 3, wolfspider: 2 }, weapons: ['w_tuna', 'w_laser'], secret: ['ninelives', 'sunbeam', 'basket', 'w_bfg'], powers: ['booties'], secretExit: true, doom: 'E3M6: Mt. Erebus' }),
      M('UNDERBED LIMBO', { sz: 50, k: 3, s: 3, d: 0.062, dark: 0.45, themes: ['bedroom', 'fort', 'attic'], roster: { pinkie: 4, shadow: 4, bloatfly: 3, bluebottle: 4, wolfspider: 2, mouse: 4 }, weapons: ['w_laser', 'w_tuna'], secret: ['sunbeam', 'basket', 'cateyes'], powers: ['catnip', 'stripes'], tele: true, doom: 'E3M7: Limbo' }),
      M('DISH', { sz: 42, k: 0, s: 2, d: 0.03, themes: ['kitchen', 'furnace'], arena: true, bosses: ['longlegs'], bossName: 'MAMA LONGLEGS', roster: { mouse: 3, pinkie: 2, bluebottle: 2 }, weapons: ['w_laser', 'w_bfg', 'w_tuna'], secret: ['sunbeam', 'battpack'], powers: ['ninelives'], doom: 'E3M8: Dis' }),
      M('MOUSE WARRENS', { sz: 46, k: 2, s: 3, d: 0.07, themes: ['furnace', 'basement', 'attic'], roster: { mouse: 6, pinkie: 4, shadow: 3, bloatfly: 3, wolfspider: 2 }, extraBoss: 'bigcheese', weapons: ['w_laser', 'w_tuna', 'w_bfg'], secret: ['sunbeam', 'basket', 'battpack'], powers: ['ninelives'], secretLevel: true, doom: 'E3M9: Warrens' }),
    ],
    secretFrom: 5, secretReturn: 6,
    end: "Mama Longlegs spent years spinning webs to keep her babies warm, and the Gloom told her the house would sweep them all away. One enormous blast of love later she floats up past the rafters with a halo and a bow, every baby behind her in a row. The Gloom has nowhere left to hide indoors. Fig hops onto the big bed, turns around three times, and lies down right on Dad's face. A perfect night.",
  },
  {
    name: 'THY FISH CONSUMED', doom: 'Thy Flesh Consumed', blurb: 'Bonus episode. The backyard, the shed, the garden. Hardest of all.',
    maps: [
      M('SHED BENEATH', { sz: 42, k: 2, s: 3, d: 0.065, themes: ['yard', 'garage'], roster: { mouse: 5, pinkie: 4, horsefly: 3, bloatfly: 2, wolfspider: 1 }, weapons: ['w_shotgun', 'w_gatling', 'w_tuna'], secret: ['sunbeam', 'basket', 'catnip'], powers: [], doom: 'E4M1: Hell Beneath' }),
      M('PERFECT HAIRBALL', { sz: 46, k: 3, s: 3, d: 0.065, themes: ['yard', 'basement'], roster: { mouse: 5, pinkie: 3, shadow: 2, bloatfly: 3, wolfspider: 2 }, extraBoss: 'bigcheese', weapons: ['w_laser', 'w_tuna'], secret: ['ninelives', 'sunbeam', 'battpack'], powers: ['catnip'], secretExit: true, doom: 'E4M2: Perfect Hatred' }),
      M('SWEEP THE WICKED', { sz: 48, k: 3, s: 3, d: 0.068, themes: ['yard', 'hall', 'garage'], roster: { mouse: 6, pinkie: 4, shadow: 2, bloatfly: 3, bluebottle: 3, wolfspider: 2 }, weapons: ['w_laser', 'w_tuna', 'w_bfg'], secret: ['sunbeam', 'basket', 'pouch'], powers: ['catnip'], doom: 'E4M3: Sever the Wicked' }),
      M('UNRULY WEEVIL', { sz: 48, k: 3, s: 4, d: 0.07, themes: ['yard', 'furnace'], hazard: 0.35, hz: 'sauce', roster: { mouse: 6, pinkie: 4, bloatfly: 4, bluebottle: 3, wolfspider: 2 }, weapons: ['w_laser', 'w_tuna'], secret: ['booties', 'sunbeam', 'basket', 'ninelives'], powers: ['booties'], doom: 'E4M4: Unruly Evil' }),
      M('THEY WILL REGRET', { sz: 50, k: 3, s: 3, d: 0.07, themes: ['bedroom', 'attic', 'yard'], roster: { pinkie: 4, shadow: 4, bloatfly: 4, wolfspider: 3, mouse: 4 }, weapons: ['w_laser', 'w_bfg', 'w_tuna'], secret: ['sunbeam', 'battpack', 'basket'], powers: ['catnip'], tele: true, doom: 'E4M5: They Will Repent' }),
      M('AGAINST THEE WICKERLY', { sz: 50, k: 3, s: 3, d: 0.07, themes: ['yard', 'living'], roster: { mouse: 5, pinkie: 4, shadow: 3, bloatfly: 4, wolfspider: 3 }, extraBoss: 'bigcheese', weapons: ['w_bfg', 'w_laser', 'w_tuna'], secret: ['stripes', 'sunbeam', 'basket'], powers: ['catnip', 'booties'], hazard: 0.3, hz: 'sauce', doom: 'E4M6: Against Thee Wickedly' }),
      M('AND THE MICE FOLLOWED', { sz: 52, k: 3, s: 3, d: 0.075, themes: ['yard', 'garage', 'furnace'], roster: { mouse: 7, pinkie: 4, shadow: 3, bloatfly: 4, bluebottle: 3, wolfspider: 3 }, weapons: ['w_laser', 'w_tuna', 'w_bfg'], secret: ['ninelives', 'sunbeam', 'basket'], powers: ['catnip'], tele: true, doom: 'E4M7: And Hell Followed' }),
      M('UNTO THE CRUEL GUTTER', { sz: 44, k: 0, s: 2, d: 0.04, themes: ['yard', 'furnace'], arena: true, bosses: ['longlegs', 'wolfspider', 'wolfspider'], bossName: 'MAMA LONGLEGS', bfgBehindBoss: true, roster: { mouse: 4, pinkie: 3, horsefly: 3 }, weapons: ['w_laser', 'w_tuna'], secret: ['w_bfg', 'battpack', 'battpack'], powers: ['ninelives'], doom: 'E4M8: Unto the Cruel' }),
      M('FEAR THE VACUUM', { sz: 44, k: 1, s: 3, d: 0.085, themes: ['garage', 'yard', 'basement'], roster: { pinkie: 5, shadow: 4, bloatfly: 4, wolfspider: 3, bluebottle: 3 }, weapons: ['w_bfg', 'w_laser', 'w_tuna'], secret: ['sunbeam', 'battpack', 'basket'], powers: ['ninelives'], secretLevel: true, doom: 'E4M9: Fear' }),
    ],
    secretFrom: 1, secretReturn: 2,
    end: "Out in the yard, the last of the Gloom leaks out of the last fly and blows away over the fence. A whole sky of tiny happy angels circles the porch light once, and goes home. Fig strolls back in through the cat flap like nothing happened. In the morning Mom finds green muck on every floor and blames Maple. Maple does not mind. Maple was there. Maple played with every single one of them.",
  },
];
EPISODES.forEach((ep, e) => ep.maps.forEach((m, i) => { m.id = 'E' + (e + 1) + 'M' + (i + 1); m.ep = e; m.idx = i; m.par = Math.round((45 + m.sz * m.sz * 0.07) / 5) * 5; }));
function mapDef(id) { const e = +id[1] - 1, i = +id[3] - 1; return EPISODES[e] && EPISODES[e].maps[i]; }

const INTRO_TEXT = "They were not always like this. The flies, the mice and the spiders lived quietly in the walls, until the winter night the cat flap blew open and the Gloom came in. It found every small creature that had ever been shooed, swatted or left out in the cold, and it whispered that nobody would ever love them. They believed it. Now they are mean, and the house is theirs. At 3:07 A.M. Maple is snoring. Fig is not. Fig knows the only thing the Gloom cannot stand: love, at very high speed. Bust the Gloom out of them, Fig. Set them free.";

// points
const PTS = { secret: 500, level: 1000, allKills: 1000, allItems: 500, allSecrets: 1000, parSec: 10, mapleKill: 25 };
