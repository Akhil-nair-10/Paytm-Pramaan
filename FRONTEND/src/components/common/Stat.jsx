import { inr } from "../../utils/formatters";

export default function Stat({
  label,
  value,
  plain = false,
  icon: Icon = null,
  accent = "default",
}) {
  const formattedValue = plain ? value : inr(value);

  return (
    <article className={`stat stat--${accent}`}>
      <div className="stat__header">
        <span className="stat__label">{label}</span>
        {Icon && (
          <span className="stat__icon" aria-hidden="true">
            <Icon size={16} />
          </span>
        )}
      </div>
      <strong className="stat__value">{formattedValue}</strong>
    </article>
  );
}
