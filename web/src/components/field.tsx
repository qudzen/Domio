import { forwardRef, useId } from 'react'
import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
  TextareaHTMLAttributes,
} from 'react'
import { Input as ShadcnInput } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea as ShadcnTextarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'

interface FieldWrapperProps {
  label?: string
  error?: string
  fieldId: string
  children: ReactNode
}

function FieldWrapper({
  label,
  error,
  fieldId,
  children,
}: FieldWrapperProps) {
  return (
    <div className="grid gap-1.5">
      {label ? <Label htmlFor={fieldId}>{label}</Label> : null}
      {children}
      {error ? <p className="text-xs text-destructive">{error}</p> : null}
    </div>
  )
}

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string
  error?: string
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, error, className, id, ...props },
  ref,
) {
  const generatedId = useId()
  const fieldId = id ?? generatedId
  return (
    <FieldWrapper label={label} error={error} fieldId={fieldId}>
      <ShadcnInput
        id={fieldId}
        ref={ref}
        aria-invalid={error ? true : undefined}
        className={cn(error && 'border-destructive', className)}
        {...props}
      />
    </FieldWrapper>
  )
})

export interface TextareaProps
  extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({ label, error, className, id, ...props }, ref) {
    const generatedId = useId()
    const fieldId = id ?? generatedId
    return (
      <FieldWrapper label={label} error={error} fieldId={fieldId}>
        <ShadcnTextarea
          id={fieldId}
          ref={ref}
          aria-invalid={error ? true : undefined}
          className={cn(error && 'border-destructive', className)}
          {...props}
        />
      </FieldWrapper>
    )
  },
)

export interface SelectProps
  extends SelectHTMLAttributes<HTMLSelectElement> {
  label?: string
  error?: string
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  function Select({ label, error, className, id, children, ...props }, ref) {
    const generatedId = useId()
    const fieldId = id ?? generatedId
    return (
      <FieldWrapper label={label} error={error} fieldId={fieldId}>
        <select
          id={fieldId}
          ref={ref}
          aria-invalid={error ? true : undefined}
          className={cn(
            'h-9 w-full appearance-none rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-destructive aria-invalid:ring-destructive/20',
            error && 'border-destructive',
            className,
          )}
          {...props}
        >
          {children}
        </select>
      </FieldWrapper>
    )
  },
)
