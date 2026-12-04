interface QuantityStepperProps {
  label: string;
  value: number;
  min: number;
  max?: number;
  onChange: (value: number) => void;
}

export function QuantityStepper({
  label, value, min, max = Number.MAX_SAFE_INTEGER, onChange,
}: QuantityStepperProps) {
  const decrease = value > min;
  const increase = value < max;
  return (
    <div className="c-quantity-stepper" role="group" aria-label={label}>
      <button type="button" aria-label={label + "を減らす"} aria-disabled={!decrease}
        onClick={() => { if (decrease) onChange(value - 1); }}>
        <span aria-hidden="true" className="c-quantity-stepper__minus" />
      </button>
      <output aria-label={label}>{value}</output>
      <button type="button" aria-label={label + "を増やす"} aria-disabled={!increase}
        onClick={() => { if (increase) onChange(value + 1); }}>
        <span aria-hidden="true" className="c-quantity-stepper__plus" />
      </button>
    </div>
  );
}
