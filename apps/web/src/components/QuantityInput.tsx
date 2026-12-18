interface Props {
  value: number;
  max: number;
  onChange(value: number): void;
  disabled?: boolean;
  testId: string;
  label?: string;
}

/** Number input clamped to 1..max. */
export function QuantityInput({ value, max, onChange, disabled, testId, label = 'Quantity' }: Props) {
  return (
    <input
      type="number"
      className="qty-input"
      aria-label={label}
      min={1}
      max={Math.max(1, max)}
      value={value}
      disabled={disabled}
      onChange={(e) => {
        if (e.target.value === '') return; // let the user clear and retype
        const n = Math.floor(Number(e.target.value));
        if (Number.isFinite(n)) onChange(Math.min(Math.max(1, n), Math.max(1, max)));
      }}
      data-testid={testId}
    />
  );
}
