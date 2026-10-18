import * as React from "react";
import { useFormik } from "formik";
import { Eye, EyeOff, LogIn } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { validateWithZod, clientLoginSchema } from "@/lib/zod-formik";
import { useLoginMutation } from "@/hooks/useAuth";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";

interface LoginFormProps {
  onSuccess?: (() => void) | undefined;
  redirectPath?: string | undefined;
}

export function LoginForm({ onSuccess, redirectPath }: LoginFormProps) {
  const navigate = useNavigate();
  const loginMutation = useLoginMutation();
  const [showPassword, setShowPassword] = React.useState(false);
  const [apiError, setApiError] = React.useState<string | null>(null);

  const formik = useFormik({
    initialValues: {
      phone: "",
      password: "",
    },
    validate: validateWithZod(clientLoginSchema),
    onSubmit: async (values) => {
      setApiError(null);
      try {
        const result = await loginMutation.mutateAsync({
          phone: values.phone.trim(),
          password: values.password,
        });

        toast.success(result.message || "Logged in successfully!");
        onSuccess?.();

        // Priority redirect: if specific redirectPath provided, use it.
        // Otherwise, if admin role, take them straight to admin panel.
        if (redirectPath) {
          navigate({ to: redirectPath as any });
        } else if (result.user?.role === "admin") {
          navigate({ to: "/admin" });
        } else {
          navigate({ to: "/" });
        }
      } catch (err: any) {
        const msg = err.message || "Invalid phone number or password.";
        setApiError(msg);
        toast.error(msg);
      }
    },
  });

  return (
    <form onSubmit={formik.handleSubmit} noValidate className="space-y-4">
      {apiError && (
        <div role="alert" className="rounded-md border border-destructive/20 bg-destructive/10 p-3 text-xs font-medium text-destructive">
          {apiError}
        </div>
      )}

      {/* Phone Number Input */}
      <div>
        <label htmlFor="login-phone" className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Phone Number <span className="text-destructive">*</span>
        </label>
        <div className="mt-1.5 flex h-11 items-center rounded-md border border-input bg-background focus-within:ring-2 focus-within:ring-ring">
          <span className="pl-3 pr-2 text-xs font-medium text-muted-foreground">+91</span>
          <input
            id="login-phone"
            name="phone"
            type="tel"
            inputMode="numeric"
            autoComplete="tel"
            placeholder="98765 43210"
            value={formik.values.phone}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            className="h-full min-w-0 flex-1 bg-transparent pr-3 text-sm outline-none"
          />
        </div>
        {formik.touched.phone && formik.errors.phone && (
          <p className="mt-1 text-xs text-destructive">{formik.errors.phone}</p>
        )}
      </div>

      {/* Password Input */}
      <div>
        <label htmlFor="login-password" className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Password <span className="text-destructive">*</span>
        </label>
        <div className="relative mt-1.5">
          <Input
            id="login-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            value={formik.values.password}
            onChange={formik.handleChange}
            onBlur={formik.handleBlur}
            className="h-11 pr-10"
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 grid w-10 place-items-center text-muted-foreground hover:text-foreground"
          >
            {showPassword ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
          </button>
        </div>
        {formik.touched.password && formik.errors.password && (
          <p className="mt-1 text-xs text-destructive">{formik.errors.password}</p>
        )}
      </div>

      {/* Submit Button */}
      <Button
        type="submit"
        disabled={loginMutation.isPending}
        className="mt-2 h-11 w-full gap-2 font-semibold"
      >
        <LogIn className="size-4" />
        {loginMutation.isPending ? "Signing in..." : "Sign in"}
      </Button>
    </form>
  );
}
