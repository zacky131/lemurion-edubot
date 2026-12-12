// Google Analytics events (the tag and consent mode are set up in Base.astro).
// Never send personal data here: no email, name, city or user id. Categories only.
type Gtag = (...args: unknown[]) => void;

export function lacak(nama: string, param: Record<string, string | number> = {}) {
  (window as unknown as { gtag?: Gtag }).gtag?.('event', nama, param);
}

/** Visitor's statistics choice from the banner: 'ya' (allow), 'tidak' (decline) or null (not asked yet). */
export function pilihanStatistik(): string | null {
  try { return localStorage.getItem('rtl-statistik'); } catch { return null; }
}

export function setStatistik(izin: boolean) {
  try { localStorage.setItem('rtl-statistik', izin ? 'ya' : 'tidak'); } catch { /* storage blocked */ }
  (window as unknown as { gtag?: Gtag }).gtag?.('consent', 'update', {
    analytics_storage: izin ? 'granted' : 'denied',
  });
}
