import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1796185903628 implements MigrationInterface {
  name = 'InitialSchema1796185903628';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "audit_logs" ("id" SERIAL NOT NULL, "actorId" integer, "action" character varying NOT NULL, "entity" character varying NOT NULL, "entityId" character varying NOT NULL, "meta" jsonb, "ip" character varying, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_1bb179d048bbc581caa3b013439" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "amenities" ("id" SERIAL NOT NULL, "name" character varying NOT NULL, CONSTRAINT "UQ_8c5f9c7ff7e2174b53d4be10247" UNIQUE ("name"), CONSTRAINT "PK_c0777308847b3556086f2fb233e" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."users_status_enum" AS ENUM('ACTIVE', 'BANNED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "users" ("id" SERIAL NOT NULL, "email" character varying NOT NULL, "passwordHash" character varying NOT NULL, "name" character varying NOT NULL, "phone" character varying, "roles" text NOT NULL DEFAULT 'USER', "status" "public"."users_status_enum" NOT NULL DEFAULT 'ACTIVE', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_97672ac88f789774dd47f7c8be3" UNIQUE ("email"), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."listings_status_enum" AS ENUM('DRAFT', 'PENDING', 'PUBLISHED', 'REJECTED', 'ARCHIVED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "listings" ("id" SERIAL NOT NULL, "hostId" integer NOT NULL, "title" character varying(120) NOT NULL, "description" text NOT NULL, "type" character varying NOT NULL, "city" character varying NOT NULL, "address" character varying NOT NULL, "pricePerNight" integer NOT NULL, "maxGuests" integer NOT NULL, "rooms" integer NOT NULL, "checkInTime" character varying NOT NULL, "checkOutTime" character varying NOT NULL, "rules" text, "status" "public"."listings_status_enum" NOT NULL DEFAULT 'DRAFT', "rejectReason" text, "ratingAvg" double precision NOT NULL DEFAULT '0', "ratingCount" integer NOT NULL DEFAULT '0', "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "deletedAt" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_520ecac6c99ec90bcf5a603cdcb" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_e37b4387eea75a406ccccb05c2" ON "listings" ("city", "status", "pricePerNight") `,
    );
    await queryRunner.query(
      `CREATE TABLE "blocked_dates" ("id" SERIAL NOT NULL, "listingId" integer NOT NULL, "from" date NOT NULL, "to" date NOT NULL, "reason" character varying, CONSTRAINT "PK_4240f703af930f08148a0571a95" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."bookings_status_enum" AS ENUM('PENDING', 'CONFIRMED', 'REJECTED', 'CANCELLED')`,
    );
    await queryRunner.query(
      `CREATE TABLE "bookings" ("id" SERIAL NOT NULL, "listingId" integer NOT NULL, "guestId" integer NOT NULL, "checkIn" date NOT NULL, "checkOut" date NOT NULL, "guestsCount" integer NOT NULL, "totalPrice" integer NOT NULL, "status" "public"."bookings_status_enum" NOT NULL DEFAULT 'PENDING', "cancelledById" integer, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_bee6805982cc1e248e94ce94957" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_28306518087b40a95df05a4362" ON "bookings" ("guestId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_2c549df430de05a3077647918b" ON "bookings" ("listingId", "checkIn", "checkOut") `,
    );
    await queryRunner.query(
      `CREATE TABLE "favorites" ("userId" integer NOT NULL, "listingId" integer NOT NULL, CONSTRAINT "PK_d444e30d3b67e3dcfdd47402fe0" PRIMARY KEY ("userId", "listingId"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "listing_photos" ("id" SERIAL NOT NULL, "listingId" integer NOT NULL, "url" character varying NOT NULL, "position" integer NOT NULL DEFAULT '0', CONSTRAINT "PK_73c5fd7f964a698b78f0920917c" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "reviews" ("id" SERIAL NOT NULL, "bookingId" integer NOT NULL, "listingId" integer NOT NULL, "authorId" integer NOT NULL, "rating" integer NOT NULL, "text" text NOT NULL, "hidden" boolean NOT NULL DEFAULT false, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_c357057587a1c2afae453515bf6" UNIQUE ("bookingId"), CONSTRAINT "REL_c357057587a1c2afae453515bf" UNIQUE ("bookingId"), CONSTRAINT "PK_231ae565c273ee700b283f15c1d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_c6edb78b90787a7a91b276884e" ON "reviews" ("listingId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "refresh_tokens" ("id" SERIAL NOT NULL, "userId" integer NOT NULL, "tokenHash" character varying NOT NULL, "userAgent" character varying, "ip" character varying, "expiresAt" TIMESTAMP WITH TIME ZONE NOT NULL, "revokedAt" TIMESTAMP WITH TIME ZONE, "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "UQ_c25bc63d248ca90e8dcc1d92d06" UNIQUE ("tokenHash"), CONSTRAINT "PK_7d8bee0204106019488c4c50ffa" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_610102b60fea1455310ccd299d" ON "refresh_tokens" ("userId") `,
    );
    await queryRunner.query(
      `CREATE TABLE "listing_amenities" ("listingId" integer NOT NULL, "amenityId" integer NOT NULL, CONSTRAINT "PK_2f9a9d56528dd94dab2f245c730" PRIMARY KEY ("listingId", "amenityId"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_9c6c9dd2fa5c62addcff00683e" ON "listing_amenities" ("listingId") `,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_cb15ab1f7722e59cdb50ff4e7c" ON "listing_amenities" ("amenityId") `,
    );
    await queryRunner.query(
      `ALTER TABLE "listings" ADD CONSTRAINT "FK_ab2afb8952e409dde254fd682ba" FOREIGN KEY ("hostId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "blocked_dates" ADD CONSTRAINT "FK_1fa0071e360a68b941f7ba83fe7" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD CONSTRAINT "FK_e763ea743df0d8799bc4f957832" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" ADD CONSTRAINT "FK_28306518087b40a95df05a43624" FOREIGN KEY ("guestId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "favorites" ADD CONSTRAINT "FK_e747534006c6e3c2f09939da60f" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "favorites" ADD CONSTRAINT "FK_db8f180969a365cfca29b2f9896" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "listing_photos" ADD CONSTRAINT "FK_fbe5bfb140ed07ab1bc04bd92c5" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "reviews" ADD CONSTRAINT "FK_c357057587a1c2afae453515bf6" FOREIGN KEY ("bookingId") REFERENCES "bookings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "reviews" ADD CONSTRAINT "FK_c6edb78b90787a7a91b276884ef" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "reviews" ADD CONSTRAINT "FK_48770372f891b9998360e4434f3" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" ADD CONSTRAINT "FK_610102b60fea1455310ccd299de" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION`,
    );
    await queryRunner.query(
      `ALTER TABLE "listing_amenities" ADD CONSTRAINT "FK_9c6c9dd2fa5c62addcff00683e2" FOREIGN KEY ("listingId") REFERENCES "listings"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
    await queryRunner.query(
      `ALTER TABLE "listing_amenities" ADD CONSTRAINT "FK_cb15ab1f7722e59cdb50ff4e7c1" FOREIGN KEY ("amenityId") REFERENCES "amenities"("id") ON DELETE CASCADE ON UPDATE CASCADE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "listing_amenities" DROP CONSTRAINT "FK_cb15ab1f7722e59cdb50ff4e7c1"`,
    );
    await queryRunner.query(
      `ALTER TABLE "listing_amenities" DROP CONSTRAINT "FK_9c6c9dd2fa5c62addcff00683e2"`,
    );
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" DROP CONSTRAINT "FK_610102b60fea1455310ccd299de"`,
    );
    await queryRunner.query(
      `ALTER TABLE "reviews" DROP CONSTRAINT "FK_48770372f891b9998360e4434f3"`,
    );
    await queryRunner.query(
      `ALTER TABLE "reviews" DROP CONSTRAINT "FK_c6edb78b90787a7a91b276884ef"`,
    );
    await queryRunner.query(
      `ALTER TABLE "reviews" DROP CONSTRAINT "FK_c357057587a1c2afae453515bf6"`,
    );
    await queryRunner.query(
      `ALTER TABLE "listing_photos" DROP CONSTRAINT "FK_fbe5bfb140ed07ab1bc04bd92c5"`,
    );
    await queryRunner.query(
      `ALTER TABLE "favorites" DROP CONSTRAINT "FK_db8f180969a365cfca29b2f9896"`,
    );
    await queryRunner.query(
      `ALTER TABLE "favorites" DROP CONSTRAINT "FK_e747534006c6e3c2f09939da60f"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT "FK_28306518087b40a95df05a43624"`,
    );
    await queryRunner.query(
      `ALTER TABLE "bookings" DROP CONSTRAINT "FK_e763ea743df0d8799bc4f957832"`,
    );
    await queryRunner.query(
      `ALTER TABLE "blocked_dates" DROP CONSTRAINT "FK_1fa0071e360a68b941f7ba83fe7"`,
    );
    await queryRunner.query(
      `ALTER TABLE "listings" DROP CONSTRAINT "FK_ab2afb8952e409dde254fd682ba"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_cb15ab1f7722e59cdb50ff4e7c"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_9c6c9dd2fa5c62addcff00683e"`,
    );
    await queryRunner.query(`DROP TABLE "listing_amenities"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_610102b60fea1455310ccd299d"`,
    );
    await queryRunner.query(`DROP TABLE "refresh_tokens"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_c6edb78b90787a7a91b276884e"`,
    );
    await queryRunner.query(`DROP TABLE "reviews"`);
    await queryRunner.query(`DROP TABLE "listing_photos"`);
    await queryRunner.query(`DROP TABLE "favorites"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_2c549df430de05a3077647918b"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_28306518087b40a95df05a4362"`,
    );
    await queryRunner.query(`DROP TABLE "bookings"`);
    await queryRunner.query(`DROP TYPE "public"."bookings_status_enum"`);
    await queryRunner.query(`DROP TABLE "blocked_dates"`);
    await queryRunner.query(
      `DROP INDEX "public"."IDX_e37b4387eea75a406ccccb05c2"`,
    );
    await queryRunner.query(`DROP TABLE "listings"`);
    await queryRunner.query(`DROP TYPE "public"."listings_status_enum"`);
    await queryRunner.query(`DROP TABLE "users"`);
    await queryRunner.query(`DROP TYPE "public"."users_status_enum"`);
    await queryRunner.query(`DROP TABLE "amenities"`);
    await queryRunner.query(`DROP TABLE "audit_logs"`);
  }
}
