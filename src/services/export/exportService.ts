/**
 * File-based export/import glue (expo-file-system + expo-sharing + document picker).
 * Serialization and validation live in pure modules for testability.
 */

import { Directory, File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import * as DocumentPicker from 'expo-document-picker';

import { EXPORT_FILE_PREFIX } from '@/constants/config';
import * as exportRepository from '@/database/repositories/exportRepository';
import type { Db } from '@/database/types';
import { applyImport, type ImportResult } from '@/services/export/importService';
import { buildExportFile, productsToCsv } from '@/services/export/serializer';
import { validateImportPayload, type ImportSummary } from '@/services/export/validation';

function timestampForFilename(): string {
  return new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
}

function exportDirectory(): Directory {
  const dir = new Directory(Paths.cache, 'exports');
  if (!dir.exists) dir.create({ intermediates: true, idempotent: true });
  return dir;
}

export type ExportOutcome =
  | { kind: 'exported'; fileName: string; shared: boolean }
  | { kind: 'error'; message: string };

export async function exportData(db: Db, format: 'json' | 'csv', appVersion: string): Promise<ExportOutcome> {
  try {
    const dump = await exportRepository.dumpAll(db);
    const fileName = `${EXPORT_FILE_PREFIX}-${timestampForFilename()}.${format}`;
    const content =
      format === 'json'
        ? JSON.stringify(buildExportFile(dump, appVersion), null, 2)
        : productsToCsv(dump.products, dump.categories);

    const file = new File(exportDirectory(), fileName);
    if (file.exists) file.delete();
    file.create({ intermediates: true });
    file.write(content);

    let shared = false;
    try {
      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(file.uri, {
          mimeType: format === 'json' ? 'application/json' : 'text/csv',
          dialogTitle: 'Export Pantry Data',
          UTI: format === 'json' ? 'public.json' : 'public.comma-separated-values-text',
        });
        shared = true;
      }
    } catch {
      // User dismissed the share sheet or sharing unsupported — file still exists.
      shared = false;
    }
    return { kind: 'exported', fileName, shared };
  } catch (error) {
    return {
      kind: 'error',
      message: error instanceof Error ? error.message : 'Export failed unexpectedly.',
    };
  }
}

export type ImportOutcome =
  | { kind: 'cancelled' }
  | { kind: 'invalid'; errors: string[] }
  | { kind: 'preview'; summary: ImportSummary; apply: () => Promise<ImportResult> }
  | { kind: 'error'; message: string };

/** Pick a file, validate it and return an `apply` closure only when it is safe. */
export async function pickAndValidateImport(db: Db): Promise<ImportOutcome> {
  try {
    const picked = await DocumentPicker.getDocumentAsync({
      type: ['application/json', 'text/plain', '*/*'],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (picked.canceled || picked.assets.length === 0) return { kind: 'cancelled' };

    const asset = picked.assets[0];
    const source = new File(asset.uri);
    const text = await source.text();

    let parsed: unknown;
    try {
      parsed = JSON.parse(text);
    } catch {
      return { kind: 'invalid', errors: ['The selected file is not valid JSON.'] };
    }

    const validation = validateImportPayload(parsed);
    if (!validation.ok) return { kind: 'invalid', errors: validation.errors };

    return {
      kind: 'preview',
      summary: validation.summary,
      apply: () => applyImport(db, validation.file),
    };
  } catch (error) {
    return {
      kind: 'error',
      message: error instanceof Error ? error.message : 'Import failed unexpectedly.',
    };
  }
}
