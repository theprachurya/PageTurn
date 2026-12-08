"use client";

import {
  useId,
  type InputHTMLAttributes,
  type ReactNode,
  type Ref,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export type InputSurface = "surface" | "subtle";

interface SharedFieldProps {
  label?: string;
  hint?: string;
  error?: string;
  surface?: InputSurface;
  containerClassName?: string;
  labelClassName?: string;
}

export interface InputProps
  extends InputHTMLAttributes<HTMLInputElement>,
    SharedFieldProps {
  leadingIcon?: ReactNode;
  trailingElement?: ReactNode;
  ref?: Ref<HTMLInputElement>;
}

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement>,
    SharedFieldProps {
  ref?: Ref<HTMLTextAreaElement>;
}

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps
  extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "children">,
    SharedFieldProps {
  options: readonly SelectOption[];
  placeholder?: string;
  description?: string;
  ref?: Ref<HTMLSelectElement>;
}

function mergeDescribedBy(
  existing: string | undefined,
  hintId: string | undefined,
  errorId: string | undefined
): string | undefined {
  const ids = [existing, hintId, errorId].filter(Boolean);
  return ids.length > 0 ? ids.join(" ") : undefined;
}

function ControlSurfaceClasses(surface: InputSurface, hasError: boolean) {
  return cn(
    "w-full min-w-0 rounded-[var(--r-1)] border text-[length:max(1rem,var(--step-0))] text-[var(--text-primary,var(--ink-1))] placeholder:text-[var(--ink-3)]",
    surface === "subtle"
      ? "bg-[var(--bg-subtle,var(--surface-raised))]"
      : "bg-[var(--bg-surface,var(--surface))]",
    "border-[color-mix(in_oklab,var(--border-subtle,var(--hairline))_60%,var(--hairline-strong))] hover:border-[var(--hairline-strong)]",
    "transition-[border-color,background-color,box-shadow] duration-[var(--dur-1)] [transition-timing-function:var(--ease-paper)] motion-reduce:transition-none",
    "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary,var(--accent))] focus-visible:border-[var(--accent-primary,var(--accent))]",
    "forced-colors:border-[FieldText] forced-colors:focus-visible:outline-[Highlight]",
    "disabled:cursor-not-allowed disabled:opacity-60",
    hasError &&
      "border-[var(--danger)] hover:border-[var(--danger)] focus-visible:border-[var(--danger)] focus-visible:outline-[var(--danger)] forced-colors:border-[Mark]"
  );
}

function FieldLabel({
  htmlFor,
  label,
  required,
  disabled,
  className,
}: {
  htmlFor: string;
  label: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}) {
  return (
    <label
      htmlFor={htmlFor}
      className={cn(
        "text-[length:var(--step--1)] font-medium text-[var(--text-primary,var(--ink-1))]",
        disabled && "opacity-60",
        className
      )}
    >
      {label}
      {required ? (
        <span
          aria-hidden="true"
          className="text-[var(--accent-primary,var(--accent))]"
        >
          {" "}
          *
        </span>
      ) : null}
    </label>
  );
}

function FieldMessages({
  fieldId,
  hint,
  error,
}: {
  fieldId: string;
  hint?: string;
  error?: string;
}) {
  if (!hint && !error) return null;

  return (
    <div className="grid gap-1">
      {hint ? (
        <p
          id={`${fieldId}-hint`}
          className="text-[length:var(--step--1)] text-[var(--text-secondary,var(--ink-2))]"
        >
          {hint}
        </p>
      ) : null}
      {error ? (
        <p
          id={`${fieldId}-error`}
          aria-live="polite"
          className="text-[length:var(--step--1)] font-medium text-[var(--danger)]"
        >
          {error}
        </p>
      ) : null}
    </div>
  );
}

export function Input({
  label,
  hint,
  error,
  leadingIcon,
  trailingElement,
  surface = "surface",
  containerClassName,
  labelClassName,
  className,
  id,
  type = "text",
  required,
  disabled,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ref,
  ...inputProps
}: InputProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const describedBy = mergeDescribedBy(
    ariaDescribedBy,
    hint ? `${fieldId}-hint` : undefined,
    error ? `${fieldId}-error` : undefined
  );

  return (
    <div className={cn("grid min-w-0 gap-1.5", containerClassName)}>
      {label ? (
        <FieldLabel
          htmlFor={fieldId}
          label={label}
          required={required}
          disabled={disabled}
          className={labelClassName}
        />
      ) : null}
      <div className="relative flex min-w-0 items-center">
        {leadingIcon ? (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute left-3 inline-flex items-center justify-center text-[var(--text-secondary,var(--ink-2))] [&>svg]:size-4"
          >
            {leadingIcon}
          </span>
        ) : null}
        <input
          {...inputProps}
          ref={ref}
          id={fieldId}
          type={type}
          required={required}
          disabled={disabled}
          aria-invalid={error ? true : ariaInvalid}
          aria-describedby={describedBy}
          className={cn(
            "min-h-11 px-3.5 py-2 [@media(pointer:coarse)]:min-h-12",
            ControlSurfaceClasses(surface, Boolean(error)),
            leadingIcon && "pl-10",
            trailingElement && "pr-11",
            className
          )}
        />
        {trailingElement ? (
          <div className="absolute right-2 flex items-center justify-center">
            {trailingElement}
          </div>
        ) : null}
      </div>
      <FieldMessages fieldId={fieldId} hint={hint} error={error} />
    </div>
  );
}

export function Textarea({
  label,
  hint,
  error,
  surface = "surface",
  containerClassName,
  labelClassName,
  className,
  id,
  rows = 4,
  required,
  disabled,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ref,
  ...textareaProps
}: TextareaProps) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  const describedBy = mergeDescribedBy(
    ariaDescribedBy,
    hint ? `${fieldId}-hint` : undefined,
    error ? `${fieldId}-error` : undefined
  );

  return (
    <div className={cn("grid min-w-0 gap-1.5", containerClassName)}>
      {label ? (
        <FieldLabel
          htmlFor={fieldId}
          label={label}
          required={required}
          disabled={disabled}
          className={labelClassName}
        />
      ) : null}
      <textarea
        {...textareaProps}
        ref={ref}
        id={fieldId}
        rows={rows}
        required={required}
        disabled={disabled}
        aria-invalid={error ? true : ariaInvalid}
        aria-describedby={describedBy}
        className={cn(
          "min-h-[6.5rem] resize-y px-3.5 py-2.5 leading-relaxed",
          ControlSurfaceClasses(surface, Boolean(error)),
          className
        )}
      />
      <FieldMessages fieldId={fieldId} hint={hint} error={error} />
    </div>
  );
}

export function Select({
  label,
  options,
  placeholder,
  description,
  hint,
  error,
  surface = "surface",
  containerClassName,
  labelClassName,
  className,
  id,
  required,
  disabled,
  "aria-describedby": ariaDescribedBy,
  "aria-invalid": ariaInvalid,
  ref,
  ...selectProps
}: SelectProps) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const effectiveHint = hint ?? description;
  const describedBy = mergeDescribedBy(
    ariaDescribedBy,
    effectiveHint ? `${selectId}-hint` : undefined,
    error ? `${selectId}-error` : undefined
  );

  return (
    <div className={cn("grid min-w-0 gap-1.5", containerClassName)}>
      {label ? (
        <FieldLabel
          htmlFor={selectId}
          label={label}
          required={required}
          disabled={disabled}
          className={labelClassName}
        />
      ) : null}
      <div className="relative min-w-0">
        <select
          {...selectProps}
          ref={ref}
          id={selectId}
          required={required}
          disabled={disabled}
          aria-invalid={error ? true : ariaInvalid}
          aria-describedby={describedBy}
          className={cn(
            "min-h-11 appearance-none py-2 pl-3.5 pr-10 [@media(pointer:coarse)]:min-h-12",
            ControlSurfaceClasses(surface, Boolean(error)),
            "forced-colors:appearance-auto",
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
          className="pointer-events-none absolute right-3 top-1/2 size-4 -translate-y-1/2 text-[var(--text-secondary,var(--ink-2))] forced-colors:hidden"
        />
      </div>
      <FieldMessages fieldId={selectId} hint={effectiveHint} error={error} />
    </div>
  );
}
