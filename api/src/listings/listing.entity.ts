import {
  Column,
  CreateDateColumn,
  DeleteDateColumn,
  Entity,
  Index,
  JoinColumn,
  JoinTable,
  ManyToMany,
  ManyToOne,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { Amenity } from './amenity.entity';
import type { ListingPhoto } from './listing-photo.entity';
import { User } from '../users/user.entity';

export enum ListingStatus {
  DRAFT = 'DRAFT',
  PENDING = 'PENDING',
  PUBLISHED = 'PUBLISHED',
  REJECTED = 'REJECTED',
  ARCHIVED = 'ARCHIVED',
}

@Entity('listings')
@Index(['city', 'status', 'pricePerNight'])
export class Listing {
  @PrimaryGeneratedColumn()
  id: number;

  @Column({ type: 'int' })
  hostId: number;

  @ManyToOne(() => User, { onDelete: 'CASCADE' })
  @JoinColumn({ name: 'hostId' })
  host: User;

  @Column({ type: 'varchar', length: 120 })
  title: string;

  @Column({ type: 'text' })
  description: string;

  @Column({ type: 'varchar' })
  type: string;

  @Column({ type: 'varchar' })
  city: string;

  @Column({ type: 'varchar' })
  address: string;

  @Column({ type: 'int' })
  pricePerNight: number;

  @Column({ type: 'int' })
  maxGuests: number;

  @Column({ type: 'int' })
  rooms: number;

  @Column({ type: 'varchar' })
  checkInTime: string;

  @Column({ type: 'varchar' })
  checkOutTime: string;

  @Column({ type: 'text', nullable: true })
  rules: string | null;

  @Column({ type: 'enum', enum: ListingStatus, default: ListingStatus.DRAFT })
  status: ListingStatus;

  @Column({ type: 'text', nullable: true })
  rejectReason: string | null;

  @Column({ type: 'float', default: 0 })
  ratingAvg: number;

  @Column({ type: 'int', default: 0 })
  ratingCount: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @DeleteDateColumn({ type: 'timestamptz', nullable: true })
  deletedAt: Date | null;

  @OneToMany('ListingPhoto', 'listing')
  photos: ListingPhoto[];

  @ManyToMany(() => Amenity)
  @JoinTable({
    name: 'listing_amenities',
    joinColumn: { name: 'listingId', referencedColumnName: 'id' },
    inverseJoinColumn: { name: 'amenityId', referencedColumnName: 'id' },
  })
  amenities: Amenity[];
}
