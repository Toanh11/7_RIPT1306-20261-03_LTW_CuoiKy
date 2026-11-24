import { SearchX } from "lucide-react";

const EmptyState = ({
  title = "Không có kết quả",
  message = "Hãy thử thay đổi từ khóa hoặc bộ lọc.",
  icon = <SearchX className="h-12 w-12 text-gray-400" aria-hidden="true" />,
  children,
}) => (
  <div className="empty">
    <span className="icon" aria-hidden="true">
      {icon}
    </span>
    <h3>{title}</h3>
    {message && <p>{message}</p>}
    {children && <div style={{ marginTop: 12 }}>{children}</div>}
  </div>
);

export default EmptyState;