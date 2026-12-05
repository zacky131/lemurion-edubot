/**
 * Voluntary donation (QRIS). The support page and its links exist only when the QR image is in
 * public/dukung/ — remove the file and the whole feature disappears from the next build.
 * Use a STATIC QRIS (reusable, no expiry). A one-time QR from a bank app stops working after the
 * first payment.
 */
import fs from 'node:fs';
import path from 'node:path';

export const QRIS_FILE = 'qris.webp';
export const QRIS_URL = `/dukung/${QRIS_FILE}`;
export const donasiAktif = fs.existsSync(path.resolve('public/dukung', QRIS_FILE));
