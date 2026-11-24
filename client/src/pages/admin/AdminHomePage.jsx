import { Link } from "react-router-dom";

const AdminHomePage = () => (
  <section className="admin-dashboard">
    <span className="eyebrow">REDCINE CONTROL</span>
    <h1>Xin chào, quản trị viên</h1>
    <p>Chọn một mục dưới đây để quản lý nội dung rạp phim.</p>
    <div className="admin-shortcuts">
      <Link to="/admin/movies"><span>▣</span><strong>Quản lý phim</strong><small>Danh sách, thêm và chỉnh sửa phim</small></Link>
      <Link to="/admin/rooms"><span>▦</span><strong>Phòng chiếu</strong><small>Sơ đồ ghế và trạng thái phòng</small></Link>
      <Link to="/admin/vouchers"><span>%</span><strong>Mã giảm giá</strong><small>Quản lý chương trình ưu đãi</small></Link>
    </div>
  </section>
);

export default AdminHomePage;
