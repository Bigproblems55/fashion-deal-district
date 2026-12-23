'use client';

import Link from "next/link";
import { useEffect, useState } from "react";
import ReviewForm from "./review-form";
import { getReviews } from "@/lib/actions/review.actions"; 
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Calendar, User } from "lucide-react";
import { formatDateTime } from "@/lib/utils";
import Rating from "@/components/shared/product/rating";

type Reviews = Awaited<ReturnType<typeof getReviews>>['data'];

const ReviewList = ({userId,productId,productSlug,canReview}:{
    userId: string;
    productId: string;
    productSlug: string;
    canReview: boolean;
}) => {
    const [reviews, setReviews] = useState<Reviews>([]);
    useEffect(() =>{ 
        const loadReviews = async () => {
            const res = await getReviews({productId});
            setReviews(res.data);
        };
        loadReviews();
    }, [productId]);
    // Reload reviews after created or updated    
    const reload = async() =>{
        const res = await getReviews({productId});
        setReviews([...res.data]);
        
    }

    return <div  className="space-y-4">
        { reviews.length === 0 && <div>No Reviews yet</div>}
        {
            userId && canReview ? (
                <>
                {
                    <ReviewForm userId={userId} productId={productId} 
                    onReviewSubmit={reload}
                    />
                
                }
                </>
            ) : !userId ? (
                <div>
                    Please <Link className='text-blue-700 px-2' href={`/sign-in?callbackUrl=/product/${productSlug}`}>
                        sign in
                    </Link>
                </div>
            ) : (
                <div className="text-sm text-muted-foreground">
                    Only customers with a paid order for this product can write a review.
                </div>
            )
        }
        <div className="flex flex-col gap-3">
            {
            reviews.map((review) =>(
                <Card key={review.id}>
                    <CardHeader>
                        <div className="flex-between">
                            <CardTitle>{review.title}</CardTitle>
                        </div>
                        <CardDescription>
                            {review.description}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="flex space-x-4 text-sm text-muted-foreground">
                            <Rating value={review.rating} />
                            <div className="flex items-center">
                                <User className="mr-1 h-3 w-3" />
                                {review.user ? review.user.name : 'User'}
                            </div>
                            <div className="flex items-center">
                                <Calendar className="mr-1 h-3 w-3" />
                                {formatDateTime(review.createdAt).dateTime}
                            </div>
                        </div>
                    </CardContent>
                </Card>
            ))
            }
        </div>
    </div>;
}
 
export default ReviewList;
