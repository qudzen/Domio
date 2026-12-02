import 'dotenv/config';
import * as argon2 from 'argon2';
import { In } from 'typeorm';
import dataSource from './data-source';
import { Amenity } from '../listings/amenity.entity';
import { ListingPhoto } from '../listings/listing-photo.entity';
import { Listing, ListingStatus } from '../listings/listing.entity';
import { Booking, BookingStatus } from '../bookings/booking.entity';
import { calculateTotalPrice } from '../bookings/booking-price';
import { Review } from '../reviews/review.entity';
import { Role, User, UserStatus } from '../users/user.entity';

const DEMO_PASSWORD = 'Password123';

const AMENITY_NAMES = [
  'Wi-Fi',
  'Кухня',
  'Стиральная машина',
  'Кондиционер',
  'Парковка',
  'Телевизор',
  'Балкон',
  'Можно с животными',
];

interface ListingSeed {
  host: number;
  title: string;
  description: string;
  type: string;
  city: string;
  address: string;
  pricePerNight: number;
  maxGuests: number;
  rooms: number;
  rules?: string;
  amenities: string[];
  seed: string;
}

const LISTING_SEEDS: ListingSeed[] = [
  {
    host: 0,
    title: 'Уютная квартира у Кремля',
    description:
      'Светлая однокомнатная квартира в центре города, рядом метро, кафе и основные достопримечательности. Отличный вариант для пары или командировки.',
    type: 'apartment',
    city: 'Москва',
    address: 'ул. Тверская, 12',
    pricePerNight: 5500,
    maxGuests: 2,
    rooms: 1,
    rules: 'Не курить, не шуметь после 23:00',
    amenities: ['Wi-Fi', 'Кухня', 'Кондиционер', 'Телевизор'],
    seed: 'moscow-1',
  },
  {
    host: 0,
    title: 'Просторная студия в центре',
    description:
      'Студия с современным ремонтом и панорамными окнами. Всё необходимое для комфортного проживания, до метро 5 минут пешком.',
    type: 'apartment',
    city: 'Москва',
    address: 'Садовая-Кудринская, 5',
    pricePerNight: 6200,
    maxGuests: 3,
    rooms: 1,
    amenities: ['Wi-Fi', 'Кухня', 'Стиральная машина', 'Балкон'],
    seed: 'moscow-2',
  },
  {
    host: 1,
    title: 'Апартаменты с видом на Неву',
    description:
      'Двухкомнатная квартира с видом на реку. Просторная гостиная, полностью оборудованная кухня. Идеально для семейной поездки.',
    type: 'apartment',
    city: 'Санкт-Петербург',
    address: 'наб. реки Фонтанки, 40',
    pricePerNight: 7200,
    maxGuests: 4,
    rooms: 2,
    rules: 'Можно с животными по договорённости',
    amenities: ['Wi-Fi', 'Кухня', 'Телевизор', 'Балкон', 'Можно с животными'],
    seed: 'spb-1',
  },
  {
    host: 1,
    title: 'Лофт у канала Грибоедова',
    description:
      'Стильный лофт в историческом центре. Высокие потолки, кирпичные стены и дизайнерская мебель. Рядом набережная и кафе.',
    type: 'apartment',
    city: 'Санкт-Петербург',
    address: 'наб. канала Грибоедова, 18',
    pricePerNight: 6800,
    maxGuests: 3,
    rooms: 1,
    amenities: ['Wi-Fi', 'Кухня', 'Стиральная машина', 'Кондиционер'],
    seed: 'spb-2',
  },
  {
    host: 0,
    title: 'Дом с садом в Казани',
    description:
      'Просторный дом с собственным садом и парковкой. Тихий район, отлично подходит для большой семьи или компании друзей.',
    type: 'house',
    city: 'Казань',
    address: 'ул. Лесная, 7',
    pricePerNight: 9000,
    maxGuests: 6,
    rooms: 3,
    rules: 'Можно с животными, не курить в доме',
    amenities: ['Wi-Fi', 'Кухня', 'Парковка', 'Можно с животными'],
    seed: 'kazan-1',
  },
  {
    host: 1,
    title: 'Квартира рядом с Кремлём Казани',
    description:
      'Двухкомнатная квартира в пешей доступности от Казанского Кремля. Свежий ремонт, вся техника, уютный двор с парковкой.',
    type: 'apartment',
    city: 'Казань',
    address: 'ул. Баумана, 30',
    pricePerNight: 4800,
    maxGuests: 4,
    rooms: 2,
    amenities: ['Wi-Fi', 'Кухня', 'Стиральная машина', 'Парковка'],
    seed: 'kazan-2',
  },
  {
    host: 0,
    title: 'Комната с видом на море в Сочи',
    description:
      'Светлая комната в квартире рядом с набережной. До пляжа 10 минут пешком. Балкон с видом на море и горы.',
    type: 'room',
    city: 'Сочи',
    address: 'ул. Приморская, 21',
    pricePerNight: 3500,
    maxGuests: 2,
    rooms: 1,
    amenities: ['Wi-Fi', 'Кухня', 'Кондиционер', 'Балкон'],
    seed: 'sochi-1',
  },
  {
    host: 1,
    title: 'Апартаменты в Сочи у парка',
    description:
      'Апартаменты с современным интерьером в тихом районе рядом с парком. Большая терраса, всё для отдыха у моря.',
    type: 'apartment',
    city: 'Сочи',
    address: 'ул. Парковая, 8',
    pricePerNight: 5200,
    maxGuests: 4,
    rooms: 2,
    amenities: ['Wi-Fi', 'Кухня', 'Кондиционер', 'Телевизор', 'Балкон'],
    seed: 'sochi-2',
  },
  {
    host: 0,
    title: 'Дом у озера под Москвой',
    description:
      'Загородный дом с террасой и выходом к озеру. Идеальное место для выходных с семьёй, есть мангал и парковка.',
    type: 'house',
    city: 'Москва',
    address: 'дер. Озёрная, 3',
    pricePerNight: 11000,
    maxGuests: 8,
    rooms: 4,
    amenities: ['Wi-Fi', 'Кухня', 'Парковка', 'Телевизор', 'Можно с животными'],
    seed: 'moscow-3',
  },
];

function dateOffset(days: number): string {
  const date = new Date();
  date.setUTCHours(0, 0, 0, 0);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Seed нельзя запускать при NODE_ENV=production');
  }
  await dataSource.initialize();

  const usersRepository = dataSource.getRepository(User);
  const amenitiesRepository = dataSource.getRepository(Amenity);
  const listingsRepository = dataSource.getRepository(Listing);
  const photosRepository = dataSource.getRepository(ListingPhoto);
  const bookingsRepository = dataSource.getRepository(Booking);
  const reviewsRepository = dataSource.getRepository(Review);

  const upsertUser = async (
    email: string,
    name: string,
    roles: Role[],
    password = DEMO_PASSWORD,
  ): Promise<User> => {
    const normalized = email.toLowerCase();
    let user = await usersRepository.findOne({ where: { email: normalized } });
    if (!user) {
      user = usersRepository.create({
        email: normalized,
        name,
        phone: null,
        passwordHash: await argon2.hash(password),
        roles,
        status: UserStatus.ACTIVE,
      });
    } else {
      user.roles = Array.from(new Set([...user.roles, ...roles]));
    }
    return usersRepository.save(user);
  };

  const adminEmail = (
    process.env.ADMIN_EMAIL ?? 'admin@domio.local'
  ).toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD ?? 'Admin12345';
  await upsertUser(
    adminEmail,
    'Администратор',
    [Role.USER, Role.ADMIN],
    adminPassword,
  );

  const hostOne = await upsertUser('host1@domio.local', 'Иван Хозяев', [
    Role.USER,
    Role.HOST,
  ]);
  const hostTwo = await upsertUser('host2@domio.local', 'Мария Домова', [
    Role.USER,
    Role.HOST,
  ]);
  const hosts = [hostOne, hostTwo];

  const guests = [
    await upsertUser('guest1@domio.local', 'Анна Гость', [Role.USER]),
    await upsertUser('guest2@domio.local', 'Пётр Гость', [Role.USER]),
    await upsertUser('guest3@domio.local', 'Ольга Гость', [Role.USER]),
  ];

  const amenities: Amenity[] = [];
  for (const name of AMENITY_NAMES) {
    let amenity = await amenitiesRepository.findOne({ where: { name } });
    if (!amenity) {
      amenity = amenitiesRepository.create({ name });
      amenity = await amenitiesRepository.save(amenity);
    }
    amenities.push(amenity);
  }
  const amenityByName = new Map(amenities.map((item) => [item.name, item]));

  const listings: Listing[] = [];
  for (const seed of LISTING_SEEDS) {
    const host = hosts[seed.host];
    let listing = await listingsRepository.findOne({
      where: { title: seed.title, hostId: host.id },
    });

    if (!listing) {
      listing = listingsRepository.create({
        hostId: host.id,
        title: seed.title,
        description: seed.description,
        type: seed.type,
        city: seed.city,
        address: seed.address,
        pricePerNight: seed.pricePerNight,
        maxGuests: seed.maxGuests,
        rooms: seed.rooms,
        checkInTime: '14:00',
        checkOutTime: '12:00',
        rules: seed.rules ?? null,
        status: ListingStatus.PUBLISHED,
        rejectReason: null,
        ratingAvg: 0,
        ratingCount: 0,
        amenities: seed.amenities
          .map((name) => amenityByName.get(name))
          .filter((item): item is Amenity => item !== undefined),
      });
      listing = await listingsRepository.save(listing);
    }

    const photoCount = await photosRepository.count({
      where: { listingId: listing.id },
    });
    if (photoCount === 0) {
      await photosRepository.save([
        photosRepository.create({
          listingId: listing.id,
          url: `https://picsum.photos/seed/${seed.seed}-1/900/600`,
          position: 0,
        }),
        photosRepository.create({
          listingId: listing.id,
          url: `https://picsum.photos/seed/${seed.seed}-2/900/600`,
          position: 1,
        }),
      ]);
    }

    listings.push(listing);
  }

  const ensureBooking = async (params: {
    listing: Listing;
    guest: User;
    checkIn: string;
    checkOut: string;
    guestsCount: number;
    status: BookingStatus;
    cancelledById?: number | null;
  }): Promise<Booking> => {
    let booking = await bookingsRepository.findOne({
      where: {
        listingId: params.listing.id,
        guestId: params.guest.id,
        checkIn: params.checkIn,
      },
    });
    if (!booking) {
      booking = bookingsRepository.create({
        listingId: params.listing.id,
        guestId: params.guest.id,
        checkIn: params.checkIn,
        checkOut: params.checkOut,
        guestsCount: params.guestsCount,
        totalPrice: calculateTotalPrice(
          params.checkIn,
          params.checkOut,
          params.listing.pricePerNight,
        ),
        status: params.status,
        cancelledById: params.cancelledById ?? null,
      });
      booking = await bookingsRepository.save(booking);
    }
    return booking;
  };

  const completedBookingOne = await ensureBooking({
    listing: listings[0],
    guest: guests[0],
    checkIn: dateOffset(-25),
    checkOut: dateOffset(-20),
    guestsCount: 2,
    status: BookingStatus.CONFIRMED,
  });

  const completedBookingTwo = await ensureBooking({
    listing: listings[3],
    guest: guests[1],
    checkIn: dateOffset(-15),
    checkOut: dateOffset(-12),
    guestsCount: 2,
    status: BookingStatus.CONFIRMED,
  });

  await ensureBooking({
    listing: listings[2],
    guest: guests[1],
    checkIn: dateOffset(10),
    checkOut: dateOffset(13),
    guestsCount: 3,
    status: BookingStatus.CONFIRMED,
  });

  await ensureBooking({
    listing: listings[5],
    guest: guests[2],
    checkIn: dateOffset(20),
    checkOut: dateOffset(22),
    guestsCount: 4,
    status: BookingStatus.PENDING,
  });

  await ensureBooking({
    listing: listings[6],
    guest: guests[0],
    checkIn: dateOffset(30),
    checkOut: dateOffset(32),
    guestsCount: 2,
    status: BookingStatus.CANCELLED,
    cancelledById: guests[0].id,
  });

  const ensureReview = async (
    booking: Booking,
    rating: number,
    text: string,
  ): Promise<void> => {
    const existing = await reviewsRepository.findOne({
      where: { bookingId: booking.id },
    });
    if (!existing) {
      await reviewsRepository.save(
        reviewsRepository.create({
          bookingId: booking.id,
          listingId: booking.listingId,
          authorId: booking.guestId,
          rating,
          text,
          hidden: false,
        }),
      );
    }
  };

  await ensureReview(
    completedBookingOne,
    5,
    'Отличная квартира, чисто и очень удобно. Хозяин помог с заселением.',
  );
  await ensureReview(
    completedBookingTwo,
    4,
    'Хороший лофт, но немного шумно по вечерам. В целом всё понравилось.',
  );

  for (const listingId of new Set([
    completedBookingOne.listingId,
    completedBookingTwo.listingId,
  ])) {
    const raw = await reviewsRepository
      .createQueryBuilder('review')
      .select('AVG(review.rating)', 'avg')
      .addSelect('COUNT(review.id)', 'count')
      .where('review.listingId = :listingId', { listingId })
      .andWhere('review.hidden = false')
      .getRawOne<{ avg: string | null; count: string }>();
    const average = raw?.avg ? Number(raw.avg) : 0;
    const count = raw?.count ? Number(raw.count) : 0;
    await listingsRepository.update(listingId, {
      ratingAvg: Math.round(average * 100) / 100,
      ratingCount: count,
    });
  }

  const amenityCount = await amenitiesRepository.count({
    where: { id: In(amenities.map((item) => item.id)) },
  });

  console.log('Seed завершён');
  console.log(`Объектов: ${listings.length}`);
  console.log(`Удобств: ${amenityCount}`);
  console.log(
    `Пользователи: admin ${adminEmail}, hosts, guests (пароль ${DEMO_PASSWORD})`,
  );

  await dataSource.destroy();
}

void main().catch(async (error: unknown) => {
  console.error(error);
  if (dataSource.isInitialized) {
    await dataSource.destroy();
  }
  process.exitCode = 1;
});
