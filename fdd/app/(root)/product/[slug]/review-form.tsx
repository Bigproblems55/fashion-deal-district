'use client'

import { Button } from "@/components/ui/button";
import { reviewFormDefaultValues } from "@/lib/constants";
import { insertReviewSchema } from "@/lib/validators"; 
import { useState } from "react"; 
import { useRouter } from "next/navigation";
import { DialogDescription,DialogContent, Dialog,DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import {toast} from "sonner";
import { z } from "zod"; 
import { zodResolver } from '@hookform/resolvers/zod';
import type { SubmitHandler } from 'react-hook-form';
import { useForm } from 'react-hook-form';
import { Form, FormField, FormItem, FormLabel, FormControl, FormMessage } from '@/components/ui/form';
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectItem, SelectTrigger, SelectContent,SelectValue } from "@/components/ui/select";
import { StarIcon } from "lucide-react";
import { createUpdateReview, getReviewByProductId } from "@/lib/actions/review.actions";
const ReviewForm = ({userId,productId,onReviewSubmit}:{
    userId: string;
    productId: string;
    onReviewSubmit: () => void;
}) => {
    const [open, setOpen] = useState(false);    

    const form = useForm<z.infer<typeof insertReviewSchema>>({
        resolver:   zodResolver(insertReviewSchema),
        defaultValues: reviewFormDefaultValues
    })
    // Open form handler 
const handleOpenForm = async () => {
    form.setValue('productId', productId);
    form.setValue('userId', userId);
    const review = await getReviewByProductId({productId});
    if(review){
        form.setValue('title', review.title);
        form.setValue('description', review.description);
        form.setValue('rating', review.rating);
    }
    
    setOpen(true);
}
// SUmbit form handler
const onSubmit: SubmitHandler<z.infer<typeof insertReviewSchema>> = async (values) =>{
    const res = await createUpdateReview({ ...values, productId });
    if(!res?.success){
        return toast.error(res?.message);
    }
    toast.success(res?.message);
    setOpen(false);
    
    onReviewSubmit();
    

}

    return <Dialog open={open}  onOpenChange={setOpen}>
        <Button onClick={handleOpenForm} variant='default'>Open Form</Button>
    <DialogContent className='sm:max-w-[425px]'>
        <Form {...form}>
            <form method='post' onSubmit={form.handleSubmit(onSubmit)}>
                <DialogHeader>
                    <DialogTitle>Write a Review</DialogTitle>
                <DialogDescription>Share your thoughts with other customers</DialogDescription>
                </DialogHeader>
                <div className="grid gap-4 py-4">
                    <FormField
                        control={form.control}
                        name="title"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Title</FormLabel>
                                <FormControl>
                                    <Input placeholder="Enter title" {...field} />
                                </FormControl>
                            </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="description"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Description</FormLabel>
                                <FormControl>
                                    <Textarea placeholder="Enter Description" {...field} />
                                </FormControl>
                            </FormItem>
                        )}
                    />
                    <FormField
                        control={form.control}
                        name="rating"
                        render={({ field }) => (
                            <FormItem>
                                <FormLabel>Rating</FormLabel>
                                <Select onValueChange={field.onChange} value={field.value}>
                                    <FormControl>
                                        <SelectTrigger>
                                            <SelectValue placeholder="Select rating" />
                                        </SelectTrigger>
                                    </FormControl>
                                    <SelectContent>
                                        {Array.from({length:5}).map((_,index) =>(
                                            <SelectItem key={index} value={(index+1).toString()}>
                                                {index+1}{ ' ' }
                                                <StarIcon className="inline-block w-4 h-4" />
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <FormMessage />
                            </FormItem>
                        )}
                    />
                </div>
                <DialogFooter>
                    <Button size="lg" 
                    type="submit"
                    className="w-full"
                    disabled={form.formState.isSubmitting}
                    >{form.formState.isSubmitting ? 'Submitting...' : 'Submit'}
                    </Button>
                </DialogFooter>
            </form>
        </Form>
    </DialogContent>
    </Dialog>
}
 
export default ReviewForm;