import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddRefreshReplacedBy1796192795074 implements MigrationInterface {
  name = 'AddRefreshReplacedBy1796192795074';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" ADD "replacedById" integer`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "refresh_tokens" DROP COLUMN "replacedById"`,
    );
  }
}
