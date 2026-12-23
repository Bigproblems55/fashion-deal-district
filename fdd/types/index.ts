import {z} from 'zod';
import type { Prisma } from '@/lib/generated/prisma/client';
import { insertProductSchema, 
    insertCartSchema, 
    cartItemSchema,
    shippingAddressSchema,
    insertOrderItemSchema,
    paymentResultSchema,
    insertReviewSchema,
    insertOrderSchema,
 } from '@/lib/validators';
export type PaymentResult = z.infer<typeof paymentResultSchema>;
export type Product = z.infer<typeof insertProductSchema> & {
    id: string; 
    rating: string;
    numReviews: number;
    createdAt: Date;
    salePrice?: string | null;
    brandPrice?: string | null;
    sponsoredFrame?: string | null;
    diamondAdvertiserId?: string | null;
}

export type Cart = z.infer<typeof insertCartSchema>;
export type CartItem = z.infer<typeof cartItemSchema>; 
export type ShippingAddress = z.infer<typeof shippingAddressSchema>;
export type OrderItem = z.infer<typeof insertOrderItemSchema>;
type PrismaOrderWithItems = Prisma.OrderGetPayload<{
    include: { items: true; returnRequest: true };
}>;
export type OrderOriginal = z.infer<typeof insertOrderSchema> & {
  id: string;
  createdAt: Date;
  isPaid: boolean;
  paidAt: Date | null;
  isDelivered: boolean;
  deliveredAt: Date | null;
  orderitems: OrderItem[];
  user: { name: string; email: string } | null;
  guestEmail?: string | null;
  paymentResult: PaymentResult;
  
};
export type Order = Omit<
    PrismaOrderWithItems,
    'itemsPrice' | 'shippingPrice' | 'taxPrice' | 'totalPrice' | 'pointsDiscount' | 'couponDiscount' | 'accountCreditDiscount' | 'items' | 'returnRequest'
> & {
    itemsPrice: string;
    shippingPrice: string;
    taxPrice: string;
    totalPrice: string;
    pointsDiscount: string;
    couponDiscount: string;
    accountCreditDiscount: string;
    items: (Omit<PrismaOrderWithItems['items'][number], 'price'> & {
        price: string;
        supplier?: string;
    })[];
    returnRequest: (Omit<NonNullable<PrismaOrderWithItems['returnRequest']>, 'refundSubtotal' | 'shippingDeduction'> & {
        refundSubtotal: string;
        shippingDeduction: string;
    }) | null;
};
export type PaymentComponentProps = {
    paymentMethod: string;
}
export type OrderDetails = Pick<Order, 'id' | 'totalPrice' | 'items'>;


export type Review = z.infer<typeof insertReviewSchema> & {
    id: string;
    createdAt: Date;
    user?: {name: string};
}
