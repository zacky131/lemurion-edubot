// Firebase Admin for the upload/export scripts. Needs a service-account key that is
// NEVER committed: put it at ~/.lemurion/lemurion-edubot-admin.json, or point
// GOOGLE_APPLICATION_CREDENTIALS at it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';

const kunci = process.env.GOOGLE_APPLICATION_CREDENTIALS
  ?? path.join(os.homedir(), '.lemurion', 'lemurion-edubot-admin.json');
if (!fs.existsSync(kunci)) {
  console.error(`Kunci service account tidak ditemukan: ${kunci}
Unduh dari Firebase console → Project settings → Service accounts → Generate new private key,
lalu simpan di path itu (JANGAN di dalam repo).`);
  process.exit(1);
}
initializeApp({ credential: cert(JSON.parse(fs.readFileSync(kunci, 'utf-8'))), projectId: 'lemurion-edubot' });
export const db = getFirestore();
