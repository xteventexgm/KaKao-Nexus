import { loadIngestionConfig } from '../config.js';
import { TimescaleIotRepository } from './iot-repository.js';

async function main() {
  const config = loadIngestionConfig();
  const repo = new TimescaleIotRepository(config.DATABASE_URL);
  try {
    await repo.runInitDdl();
    console.log('Migracion TimescaleDB esquema `iot` aplicada correctamente (4 tablas/hypertables).');
  } finally {
    await repo.close();
  }
}

main().catch((err) => {
  console.error('Error aplicando DDL esquema iot:', err);
  process.exit(1);
});
