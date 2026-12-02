process.env.DATABASE_URL =
  process.env.TEST_DATABASE_URL ??
  'postgresql://domio:domio@localhost:5433/domio_test';
process.env.NODE_ENV = 'test';
process.env.REFRESH_GRACE_SECONDS = '1';
process.env.UPLOADS_DIR = './uploads-test';
