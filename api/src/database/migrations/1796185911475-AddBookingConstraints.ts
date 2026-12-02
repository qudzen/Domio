import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBookingConstraints1796185911475 implements MigrationInterface {
  name = 'AddBookingConstraints1796185911475';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS btree_gist`);

    await queryRunner.query(`
      ALTER TABLE "bookings"
        ADD CONSTRAINT "booking_no_overlap"
        EXCLUDE USING gist (
          "listingId" WITH =,
          daterange("checkIn", "checkOut", '[)') WITH &&
        ) WHERE ("status" IN ('PENDING'::"bookings_status_enum", 'CONFIRMED'::"bookings_status_enum"))
    `);

    await queryRunner.query(`
      ALTER TABLE "bookings"
        ADD CONSTRAINT "booking_dates_valid" CHECK ("checkOut" > "checkIn")
    `);

    await queryRunner.query(`
      ALTER TABLE "reviews"
        ADD CONSTRAINT "review_rating_range" CHECK ("rating" BETWEEN 1 AND 5)
    `);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "reviews" DROP CONSTRAINT "review_rating_range"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT "booking_dates_valid"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT "booking_no_overlap"`,
    );
  }
}
