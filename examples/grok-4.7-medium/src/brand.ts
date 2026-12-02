export interface Sailing {
  departs: string;
  destination: string;
  berth: string;
  vessel: string;
  status: 'boarding' | 'on time' | 'waiting';
  local?: { lang: string; name: string };
}

export interface Brand {
  name: string;
  harbour: string;
  city: string;
  phone: string;
  font: { display: string; body: string };
  color: {
    mist: string;
    foam: string;
    kelp: string;
    deep: string;
    buoy: string;
    signal: string;
    sounding: string;
    rule: string;
  };
  sailings: readonly Sailing[];
  tides: readonly { hour: string; height: string }[];
  cargo: readonly { label: string; share: number; tone: 'buoy' | 'sounding' | 'kelp' }[];
  notice: {
    kicker: string;
    title: string;
    body: string;
    flip: string;
    backKicker: string;
    backTitle: string;
    backBody: string;
    back: string;
  };
  conditions: { shown: string; rest: string };
  plates: Record<string, { title: string; lede: string }>;
  privacy: { included: readonly string[]; leftOut: readonly string[] };
  fallback: string;
  plain: string;
  developer: string;
}

export const brand: Brand = {
  name: 'Quayline',
  harbour: 'North Quay',
  city: 'Hestwick',
  phone: '01483 555 014',
  font: { display: 'Besley', body: 'Literata' },
  color: {
    mist: '#e4efe8',
    foam: '#f7fbf8',
    kelp: '#1a2e28',
    deep: '#0e3a4a',
    buoy: '#f0b429',
    signal: '#c4491d',
    sounding: '#1b6b93',
    rule: '#7d9a8c',
  },
  sailings: [
    { departs: '14:10', destination: 'Skerries', berth: '4', vessel: 'Moth', status: 'boarding' },
    { departs: '15:40', destination: 'East Haven', berth: '2', vessel: 'Plover', status: 'on time' },
    {
      departs: '17:05',
      destination: 'Marsa',
      berth: '1',
      vessel: 'Cinder',
      status: 'waiting',
      local: { lang: 'ar', name: 'مرسى' },
    },
  ],
  tides: [
    { hour: '13:00', height: '1.4 m' },
    { hour: '14:00', height: '1.7 m' },
    { hour: '15:00', height: '2.1 m' },
    { hour: '16:00', height: '2.0 m' },
    { hour: '17:00', height: '1.6 m' },
    { hour: '18:00', height: '1.2 m' },
  ],
  cargo: [
    { label: 'Foot passengers', share: 0.46, tone: 'buoy' },
    { label: 'Cycles', share: 0.22, tone: 'sounding' },
    { label: 'Light freight', share: 0.32, tone: 'kelp' },
  ],
  notice: {
    kicker: 'Sound forecast',
    title: 'Wind south-west, 18 knots',
    body: 'The 15:40 to East Haven still runs. Spray on the west berth. The evening boat to Marsa is posted as مرسى.',
    flip: 'Read the crew notes',
    backKicker: 'Crew notes',
    backTitle: 'Count the cycles before the ramp',
    backBody: 'Lifejackets are in the locker by berth 4. Hold the ramp if the tide is under 1.5 m.',
    back: 'Hang the notice back',
  },
  conditions: {
    shown: 'Wind south-west, 18 knots.',
    rest: 'The rest of this note stays in the document and is cropped off the board.',
  },
  plates: {
    sailing: {
      title: '',
      lede: 'The ticket is a real form. Type a name, tab to the fields, and the canvas draws the same document, caret included.',
    },
    glass: {
      title: 'The notice on the glass',
      lede: 'The forecast is HTML on a tilted pane. The button is the real button. Crew notes turn the pane over and leave the hidden face out of tab order.',
    },
    tide: {
      title: 'Tide on the hour',
      lede: 'The figures are HTML. The water around them is a shader. The slider is a real range control placed on the groove, so arrows and a pointer both move the hour.',
    },
    lanes: {
      title: 'One lane at a time',
      lede: 'Three berths share a strip. The board shows one, and the clip keeps the hidden berths from taking the click. Release them and the hit target goes with them.',
    },
    cargo: {
      title: 'Who is on board',
      lede: 'The wedges are canvas. The labels are buttons. Tab to a label and the wedge takes the focus ring.',
    },
    order: {
      title: 'Confirm on the printed slip',
      lede: 'The slip is captured, sent to a worker, and drawn onto an offscreen canvas. The confirm button starts taking clicks when the geometry comes back.',
    },
    proof: {
      title: 'Sharpness',
      lede: 'The left sample keeps the canvas default of 300 by 150. The right sample matches the screen. This is the check to keep when the board moves to a new display.',
    },
    export: {
      title: 'What the export keeps',
      lede: 'Save a PNG of the ticket. The preview beside it shows the rule: our own mark is drawn, and a photograph from another site is left out.',
    },
  },
  privacy: {
    included: [
      'Our buoy mark, drawn from an SVG on this origin.',
      'Form controls, scrollbars, the text caret and its blink.',
      'Find-in-page and text-fragment highlights, when the browser paints them.',
      'Forced colours, which script can already read from the media query.',
    ],
    leftOut: [
      'The harbour photograph, because it is cross-origin.',
      'Cross-origin frames, CSS images, and a tainted canvas.',
      'SVG use, pattern and feImage references.',
      'Visited-link colours, spelling marks, autofill previews and IME chrome.',
      'System theme colours and subpixel text antialiasing.',
      'Browser captions and video controls.',
    ],
  },
  fallback: 'This browser is showing the board as ordinary HTML. Drawn HTML needs Chrome 157 or later.',
  plain: 'Plain mode is on (?plain), so the board stays HTML even if drawing is available.',
  developer: 'Change the harbour, the sailings and the colours in src/brand.ts. Add or remove a plate in src/plates/index.ts.',
};

export function applyBrand(next: Brand): void {
  const root = document.documentElement;
  const color = next.color;
  const map: Record<string, string> = {
    '--ql-mist': color.mist,
    '--ql-foam': color.foam,
    '--ql-kelp': color.kelp,
    '--ql-deep': color.deep,
    '--ql-buoy': color.buoy,
    '--ql-signal': color.signal,
    '--ql-sounding': color.sounding,
    '--ql-rule': color.rule,
    '--ql-display': `"${next.font.display}", "Iowan Old Style", Palatino, serif`,
    '--ql-body': `"${next.font.body}", "Iowan Old Style", Palatino, serif`,
  };
  for (const [key, value] of Object.entries(map)) root.style.setProperty(key, value);
}

export function statusCopy(status: Sailing['status']): { lead: string; word: string } {
  if (status === 'boarding') return { lead: 'Boarding', word: 'now' };
  if (status === 'on time') return { lead: 'On time', word: 'today' };
  return { lead: 'Waiting', word: 'here' };
}

export function sailingHeadline(sailing: Sailing): string {
  const verb = sailing.status === 'boarding' ? 'is boarding' : sailing.status === 'on time' ? 'is on time' : 'is waiting';
  return `The ${sailing.departs} to ${sailing.destination} ${verb}.`;
}
