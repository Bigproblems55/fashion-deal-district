'use client';

import { toast } from 'sonner';
import { productDefaultValues } from '@/lib/constants';
import { insertProductSchema } from '@/lib/validators';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'next/navigation';
import {
  ControllerRenderProps,
  SubmitHandler,
  useForm,
  useWatch,
} from 'react-hook-form';
import { z } from 'zod';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '../ui/form';
import slugify from 'slugify';
import { Input } from '../ui/input';
import { Button } from '../ui/button';
import { Textarea } from '../ui/textarea';
import { createProduct, updateProduct } from '@/lib/actions/product.actions';
import { UploadButton } from '@/lib/uploadthing';
import { resizeImageFiles } from '@/lib/resize-image';
import { Card, CardContent } from '../ui/card';
import Image from 'next/image';
import { Checkbox } from '../ui/checkbox';
import { XIcon } from 'lucide-react';
import { useState } from 'react';

type ProductFormInput = Omit<
  z.input<typeof insertProductSchema>,
  'stock'
> & {
  stock: number;
};

type ProductFormOutput = z.output<typeof insertProductSchema>;
type EditableProduct = ProductFormOutput & { id: string };

const ProductForm = ({
  type,
  product,
  productId,
}: {
  type: 'Create' | 'Update';
  product?: EditableProduct;
  productId?: string;
}) => {
  const router = useRouter();
  const [bannerPreview, setBannerPreview] = useState<string | null>(
    product?.banner ?? null
  );
  const [pageFeaturedBannerPreview, setPageFeaturedBannerPreview] = useState<
    string | null
  >(product?.pageFeaturedBanner ?? null);

  const form = useForm<ProductFormInput, unknown, ProductFormOutput>({
    resolver: zodResolver(insertProductSchema),
    defaultValues:
      product && type === 'Update' ? product : productDefaultValues,
  });

  const onSubmit: SubmitHandler<ProductFormOutput> = async (values) => {
    // On Create
    if (type === 'Create') {
      const res = await createProduct(values);

      if (!res.success) {
        toast.error(res.message);
      } else {
        toast.success(res.message);
        router.push('/admin/products');
      }
    }

    // On Update
    if (type === 'Update') {
      if (!productId) {
        router.push('/admin/products');
        return;
      }

      const res = await updateProduct({ ...values, id: productId });

      if (!res.success) {
        toast.error(res.message);
      } else {
        toast.success(res.message);
        router.push('/admin/products');
      }
    }
  };

  const images = useWatch({ control: form.control, name: 'images' });
  const isFeatured = useWatch({
    control: form.control,
    name: 'isFeatured',
  });
  const bannerWidth = useWatch({
    control: form.control,
    name: 'bannerWidth',
  });
  const bannerHeight = useWatch({
    control: form.control,
    name: 'bannerHeight',
  });
  const pageFeaturedBannerWidth = useWatch({
    control: form.control,
    name: 'pageFeaturedBannerWidth',
  });
  const pageFeaturedBannerHeight = useWatch({
    control: form.control,
    name: 'pageFeaturedBannerHeight',
  });

  return (
    <Form {...form}>
      <form
        method='POST'
        onSubmit={form.handleSubmit(onSubmit)}
        className='space-y-8'
      >
        <div className='flex flex-col md:flex-row gap-5'>
          {/* Name */}
          <FormField
            control={form.control}
            name='name'
            render={({
              field,
            }: {
              field: ControllerRenderProps<
                ProductFormInput,
                'name'
              >;
            }) => (
              <FormItem className='w-full'>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <Input placeholder='Enter product name' {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {/* Slug */}
          <FormField
            control={form.control}
            name='slug'
            render={({
              field,
            }: {
              field: ControllerRenderProps<
                ProductFormInput,
                'slug'
              >;
            }) => (
              <FormItem className='w-full'>
                <FormLabel>Name</FormLabel>
                <FormControl>
                  <div className='relative'>
                    <Input placeholder='Enter slug' {...field} />
                    <Button
                      type='button'
                      className='bg-gray-500 hover:bg-gray-600 text-white px-4 py-1 mt-2'
                      onClick={() => {
                        form.setValue(
                          'slug',
                          slugify(form.getValues('name'), { lower: true })
                        );
                      }}
                    >
                      Generate
                    </Button>
                  </div>
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className='grid gap-5 md:grid-cols-3'>
          {([
            ['color', 'Color', 'e.g. Silver'],
            ['style', 'Style', 'e.g. Classic'],
            ['gender', 'Gender', 'e.g. Women, Men, or Unisex'],
          ] as const).map(([name, label, placeholder]) => (
            <FormField
              key={name}
              control={form.control}
              name={name}
              render={({ field }) => (
                <FormItem className='w-full'>
                  <FormLabel>{label}</FormLabel>
                  <FormControl><Input placeholder={placeholder} {...field} /></FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
          ))}
        </div>
        <div className='flex flex-col md:flex-row gap-5'>
          {/* Category */}
          <FormField
            control={form.control}
            name='category'
            render={({
              field,
            }: {
              field: ControllerRenderProps<
                ProductFormInput,
                'category'
              >;
            }) => (
              <FormItem className='w-full'>
                <FormLabel>Category</FormLabel>
                <FormControl>
                  <Input placeholder='Enter category' {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {/* Brand */}
          <FormField
            control={form.control}
            name='brand'
            render={({
              field,
            }: {
              field: ControllerRenderProps<
                ProductFormInput,
                'brand'
              >;
            }) => (
              <FormItem className='w-full'>
                <FormLabel>Brand</FormLabel>
                <FormControl>
                  <Input placeholder='Enter brand' {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className='flex flex-col md:flex-row gap-5'>
          {/* Price */}
          <FormField
            control={form.control}
            name='price'
            render={({
              field,
            }: {
              field: ControllerRenderProps<
                ProductFormInput,
                'price'
              >;
            }) => (
              <FormItem className='w-full'>
                <FormLabel>Price</FormLabel>
                <FormControl>
                  <Input placeholder='Enter product price' {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
          {/* Stock */}
          <FormField
            control={form.control}
            name='stock'
            render={({
              field,
            }: {
              field: ControllerRenderProps<
                ProductFormInput,
                'stock'
              >;
            }) => (
              <FormItem className='w-full'>
                <FormLabel>Stock</FormLabel>
                <FormControl>
                  <Input placeholder='Enter stock' {...field} />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className='upload-field flex flex-col md:flex-row gap-5'>
          {/* Images */}
          <FormField
            control={form.control}
            name='images'
            render={() => (
              <FormItem className='w-full'>
                <FormLabel>Images</FormLabel>
                <Card>
                  <CardContent className='space-y-2 mt-2 min-h-48'>
                    <div className='flex flex-wrap items-start gap-2'>
                      {images.map((image: string, imageIndex: number) => (
                        <div key={`${image}-${imageIndex}`} className='relative'>
                          <Image
                            src={image}
                            alt='product image'
                            className='h-20 w-20 rounded-sm object-cover object-center'
                            width={100}
                            height={100}
                          />
                          <Button
                            type='button'
                            variant='destructive'
                            size='icon-xs'
                            className='absolute -right-2 -top-2 rounded-full'
                            aria-label='Remove product image'
                            onClick={() => {
                              form.setValue(
                                'images',
                                images.filter((_, index) => index !== imageIndex),
                                { shouldDirty: true, shouldValidate: true }
                              );
                            }}
                          >
                            <XIcon />
                          </Button>
                        </div>
                      ))}
                      <FormControl>
                        <UploadButton
                          endpoint='imageUploader'
                          onClientUploadComplete={(res: { url: string }[]) => {
                            form.setValue('images', [...images, res[0].url]);
                          }}
                          onUploadError={(error: Error) => {
                            toast.error(`ERROR! ${error.message}`);
                          }}
                        />
                      </FormControl>
                    </div>
                  </CardContent>
                </Card>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <div className='upload-field'>
          {/* isFeatured */}
          Featured Product
          <Card>
            <CardContent className='space-y-2 mt-2'>
              <FormField
                control={form.control}
                name='isFeatured'
                render={({ field }) => (
                  <FormItem className='space-x-2 items-center'>
                    <FormControl>
                      <Checkbox
                        checked={field.value}
                        onCheckedChange={field.onChange}
                      />
                    </FormControl>
                    <FormLabel>Is Featured?</FormLabel>
                  </FormItem>
                )}
              />
              {isFeatured && (
                <div className='grid gap-4 sm:grid-cols-2'>
                  <FormField
                    control={form.control}
                    name='bannerWidth'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Banner width (px)</FormLabel>
                        <FormControl>
                          <Input
                            type='number'
                            min={1}
                            max={7680}
                            step={1}
                            {...field}
                            value={Number.isFinite(field.value) ? field.value : ''}
                            onChange={(event) => {
                              const { value, valueAsNumber } = event.target;
                              field.onChange(value === '' ? undefined : valueAsNumber);
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name='bannerHeight'
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Banner height (px)</FormLabel>
                        <FormControl>
                          <Input
                            type='number'
                            min={1}
                            max={4320}
                            step={1}
                            {...field}
                            value={Number.isFinite(field.value) ? field.value : ''}
                            onChange={(event) => {
                              const { value, valueAsNumber } = event.target;
                              field.onChange(value === '' ? undefined : valueAsNumber);
                            }}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </div>
              )}
              <FormField
                control={form.control}
                name='banner'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Home page banner</FormLabel>
                    {bannerPreview && (
                      <div className='relative overflow-hidden rounded-sm border border-border bg-muted'>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={bannerPreview}
                          alt='Current product banner'
                          className='w-full object-cover object-center'
                          style={{
                            aspectRatio: `${bannerWidth} / ${bannerHeight}`,
                          }}
                        />
                        <Button
                          type='button'
                          variant='destructive'
                          size='icon-sm'
                          className='absolute right-2 top-2 rounded-full'
                          aria-label='Remove banner image'
                          onClick={() => {
                            setBannerPreview(null);
                            field.onChange(null);
                          }}
                        >
                          <XIcon />
                        </Button>
                      </div>
                    )}

                    {isFeatured && !bannerPreview && (
                      <div className='space-y-3 rounded-sm border border-dashed border-border p-4'>
                        <p className='text-sm text-muted-foreground'>
                          No banner is saved for this product yet.
                        </p>
                        <FormControl>
                          <UploadButton
                            endpoint='imageUploader'
                            onBeforeUploadBegin={(files) =>
                              resizeImageFiles(files, bannerWidth, bannerHeight)
                            }
                            onClientUploadComplete={(res) => {
                              const uploadedBanner = res[0];

                              if (uploadedBanner) {
                                setBannerPreview(uploadedBanner.ufsUrl);
                                field.onChange(uploadedBanner.ufsUrl);
                              }
                            }}
                            onUploadError={(error: Error) => {
                              toast.error(`ERROR! ${error.message}`);
                            }}
                          />
                        </FormControl>
                      </div>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
              <FormField
                control={form.control}
                name='pageFeaturedBanner'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Product page featured banner</FormLabel>
                    {isFeatured && (
                      <div className='grid gap-4 sm:grid-cols-2'>
                        <FormField
                          control={form.control}
                          name='pageFeaturedBannerWidth'
                          render={({ field: widthField }) => (
                            <FormItem>
                              <FormLabel>Product page banner width (px)</FormLabel>
                              <FormControl>
                                <Input
                                  type='number'
                                  min={1}
                                  max={7680}
                                  step={1}
                                  {...widthField}
                                  value={
                                    Number.isFinite(widthField.value)
                                      ? widthField.value
                                      : ''
                                  }
                                  onChange={(event) => {
                                    const { value, valueAsNumber } = event.target;
                                    widthField.onChange(
                                      value === '' ? undefined : valueAsNumber
                                    );
                                  }}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                        <FormField
                          control={form.control}
                          name='pageFeaturedBannerHeight'
                          render={({ field: heightField }) => (
                            <FormItem>
                              <FormLabel>Product page banner height (px)</FormLabel>
                              <FormControl>
                                <Input
                                  type='number'
                                  min={1}
                                  max={4320}
                                  step={1}
                                  {...heightField}
                                  value={
                                    Number.isFinite(heightField.value)
                                      ? heightField.value
                                      : ''
                                  }
                                  onChange={(event) => {
                                    const { value, valueAsNumber } = event.target;
                                    heightField.onChange(
                                      value === '' ? undefined : valueAsNumber
                                    );
                                  }}
                                />
                              </FormControl>
                              <FormMessage />
                            </FormItem>
                          )}
                        />
                      </div>
                    )}
                    {pageFeaturedBannerPreview && (
                      <div className='relative overflow-hidden rounded-sm border border-border bg-muted'>
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={pageFeaturedBannerPreview}
                          alt='Current product page featured banner'
                          className='w-full object-cover object-center'
                          style={{
                            aspectRatio: `${pageFeaturedBannerWidth} / ${pageFeaturedBannerHeight}`,
                          }}
                        />
                        <Button
                          type='button'
                          variant='destructive'
                          size='icon-sm'
                          className='absolute right-2 top-2 rounded-full'
                          aria-label='Remove product page featured banner'
                          onClick={() => {
                            setPageFeaturedBannerPreview(null);
                            field.onChange(null);
                          }}
                        >
                          <XIcon />
                        </Button>
                      </div>
                    )}

                    {isFeatured && !pageFeaturedBannerPreview && (
                      <div className='space-y-3 rounded-sm border border-dashed border-border p-4'>
                        <p className='text-sm text-muted-foreground'>
                          No product page banner is saved yet.
                        </p>
                        <FormControl>
                          <UploadButton
                            endpoint='imageUploader'
                            onBeforeUploadBegin={(files) =>
                              resizeImageFiles(
                                files,
                                pageFeaturedBannerWidth,
                                pageFeaturedBannerHeight
                              )
                            }
                            onClientUploadComplete={(res) => {
                              const uploadedBanner = res[0];

                              if (uploadedBanner) {
                                setPageFeaturedBannerPreview(
                                  uploadedBanner.ufsUrl
                                );
                                field.onChange(uploadedBanner.ufsUrl);
                              }
                            }}
                            onUploadError={(error: Error) => {
                              toast.error(`ERROR! ${error.message}`);
                            }}
                          />
                        </FormControl>
                      </div>
                    )}
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>
        </div>
        <div>
          {/* Description */}
          <FormField
            control={form.control}
            name='description'
            render={({
              field,
            }: {
              field: ControllerRenderProps<
                ProductFormInput,
                'description'
              >;
            }) => (
              <FormItem className='w-full'>
                <FormLabel>Description</FormLabel>
                <FormControl>
                  <Textarea
                    placeholder='Enter product description'
                    className='resize-none'
                    {...field}
                  />
                </FormControl>
                <FormMessage />
              </FormItem>
            )}
          />
        </div>
        <fieldset className="space-y-4 rounded-lg border p-4">
          <legend className="px-1 font-semibold">Search engine optimization</legend>
          <p className="text-sm text-muted-foreground">Leave either field blank to generate it from the product name or description. Custom titles appear exactly as entered.</p>
          <label className="block">SEO title
            <Input maxLength={150} {...form.register('seoTitle')} />
          </label>
          <label className="block">SEO description
            <Textarea maxLength={500} {...form.register('seoDescription')} />
          </label>
        </fieldset>
        <div>
          <Button
            type='submit'
            size='lg'
            disabled={form.formState.isSubmitting}
            className='button col-span-2 w-full'
          >
            {form.formState.isSubmitting ? 'Submitting' : `${type} Product`}
          </Button>
        </div>
      </form>
    </Form>
  );
};

export default ProductForm;
