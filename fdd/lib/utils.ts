// export { cn } from "cn"

import { clsx, type ClassValue } from 'clsx';
import {twMerge } from 'tailwind-merge';
import { ZodError } from 'zod';
import qs from 'query-string';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Convert prisma object into a regular JS object
export function convertToPlainObject<T>(value: T): T {
    return JSON.parse(JSON.stringify(value));
}

// Format number with deciaml places
export function formatNumberWithDecimal(num: number): string{
  const [int,decimal] = num.toString().split('.');
  return decimal ? `${int}.${decimal.padEnd(2, '0')}` : `${int}.00`;
}

// Format Errors
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

export function formatError(error: unknown): string {
  try{
    if (error instanceof ZodError) {
    return error.issues
      .map((issue) => `${issue.path.join('.') || 'Form'}: ${issue.message}`)
      .join('. ');
  }else
  if (
    isRecord(error) &&
    error.name === 'PrismaClientKnownRequestError' &&
    error.code === 'P2002'
  ) {
    // Handle prisma herror
    const meta = isRecord(error.meta) ? error.meta : undefined;
    const target = meta?.target;
    const field =
      Array.isArray(target) && typeof target[0] === 'string'
        ? target[0]
        : typeof target === 'string'
          ? target
          : 'Field';
    return `${field.charAt(0).toUpperCase() + field.slice(1) } already exists`;
  } else {

    // Handle other errors
   if (error instanceof Error) {
      return error.message;
    }

    const message = isRecord(error) ? error.message : undefined;
    if (typeof message === 'string') {
      return message;
    }

    return JSON.stringify(error) ?? 'Unable to create your account.';
   
  
  }
  }catch(error: unknown){

  if (error instanceof Error) {
  return error.message;
}

if (isRecord(error) && typeof error.message === 'string') {
  return error.message;
}

return 'Unable to create your account.';
}
}
// Round number to 2 decimal places
export function round2 (value: number | string){
  if ( typeof value === 'number'){
    return Math.round((value + Number.EPSILON) * 100)/ 100;
  }else if(typeof value=== 'string'){
    return Math.round((Number(value) + Number.EPSILON) * 100)/ 100;
  }
    else {
    throw new Error('Value is not a number or string' )
  }
}

const CURRENCY_FORMATTER = new Intl.NumberFormat('en-US',{
  currency: 'USD',
  style: 'currency',
  minimumFractionDigits:2
})

// Format currency using the formatter above
export function formatCurrency (amount:number | string | null){
  if(typeof amount === 'number'){
    return CURRENCY_FORMATTER.format(amount);
  }else if(typeof amount === 'string'){
    return CURRENCY_FORMATTER.format(Number(amount));
  }else{
    return 'NaN';
  }
}
// FOrmat number
const NUMBER_FORMATTER = new Intl.NumberFormat('en-US')
export function formatNumber(number:number){
  return NUMBER_FORMATTER.format(number);
}
// shorten UUID
export function formatId(id:string){
  return `..${id.substring(id.length-6)}`
}

// Format date and times
export const formatDateTime = (dateString: Date) =>{
  const  dateTimeOptions: Intl.DateTimeFormatOptions = {
    month: 'short',  // abbrev monnth name
    year: 'numeric',
    day: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    hour12: true,
  };
  const dateOptions: Intl.DateTimeFormatOptions = {
    weekday: 'short', // Abbrev weekday name eg mon
    month: 'short',
    year: 'numeric',
    day: 'numeric'
  };
  const timeOptions: Intl.DateTimeFormatOptions = {
    hour: 'numeric',
    minute:'numeric',
    hour12: true, // Use 12 hour clock or 24 hour clock false 
  };
  const formattedDateTime: string = new Date(dateString).toLocaleString(
    'en-us',
    dateTimeOptions
  );
  const formattedDate: string = new Date(dateString).toLocaleString(
    'en-US',
    dateOptions
  );
  const formattedTime: string = new Date(dateString).toLocaleString(
    'en-US',
    timeOptions
  );
  return {
    dateTime: formattedDateTime,
    dateOnly: formattedDate,
    timeOnly: formattedTime,
  };
};

// const testDate = new Date('2023-10-25T08:30:00Z');
const testDate = new Date();
const formatted = formatDateTime(testDate); 

// Log results
console.log('FUll DateTime:', formatted.dateTime);
console.log('Date Only:', formatted.dateOnly);
console.log('Time Only : ', formatted.timeOnly); // 

// Form the pagination links
export function formUrlQuery({
  params,
  key,
  value
}:{
  params: string;
  key:string;
  value:string | null
}){
  const query = qs.parse(params)
  query[key] = value;
  return (qs.stringifyUrl({
    url: window.location.pathname,
    query
  },{
    skipNull:true
  }))
  
  
}