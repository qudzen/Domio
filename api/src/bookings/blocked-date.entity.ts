import {
  Column,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { Listing } from '../listings/listing.entity';

@Entity('blocked_dates')
export class BlockedDate {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  listingId: number;

  @ManyToOne(() => Listing, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'listingId' })
  listing: Listing;

  @Column({ type: 'date' })
  from: string;

  @Column({ type: 'date' })
  to: string;

  @Column({ type: 'varchar', nullable: true })
  reason: string | null;
}
