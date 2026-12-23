"use client";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Controller, useForm, type SubmitHandler } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { changePassword, updateProfile } from "@/lib/actions/user.actions";
import { changePasswordSchema, updateProfileSchema } from "@/lib/validators";

type ProfileFormValues = z.infer<typeof updateProfileSchema>;
type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

const ProfileForm = ({
  name,
  email,
  hasPassword,
}: ProfileFormValues & { hasPassword: boolean }) => {
  const router = useRouter();
  const [isProfilePending, startProfileTransition] = useTransition();
  const [isPasswordPending, startPasswordTransition] = useTransition();
  const [visiblePasswords, setVisiblePasswords] = useState<
    Partial<Record<keyof ChangePasswordValues, boolean>>
  >({});
  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(updateProfileSchema),
    defaultValues: { name, email },
  });
  const passwordForm = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", password: "", confirmPassword: "" },
  });

  const onSubmit: SubmitHandler<ProfileFormValues> = (values) => {
    startProfileTransition(async () => {
      const result = await updateProfile(values);
      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      router.refresh();
    });
  };

  const onPasswordSubmit: SubmitHandler<ChangePasswordValues> = (values) => {
    startPasswordTransition(async () => {
      const result = await changePassword(values);
      if (!result.success) {
        toast.error(result.message);
        return;
      }

      toast.success(result.message);
      passwordForm.reset();
    });
  };

  return (
    <div className="space-y-8">
      <form
        className="flex flex-col gap-5"
        onSubmit={form.handleSubmit(onSubmit)}
      >
        <FieldGroup>
          <Controller
            control={form.control}
            name="name"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Name</FieldLabel>
                <Input
                  {...field}
                  id={field.name}
                  autoComplete="name"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
          <Controller
            control={form.control}
            name="email"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor={field.name}>Email</FieldLabel>
                <Input
                  {...field}
                  id={field.name}
                  type="email"
                  autoComplete="email"
                  aria-invalid={fieldState.invalid}
                />
                {fieldState.invalid && (
                  <FieldError errors={[fieldState.error]} />
                )}
              </Field>
            )}
          />
        </FieldGroup>
        <Button type="submit" disabled={isProfilePending}>
          {isProfilePending ? "Saving..." : "Update profile"}
        </Button>
      </form>

      <section className="space-y-4">
        <h2 className="text-lg font-semibold">Change password</h2>
        {hasPassword ? (
          <form
            className="flex flex-col gap-5"
            onSubmit={passwordForm.handleSubmit(onPasswordSubmit)}
          >
            <FieldGroup>
              {(
                [
                  ["currentPassword", "Current password", "current-password"],
                  ["password", "New password", "new-password"],
                  ["confirmPassword", "Confirm new password", "new-password"],
                ] as const
              ).map(([name, label, autoComplete]) => (
                <Controller
                  key={name}
                  control={passwordForm.control}
                  name={name}
                  render={({ field, fieldState }) => (
                    <Field data-invalid={fieldState.invalid}>
                      <FieldLabel htmlFor={field.name}>{label}</FieldLabel>
                      <div className="relative">
                        <Input
                          {...field}
                          id={field.name}
                          type={visiblePasswords[name] ? "text" : "password"}
                          autoComplete={autoComplete}
                          aria-invalid={fieldState.invalid}
                          className="pr-10"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon-sm"
                          className="absolute right-0 top-1/2 -translate-y-1/2"
                          aria-label={`${visiblePasswords[name] ? "Hide" : "Show"} ${label.toLowerCase()}`}
                          aria-pressed={Boolean(visiblePasswords[name])}
                          onClick={() =>
                            setVisiblePasswords((current) => ({
                              ...current,
                              [name]: !current[name],
                            }))
                          }
                        >
                          {visiblePasswords[name] ? <EyeOff /> : <Eye />}
                        </Button>
                      </div>
                      {fieldState.invalid && (
                        <FieldError errors={[fieldState.error]} />
                      )}
                    </Field>
                  )}
                />
              ))}
            </FieldGroup>
            <Button type="submit" disabled={isPasswordPending}>
              {isPasswordPending ? "Changing..." : "Change password"}
            </Button>
          </form>
        ) : (
          <p className="text-sm text-muted-foreground">
            This account does not have a password set, so there is no password to change.
          </p>
        )}
      </section>
    </div>
  );
};

export default ProfileForm;
