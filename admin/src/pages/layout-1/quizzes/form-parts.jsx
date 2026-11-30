import { useId } from 'react';
import { AlertTriangle } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Alert, AlertContent, AlertDescription, AlertIcon, AlertTitle } from '@/components/ui/alert';
import { Label } from '@/components/ui/label';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

// Pieces the question form and the statement form share. Both keep their
// fields in a "draft" (lib/draft.js) rather than in react-hook-form: the
// option rows come and go and the figures are JSON, which a draft handles in
// one place for the form, the preview and the request.

/** A labelled control. `children` is a function that gets the props to wire the control up. */
export function Field({ label, hint, error, className, children }) {
  const id = useId();
  const hintId = `${id}-hint`;
  const errorId = `${id}-error`;
  const describedBy = [hint && hintId, error && errorId].filter(Boolean).join(' ') || undefined;
  return (
    <div className={cn('flex flex-col gap-2', className)}>
      <Label htmlFor={id}>{label}</Label>
      {children({ id, 'aria-describedby': describedBy, 'aria-invalid': error ? true : undefined })}
      {hint && (
        <p id={hintId} className="text-xs text-muted-foreground">
          {hint}
        </p>
      )}
      <FieldError id={errorId}>{error}</FieldError>
    </div>
  );
}

export function FieldError({ id, children }) {
  if (!children) return null;
  return (
    <p id={id} role="alert" className="text-xs font-medium text-destructive">
      {children}
    </p>
  );
}

/** A row of buttons of which one is chosen (the level, live or hidden). */
export function Choice({ label, hint, value, options, onChange }) {
  return (
    <div className="flex flex-col gap-2">
      <Label>{label}</Label>
      <ToggleGroup
        type="single"
        variant="outline"
        value={String(value)}
        // Clicking the chosen one again must not leave nothing chosen.
        onValueChange={(next) => next && onChange(options.find((o) => String(o.value) === next).value)}
        aria-label={label}
        className="w-fit"
      >
        {options.map((option) => (
          <ToggleGroupItem key={option.value} value={String(option.value)} className="min-w-10 px-3">
            {option.label}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

export const VISIBILITY = [
  { value: 'active', label: 'Live' },
  { value: 'draft', label: 'Hidden' },
];

export function FormAlert({ title, children, variant = 'destructive' }) {
  return (
    <Alert variant={variant} appearance="light">
      <AlertIcon>
        <AlertTriangle />
      </AlertIcon>
      <AlertContent>
        <AlertTitle>{title}</AlertTitle>
        {children && <AlertDescription>{children}</AlertDescription>}
      </AlertContent>
    </Alert>
  );
}

/** Monospace, no spell check: for figures typed as JSON. */
export const CODE = {
  className: 'font-mono text-xs leading-relaxed whitespace-pre overflow-x-auto',
  spellCheck: false,
  autoCapitalize: 'off',
  autoCorrect: 'off',
};
