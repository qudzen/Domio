import 'dotenv/config';
import { readdir, unlink } from 'fs/promises';
import { basename, resolve } from 'path';
import dataSource from './data-source';
import { ListingPhoto } from '../listings/listing-photo.entity';

async function main(): Promise<void> {
  const dryRun = process.argv.includes('--dry-run');
  const uploadsDir = resolve(process.env.UPLOADS_DIR ?? './uploads');

  await dataSource.initialize();

  try {
    const photos = await dataSource.getRepository(ListingPhoto).find();
    const referenced = new Set(photos.map((photo) => basename(photo.url)));

    let files: string[];
    try {
      files = await readdir(uploadsDir);
    } catch {
      console.log(`Каталог ${uploadsDir} не найден — нечего чистить`);
      return;
    }

    const orphans = files.filter((file) => !referenced.has(file));

    for (const file of orphans) {
      const fullPath = resolve(uploadsDir, file);
      if (dryRun) {
        console.log(`[dry-run] ${file}`);
      } else {
        await unlink(fullPath);
        console.log(`Удалён ${file}`);
      }
    }

    console.log(
      `Файлов-сирот: ${orphans.length}${dryRun ? ' (dry-run, ничего не удалено)' : ''}`,
    );
  } finally {
    await dataSource.destroy();
  }
}

void main().catch(async (error: unknown) => {
  console.error(error);
  if (dataSource.isInitialized) {
    await dataSource.destroy();
  }
  process.exitCode = 1;
});
