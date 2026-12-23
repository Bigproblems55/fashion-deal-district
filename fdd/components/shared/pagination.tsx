'use client'
import { useRouter, useSearchParams } from "next/navigation";
import { FormEvent } from "react";
import {Button} from '../ui/button';
import { Input } from '../ui/input';
import {formUrlQuery} from '@/lib/utils'
type PaginationProps = {
    page: number | string;
    totalPages: number;
    urlParamName?: string;
    onPageChange?: (page: number) => void;
}

const Pagination = ({page,totalPages, urlParamName, onPageChange}: PaginationProps) => {
    const router = useRouter();
    const searchParams = useSearchParams();
    const currentPage = Math.min(Math.max(Number(page) || 1, 1), totalPages);

    const goToPage = (pageValue: number) => {
        const nextPage = Math.min(Math.max(pageValue, 1), totalPages);
        if (onPageChange) return onPageChange(nextPage);
        const newUrl = formUrlQuery({
            params: searchParams.toString(),
            key: urlParamName || 'page',
            value: nextPage.toString()
        });
        router.push(newUrl);
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        const requestedPage = Number(new FormData(event.currentTarget).get('page'));
        if (Number.isInteger(requestedPage)) goToPage(requestedPage);
    };

    return <div className="flex items-center gap-2">
        <Button size='lg' 
        variant='outline' 
        className='w-28' 
        disabled={currentPage <= 1}
        onClick={() => goToPage(currentPage - 1)}
        >
            Prev
        </Button>
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
            <label htmlFor={`pagination-${urlParamName || 'page'}`} className="sr-only">Page number</label>
            <Input
                id={`pagination-${urlParamName || 'page'}`}
                key={currentPage}
                name="page"
                type="number"
                inputMode="numeric"
                min={1}
                max={totalPages}
                defaultValue={currentPage}
                required
                className="h-10 w-20 text-center"
                aria-label={`Page number, ${currentPage} of ${totalPages}`}
            />
            <span className="whitespace-nowrap text-sm text-muted-foreground">of {totalPages}</span>
        </form>
        <Button size='lg'
         variant='outline'
         className='w-28'
         disabled={currentPage >= totalPages}
        onClick={() => goToPage(currentPage + 1)}
        >
Next
        </Button>
    </div>
}
 
export default Pagination;
