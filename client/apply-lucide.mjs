// Chạy trong thư mục client:  node apply-lucide.mjs
// Thay ký tự/emoji bằng icon lucide-react. Không tìm thấy chuỗi cũ thì chỉ cảnh báo, không dừng.
import fs from "node:fs";
import path from "node:path";

const ROOT = process.argv[2] ?? "src";
const I = (name, size = 16, extra = "") => `<${name} className="icon" size={${size}}${extra} />`;
const AL = I("ArrowLeft");
const AR = I("ArrowRight");

// [file, icons dùng, [[chuỗi cũ, chuỗi mới], ...]]
const plan = [
  ["components/booking/ComboStep.jsx", ["ArrowLeft", "Popcorn"], [
    ["← Đổi ghế", `${AL} Đổi ghế`],
    [`text-5xl">🍿</div>`, `text-neutral-400"><Popcorn size={40} strokeWidth={1.5} /></div>`],
  ]],
  ["components/booking/ConfirmStep.jsx", ["ArrowLeft", "Check"], [
    ["← Quay lại", `${AL} Quay lại`],
    ["✓ Đủ điều kiện áp dụng", `${I("Check", 14)} Đủ điều kiện áp dụng`],
  ]],
  ["components/booking/StepIndicator.jsx", ["Check"], [
    [`{done ? "✓" : n}`, `{done ? <Check size={14} strokeWidth={2.5} /> : n}`],
  ]],
  ["components/ComboForm.jsx", ["Popcorn"], [
    [`fontSize: 28 }}>🍿</div>`, `color: "var(--text-muted)" }}><Popcorn size={28} strokeWidth={1.5} /></div>`],
  ]],
  ["components/SeatMap.jsx", ["X", "Clock"], [
    [`{sold ? "✕" : held ? "◷" : seat.seat_number}`, `{sold ? <X size={14} strokeWidth={2} /> : held ? <Clock size={14} strokeWidth={2} /> : seat.seat_number}`],
  ]],
  ["components/StatCard.jsx", ["TrendingUp", "TrendingDown"], [
    [`{ up: "▲ ", down: "▼ ", flat: "" }[trend]`, `{ up: ${I("TrendingUp", 14)}, down: ${I("TrendingDown", 14)}, flat: null }[trend]`],
  ]],
  ["layouts/MainLayout.jsx", ["Sun", "Moon"], [
    [`{theme === "dark" ? "☀" : "☾"}`, `{theme === "dark" ? <Sun size={18} strokeWidth={1.75} /> : <Moon size={18} strokeWidth={1.75} />}`],
  ]],
  ["pages/admin/AdminHomePage.jsx", ["Film", "Armchair"], [
    ["<span>▣</span>", `<span><Film size={22} strokeWidth={1.75} /></span>`],
    ["<span>▦</span>", `<span><Armchair size={22} strokeWidth={1.75} /></span>`],
  ]],
  ["pages/admin/MovieFormPage.jsx", ["ArrowLeft"], [["← Danh sách phim", `${AL} Danh sách phim`]]],
  ["pages/admin/MovieListPage.jsx", ["ChevronLeft", "ChevronRight"], [
    [">← Trước</Button>", `>${I("ChevronLeft")} Trước</Button>`],
    [">Sau →</Button>", `>Sau ${I("ChevronRight")}</Button>`],
  ]],
  ["pages/admin/RoomFormPage.jsx", ["ArrowLeft"], [["← Danh sách phòng", `${AL} Danh sách phòng`]]],
  ["pages/admin/RoomListPage.jsx", ["Armchair"], [
    [`aria-hidden="true">▦</span>`, `aria-hidden="true"><Armchair size={24} strokeWidth={1.75} /></span>`],
  ]],
  ["pages/admin/VoucherFormPage.jsx", ["ArrowLeft"], [["← Danh sách mã", `${AL} Danh sách mã`]]],
  ["pages/BookingCheckoutPage.jsx", ["ArrowRight"], [
    [`"Tiếp tục Xác nhận & Voucher →"`, `<>Tiếp tục Xác nhận &amp; Voucher ${AR}</>`],
  ]],
  ["pages/BookingPage.jsx", ["ArrowRight"], [
    [`"Tiếp tục xác nhận →"`, `<>Tiếp tục xác nhận ${AR}</>`],
  ]],
  ["pages/ForgotPasswordPage.jsx", ["ArrowLeft"], [["← Quay lại bước trước", `${AL} Quay lại bước trước`]]],
  ["pages/HomePage.jsx", ["ArrowRight"], [["Đặt vé ngay →</a>", `Đặt vé ngay ${AR}</a>`]]],
  ["pages/MovieDetailPage.jsx", ["ArrowLeft", "ArrowRight", "Play"], [
    ["← Quay lại danh sách", `${AL} Quay lại danh sách`],
    [`"Chi tiết nội dung →"`, `<>Chi tiết nội dung ${AR}</>`],
    [`<span aria-hidden="true">▶</span> Xem trailer`, `<Play className="icon" size={16} fill="currentColor" aria-hidden="true" /> Xem trailer`],
  ]],
  ["pages/SeatSelectionPage.jsx", ["ArrowLeft", "ArrowRight"], [
    ["← Quay lại", `${AL} Quay lại`],
    [`"Tiếp tục chọn Bắp & Nước →"`, `<>Tiếp tục chọn Bắp &amp; Nước ${AR}</>`],
  ]],
  ["pages/VerifyEmailPage.jsx", ["Mail", "ArrowLeft"], [
    [`aria-hidden="true">✉</span>`, `aria-hidden="true"><Mail size={26} strokeWidth={1.75} /></span>`],
    ["← Quay lại đăng nhập", `${AL} Quay lại đăng nhập`],
  ]],
];

const addImport = (text, icons) => {
  const eol = text.includes("\r\n") ? "\r\n" : "\n";
  const existing = text.match(/import\s*\{([^}]*)\}\s*from\s*["']lucide-react["'];?/);
  if (existing) {
    const merged = [...new Set([...existing[1].split(",").map((s) => s.trim()).filter(Boolean), ...icons])].sort();
    return text.replace(existing[0], `import { ${merged.join(", ")} } from "lucide-react";`);
  }
  const lines = text.split(/\r?\n/);
  let last = -1;
  for (let i = 0; i < Math.min(lines.length, 60); i++) {
    if (/^import\b.*;\s*$/.test(lines[i]) || /^\}\s*from\s+["'].*["'];\s*$/.test(lines[i])) last = i;
  }
  lines.splice(last + 1, 0, `import { ${[...icons].sort().join(", ")} } from "lucide-react";`);
  return lines.join(eol);
};

let ok = 0, warn = 0;
for (const [rel, icons, edits] of plan) {
  const file = path.join(ROOT, rel);
  if (!fs.existsSync(file)) { console.log(`WARN  không thấy file ${rel}`); warn++; continue; }
  let text = fs.readFileSync(file, "utf8");
  let changed = 0;
  for (const [from, to] of edits) {
    if (!text.includes(from)) { console.log(`WARN  ${rel}: không thấy  ${from}`); warn++; continue; }
    text = text.split(from).join(to);
    changed++;
  }
  if (changed) {
    text = addImport(text, icons.filter((name) => text.includes(`<${name} `)));
    fs.writeFileSync(file, text, "utf8");
    console.log(`OK    ${rel} (${changed} chỗ)`);
    ok++;
  }
}

// CSS căn chỉnh icon (chỉ thêm một lần)
const cssFile = path.join(ROOT, "index.css");
const MARK = "/* ===== Icon lucide ===== */";
if (fs.existsSync(cssFile) && !fs.readFileSync(cssFile, "utf8").includes(MARK)) {
  fs.appendFileSync(cssFile, `
${MARK}
.icon { flex: none; vertical-align: -0.18em; }
.back-link, .link-button, .trailer-button { display: inline-flex; align-items: center; gap: 6px; }
.stat-delta .icon { margin-right: 4px; }
.theme-toggle svg, .step-indicator span svg, .admin-shortcuts a > span svg, .room-card__icon svg, .auth-card__symbol svg { display: block; }
`);
  console.log("OK    index.css (thêm CSS icon)");
}
console.log(`\nXong: ${ok} file đã sửa, ${warn} cảnh báo.`);
