(function (global) {
  'use strict';

  const FOOD_ITEMS = [
    { id: 'berries',  name: 'Energy Berries',  icon: '🫐', cost: 15, hunger: 18, energy: 8,  happy: 6,  clean: 0,  health: 4,  desc: 'Sweet neon berries that restore Hunger & Energy.' },
    { id: 'apples',   name: 'Space Apples',    icon: '🍏', cost: 20, hunger: 24, energy: 4,  happy: 8,  clean: 0,  health: 8,  desc: 'Crisp orbital fruit for Hunger & Health.' },
    { id: 'cookies',  name: 'Star Cookies',    icon: '🍪', cost: 25, hunger: 15, energy: 6,  happy: 20, clean: -3, health: 0,  desc: 'Crunchy treat that boosts Happiness!' },
    { id: 'drinks',   name: 'Rainbow Drink',   icon: '🥤', cost: 22, hunger: 10, energy: 22, happy: 12, clean: 0,  health: 4,  desc: 'Fizzing neon boost for Energy & Mood.' },
    { id: 'crystals', name: 'Health Crystal',  icon: '💎', cost: 40, hunger: 5,  energy: 12, happy: 10, clean: 5,  health: 35, desc: 'Pure restorative crystal for Health.' },
    { id: 'bubbles',  name: 'Clean Bubbles',   icon: '🫧', cost: 18, hunger: 0,  energy: 0,  happy: 10, clean: 40, health: 5,  desc: 'Sparkling neon foam for Cleanliness!' }
  ];

  const WARDROBE_ITEMS = [
    { id: 'color_cyan',    slot: 'color',   name: 'Cyber Cyan',     cost: 0,   val: '#00f3ff' },
    { id: 'color_pink',    slot: 'color',   name: 'Neon Rose',      cost: 50,  val: '#ec4899' },
    { id: 'color_gold',    slot: 'color',   name: 'Solar Gold',     cost: 80,  val: '#facc15' },
    { id: 'color_emerald', slot: 'color',   name: 'Bio Emerald',    cost: 80,  val: '#22c55e' },
    { id: 'hat_cap',       slot: 'hat',     name: 'Cyber Cap',      cost: 60,  val: 'cap' },
    { id: 'hat_crown',     slot: 'hat',     name: 'Star Crown',     cost: 120, val: 'crown' },
    { id: 'glass_shades',  slot: 'glasses', name: 'Neon Shades',    cost: 70,  val: 'shades' },
    { id: 'outfit_scarf',  slot: 'outfit',  name: 'Holo Scarf',     cost: 75,  val: 'scarf' },
    { id: 'bg_loft',       slot: 'bg',      name: 'Cyber Loft',     cost: 0,   top: '#0b1636', bot: '#040714' },
    { id: 'bg_star',       slot: 'bg',      name: 'Starlight Deck', cost: 90,  top: '#1e0b38', bot: '#060414' },
    { id: 'bg_aurora',     slot: 'bg',      name: 'Aurora Lab',     cost: 110, top: '#08282b', bot: '#040b14' }
  ];

  const ACHIEVEMENTS = [
    { id: 'firstCare', name: 'Caring Buddy', desc: 'Feed or clean Zippy for the first time.' },
    { id: 'lvl3',      name: 'Growing Strong', desc: 'Reach Pet Level 3.' },
    { id: 'shopper',   name: 'Neon Stylist', desc: 'Unlock an accessory or pet color.' },
    { id: 'gamer',     name: 'Arcade Pal', desc: 'Complete any mini-game with Zippy.' },
    { id: 'bestie',    name: 'Best Friends', desc: 'Reach 80+ Friendship with Zippy.' }
  ];

  global.NEON_PET_FOODS = FOOD_ITEMS;
  global.NEON_PET_WARDROBE = WARDROBE_ITEMS;
  global.NEON_PET_ACHIEVEMENTS = ACHIEVEMENTS;
})(window);
