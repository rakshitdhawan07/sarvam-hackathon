const Icon = ({ children, className }: { children: React.ReactNode; className?: string }) => (
  <svg className={`icon ${className ?? ""}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

const HANDSET = "M21 16.4v2.8a1.9 1.9 0 0 1-2.1 1.9 18.6 18.6 0 0 1-8.1-2.9 18.3 18.3 0 0 1-5.6-5.6A18.6 18.6 0 0 1 2.300 4.400 1.900 1.900 0 0 1 4.200 2.400H7a1.900 1.900 0 0 1 1.900 1.600c.1.900.3 1.800.6 2.600a1.900 1.900 0 0 1-.4 2L7.900 9.800a15 15 0 0 0 5.600 5.600l1.200-1.200a1.900 1.900 0 0 1 2-.4c.8.300 1.700.5 2.600.6a1.900 1.900 0 0 1 1.700 2Z";

export const PhoneIcon = () => <Icon className="icon-phone"><path d={HANDSET} /></Icon>;
export const HangUpIcon = () => <Icon className="icon-hangup"><path d={HANDSET} /></Icon>;
export const CameraIcon = () => (
  <Icon>
    <path d="M3 8.500A1.500 1.500 0 0 1 4.500 7H7l1.500-2.500h7L17 7h2.500A1.500 1.500 0 0 1 21 8.500v9a1.500 1.500 0 0 1-1.500 1.500h-15A1.500 1.500 0 0 1 3 17.500Z" />
    <circle cx="12" cy="13" r="3.500" />
  </Icon>
);
export const SpeakerIcon = () => <Icon><path d="M4 9.500v5h3.500L12 18.500v-13L7.500 9.500ZM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11" /></Icon>;

/** The app icon's open book and sound arcs, without its background. */
export const Logo = () => (
  <svg className="logo" viewBox="90 65 332 340" fill="currentColor" aria-hidden="true">
    <path d="M100 220l145 30v145l-145-30zM412 220l-145 30v145l145-30z" />
    <g fill="none" stroke="currentColor" strokeWidth="17">
      <path d="M161 133a115 115 0 0 1 190 0M193 156a78 78 0 0 1 126 0M226 179a36 36 0 0 1 60 0" />
    </g>
  </svg>
);
