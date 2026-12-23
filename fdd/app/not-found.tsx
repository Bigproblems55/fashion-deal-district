'use client';
import {Button} from '@/components/ui/button';
import {APP_NAME} from '@/lib/constants';
import Image from 'next/image';
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
const NotFoundPage = () => {
  const router = useRouter();
  useEffect(() =>{
    const timeout = window.setTimeout(() =>{
      router.replace("/");
    },5000);
    return () => window.clearTimeout(timeout);
  },[router]);
  return (
    <div className="flex flex-col items-center justify-center min-h-screen">
      <Image src="/images/soleshoefootwearlogo.webp" width={48} height={48} 
      alt={`${APP_NAME} logo`} priority={true}/>
      <div className="w-full max-w-md rounded-lg 
      border bg-card p-6 
      text-center shadow-md">
        <h1 className="text-3xl font-bold mb-4">Not Found</h1>
        <p className="text-destructive">Could Not find requested resource</p>
        <Button nativeButton={true} onClick={() => router.push('/')} 
        className="mt-4 ml-2">
          Back to Home
        </Button>
      </div>
      
      {/* <h1 className="text-4xl font-bold mb-4">404 - Page Not Found</h1>
      <p className="text-lg text-gray-600">Sorry, the page you are looking for does not exist.</p> */}
    </div>
  );
};

export default NotFoundPage;