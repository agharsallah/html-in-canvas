/**
 * All page content in one place. Sections render from this file, so a real
 * project rebrands by editing here (and brand.ts) without touching section code.
 */
export interface SeedPacket {
  name: string;
  latin: string;
  sow: string;
  price: string;
  blurb: string;
  tint: string;
}

export interface FairEvent {
  time: string;
  title: string;
  where: string;
}

export const content = {
  hero: {
    kicker: 'High Meadow Seed Library presents',
    title: 'The Solstice Field Almanac',
    lede: 'Every poster on this wall is real, live HTML — forms, timetables and tickets — developed into canvas with the WICG HTML-in-Canvas API. Type in a packet, book a workshop, tab through it all.',
    ctaPrimary: 'Browse the seed wall',
    ctaSecondary: 'How the printing works',
  },
  packets: [
    { name: 'Ember Tomato', latin: 'Solanum lycopersicum', sow: 'Sow Mar–Apr', price: '$3', blurb: 'Smoky, sun-kept slicer for short seasons.', tint: '#bc451a' },
    { name: 'Moon Carrot', latin: 'Daucus carota', sow: 'Sow Apr–Jun', price: '$2', blurb: 'Pale roots, sweet after first frost.', tint: '#e2a63d' },
    { name: 'Pine Kale', latin: 'Brassica oleracea', sow: 'Sow May–Jul', price: '$2', blurb: 'Blue-green leaves, hardy to snow.', tint: '#12423c' },
    { name: 'Meadow Borage', latin: 'Borago officinalis', sow: 'Sow Apr–Aug', price: '$4', blurb: 'Bee-first blue stars for dry corners.', tint: '#7d9b76' },
  ] as SeedPacket[],
  events: [
    { time: '10:00', title: 'Seed-swap opening circle', where: 'Long Barn' },
    { time: '11:30', title: 'Save-your-own-seed workshop', where: 'Potting Shed' },
    { time: '14:00', title: 'Solstice supper & seed auction', where: 'Orchard' },
  ] as FairEvent[],
  sections: [
    { id: 'wall', num: '01', title: 'The seed wall', standfirst: '2D canvas · paint loop · four draw overloads · nested drawables' },
    { id: 'units', num: '02', title: 'Paper sizes & grains', standfirst: 'grid vs CSS px · DPR-crisp sizing · default-size readout' },
    { id: 'tilt', num: '03', title: 'The tilted noticeboard', standfirst: 'WebGL upload · manual geometry · clip · hit-test order' },
    { id: 'vault', num: '04', title: 'The night vault', standfirst: 'WebGPU texture · read-back rules · graceful fallback' },
    { id: 'post', num: '05', title: 'The post room', standfirst: 'workers · ElementImage transfer · batched geometry' },
    { id: 'care', num: '06', title: 'Care & fallback', standfirst: 'accessibility · focus · detection · degraded paper' },
  ],
} as const;
