export default function Brand({
  showTagline = false,
  compact = false,
  inline = false,
}) {
  const Tag = inline ? "span" : "div";

  const classNames = [
    "brand",
    compact ? "brand--compact" : "",
    inline ? "brand--inline" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <Tag className={classNames}>
      <span className="brand__wordmark">
        <span className="brand__pay">Pay</span>
        <span className="brand__tm">tm</span>
        <span className="brand__product"> Pramaan</span>
      </span>
      {showTagline && !inline && (
        <small className="brand__tagline">Financial intelligence</small>
      )}
    </Tag>
  );
}
