export function Badge({ value }: { value: string }) {
  return (
    <span
      className={
        "badge " +
        (value === "Running" ? "green" : value === "Stopped" ? "red" : "blue")
      }
    >
      <i />
      {value}
    </span>
  );
}
export function Field({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <label className="field">
      <span>{label}</span>
      {children}
    </label>
  );
}
