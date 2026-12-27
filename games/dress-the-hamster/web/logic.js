// Pure rules for Dress the Hamster: wardrobe slots, cycling, photo gallery, save parsing.
(function (root) {
  // First option of every slot except bg is "none", so a tap can also take an item off.
  const SLOTS = {
    hat: ['none', 'party', 'crown', 'beanie', 'cowboy'],
    glasses: ['none', 'round', 'sun', 'heart', 'star'],
    scarf: ['none', 'red', 'blue', 'green', 'purple'],
    boots: ['none', 'red', 'blue', 'gold', 'green'],
    cape: ['none', 'red', 'blue', 'purple', 'green'],
    bg: ['beach', 'snow', 'space', 'farm'],
  };
  const KEY = 'dress-the-hamster.state';
  const MAX_PHOTOS = 12;

  const fresh = () => ({ outfit: { hat: 'none', glasses: 'none', scarf: 'none', boots: 'none', cape: 'none', bg: 'beach' }, photos: [] });

  const nextOption = (outfit, slot) => {
    const list = SLOTS[slot];
    return list[(list.indexOf(outfit[slot]) + 1) % list.length];
  };
  const cycle = (outfit, slot) => ({ ...outfit, [slot]: nextOption(outfit, slot) });

  const clean = o => {
    const out = fresh().outfit;
    if (o && typeof o === 'object') for (const s in SLOTS) if (SLOTS[s].includes(o[s])) out[s] = o[s];
    return out;
  };

  // Newest first, capped: the oldest photo drops off (no delete button a toddler could hit).
  const addPhoto = (photos, outfit) => [clean(outfit), ...photos].slice(0, MAX_PHOTOS);

  // Never throws: a corrupt or old save just starts fresh.
  function parse(str) {
    try {
      const d = JSON.parse(str);
      if (!d || typeof d !== 'object') return fresh();
      return { outfit: clean(d.outfit), photos: Array.isArray(d.photos) ? d.photos.slice(0, MAX_PHOTOS).map(clean) : [] };
    } catch (e) { return fresh(); }
  }

  const Logic = { SLOTS, KEY, MAX_PHOTOS, fresh, nextOption, cycle, addPhoto, parse };
  root.Logic = Logic;
  if (typeof module !== 'undefined') module.exports = Logic;
})(typeof window !== 'undefined' ? window : globalThis);
