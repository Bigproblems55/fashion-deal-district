import { isSessionRevoked } from '@/lib/session-revocation';
import { sessionLifetime } from '@/lib/password-reset';
import NextAuth from 'next-auth';
import {PrismaAdapter} from '@auth/prisma-adapter';
import {prisma} from '@/db/prisma';
import CredentialsProvider from 'next-auth/providers/credentials';
import { compareSync } from 'bcrypt-ts-edge';
import type { NextAuthConfig } from 'next-auth';
import { cookies } from 'next/headers';
export const config = {
    pages:{
        signIn: '/sign-in',
        error: '/sign-in'
    },
    session:{
        strategy: 'jwt',
        maxAge: sessionLifetime / 1000, // 30 days
    },
    adapter: PrismaAdapter(prisma),
    providers: [
        CredentialsProvider({
            credentials: {
                email: {type: 'email'},
                password: {type: 'password'},
                terms: {type: 'checkbox'}
            },
            async authorize(credentials){
                if (credentials?.terms !== 'accepted') return null;
                const authenticatedAt = Date.now();

                // Find user in database
                const user = await prisma.user.findFirst({
                    where:{
                        email: credentials.email as string
                    },
                    select: {
                        id: true,
                        name: true,
                        email: true,
                        password: true,
                        role: true,
                        bannedAt: true,
                        emailVerified: true,
                    }
                });
                // Checkif user exists and if the password matches
                if (user && !user.bannedAt && user.password){
                    const isMatch = compareSync(credentials.password as string, user.password);

                    // If password is correct, return user
                    if(isMatch ){
                        if (!user.emailVerified) {
                            const pending = await prisma.verificationToken.findFirst({
                                where: { identifier: 'signup:' + user.id },
                            });
                            if (pending || !await prisma.user.findUnique({
                                where: { id: user.id }, select: { id: true },
                            })) return null;
                        }
                        return {
                            authenticatedAt,
                            id: user.id,
                            name: user.name,
                            email: user.email,
                            role: user.role
                        }
                    }
                }
                // If user does not exist or password does not match return null
                return null;
            }
        })
    ],
    callbacks: {
        async session({session,user, trigger, token}){
            // set the user ID from the token
            if (token.sub){
                session.user.id = token.sub;
            }
            
             if (typeof token.role === "string") {
    session.user.role = token.role;
  }

  if (trigger === "update" && user?.name) {
    session.user.name = user.name;
  }

  return session;
        },
        async jwt({token,user,trigger}){
            if (user && 'authenticatedAt' in user) token.authenticatedAt = user.authenticatedAt;
            if (!user && token.sub && await isSessionRevoked(token.sub, token.authenticatedAt)) {
                return null;
            }
            // Assign user fields to token
            if(user){
                token.id = user.id;
                if ('role' in user && typeof user.role === 'string'){
                    token.role = user.role;
                }

                // If user has no name then use the email
                if(user.name === "NO_NAME"){
                    token.name = user.email!.split('@')[0];

                    /// Update db to reflex token name
                    await prisma.user.update({
                        where: {id: user.id},
                        data: {name: token.name}
                    })
                }
                if (trigger === 'signIn' || trigger === 'signUp'){
                    const cookiesObject = await cookies();
                    const sessionCartId = cookiesObject.get('sessionCartId')?.value;


                    if(sessionCartId){
                        const sessionCart = await prisma.cart.findFirst({
                            where:{sessionCartId}
                        });
                        if(sessionCart){
                            // Delete current user cart
                            await prisma.cart.deleteMany({
                                where:{userId: user.id},
                            });
                            // Assign new cart
                            await prisma.cart.update({
                                where:{id: sessionCart.id},
                                data: {userId:user.id}
                            })
                        }
                    }
                }
            }
            return token;
        }
    },

} satisfies NextAuthConfig;

export const { handlers, auth,signIn, signOut } = NextAuth(config);
