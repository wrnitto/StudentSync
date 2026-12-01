import { useEffect } from "react";

export default function PageTitle({ children, subtitle }) {
  useEffect(() => {
    document.title = `${children} · StudentSync`;
  }, [children]);
  return (
    <div className="page-title">
      <h1>{children}</h1>
      {subtitle && <p className="subtitle">{subtitle}</p>}
    </div>
  );
}
