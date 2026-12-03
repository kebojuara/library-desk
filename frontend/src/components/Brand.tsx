import type { ReactNode } from 'react';

export function Brand() {
  return <>
    <svg className="brand-mark" viewBox="0 0 32 32" fill="currentColor" aria-hidden="true">
      <path d="M3 5h6v22H3zM12 5h6v22h-6zM21 5l5-1 5 22-5 1z" />
      <path d="M3 22h15v2H3zM24.8 21.6l4.9-1.1.45 2-4.9 1.1z" className="brand-bands" />
    </svg>
    <span aria-hidden="true">librarydesk<span className="brand-dot">.</span></span>
  </>;
}

export function ShelfIllustration() {
  return <svg className="shelf-art" viewBox="0 0 480 340" fill="none" aria-hidden="true">
    <rect x="20" y="20" width="440" height="300" rx="18" stroke="#829ac0" strokeOpacity=".48" />
    <path d="M46 264h388M46 143h388" stroke="#9ab1d4" strokeWidth="2" />
    <path d="M20 53h13m-13 250h13m414-250h13m-13 250h13" stroke="#829ac0" strokeOpacity=".65" />
    <rect x="81" y="52" width="42" height="90" rx="3" fill="#8da8ce" />
    <rect x="132" y="42" width="61" height="100" rx="3" fill="#dbe5f4" />
    <rect x="204" y="61" width="34" height="81" rx="3" fill="#c1a47f" />
    <path d="M92 70h20m-20 6h20m51-14h-18m0 6h33m34 13h18" stroke="#324d73" strokeWidth="2" />
    <circle cx="351" cy="92" r="44" stroke="#9ab1d4" strokeOpacity=".62" />
    <path d="M307 92h88m-44-44v88" stroke="#9ab1d4" strokeOpacity=".52" />
    <rect x="65" y="168" width="43" height="95" rx="3" fill="#d2dcef" />
    <rect x="116" y="154" width="51" height="109" rx="3" fill="#7d9cc8" />
    <rect x="176" y="171" width="36" height="92" rx="3" fill="#c7ac88" />
    <rect x="225" y="162" width="43" height="103" rx="3" transform="rotate(-11 225 162)" fill="#e2e8f2" />
    <rect x="318" y="182" width="88" height="81" rx="5" fill="#5475a5" />
    <circle cx="362" cy="223" r="23" stroke="#b7cce8" />
    <circle cx="362" cy="223" r="14" stroke="#b7cce8" strokeOpacity=".46" />
    <path d="M86 181v67m54-78v80m54-62v60M73 226h27m26-19h31m26 31h21" stroke="#243d63" strokeOpacity=".65" strokeWidth="2" />
    <path d="M46 288h44m300 0h44" stroke="#9ab1d4" strokeOpacity=".55" />
  </svg>;
}

export function StateIllustration({ kind }: { kind: 'catalog' | 'reservations' | 'search' | 'error' }) {
  let drawing: ReactNode;
  if (kind === 'catalog') {
    drawing = <>
      <path d="M17 74h102" strokeWidth="2" />
      <rect x="33" y="33" width="17" height="40" rx="3" fill="currentColor" fillOpacity=".13" />
      <rect x="55" y="23" width="19" height="50" rx="3" />
      <rect x="86" y="31" width="16" height="41" rx="3" transform="rotate(-15 86 72)" fill="currentColor" fillOpacity=".2" />
      <path d="M38 44h7m-7 5h7m15-13h9m-9 29h9" />
    </>;
  } else {
    drawing = <>
      <rect x="44" y="22" width="49" height="53" rx="7" fill="currentColor" fillOpacity=".08" />
      <path d="M55 32h22M55 43h20M55 54h12" />
      {kind === 'reservations' && <><rect x="60" y="16" width="17" height="11" rx="3" fill="var(--surface)" /><path d="m59 62 4 4 8-9" /></>}
      {kind === 'search' && <><circle cx="92" cy="61" r="13" fill="var(--surface)" /><path d="m102 71 9 9" /></>}
      {kind === 'error' && <><circle cx="91" cy="65" r="13" fill="var(--surface)" /><path d="M91 58v7m0 5v.5" /></>}
    </>;
  }
  return <svg className="state-art" viewBox="0 0 136 100" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <ellipse cx="68" cy="52" rx="51" ry="40" fill="currentColor" fillOpacity=".065" stroke="none" />
    <path d="M18 34h8m-4-4v8m89-15h7m-3.5-3.5v7" strokeOpacity=".55" />
    {drawing}
  </svg>;
}
