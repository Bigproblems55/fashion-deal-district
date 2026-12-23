'use server'

import { auth } from "@/auth";
import { formatError } from "../utils";
import { z } from "zod";
import { insertReviewSchema } from "../validators";
import { prisma } from "@/db/prisma";
import { revalidatePath } from "next/cache";
import { BITCOIN_TESTNET_METHOD } from '../bitcoin-testnet-method';

// Check whether the current user has a paid order containing this product.
export async function canReviewProduct(productId: string) {
    const session = await auth();
    const userId = session?.user?.id;

    if (!userId) return false;

    const purchasedItem = await prisma.orderItem.findFirst({
        where: {
            productId,
            order: {
                userId,
                isPaid: true,
                paymentMethod: { not: BITCOIN_TESTNET_METHOD },
            },
        },
        select: { orderId: true },
    });

    return Boolean(purchasedItem);
}

// create & update reviews
export async function createUpdateReview(data: z.infer<typeof insertReviewSchema>) {
    try{
        const session = await auth();
        if(!session) throw new Error ('User is not authenticated');
        //  Validate and store the review
        const review = insertReviewSchema.parse({
            ...data,
            userId: session?.user?.id,
        })
        // Get product that is being reviewed
        const product = await prisma.product.findFirst({
            where:{id: review.productId}
        });
        if(!product) throw new Error('Product not found');

        const purchasedItem = await prisma.orderItem.findFirst({
            where: {
                productId: review.productId,
                order: {
                    userId: review.userId,
                    isPaid: true,
                    paymentMethod: { not: BITCOIN_TESTNET_METHOD },
                },
            },
            select: { orderId: true },
        });
        if (!purchasedItem) {
            throw new Error('Only verified purchasers can review this product');
        }

        // Check if user already reviewed
        const reviewExists = await prisma.review.findFirst({
            where: {
                productId: review.productId,
                userId: review.userId
            }
        });
        await prisma.$transaction(async(tx)=>{
            if(reviewExists){
                // Update Review
                await tx.review.update({
                    where: { id: reviewExists.id },
                    data: {
                        title: review.title,
                        description: review.description,
                        rating: review.rating,
                        
                    }
                });
            }else{
                // Create Review
                await tx.review.create({
                    data: {
                        ...review,
                        isVerifiedPurchase: true,
                    }
                });
                // Get avg rating
                const averageRating = await tx.review.aggregate({
                    _avg:{
                        rating: true
                    },
                    where: {
                        productId: review.productId
                    }
            });
            // Get number of reviews
            const numReviews = await tx.review.count({
                where: {
                    productId: review.productId
                }
            });
            // update the rating and numReviews in product table
            await tx.product.update({
                where: { id: review.productId },
                data: {
                    rating: averageRating._avg.rating || 0,
                    numReviews
                }
            });

        }
        }
    );
            revalidatePath(`/product/${product.slug}`);
            return {success: true, message: 'Review submitted successfully'};
            
    }catch(error){
     return {success: false, message: formatError(error)}
    }

}
// Get all reviews for a product
export async function getReviews({productId}: {productId: string}) {
    const data = await prisma.review.findMany({
        where:{
            productId: productId
        },
        include: {
            user:{
                select:{
                    name : true,
                },
            },
        },
        orderBy:{
            createdAt: 'desc',
        },

    });

    return {data};
}

// Get a review written by the current user
export async function getReviewByProductId({productId}:{productId: string}) {
    const session = await auth();
    if(!session) throw new Error('User is not authenticatred')
    return await prisma.review.findFirst({
        where:{
            productId,
            userId: session?.user?.id,
        },
    });

}
