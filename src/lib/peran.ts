// Roles a user can pick. Must match the list in firestore.rules (function sah).
export const PERAN = ['mahasiswa', 'pelajar', 'guru', 'pembina-ekskul', 'tim-robot', 'profesional', 'lainnya'] as const;
export type Peran = (typeof PERAN)[number];
