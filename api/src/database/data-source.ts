import 'dotenv/config';
import { DataSource } from 'typeorm';
import { AuditLog } from '../audit/audit-log.entity';
import { BlockedDate } from '../bookings/blocked-date.entity';
import { Booking } from '../bookings/booking.entity';
import { Favorite } from '../favorites/favorite.entity';
import { Amenity } from '../listings/amenity.entity';
import { ListingPhoto } from '../listings/listing-photo.entity';
import { Listing } from '../listings/listing.entity';
import { Review } from '../reviews/review.entity';
import { RefreshToken } from '../users/refresh-token.entity';
import { User } from '../users/user.entity';

const dataSource = new DataSource({
  type: 'postgres',
  url: process.env.DATABASE_URL,
  entities: [
    User,
    RefreshToken,
    Listing,
    ListingPhoto,
    Amenity,
    Booking,
    BlockedDate,
    Review,
    Favorite,
    AuditLog,
  ],
  migrations: [__dirname + '/migrations/*{.ts,.js}'],
  synchronize: false,
});

export default dataSource;
