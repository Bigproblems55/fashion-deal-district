'use client'
import { signInDefaultValues } from "@/lib/constants";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TermsAgreement from "@/components/terms-agreement";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { signInWithCredentials } from "@/lib/actions/user.actions";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { useSearchParams } from "next/navigation";


 function SignInButton (){
        const { pending } = useFormStatus();

        return (
            <Button aria-label={`${pending ? 'Signing in...' : 'Sign In'} `} type='submit' disabled={pending}
            className='w-full '
            nativeButton={true}
            variant='default'>
                {pending ? 'Signing in...' : 'Sign In'}
            </Button>
        )
    }
const CredentialsSignInForm = () => {
    const searchParams = useSearchParams();
    const callbackUrl = searchParams.get('callbackUrl') || '/';
    const [data,action] = useActionState(signInWithCredentials,{
        success: false,
        message: ''
    })
    
    

    return (
        <form action={action} className="space-y-4">
        {searchParams.get('reset') === 'success' && (
            <p role="status" className="text-sm">Password updated. Sign in with your new password.</p>
        )}
            <input type="hidden" name="callbackUrl" value={callbackUrl} />
        <div className="space-y-2">
            <Label htmlFor='email'>Email</Label>
            <Input id='email' 
            name='email' 
            type='email' 
            required 
            autoComplete='email' 
            defaultValue={signInDefaultValues.email}
            />
        </div>
        <div className="space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
                <Label htmlFor='password'>Password</Label>
                <Link href="/forgot-password" className="text-sm underline underline-offset-2">Forgot my password?</Link>
            </div>
            <Input id='password' 
            name='password' 
            type='password' 
            required 
            autoComplete='password' 
            defaultValue={signInDefaultValues.password}
            />
        </div>
        <div>
            <TermsAgreement />
            <SignInButton />
        </div>
        {data && !data.success && (
            <div className="text-center text-destructive">
                {data.message}
            </div>
        )}
        <div className="text-sm text-center text-muted-foreground">
            Don&apos;t have an account?{' '}
            <Link href='/sign-up'
                target='_self'
                className='link'
            >Sign Up</Link>
        </div>

    </form>
    );
}
 
export default CredentialsSignInForm;