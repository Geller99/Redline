import { useId, type ReactElement } from "react";

// A crew driver's emblem beside their name: a small logo instead of the crew's name, so the list stays clean
// and people get curious. Only crew drivers have one; real players never do. Each crew has its own colours.

type CrewTagProps = {
  readonly crew: string;
  readonly height?: number; // px; the width follows (the letter marks are wider)
};

// Panther (NIGHTSHIFT): amber head with slanted eyes.
const Panther = ({ id }: { readonly id: string }) => (
  <>
    <mask id={id}>
      <rect x="-5" y="-5" width="40" height="40" fill="#fff" />
      <path d="M6.6 11.2L10.6 12.4L7.6 13.6ZM17.4 11.2L13.4 12.4L16.4 13.6ZM10.4 15.6H13.6L12 17.4Z" fill="#000" />
    </mask>
    <path d="M3.5 3.2L8.2 7.6Q12 6.2 15.8 7.6L20.5 3.2L20 11.2Q20.3 17.6 12 21.2Q3.7 17.6 4 11.2Z" fill="#f2b84b" mask={`url(#${id})`} />
  </>
);

// Flag (DEADLINE): a flat waving flag, red with a white and navy diagonal.
const Flag = ({ id }: { readonly id: string }) => (
  <>
    <clipPath id={id}>
      <path d="M2.5 6Q7.5 3.2 12 6T21.5 6V18Q17 20.8 12 18T2.5 18Z" />
    </clipPath>
    <g clipPath={`url(#${id})`}>
      <rect width="24" height="24" fill="#e8434b" />
      <path d="M2 21L15 2H20L7 21Z" fill="#f4f1ea" />
      <path d="M9 21L22 2H24V5L13 21Z" fill="#1b2a44" />
    </g>
  </>
);

// Eye (REDEYE): red almond, iris and a slit pupil.
const Eye = ({ id }: { readonly id: string }) => (
  <>
    <mask id={id}>
      <rect x="-5" y="-5" width="40" height="40" fill="#fff" />
      <circle cx="12" cy="12" r="5.4" fill="#000" />
    </mask>
    <path d="M1.8 12Q12 1.5 22.2 12Q12 22.5 1.8 12Z" fill="#ff5a5f" mask={`url(#${id})`} />
    <circle cx="12" cy="12" r="3.6" fill="#ff5a5f" />
    <rect x="11.15" y="9.3" width="1.7" height="5.4" rx="0.8" fill="#141b28" />
  </>
);

// Tire (BACKLOT): silver, with tread notches and a hub.
const Tire = ({ id }: { readonly id: string }) => (
  <>
    <mask id={id}>
      <rect x="-5" y="-5" width="40" height="40" fill="#fff" />
      <circle cx="12" cy="12" r="5.6" fill="#000" />
      <circle cx="12" cy="12" r="9" fill="none" stroke="#000" strokeWidth="1.6" strokeDasharray="2.2 2.5" />
    </mask>
    <circle cx="12" cy="12" r="10.2" fill="#d7dce4" mask={`url(#${id})`} />
    <circle cx="12" cy="12" r="2.6" fill="#d7dce4" />
  </>
);

// Money bag (GRAVEYARD): green, with a $ cut out.
const MoneyBag = ({ id }: { readonly id: string }) => (
  <>
    <path d="M8.6 2.6H15.4L13.6 6.4H10.4Z" fill="#3ccf7a" />
    <rect x="9.6" y="6.4" width="4.8" height="1.4" rx="0.7" fill="#2a9a5a" />
    <mask id={id}>
      <rect x="-5" y="-5" width="40" height="40" fill="#fff" />
      <text x="12" y="19.6" textAnchor="middle" fontFamily="system-ui, Arial" fontWeight="900" fontSize="10.5" fill="#000">$</text>
    </mask>
    <path d="M10.2 7.8H13.8C18.4 9.6 20.6 13.4 20 17C19.4 20.4 16.2 21.8 12 21.8S4.6 20.4 4 17C3.4 13.4 5.6 9.6 10.2 7.8Z" fill="#3ccf7a" mask={`url(#${id})`} />
  </>
);

// Bear (DRYDOCK): brown head, round ears, muzzle and nose.
const Bear = ({ id }: { readonly id: string }) => (
  <>
    <mask id={id}>
      <rect x="-5" y="-5" width="40" height="40" fill="#fff" />
      <path d="M8.9 10.9a1.15 1.15 0 1 0 0.01 0ZM15.1 10.9a1.15 1.15 0 1 0 0.01 0ZM12 14.2C9.6 14.2 8.6 15.6 8.6 16.8S9.9 19.2 12 19.2 15.4 18 15.4 16.8 14.4 14.2 12 14.2Z" fill="#000" />
    </mask>
    <path
      d="M6.2 3.4a3.1 3.1 0 1 0 0.01 0ZM17.8 3.4a3.1 3.1 0 1 0 0.01 0ZM12 5.6C6.6 5.6 3.8 9.4 3.8 13.4C3.8 18 7.6 21 12 21S20.2 18 20.2 13.4C20.2 9.4 17.4 5.6 12 5.6Z"
      fill="#b9824a"
      mask={`url(#${id})`}
    />
    <path d="M10.6 15.4h2.8l-1.4 1.6Z" fill="#b9824a" />
  </>
);

// MOB (OVERPASS): dark heavy italic on a slanted cream plate. A letter mark: 34 wide.
const Mob = () => (
  <>
    <path d="M3 3.5H31L29 20.5H1Z" fill="#f4f1ea" />
    <text x="15.8" y="16.6" textAnchor="middle" fontFamily="system-ui, Arial" fontStyle="italic" fontWeight="900" fontSize="11" letterSpacing="-0.5" fill="#111318">MOB</text>
  </>
);

// RC3 (LOWTIDE): lime letters in an outlined box. A letter mark: 34 wide.
const Rc3 = () => (
  <>
    <rect x="1.5" y="4" width="31" height="16" rx="4" fill="none" stroke="#b6ff3b" strokeWidth="2" />
    <text x="17" y="16.6" textAnchor="middle" fontFamily="system-ui, Arial" fontStyle="italic" fontWeight="900" fontSize="11.5" letterSpacing="-0.4" fill="#b6ff3b">RC3</text>
  </>
);

// Each crew's emblem and the width of its drawing (24 square; letter marks 34 wide).
const EMBLEMS: Readonly<Record<string, { readonly width: number; readonly Draw: (p: { readonly id: string }) => ReactElement }>> = {
  NIGHTSHIFT: { width: 24, Draw: Panther },
  DEADLINE: { width: 24, Draw: Flag },
  REDEYE: { width: 24, Draw: Eye },
  BACKLOT: { width: 24, Draw: Tire },
  OVERPASS: { width: 34, Draw: Mob },
  GRAVEYARD: { width: 24, Draw: MoneyBag },
  DRYDOCK: { width: 24, Draw: Bear },
  LOWTIDE: { width: 34, Draw: Rc3 },
};

export const CrewTag = ({ crew, height = 16 }: CrewTagProps) => {
  const id = useId().replace(/:/g, ""); // each emblem's mask needs its own id on the page
  const emblem = EMBLEMS[crew];
  if (!emblem) return null;
  const { width, Draw } = emblem;
  return (
    <svg className="crew-mark" width={Math.round((height * width) / 24)} height={height} viewBox={`0 0 ${width} 24`} role="img" aria-label={`${crew} crew`}>
      <Draw id={`crew-${id}`} />
    </svg>
  );
};
