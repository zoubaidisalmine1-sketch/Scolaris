import { randomUUID } from "crypto";
import { mkdir, readFile, unlink, writeFile } from "fs/promises";
import path from "path";

/**
 * Stockage privé des fichiers : <projet>/storage/ecole/{schoolId}/...
 * Ce dossier n'est PAS public : un fichier n'est servi que par une route qui vérifie l'accès.
 */
// En production, STORAGE_DIR choisit le stockage ; en local, dossier ./storage.
const ROOT = process.env.STORAGE_DIR ?? path.join(process.cwd(), "storage");
export const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 Mo

export const MIME: Record<string, string> = {
  pdf: "application/pdf",
  doc: "application/msword",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ppt: "application/vnd.ms-powerpoint",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xls: "application/vnd.ms-excel",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  txt: "text/plain; charset=utf-8",
  png: "image/png",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
};

const extOf = (name: string) => name.split(".").pop()?.toLowerCase() ?? "";

/** Renvoie un message d'erreur en français, ou null si le fichier est accepté. */
export function validateUpload(file: File): string | null {
  if (file.size > MAX_FILE_SIZE) return "Le fichier dépasse 5 Mo.";
  if (!MIME[extOf(file.name)]) return "Format non accepté (PDF, Word, PowerPoint, Excel, texte, PNG ou JPG).";
  return null;
}

export async function saveUpload(schoolId: number, folder: string, file: File) {
  const rel = `ecole/${schoolId}/${folder}/${randomUUID()}.${extOf(file.name)}`;
  const abs = path.join(ROOT, rel);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, Buffer.from(await file.arrayBuffer()));
  return { relPath: rel, fileName: file.name.slice(0, 120), size: file.size };
}

export async function deleteUpload(relPath: string | null | undefined) {
  if (!relPath) return;
  const abs = path.join(ROOT, relPath);
  if (!abs.startsWith(ROOT + path.sep)) return;
  await unlink(abs).catch(() => undefined);
}

/** Lit un fichier uniquement s'il se trouve dans le dossier de l'école de la session. */
export async function readUpload(schoolId: number, relPath: string) {
  const abs = path.join(ROOT, relPath);
  if (!relPath.startsWith(`ecole/${schoolId}/`) || !abs.startsWith(path.join(ROOT, "ecole", String(schoolId)) + path.sep)) {
    return null;
  }
  return readFile(abs).catch(() => null);
}

export const mimeFor = (name: string) => MIME[extOf(name)] ?? "application/octet-stream";

/* ===================== Remises de devoirs (élèves) ===================== */

export const MAX_SUBMISSION_SIZE = 10 * 1024 * 1024; // 10 Mo

export const SUBMISSION_MIME: Record<string, string> = {
  pdf: "application/pdf",
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  pptx: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
  xlsx: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  zip: "application/zip",
  txt: "text/plain; charset=utf-8",
};

export const SUBMISSION_ACCEPT = Object.keys(SUBMISSION_MIME).map((e) => `.${e}`).join(",");

/** Contrôle rapide (taille + extension). Renvoie un message en français, ou null si tout va bien. */
export function validateSubmissionMeta(file: File): string | null {
  if (file.size > MAX_SUBMISSION_SIZE) return "Le fichier dépasse 10 Mo.";
  if (!SUBMISSION_MIME[extOf(file.name)]) return "Format non accepté (PDF, JPG, PNG, DOCX, PPTX, XLSX, ZIP ou TXT).";
  return null;
}

/** Vérifie que le contenu correspond à l'extension annoncée (signature du fichier). */
function signatureMatches(ext: string, buf: Buffer) {
  const starts = (...bytes: number[]) => bytes.every((b, i) => buf[i] === b);
  switch (ext) {
    case "pdf": return starts(0x25, 0x50, 0x44, 0x46);
    case "png": return starts(0x89, 0x50, 0x4e, 0x47);
    case "jpg":
    case "jpeg": return starts(0xff, 0xd8, 0xff);
    case "docx":
    case "pptx":
    case "xlsx":
    case "zip": return starts(0x50, 0x4b, 0x03, 0x04);
    case "txt": return !buf.subarray(0, 8192).includes(0);
    default: return false;
  }
}

/** Enregistre la remise d'un élève dans storage/ecole/{schoolId}/remises/ (jamais public). */
export async function saveSubmissionFile(schoolId: number, file: File) {
  const ext = extOf(file.name);
  const mimeType = SUBMISSION_MIME[ext];
  if (!mimeType) return { error: "Format non accepté." } as const;
  const buf = Buffer.from(await file.arrayBuffer());
  if (!signatureMatches(ext, buf)) {
    return { error: "Le contenu du fichier ne correspond pas à son format." } as const;
  }
  const rel = `ecole/${schoolId}/remises/${randomUUID()}.${ext}`;
  const abs = path.join(ROOT, rel);
  await mkdir(path.dirname(abs), { recursive: true });
  await writeFile(abs, buf);
  return { relPath: rel, fileName: file.name.slice(0, 120), size: file.size, type: mimeType } as const;
}

/** Lecture d'une remise : uniquement dans le dossier « remises » de l'école de la session. */
export async function readSubmissionFile(schoolId: number, relPath: string) {
  const dir = path.join(ROOT, "ecole", String(schoolId), "remises");
  const abs = path.join(ROOT, relPath);
  if (!relPath.startsWith(`ecole/${schoolId}/remises/`) || !abs.startsWith(dir + path.sep)) return null;
  return readFile(abs).catch(() => null);
}

export const submissionMime = (name: string) => SUBMISSION_MIME[extOf(name)] ?? "application/octet-stream";
