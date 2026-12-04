"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { useForm } from "react-hook-form";

import { AuthCard } from "@/components/auth-card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Field } from "@/components/ui/label";
import { DEMO_CREDENTIALS, useAuth } from "@/hooks/useAuth";
import { ApiError } from "@/lib/api";
import { handleFormError } from "@/lib/forms";
import { loginSchema, type LoginValues } from "@/lib/schemas";

/** Only allow redirects to our own pages. */
function safeNext(next: string | null) {
  return next && next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";
}

export function LoginForm() {
  const { login, status } = useAuth();
  const router = useRouter();
  const next = safeNext(useSearchParams().get("next"));
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({ resolver: zodResolver(loginSchema), defaultValues: { email: "", password: "" } });

  useEffect(() => {
    if (status === "authenticated") router.replace(next);
  }, [status, router, next]);

  async function onSubmit(values: LoginValues) {
    try {
      await login(values.email, values.password);
      router.replace(next);
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setError("password", { message: "Incorrect email or password." });
      } else {
        handleFormError(error, setError, ["email", "password"]);
      }
    }
  }

  return (
    <AuthCard
      title="Welcome back"
      description="Log in to see your dashboard."
      footer={
        <>
          New here?{" "}
          <Link href="/register" className="font-medium text-primary hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4" noValidate>
        <Field label="Email" htmlFor="email" error={errors.email?.message}>
          <Input id="email" type="email" autoComplete="email" aria-invalid={!!errors.email} {...register("email")} />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password?.message}>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            aria-invalid={!!errors.password}
            {...register("password")}
          />
        </Field>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? "Logging in…" : "Log in"}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => {
            setValue("email", DEMO_CREDENTIALS.email);
            setValue("password", DEMO_CREDENTIALS.password);
          }}
        >
          Fill in the demo account
        </Button>
      </form>
    </AuthCard>
  );
}
