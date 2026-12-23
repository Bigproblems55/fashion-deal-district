import { Button } from './ui/button';
import Link from 'next/link';

const ViewAllProductsButton = () => {
  return (
    <div className='flex justify-center items-center my-8'>
      <Button
        nativeButton={false}
        className='px-8 py-4 text-lg font-semibold'
        render={<Link href='/search'>View All Products</Link>}
      />
    </div>
  );
};

export default ViewAllProductsButton;
