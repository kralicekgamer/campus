export default function Notice({ error = false, children, retry, className = "" }) {
  return (
    <p
      className={["notice", error && "notice--error", className].filter(Boolean).join(" ")}
      role={error ? "alert" : "status"}
    >
      {children}
      {retry && (
        <button type="button" className="notice-retry" onClick={retry}>
          Zkusit znovu
        </button>
      )}
    </p>
  );
}
