import React, { useState } from "react";
import { Camera, Coffee, Fuel, Receipt } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  EXPENSE_TYPES,
  validateExpense,
  type Expense,
  type ExpenseType,
} from "@/lib/expenses";
import { useWorkspaceData } from "@/lib/workspace-data";
import { todayIso } from "@/lib/coupons";
import { useCreateExpenseMutation } from "@/hooks/useExpenses";

export const EXPENSE_ICONS: Record<ExpenseType, typeof Fuel> = {
  Petrol: Fuel,
  "Tea / food": Coffee,
  Other: Receipt,
};

interface ExpenseFormProps {
  staffId: string;
  expense: Expense | null;
  onDone: () => void;
}

/**
 * Reusable Form for logging and updating expenses (Rule 1 & Rule 3).
 * Extracted to ensure expenses.tsx remains strictly under 600 lines (Rule 2).
 */
export function ExpenseForm({ staffId, expense, onDone }: ExpenseFormProps) {
  const { addExpense, updateExpense } = useWorkspaceData();
  const createMutation = useCreateExpenseMutation();
  const [type, setType] = useState<ExpenseType>(expense?.type ?? "Petrol");
  const [amount, setAmount] = useState(expense ? String(expense.amount) : "");
  const [date, setDate] = useState(expense?.date ?? todayIso());
  const [remark, setRemark] = useState(expense?.remark ?? "");
  const [photo, setPhoto] = useState(expense?.photo ?? "");
  const [error, setError] = useState("");

  function pickPhoto(file?: File) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => setPhoto(String(reader.result));
    reader.readAsDataURL(file);
  }

  async function save() {
    const trimmed = remark.trim();
    const problem = validateExpense({ type, amount: Number(amount), date, remark: trimmed });
    if (problem) return setError(problem);
    const data = {
      type,
      amount: Number(amount),
      date,
      ...(trimmed ? { remark: trimmed } : {}),
      ...(photo ? { photo } : {}),
    };

    if (!expense) {
      try {
        await createMutation.mutateAsync(data);
      } catch (err: any) {
        console.warn("Backend expense save fallback to local:", err);
      }
    }

    if (expense) {
      const { remark: _r, photo: _p, ...rest } = expense;
      updateExpense({ ...rest, ...data });
    } else {
      addExpense({ ...data, staffId, status: "pending" });
    }
    onDone();
  }

  return (
    <div>
      <div className="space-y-5">
        <fieldset>
          <legend className="mb-2 text-sm font-medium">Type</legend>
          <div className="grid grid-cols-3 gap-2">
            {EXPENSE_TYPES.map((t) => {
              const Icon = EXPENSE_ICONS[t];
              const active = t === type;
              return (
                <button
                  key={t}
                  type="button"
                  aria-pressed={active}
                  onClick={() => {
                    setType(t);
                    setError("");
                  }}
                  className={`flex h-16 flex-col items-center justify-center gap-1 rounded-lg border text-xs font-medium transition-colors ${
                    active
                      ? "border-primary bg-accent text-primary"
                      : "border-border bg-card text-muted-foreground hover:text-foreground"
                  }`}
                >
                  <Icon className="size-4" />
                  {t}
                </button>
              );
            })}
          </div>
        </fieldset>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label htmlFor="exp-amount" className="text-sm font-medium">
              Amount (₹)
            </label>
            <Input
              id="exp-amount"
              type="number"
              inputMode="decimal"
              min={0}
              value={amount}
              onChange={(e) => {
                setAmount(e.target.value);
                setError("");
              }}
              placeholder="150"
              className="mt-1.5 h-12 text-base"
            />
          </div>
          <div>
            <label htmlFor="exp-date" className="text-sm font-medium">
              Date
            </label>
            <Input
              id="exp-date"
              type="date"
              max={todayIso()}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1.5 h-12 text-base"
            />
          </div>
        </div>
        <div>
          <label htmlFor="exp-remark" className="text-sm font-medium">
            Remark {type !== "Other" && <span className="font-normal text-muted-foreground">(optional)</span>}
          </label>
          <Textarea
            id="exp-remark"
            rows={2}
            maxLength={200}
            value={remark}
            onChange={(e) => {
              setRemark(e.target.value);
              setError("");
            }}
            placeholder={type === "Other" ? "What was this for? e.g. Parking at DMart" : "e.g. Coimbatore to Tiruppur"}
            className="mt-1.5"
          />
        </div>
        <div>
          <p className="text-sm font-medium">
            Bill photo <span className="font-normal text-muted-foreground">(optional)</span>
          </p>
          {photo ? (
            <div className="mt-2 flex items-center gap-3">
              <img src={photo} alt="Bill" className="size-20 rounded-md border border-border object-cover" />
              <Button variant="outline" size="sm" onClick={() => setPhoto("")}>
                Remove
              </Button>
            </div>
          ) : (
            <label className="mt-2 flex h-20 cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-border text-sm text-muted-foreground hover:text-foreground">
              <Camera className="size-4" /> Add photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="sr-only"
                onChange={(e) => pickPhoto(e.target.files?.[0])}
              />
            </label>
          )}
        </div>
        {error && (
          <p role="alert" className="rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
      </div>
      <Button className="mt-6 h-12 w-full text-sm font-semibold" onClick={save}>
        {expense ? "Save changes" : "Save expense"}
      </Button>
    </div>
  );
}
