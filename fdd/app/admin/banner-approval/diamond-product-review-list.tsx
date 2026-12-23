'use client';
import { useState } from 'react';
import Image from 'next/image';
import { toast } from 'sonner';
import { reviewDiamondProduct } from '@/lib/actions/diamond-product.actions';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Textarea } from '@/components/ui/textarea';

type Item={id:string;productName:string;requestedSlug:string;imageUrl:string;price:unknown;inventory:number;shippingFee:unknown;description:string;frame:string|null;specifications:unknown;advertiserName:string};
export default function DiamondProductReviewList({items}:{items:Item[]}){const [reasons,setReasons]=useState<Record<string,string>>({});if(!items.length)return <p className="rounded border border-dashed p-6">No Diamond products awaiting approval.</p>;return <div className="space-y-5">{items.map(item=><Card key={item.id}><CardHeader><CardTitle>{item.advertiserName} · {item.productName}</CardTitle></CardHeader><CardContent className="space-y-3"><Image src={item.imageUrl} alt={item.productName} width={240} height={240} className="object-contain" unoptimized/><p><b>Slug:</b> /product/{item.requestedSlug}</p><p><b>Price:</b> ${String(item.price)} · <b>Inventory:</b> {item.inventory} · <b>Shipping:</b> ${String(item.shippingFee)}</p><p>{item.description}</p><pre className="overflow-auto rounded bg-muted p-3 text-xs">{JSON.stringify(item.specifications,null,2)}</pre><p>Frame: {item.frame||'None'}</p><Textarea placeholder="Denial reason" value={reasons[item.id]||''} onChange={e=>setReasons({...reasons,[item.id]:e.target.value})}/><div className="flex gap-2"><Button onClick={async()=>{const r=await reviewDiamondProduct({id:item.id,decision:'approve'});r.success?toast.success(r.message):toast.error(r.message)}}>Approve and create slug</Button><Button variant="destructive" onClick={async()=>{const r=await reviewDiamondProduct({id:item.id,decision:'deny',reason:reasons[item.id]});r.success?toast.success(r.message):toast.error(r.message)}}>Deny</Button></div></CardContent></Card>)}</div>}
