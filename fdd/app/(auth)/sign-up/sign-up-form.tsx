'use client'
import { signUpDefaultValues } from "@/lib/constants";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import TermsAgreement from "@/components/terms-agreement";
import { Button } from "@/components/ui/button";
import Link from "next/link";
import { signUpUser } from "@/lib/actions/user.actions";
import { useActionState, useState } from "react";
import { useFormStatus } from "react-dom";
import { useSearchParams } from "next/navigation"; 

 function SignUpButton (){
        const { pending } = useFormStatus();

        return (
            <Button aria-label="pending" type='submit' disabled={pending} 
            className='w-full '
            nativeButton={true}
            variant='default'>
                {pending ? 'Submitting...' : 'Sign Up'}
            </Button>
        )
    }
const SignUpForm = () => {
    const searchParams = useSearchParams();
    const callbackUrl = searchParams.get('callbackUrl') || '/';
    const referralCode = searchParams.get('ref') || '';
    const [formValues, setFormValues] = useState(signUpDefaultValues);
    const [data,action] = useActionState(signUpUser,{
        success: false,
        message: ''
    })
    
    

    return (
        <form action={action}>
            <input type="hidden" name="callbackUrl" value={callbackUrl} />
            <input type="hidden" name="referralCode" value={referralCode} />
            {referralCode && (
                <div className="mb-5 bg-muted px-4 py-3 text-sm">
                    Referral code <strong>{referralCode.toUpperCase()}</strong> applied. You will receive $5 automatic credit and 5 discount points.
                </div>
            )}
        
        <div className="space-y-6">
            <Label htmlFor='name'>Name</Label>
            <Input id='name' 
            name='name' 
            type='text' 
            required 
            autoComplete='name' 
            value={formValues.name}
            onChange={(event) => setFormValues({ ...formValues, name: event.target.value })}
            />
        </div>
        <div className="space-y-6">
            <Label htmlFor='email'>Email</Label>
            <Input id='email' 
            name='email' 
            type='email' 
            required 
            autoComplete='email' 
            value={formValues.email}
            onChange={(event) => setFormValues({ ...formValues, email: event.target.value })}
            />
        </div>
        <div className="space-y-6">
            <Label htmlFor='password'>Password</Label>
            <Input id='password' 
            name='password' 
            type='password' 
            required 
            autoComplete='password' 
            value={formValues.password}
            onChange={(event) => setFormValues({ ...formValues, password: event.target.value })}
            />
        </div>
        <div className="space-y-6">
            <Label htmlFor='confirmPassword'>Confirm Password</Label>
            <Input id='confirmPassword' 
            name='confirmPassword' 
            type='password' 
            required 
            autoComplete='confirmPassword' 
            value={formValues.confirmPassword}
            onChange={(event) => setFormValues({ ...formValues, confirmPassword: event.target.value })}
            />
        </div>
        <div>
            <p className="text-sm text-muted-foreground">Verify your email before signing in. Unverified accounts are deleted after 30 days.</p>
            <TermsAgreement />
            <SignUpButton />
        </div>
        {!data.success && data.message && (
            <div role="alert" aria-live="polite" className="mt-3 text-center text-sm text-destructive">
                {data.message}
            </div>
        )}
        <div className="text-sm text-center text-muted-foreground">
            Already have an account?{' '}
            <Link href='/sign-in'
                target='_self'
                className='link'
            >Login</Link>
        </div>

    </form>
    );
}
 
export default SignUpForm;
