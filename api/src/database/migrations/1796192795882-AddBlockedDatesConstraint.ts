import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBlockedDatesConstraint1796192795882 implements MigrationInterface {
  name = 'AddBlockedDatesConstraint1796192795882';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS btree_gist`);
    await queryRunner.query(`
      ALTER TABLE "blocked_dates"
        ADD CONSTRAINT "blocked_dates_no_overlap"
        EXCLUDE USING gist (
          "listingId" WITH =,
          daterange("from", "to", '[)') WITH &&
        )
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "blocked_dates" DROP CONSTRAINT "blocked_dates_no_overlap"`,
    );
  }
}
