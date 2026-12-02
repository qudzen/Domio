import './test-env';
import { prepareTestDatabase } from './test-db';

async function main(): Promise<void> {
  await prepareTestDatabase();
  console.log('Тестовая БД готова');
}

void main().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
