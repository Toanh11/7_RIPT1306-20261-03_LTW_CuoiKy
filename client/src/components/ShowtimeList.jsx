import { useMemo } from "react";
import { Link } from "react-router-dom";

const TZ = "Asia/Ho_Chi_Minh";
const dayKey = (value) => new Date(value).toLocaleDateString("en-CA", { timeZone: TZ }); // dạng YYYY-MM-DD
const dayLabel = (value) =>
  new Date(value).toLocaleDateString("vi-VN", { timeZone: TZ, weekday: "long", day: "2-digit", month: "2-digit" });
const timeLabel = (value) =>
  new Date(value).toLocaleTimeString("vi-VN", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false });
const money = (amount) => `${Number(amount).toLocaleString("vi-VN")}₫`;

const ShowtimeList = ({ showtimes = [] }) => {
  // useMemo: chỉ nhóm lại khi danh sách suất đổi, không nhóm lại mỗi lần component vẽ lại.
  const groups = useMemo(() => {
    const byDay = new Map();
    showtimes.forEach((showtime) => {
      const key = dayKey(showtime.startTime);
      if (!byDay.has(key)) byDay.set(key, { key, label: dayLabel(showtime.startTime), items: [] });
      byDay.get(key).items.push(showtime);
    });
    return [...byDay.values()]; // API đã sắp theo giờ tăng dần nên thứ tự ngày và giờ giữ nguyên
  }, [showtimes]);

  return (
    <div className="space-y-6">
      {groups.map((group) => (
        <section key={group.key} aria-labelledby={`day-${group.key}`}>
          <h3 id={`day-${group.key}`} className="mb-2 text-sm font-semibold capitalize text-gray-700 dark:text-gray-200">
            {group.label}
          </h3>
          <ul className="flex flex-wrap gap-3">
            {group.items.map((showtime) => (
              <li key={showtime._id}>
                <Link
                  to={`/showtimes/${showtime._id}/seats`}
                  aria-label={`Chọn suất ${timeLabel(showtime.startTime)} ${group.label}, ${showtime.roomId?.name ?? "phòng chiếu"}`}
                  className="block rounded-lg border border-gray-300 px-4 py-2 text-center transition hover:border-red-500 hover:bg-red-50 dark:border-gray-600 dark:hover:bg-gray-800"
                >
                  <span className="block text-base font-semibold text-gray-900 dark:text-gray-100">{timeLabel(showtime.startTime)}</span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400">{showtime.roomId?.name ?? "Phòng chiếu"}</span>
                  <span className="block text-xs text-gray-500 dark:text-gray-400">từ {money(showtime.priceNormal)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
};

export default ShowtimeList;