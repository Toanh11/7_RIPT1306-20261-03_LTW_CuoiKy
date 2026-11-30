import { Link } from "react-router-dom";
import { Armchair, Film } from "lucide-react";

const AdminHomePage = () => (
  <section className="admin-dashboard">
    <span className="eyebrow">ANT CONTROL</span>
    <h1>Xin chào, quản trị viên</h1>
    <p>Chọn một mục dưới đây để quản lý nội dung rạp phim</p>
    <div className="admin-shortcuts">
      <Link to="/admin/movies"><span><Film size={22} strokeWidth={1.75} /></span><strong>Quản lý phim</strong><small>Danh sách, thêm và chỉnh sửa phim</small></Link>
      <Link to="/admin/rooms"><span><Armchair size={22} strokeWidth={1.75} /></span><strong>Phòng chiếu</strong><small>Sơ đồ ghế và trạng thái phòng</small></Link>
      <Link to="/admin/vouchers"><span>%</span><strong>Mã giảm giá</strong><small>Quản lý chương trình ưu đãi</small></Link>
    </div>
  </section>
);

export default AdminHomePage;
