'use server';
import { shippingAddressSchema, signInFormSchema,signUpFormSchema,
  advertiserSignUpFormSchema,
  paymentMethodSchema,
  updateUserSchema, updateProfileSchema, changePasswordSchema } from "../validators";
import { pendingSignup, sendVerification, signupRecord } from '@/lib/signup-verification';
import { auth, signIn, signOut } from "@/auth";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { redirect } from "next/navigation";
import { compareSync, hashSync } from 'bcrypt-ts-edge';
import {prisma} from '@/db/prisma'; 
import { formatError } from "../utils";
import { ShippingAddress } from "@/types";
import { z } from "zod";
import { PAGE_SIZE } from '../constants'; 
import { Prisma } from "../generated/prisma/browser";
import { revalidatePath } from "next/cache";
import { cookies } from 'next/headers';
import { createReferralCode, normalizeReferralCode, REFERRAL_CREDIT_DOLLARS, REFERRAL_REWARD_POINTS } from "../referrals";
// import { Prisma } from '@prisma/client';

// Sign in the user with credentals

export async function signInWithCredentials(prevState: unknown, 
    formData: FormData){
  if (formData.get('terms') !== 'accepted') {
    return { success: false, message: 'Please agree to the Terms and Conditions.' };
  }
      try {
        const user = signInFormSchema.parse({
            email: formData.get('email'),
            password: formData.get('password')
        });
    
        user.email = user.email.trim().toLowerCase();
        const existing = await prisma.user.findUnique({
          where: { email: user.email },
          select: { id: true, email: true, createdAt: true, password: true, emailVerified: true, bannedAt: true },
        });
        if (existing?.password && !existing.emailVerified && !existing.bannedAt) {
          const pending = await pendingSignup(existing.id);
          if (pending && compareSync(user.password, existing.password)) {
            redirect('/verify-email?status=' + await sendVerification(existing, pending));
          }
        }
        const result = await signIn('credentials', {
          ...user,
          terms: 'accepted',
          redirect: false,
        });

        if (result.includes('error=')) {
          return {success: false, message: 'Invalid email or password'};
        }

        const callbackUrl = formData.get('callbackUrl');
        const account = await prisma.user.findUnique({
          where: { email: user.email.trim().toLowerCase() },
          select: { role: true },
        });
        const safeCallbackUrl = typeof callbackUrl === 'string' && callbackUrl.startsWith('/') && !callbackUrl.startsWith('//')
          ? callbackUrl
          : null;
        redirect(safeCallbackUrl || (account?.role === 'useradvertiser' ? '/advertiser' : '/'));
        return {success: true, message: 'Signed in successfully'}
      } catch(error){
        if (isRedirectError(error)){
            throw error;
        }
        return {success: false, message: 'Invalid email or password'};
      }
}

// Sign user out 
export async function signOutUser() {
    await signOut({ redirect: false });
    redirect("/");
}

// Sign up user
export async function signUpUser(prevState: unknown, formData: FormData){
  if (formData.get('terms') !== 'accepted') {
    return { success: false, message: 'Please agree to the Terms and Conditions.' };
  }
  try{
    const user = signUpFormSchema.parse({
      name: formData.get('name'),
      email: formData.get('email'),
      password: formData.get('password'),
      confirmPassword: formData.get('confirmPassword'),
      referralCode: formData.get('referralCode') || undefined,
    });
    user.password = hashSync(user.password, 10);
    const normalizedReferralCode = user.referralCode ? normalizeReferralCode(user.referralCode) : '';
    const referrer = normalizedReferralCode
      ? await prisma.user.findUnique({ where: { referralCode: normalizedReferralCode }, select: { id: true } })
      : null;
    if (normalizedReferralCode && !referrer) throw new Error('Referral code not found');

    const { account, pending } = await prisma.$transaction(async tx => {
      const account = await tx.user.create({
        data:{
          name: user.name,
          email: user.email.trim().toLowerCase(),
          password: user.password,
          referralCode: createReferralCode(),
          referredById: referrer?.id,
          ...(referrer && {
            accountCredit: REFERRAL_CREDIT_DOLLARS,
            rewardPoints: REFERRAL_REWARD_POINTS,
          }),
        }
      });
      const pending = await tx.verificationToken.create({ data: signupRecord(account) });
      return { account, pending };
    });
    redirect('/verify-email?status=' + await sendVerification(account, pending));
  } catch(error){
    if (isRedirectError(error)){
            throw error;
        }
        return {success: false, message: formatError(error)};   
  }
}

export async function signUpAdvertiser(prevState: unknown, formData: FormData) {
  if (formData.get('terms') !== 'accepted') {
    return { success: false, message: 'Please agree to the Terms and Conditions.' };
  }
  try {
    const advertiser = advertiserSignUpFormSchema.parse({
      email: formData.get('email'),
      phone: formData.get('phone'),
      company: formData.get('company'),
      website: formData.get('website'),
      advertisingBudget: formData.get('advertisingBudget'),
      username: formData.get('username'),
      password: formData.get('password'),
      confirmPassword: formData.get('confirmPassword'),
    });

    const { account, pending } = await prisma.$transaction(async tx => {
      const account = await tx.user.create({
        data: {
          name: advertiser.username,
          username: advertiser.username.trim().toLowerCase(),
          email: advertiser.email.trim().toLowerCase(),
          phone: advertiser.phone,
          company: advertiser.company,
          website: advertiser.website,
          advertisingBudget: advertiser.advertisingBudget.toFixed(2),
          password: hashSync(advertiser.password, 10),
          role: 'useradvertiser',
          referralCode: createReferralCode(),
        },
      });
      const pending = await tx.verificationToken.create({ data: signupRecord(account) });
      return { account, pending };
    });
    redirect('/verify-email?status=' + await sendVerification(account, pending));
  } catch (error) {
    if (isRedirectError(error)) throw error;
    return { success: false, message: formatError(error) };
  }
}
  // Get user by the ID

  export async function getUserById(userId: string){
    const user = await prisma.user.findUnique({
      where: {id: userId}
    });
    if (!user) throw new Error('User not found')
    return user;
  }

  // Update users address
  export async function updateUserAddress(data: ShippingAddress & { email?: string; phone?: string }){
    try{
      const session = await auth();
      const currentUser = session?.user?.id
        ? await prisma.user.findUnique({ where: { id: session.user.id } })
        : null;
      const parsedAddress = shippingAddressSchema.parse(data);
      if (currentUser && !parsedAddress.fullName) throw new Error('Name must be at least 1 character');
      const address = !currentUser && !parsedAddress.fullName
        ? { ...parsedAddress, fullName: 'Guest Customer' }
        : parsedAddress;
      if(!currentUser){
        const email = data.email?.trim().toLowerCase() || '';
        if (email && !z.string().email().safeParse(email).success) throw new Error('Enter a valid email address or leave it blank');
        const cookieStore = await cookies();
        cookieStore.set('guestCheckout', JSON.stringify({ address, email, phone: data.phone?.trim() || '' }), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 });
        return { success: true, message: 'Guest shipping address saved' };
      }
      await prisma.user.update({
        where: {id: currentUser.id},
        data:{address}
      })
      return{
        success:true,
        message: 'User updated Successfully'
      }
      
    }catch(error){

      return{
        success: false,
        message: formatError(error)
      }
    }
  }
  // Update user's payment method
  export async function updateUserPaymentMethod(data: z.infer<typeof paymentMethodSchema>){
    try{
      const session = await auth();
      const currentUser = session?.user?.id
        ? await prisma.user.findUnique({ where: { id: session.user.id } })
        : null;
      const paymentMethod = paymentMethodSchema.parse(data);
      if(!currentUser) {
        const cookieStore = await cookies();
        const guest = JSON.parse(cookieStore.get('guestCheckout')?.value || '{}');
        if (!guest.address) throw new Error('Enter a shipping address first');
        cookieStore.set('guestCheckout', JSON.stringify({ ...guest, paymentMethod: paymentMethod.type }), { httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 60 * 24 });
        return { success: true, message: 'Guest payment method saved' };
      }
      await prisma.user.update({
        where:{id: currentUser.id},
        data:{paymentMethod: paymentMethod.type}
      });
      return {
        success: true, message:'User updated successfully'
      }
    }catch(error){
      return{
        success: false,
        message: formatError(error)
      }
    }
  }

// Update the user profile
export async function updateProfile(data: z.infer<typeof updateProfileSchema>){
  try{
    const session = await auth();
    const userId = session?.user?.id;
    if(!userId) throw new Error('You must be signed in to update your profile');

    const user = updateProfileSchema.parse(data);

    await prisma.user.update({
      where: {
        id: userId,
      },
      data: {
        name: user.name,
        email: user.email.trim().toLowerCase(),
      },
    });

    return {
      success: true,
      message: "Profile updated successfully",
    };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

export async function changePassword(data: z.infer<typeof changePasswordSchema>) {
  try {
    const session = await auth();
    const userId = session?.user?.id;
    if (!userId) throw new Error('You must be signed in to change your password');

    const passwords = changePasswordSchema.parse(data);
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { password: true },
    });

    if (!user?.password) {
      throw new Error('Password changes are unavailable for this account');
    }
    if (!compareSync(passwords.currentPassword, user.password)) {
      throw new Error('Current password is incorrect');
    }

    await prisma.user.update({
      where: { id: userId },
      data: { password: hashSync(passwords.password, 10) },
    });

    return { success: true, message: 'Password changed successfully' };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}

// Get all the users
export async function getAllUsers({
  limit = PAGE_SIZE,
  page,
  query,
}: {
  limit?: number;
  page: number;
  query: string;
}) {
  const queryFilter: Prisma.UserWhereInput =
    query && query !== 'all'
      ? {
          name: {
            contains: query,
            mode: 'insensitive',
          } as Prisma.StringFilter,
        }
      : {};

  const data = await prisma.user.findMany({
    where: {
      ...queryFilter,
    },
    orderBy: { createdAt: 'desc' },
    take: limit,
    skip: (page - 1) * limit,
    include: {
      _count: { select: { feedback: true, contactFeedback: true, supportTickets: true, productViews: true } },
      productViews: { select: { viewCount: true } },
    },
  });

  const dataCount = await prisma.user.count({ where: queryFilter });

  return {
    data: data.map((user) => ({
      ...user,
      totalProductViews: user.productViews.reduce((total, view) => total + view.viewCount, 0),
    })),
    totalPages: Math.ceil(dataCount / limit),
  };
}

// Delete a user
export async function deleteUser(id: string) {
  try {
    await prisma.user.delete({ where: { id } });

    revalidatePath('/admin/users');

    return {
      success: true,
      message: 'User deleted successfully',
    };
  } catch (error) {
    return {
      success: false,
      message: formatError(error),
    };
  }
}

// Update a user
export async function updateUser(user: z.infer<typeof updateUserSchema>) {
  try {
    await prisma.user.update({
      where: { id: user.id },
      data: {
        name: user.name,
        role: user.role,
      },
    });

    revalidatePath('/admin/users');

    return {
      success: true,
      message: 'User updated successfully',
    };
  } catch (error) {
    return { success: false, message: formatError(error) };
  }
}
