"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { LaptopIcon, MoonIcon, SunIcon } from "lucide-react";
import { useTheme } from "next-themes";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { PageHeader } from "@/components/app-shell";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { useAuth } from "@/hooks/useAuth";
import { api } from "@/lib/api";
import { handleFormError } from "@/lib/forms";
import { passwordSchema, profileSchema, type PasswordValues, type ProfileValues } from "@/lib/schemas";
import type { AuthResponse, User } from "@/lib/types";
import { cn } from "@/lib/utils";

function ProfileCard() {
  const { user, setUser } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting, isDirty },
    reset,
  } = useForm<ProfileValues>({ resolver: zodResolver(profileSchema), values: { name: user?.name ?? "" } });

  async function onSubmit(values: ProfileValues) {
    try {
      const updated = await api<User>("/auth/me/", { method: "PATCH", body: values });
      setUser(updated);
      reset({ name: updated.name });
      toast.success("Profile saved");
    } catch (error) {
      handleFormError(error, setError, ["name"]);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-col gap-1">
        <CardTitle>Profile</CardTitle>
        <CardDescription>Signed in as {user?.email}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4" noValidate>
          <Field label="Name" htmlFor="profile-name" error={errors.name?.message}>
            <Input id="profile-name" aria-invalid={!!errors.name} {...register("name")} />
          </Field>
          <Button type="submit" className="justify-self-start" disabled={isSubmitting || !isDirty}>
            Save
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function PasswordCard() {
  const { acceptSession } = useAuth();
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues: { old_password: "", new_password: "", confirm: "" },
  });

  async function onSubmit({ old_password, new_password }: PasswordValues) {
    try {
      const auth = await api<AuthResponse>("/auth/change-password/", { method: "POST", body: { old_password, new_password } });
      acceptSession(auth);
      reset();
      toast.success("Password changed. Other devices have been signed out.");
    } catch (error) {
      handleFormError(error, setError, ["old_password", "new_password"]);
    }
  }

  return (
    <Card>
      <CardHeader className="flex-col gap-1">
        <CardTitle>Password</CardTitle>
        <CardDescription>Changing it signs you out on other devices.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4" noValidate>
          <Field label="Current password" htmlFor="old_password" error={errors.old_password?.message}>
            <Input id="old_password" type="password" autoComplete="current-password" {...register("old_password")} />
          </Field>
          <Field label="New password" htmlFor="new_password" error={errors.new_password?.message}>
            <Input id="new_password" type="password" autoComplete="new-password" {...register("new_password")} />
          </Field>
          <Field label="Confirm new password" htmlFor="confirm_password" error={errors.confirm?.message}>
            <Input id="confirm_password" type="password" autoComplete="new-password" {...register("confirm")} />
          </Field>
          <Button type="submit" className="justify-self-start" disabled={isSubmitting}>
            {isSubmitting ? "Changing…" : "Change password"}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}

function ThemeCard() {
  const { theme, setTheme } = useTheme();
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const options = [
    { value: "light", label: "Light", icon: SunIcon },
    { value: "dark", label: "Dark", icon: MoonIcon },
    { value: "system", label: "System", icon: LaptopIcon },
  ];
  return (
    <Card>
      <CardHeader className="flex-col gap-1">
        <CardTitle>Theme</CardTitle>
        <CardDescription>Light, dark, or follow your device.</CardDescription>
      </CardHeader>
      <CardContent>
        <div role="radiogroup" aria-label="Theme" className="grid grid-cols-3 gap-2">
          {options.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={mounted && theme === value}
              onClick={() => setTheme(value)}
              className={cn(
                "flex items-center justify-center gap-2 rounded-sm border border-foreground/20 px-3 py-2.5 text-sm hover:bg-accent",
                mounted && theme === value && "border-foreground bg-foreground text-background hover:bg-foreground",
              )}
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}

export default function SettingsPage() {
  return (
    <>
      <PageHeader eyebrow="Account" title="Settings" />
      <div className="grid max-w-xl gap-12">
        <ProfileCard />
        <PasswordCard />
        <ThemeCard />
      </div>
    </>
  );
}
