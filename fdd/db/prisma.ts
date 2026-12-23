import { setDefaultResultOrder } from 'node:dns';
import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient } from '../lib/generated/prisma/client';

// Neon returns IPv4 and IPv6 records, while this host has no IPv6 route.
setDefaultResultOrder('ipv4first');

// Extends the PrismaClient with a custom result transformer to convert the price and rating fields to strings.
function createPrismaClient() {
  const configuredUrl = process.env.DIRECT_URL || process.env.DATABASE_URL!;
  const databaseUrl = new URL(configuredUrl);
  // The Neon transaction pooler is intermittently unreachable from this local
  // development network. Use the direct endpoint locally; production keeps its
  // explicitly configured URL unless DIRECT_URL is provided.
  if (process.env.NODE_ENV !== 'production') {
    databaseUrl.hostname = databaseUrl.hostname.replace('-pooler', '');
  }
  const tlsServername = databaseUrl.hostname;
  // pg currently interprets sslmode=require as verify-full and can stall while
  // negotiating with the Neon pooler. Configure the same verified TLS intent
  // explicitly so connections remain secure and deterministic.
  databaseUrl.searchParams.delete('sslmode');

  const adapter = new PrismaPg({
    connectionString: databaseUrl.toString(),
    ssl: { rejectUnauthorized: true, servername: tlsServername },
    max: 10,
    connectionTimeoutMillis: 15_000,
    idleTimeoutMillis: 30_000,
  });

  return new PrismaClient({
    adapter,
    // Imported specifications contain private supplier identifiers.
    omit: { product: { specifications: true } },
  }).$extends({
  result: {
    product: {
      price: {
        compute(product) {
          return product.price.toString();
        },
      },
      salePrice: {
        compute(product) {
          return product.salePrice?.toString() ?? null;
        },
      },
      brandPrice: {
        compute(product) {
          return product.brandPrice?.toString() ?? null;
        },
      },
      rating: {
        compute(product) {
          return product.rating.toString();
        },
      },
    },
    cart:{
      itemsPrice:{
        needs:{
          itemsPrice: true
        },
        compute(cart) {
          return cart.itemsPrice.toString();
        }
      },
      shippingPrice:{
        needs:{
          shippingPrice: true
        },
        compute(cart) {
          return cart.shippingPrice.toString();
        }
      },
      taxPrice:{
        needs:{
          taxPrice: true
        },
        compute(cart) {
          return cart.taxPrice.toString();
        }
      },
      totalPrice:{
        needs:{
          totalPrice: true
        },
        compute(cart) {
          return cart.totalPrice.toString();
        }
      }
    },
    order:{
      itemsPrice:{
        needs:{
          itemsPrice: true
        },
        compute(cart) {
          return cart.itemsPrice.toString();
        }
      },
      shippingPrice:{
        needs:{
          shippingPrice: true
        },
        compute(cart) {
          return cart.shippingPrice.toString();
        }
      },
      taxPrice:{
        needs:{
          taxPrice: true
        },
        compute(cart) {
          return cart.taxPrice.toString();
        }
      },
      totalPrice:{
        needs:{
          totalPrice: true
        },
        compute(cart) {
          return cart.totalPrice.toString();
        }
      }
    },
    orderItem:{
      price:{
        compute(cart){
          return cart.price.toString();
        }
      }
    }
    
  },
  });
}

type ExtendedPrismaClient = ReturnType<typeof createPrismaClient>;

const globalForPrisma = globalThis as unknown as {
  prisma?: ExtendedPrismaClient;
  prismaConstructor?: typeof PrismaClient;
};

// A regenerated client can expose different models after a schema change.
const cached = globalForPrisma.prisma;
export const prisma = cached && globalForPrisma.prismaConstructor === PrismaClient
  ? cached
  : createPrismaClient();

if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaConstructor = PrismaClient;
  if (cached && cached !== prisma) {
    void cached.$disconnect().catch(() => console.warn('Could not close old Prisma pool'));
  }
}
