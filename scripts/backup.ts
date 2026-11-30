import * as fs from 'node:fs';
import * as path from 'node:path';
import { execFileSync } from 'node:child_process';
import 'dotenv/config';

/**
 * Calopace Database Backup Script (free-tier Postgres safety)
 * Runs pg_dump against DATABASE_URL into a private local backups/ folder
 * and prunes archives older than BACKUP_RETENTION_DAYS (default 14).
 */
export function runBackup() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('Error: DATABASE_URL is not set in environment or .env');
    process.exit(1);
  }

  const backupDir = path.resolve(process.cwd(), process.env.BACKUP_DIR || 'backups');
  fs.mkdirSync(backupDir, { recursive: true });

  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outFile = path.join(backupDir, `calopace-${stamp}.dump`);

  console.log(`Starting pg_dump backup to ${outFile}...`);
  execFileSync(
    'pg_dump',
    ['--format=custom', '--no-owner', '--no-acl', `--file=${outFile}`, databaseUrl],
    { stdio: 'inherit' },
  );

  const retentionDays = Number(process.env.BACKUP_RETENTION_DAYS || 14);
  const cutoffMs = Date.now() - retentionDays * 24 * 60 * 60 * 1000;

  for (const file of fs.readdirSync(backupDir)) {
    if (!file.endsWith('.dump')) continue;
    const full = path.join(backupDir, file);
    const stat = fs.statSync(full);
    if (stat.mtimeMs < cutoffMs) {
      fs.unlinkSync(full);
      console.log(`Pruned old backup: ${file}`);
    }
  }

  console.log('Backup completed cleanly.');
}

if (require.main === module) {
  runBackup();
}
