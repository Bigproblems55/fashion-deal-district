import {z} from 'zod';
import { formatNumberWithDecimal } from './utils';
import { PAYMENT_METHODS } from './constants';
const currency = z
        .string()
        .refine(
            (value) => /^\d+(\.\d{2})?$/.test(formatNumberWithDecimal(Number(value))),
    'Price must have exactly two decimal places'
    );
// Schema for inserting products
export const insertProductSchema = z.object({
    seoTitle: z.string().trim().max(150).nullish(),
    seoDescription: z.string().trim().max(500).nullish(),
    name: z.string().min(3, 'Name must be at least 3 characters'),
    slug: z.string().min(3, 'Slug must be at least 3 characters'),
    category: z.string().min(3, 'Category must be at least 3 characters'),
    brand: z.string().min(3, 'Brand must be at least 3 characters'),
    color: z.string().trim().min(1, 'Color is required').max(50),
    style: z.string().trim().min(1, 'Style is required').max(80),
    gender: z.string().trim().min(1, 'Gender is required').max(30),
    description: z.string().min(3, 'Description must be at least 3 characters'),
    stock: z.coerce.number<number>(),
    images: z.array(z.string()).min(1, 'Product must have at least one image'),
    isFeatured: z.boolean(),
    banner: z.string().nullable(),
    pageFeaturedBanner: z.string().nullable(),
    bannerWidth: z.coerce.number<number>().int().min(1).max(7680),
    bannerHeight: z.coerce.number<number>().int().min(1).max(4320),
    pageFeaturedBannerWidth: z.coerce.number<number>().int().min(1).max(7680),
    pageFeaturedBannerHeight: z.coerce.number<number>().int().min(1).max(4320),
    price: currency,
})
// Schema for signing in Users
export const signInFormSchema = z.object({
    email: z.email('Invalid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters'),

})
// Schema for signing up a user
export const signUpFormSchema = z.object({
    name: z.string().min(3, 'Name must be at least 3 characters'),
    email: z.email('Invalid email address'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string().min(6, 'Confirm password must be at least 6 characters'),
    referralCode: z.string().trim().max(40).optional(),

}).refine((data) => data.password  === data.confirmPassword,{
    message: "Password dont' match!",
    path: ['confirmPassword'],
})

export const advertiserSignUpFormSchema = z.object({
    email: z.email('Invalid email address'),
    phone: z.string().trim().min(7, 'Phone number must be at least 7 characters').max(30),
    company: z.string().trim().min(2, 'Company must be at least 2 characters').max(120),
    website: z.preprocess((value) => {
        const website = typeof value === 'string' ? value.trim() : '';
        if (!website) return undefined;
        return /^https?:\/\//i.test(website) ? website : `https://${website}`;
    }, z.url('Enter a valid website address').max(2048).optional()),
    advertisingBudget: z.coerce.number<number>().positive('Monthly budget must be greater than zero').max(1000000),
    username: z.string().trim().min(3, 'Username must be at least 3 characters').max(40)
        .regex(/^[a-zA-Z0-9_-]+$/, 'Use only letters, numbers, underscores, and hyphens'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string().min(6, 'Confirm password must be at least 6 characters'),
}).refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
})

/* Cart Schemas
 */

export const cartItemSchema = z.object({
    shipping: z.object({
        method: z.string().max(200), origin: z.string().max(5), country: z.string().length(2),
        days: z.string().max(100), cents: z.number().int().nonnegative(), manual: z.boolean(),
    }).optional(),
    productId: z.string().min(1, 'Product is required'),
    name: z.string().min(1, 'Name is required'),
    slug: z.string().min(1, 'Slug is required'),
    qty: z.number().int().positive('Quantity must be positive'),
    image: z.string().min(1, 'Image is required'),
    price:currency
    ,variation: z.string().trim().min(1).max(500).optional()
    ,styleNumber: z.number().int().positive().optional()
    ,color: z.string().trim().min(1).max(100).optional()
});

export const insertCartSchema = z.object({
    items: z.array(cartItemSchema),
    itemsPrice: currency,
    totalPrice: currency,
    shippingPrice: currency,
    taxPrice: currency,
    sessionCartId:z.string().min(1, 'Session cart id is required'),
    userId: z.string().optional().nullable(),
})

// Schema for the shipping address
export const shippingAddressSchema = z.object({
    fullName: z.string().trim().max(100,'Cannot Exceed 100 Characters'),
    streetAddress: z.string().min(2, 'Street Address must be at least 2 characters').max(46,'Cannot exceed Maximum 46 characters '),
    city: z.string().min(1, 'City must be at least 1 character').max(35,'Cannot Exceed 35 Characters'),
    state: z.string().min(2, 'State must be at least 2 characters').max(24,'Cannot Exceed 24 Characters'),
    postalCode: z.string().min(3, 'Postal Code must be at least 3 characters').max(10,'Cannot exceed Maximum 10 characters'),
    country: z.string().trim().min(2, 'Country must be at least 2 characters').max(24,'Cannot Exceed 24 Characters'),
    lat: z.number().optional(),
    lng: z.number().optional(),
    email: z.union([z.literal(''), z.email('Enter a valid email address')]).optional(),
    phone: z.string().trim().max(30).optional(),
}).superRefine((address, ctx) => {
    const country = address.country.trim().toUpperCase();
    const isUnitedStates = country === 'US' || country === 'USA' || country === 'UNITED STATES' || country === 'UNITED STATES OF AMERICA';
    if (isUnitedStates && !/^\d{5}(?:-\d{4})?$/.test(address.postalCode.trim())) {
        ctx.addIssue({ code: 'custom', path: ['postalCode'], message: 'Enter a valid US ZIP code (12345 or 12345-6789)' });
    }
})

// Schema for Payment Method
export const createPaymentMethodSchema = (paymentMethods: readonly string[]) => z.object ({
    type: z.string().min(1, 'Payment Method is Required')
}).refine((data) => paymentMethods.includes(data.type),{
    path: ['type'],
    message: 'Invalid payment method'
});
export const paymentMethodSchema = createPaymentMethodSchema(PAYMENT_METHODS);

// Schema for inserting order
export const insertOrderSchema = z.object({
    userId:z.string().min(1).nullable(),
    itemsPrice: currency,
    shippingPrice: currency,
    taxPrice: currency,
    totalPrice: currency,
    paymentMethod: z.string().refine((data) => PAYMENT_METHODS.includes(data),{
        message:'Invalid payment method',
    }),
    shippingAddress: shippingAddressSchema
})

// Schema for inserting an norder item
export const insertOrderItemSchema = z.object({
    productId: z.string(),
    slug: z.string(),
    image: z.string(),
    name: z.string(),
    price: currency,
    qty: z.number(),
    variation: z.string().nullish(),
    styleNumber: z.number().int().positive().nullish(),
    color: z.string().nullish(),
});
// Schema for the paypal payhmentresult
export const paymentResultSchema = z.object({
    id: z.string(),
    status: z.string(),
    email_address: z.string(),
    pricePaid: z.string()
})
// Schema for updating the user 
export const updateProfileSchema = z.object({
    name: z.string().trim().min(3, 'Name must be at least 3 characters'),
    email: z.email('Please enter a valid email address'),
})

export const changePasswordSchema = z.object({
    currentPassword: z.string().min(6, 'Current password must be at least 6 characters'),
    password: z.string().min(6, 'Password must be at least 6 characters'),
    confirmPassword: z.string().min(6, 'Confirm password must be at least 6 characters'),
}).refine((data) => data.password === data.confirmPassword, {
    message: "Passwords don't match",
    path: ['confirmPassword'],
})

// Schema for updating products
export const updateProductSchema = insertProductSchema.extend({
  id: z.string().min(1, 'Id is required'),
});


// Schema to update users
export const updateUserSchema = updateProfileSchema.extend({
  id: z.string().min(1, 'ID is required'),
  role: z.string().min(1, 'Role is required'),
});
// Schema to insert reviews
export const insertReviewSchema = z.object({
    userId: z.string().min(1, 'User is required'),
    productId: z.string().min(1, 'Product is required'),
    rating: z.coerce
        .number<number>()
        .int()
        .min(1, 'Rating must be at least 1')
        .max(5, 'Rating cannot exceed 5'),
    title: z.string().min(3, 'Title is must be at least 3 chars'),
    description: z.string().min(3, 'Description must be at least 3 chars'),
    
});
