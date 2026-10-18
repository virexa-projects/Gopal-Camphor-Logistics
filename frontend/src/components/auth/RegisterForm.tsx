import * as React from "react";
import { useFormik } from "formik";
import { Eye, EyeOff, UserPlus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { validateWithZod, clientRegisterSchema } from "@/lib/zod-formik";
import { useRegisterMutation } from "@/hooks/useAuth";
import { toast } from "sonner";
import { useNavigate } from "@tanstack/react-router";

interface RegisterFormProps {
  isFirstUser: boolean;
  onSuccess?: (() => void) | undefined;
}

export function RegisterForm({ isFirstUser, onSuccess }: RegisterFormProps) {
  const navigate = useNavigate();
  const registerMutation = useRegisterMutation();
  const [showPassword, setShowPassword] = React.useState(false);
  const [apiError, setApiError] = React.useState<string | null>(null);

  const formik = useFormik({
    initialValues: {
      phone: "",
      password: "",
      name: "",
    },
    validate: validateWithZod(clientRegisterSchema),
    onSubmit: async (values) => {
      setApiError(null);
      try {
        const result = await registerMutation.mutateAsync({
          phone: values.phone.trim(),
          password: values.password,
          name: values.name.trim() || undefined,
        });

        toast.success(result.message || "Registration completed successfully!");
        onSuccess?.();

        // If the user registered as admin, redirect directly to admin panel
        if (result.user?.role === "admin") {
          navigate({ to: "/admin" });
        } else {
          navigate({ to: "/" });
        }
      } catch (err: any) {
        const msg = err.message || "Registration failed. Please try again.";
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

      {/* Name Input (Optional) */}
      <div>
        <label htmlFor="reg-name" className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Full Name <span className="text-[11px] font-normal lowercase">(optional)</span>
        </label>
        <Input
          id="reg-name"
          name="name"
          type="text"
          placeholder="e.g. Balan"
          value={formik.values.name}
          onChange={formik.handleChange}
          onBlur={formik.handleBlur}
          className="mt-1.5 h-11"
        />
        {formik.touched.name && formik.errors.name && (
          <p className="mt-1 text-xs text-destructive">{formik.errors.name}</p>
        )}
      </div>

      {/* Phone Number Input */}
      <div>
        <label htmlFor="reg-phone" className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Phone Number <span className="text-destructive">*</span>
        </label>
        <div className="mt-1.5 flex h-11 items-center rounded-md border border-input bg-background focus-within:ring-2 focus-within:ring-ring">
          <span className="pl-3 pr-2 text-xs font-medium text-muted-foreground">+91</span>
          <input
            id="reg-phone"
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
        <label htmlFor="reg-password" className="block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
          Password <span className="text-destructive">*</span>
        </label>
        <div className="relative mt-1.5">
          <Input
            id="reg-password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="new-password"
            placeholder="Minimum 6 characters"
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
        disabled={registerMutation.isPending}
        className="mt-2 h-11 w-full gap-2 font-semibold"
      >
        <UserPlus className="size-4" />
        {registerMutation.isPending ? "Creating Account..." : "Register"}
      </Button>
    </form>
  );
}
