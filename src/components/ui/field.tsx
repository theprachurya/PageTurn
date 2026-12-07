"use client";

import { useId, type InputHTMLAttributes, type SelectHTMLAttributes } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type FieldInputType =
  | "date"
  | "datetime-local"
  | "email"
  | "month"
  | "number"
  | "password"
  | "search"
  | "tel"
  | "text"
  | "time"
  | "url"
  | "week";

export interface FieldProps
  extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: string;
  type?: FieldInputType;
  description?: string;
  error?: string;
  containerClassName?: string;
}

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "children"> {
  label: string;
  options: readonly SelectOption[];
  placeholder?: string;
  description?: string;
  error?: string;
  containerClassName?: string;
}

function describedByIds(
  existing: string | undefined,
  descriptionId: string | undefined,
  errorId: string | undefined
) {
  const ids = [existing, descriptionId, errorId].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
}

function FieldMessages({
  id,
  description,
  error,
}: {
  id: string;
  description?: string;
  error?: string;
}) {
  return (
    <>
      {description ? (
        <p id={`${id}-description`} className="text-[length:var(--step--1)] text-[var(--ink-3)]">
          {description}
        </p>
      ) : null}
      {error ? (
        <p
          id={`${id}-error`}
          className="text-[length:var(--step--1)] text-[var(--danger)]"
          aria-live="polite"
        >
          {error}
        </p>
      ) : null}
    </>
  );
}

export function Field({
  label,
  type = "text",
  description,
  error,
  containerClassName,
  className,
  id,
  required,
  disabled,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...inputProps
}: FieldProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const describedBy = describedByIds(
    ariaDescribedBy,
    description ? `${fieldId}-description` : undefined,
    error ? `${fieldId}-error` : undefined
  );

  return (
    <div className={cn("grid min-w-0 gap-1.5", containerClassName)}>
      <label
        htmlFor={fieldId}
        className={cn(
          "text-[length:var(--step--1)] font-medium text-[var(--ink-1)]",
          disabled && "opacity-60"
        )}
      >
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      <input
        {...inputProps}
        id={fieldId}
        type={type}
        required={required}
        disabled={disabled}
        aria-invalid={error ? true : ariaInvalid}
        aria-describedby={describedBy}
        className={cn(
          "min-h-11 w-full min-w-0 rounded-[var(--r-1)] border border-[var(--hairline-strong)] bg-[var(--surface)] px-3 py-2 text-[length:var(--step-0)] text-[var(--ink-1)] placeholder:text-[var(--ink-3)]",
          "transition-[border-color,box-shadow] duration-[var(--dur-1)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] focus-visible:border-[var(--accent)]",
          "forced-colors:border-[FieldText] forced-colors:focus-visible:outline-[Highlight]",
          "disabled:cursor-not-allowed disabled:opacity-60",
          error &&
            "border-[var(--danger)] focus-visible:border-[var(--danger)] forced-colors:border-[Mark]",
          className
        )}
      />
      <FieldMessages id={fieldId} description={description} error={error} />
    </div>
  );
}

export function Select({
  label,
  options,
  placeholder,
  description,
  error,
  containerClassName,
  className,
  id,
  required,
  disabled,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ...selectProps
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const describedBy = describedByIds(
    ariaDescribedBy,
    description ? `${selectId}-description` : undefined,
    error ? `${selectId}-error` : undefined
  );

  return (
    <div className={cn("grid min-w-0 gap-1.5", containerClassName)}>
      <label
        htmlFor={selectId}
        className={cn(
          "text-[length:var(--step--1)] font-medium text-[var(--ink-1)]",
          disabled && "opacity-60"
        )}
      >
        {label}
        {required ? <span aria-hidden="true"> *</span> : null}
      </label>
      <div className="relative min-w-0">
        <select
          {...selectProps}
          id={selectId}
          required={required}
          disabled={disabled}
          aria-invalid={error ? true : ariaInvalid}
          aria-describedby={describedBy}
          className={cn(
            "min-h-11 w-full min-w-0 appearance-none rounded-[var(--r-1)] border border-[var(--hairline-strong)] bg-[var(--surface)] py-2 pl-3 pr-10 text-[length:var(--step-0)] text-[var(--ink-1)]",
            "transition-[border-color,box-shadow] duration-[var(--dur-1)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none",
            "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent)] focus-visible:border-[var(--accent)]",
            "forced-colors:appearance-auto forced-colors:border-[FieldText] forced-colors:focus-visible:outline-[Highlight]",
            "disabled:cursor-not-allowed disabled:opacity-60",
            error &&
              "border-[var(--danger)] focus-visible:border-[var(--danger)] forced-colors:border-[Mark]",
            className
          )}
        >
          {placeholder ? (
            <option value="" disabled={required}>
              {placeholder}
            </option>
          ) : null}
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled}>
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          aria-hidden="true"
          className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[var(--ink-2)] forced-colors:hidden"
        />
      </div>
      <FieldMessages id={selectId} description={description} error={error} />
    </div>
  );
}
