interface Props {
  checked: boolean;
  plan: string | null;
  onChange: (checked: boolean) => void;
}

export function AsPlannedField({ checked, plan, onChange }: Props) {
  return (
    <>
      <label className="check-field">
        <input type="checkbox" className="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        Log the planned time when you check it off
      </label>
      {checked && (
        <p className="hint">
          {plan
            ? `Checking it off logs ${plan} as time spent.`
            : 'Reserve a time or set an estimate for this to log anything.'}
        </p>
      )}
    </>
  );
}
