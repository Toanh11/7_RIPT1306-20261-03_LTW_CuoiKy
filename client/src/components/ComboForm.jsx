import { useState } from "react";

const toFieldErrors = (errors) => {
  if (!errors) return {};
  if (Array.isArray(errors)) {
    return errors.reduce((acc, item) => {
      const key = item.field ?? item.path ?? item.key;
      if (key && !acc[key]) acc[key] = item.message;
      return acc;
    }, {});
  }
  if (typeof errors === "object") {
    return Object.fromEntries(Object.entries(errors).map(([key, value]) => [key, Array.isArray(value) ? value[0] : String(value)]));
  }
  return {};
};

const isValidUrl = (value) => {
  if (value.startsWith("/")) return true;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};

const validate = ({ name, description, price, imageUrl }) => {
  const errors = {};
  if (!name.trim()) errors.name = "Vui lòng nhập tên combo";
  else if (name.trim().length > 100) errors.name = "Tên combo tối đa 100 ký tự";
  if (description.trim().length > 500) errors.description = "Mô tả tối đa 500 ký tự";
  if (price === "" || Number.isNaN(Number(price))) errors.price = "Vui lòng nhập giá (số)";
  else if (Number(price) < 0) errors.price = "Giá không được âm";
  if (imageUrl.trim() && !isValidUrl(imageUrl.trim())) errors.imageUrl = "Link ảnh phải bắt đầu bằng http(s):// hoặc /";
  return errors;
};

const FieldError = ({ id, message }) =>
  message ? (
    <p id={id} role="alert" style={{ color: "var(--danger)", margin: "4px 0 0", fontSize: 13 }}>
      {message}
    </p>
  ) : null;

const ComboForm = ({ combo = null, error = null, submitting = false, onSubmit, onCancel }) => {
  const isEdit = Boolean(combo);
  const [name, setName] = useState(combo?.name ?? "");
  const [description, setDescription] = useState(combo?.description ?? "");
  const [price, setPrice] = useState(combo ? String(combo.price) : "");
  const [imageUrl, setImageUrl] = useState(combo?.imageUrl ?? "");
  const [isActive, setIsActive] = useState(combo?.isActive ?? true);
  const [clientErrors, setClientErrors] = useState({});

  const serverErrors = toFieldErrors(error?.errors);
  const fieldErrors = { ...serverErrors, ...clientErrors };
  const generalError = error && Object.keys(serverErrors).length === 0 ? error.message : "";

  const handleSubmit = (event) => {
    event.preventDefault();
    const errors = validate({ name, description, price, imageUrl });
    setClientErrors(errors);
    if (Object.keys(errors).length > 0) return;
    onSubmit({
      name: name.trim(),
      description: description.trim(),
      price: Number(price),
      imageUrl: imageUrl.trim(),
      isActive,
    });
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      {generalError && (
        <p role="alert" className="alert">
          {generalError}
        </p>
      )}

      <div>
        <label htmlFor="combo-name" className="lbl">Tên combo</label>
        <input id="combo-name" className="field" value={name} onChange={(e) => setName(e.target.value)} aria-invalid={Boolean(fieldErrors.name)} />
        <FieldError message={fieldErrors.name} />
      </div>

      <div>
        <label htmlFor="combo-desc" className="lbl">Mô tả</label>
        <textarea id="combo-desc" className="field" rows={3} value={description} onChange={(e) => setDescription(e.target.value)} aria-invalid={Boolean(fieldErrors.description)} />
        <FieldError message={fieldErrors.description} />
      </div>

      <div>
        <label htmlFor="combo-price" className="lbl">Giá (₫)</label>
        <input id="combo-price" className="field" type="number" min="0" step="1000" value={price} onChange={(e) => setPrice(e.target.value)} aria-invalid={Boolean(fieldErrors.price)} />
        <FieldError message={fieldErrors.price} />
      </div>

      <div>
        <label htmlFor="combo-image" className="lbl">Link ảnh (tùy chọn)</label>
        <input id="combo-image" className="field" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://..." aria-invalid={Boolean(fieldErrors.imageUrl)} />
        <FieldError message={fieldErrors.imageUrl} />
      </div>

      <div style={{ margin: "12px 0" }}>
        <label htmlFor="combo-active" style={{ display: "inline-flex", alignItems: "center", gap: 8 }}>
          <input id="combo-active" type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
          Đang bán (hiện ở trang chọn ghế)
        </label>
      </div>

      <div className="actions" style={{ justifyContent: "flex-end" }}>
        <button type="button" onClick={onCancel} className="btn g" disabled={submitting}>Đóng</button>
        <button type="submit" className="btn" disabled={submitting}>
          {submitting ? "Đang lưu..." : isEdit ? "Lưu thay đổi" : "Thêm combo"}
        </button>
      </div>
    </form>
  );
};

export default ComboForm;