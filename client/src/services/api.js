import axios from "axios";

export const TOKEN_KEY = "token";
export const REFRESH_TOKEN_KEY = "refreshToken";


export class ApiError extends Error {
  constructor({ status, message, errors = [], data = null }) {
    super(message);
    this.name = "ApiError";
    this.status = status; // 0 = không kết nối được server
    this.errors = errors; // lỗi validate theo từng trường
    this.data = data; // toàn bộ body lỗi 
  }
}

// Bỏ các tham số rỗng
export const cleanParams = (params = {}) =>
  Object.fromEntries(
    Object.entries(params).filter(([, v]) => v !== "" && v !== null && v !== undefined)
  );

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL ?? "http://localhost:3000/api",
  headers: { "Content-Type": "application/json" },
  timeout: 15000,
});

let unauthorizedHandler = null;
export const setUnauthorizedHandler = (fn) => {
  unauthorizedHandler = fn;
};

// tự gắn token vào header trước khi gửi
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY);
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// chuẩn hóa lỗi, và xử lý 401 sau nhận
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (axios.isCancel(error)) return Promise.reject(error);

    const { response, config } = error;
    const status = response?.status ?? 0;

    // Chỉ coi là "token hết hạn" khi request CÓ gửi token
    // Nếu không, đăng nhập sai mật khẩu (cũng 401) sẽ bị đá về trang đăng nhập một cách vô nghĩa
    if (status === 401 && config?.headers?.Authorization && unauthorizedHandler) {
      unauthorizedHandler();
    }

    return Promise.reject(
      new ApiError({
        status,
        message:
          response?.data?.errors?.[0]?.message ??
          response?.data?.message ??
          (response ? "Có lỗi xảy ra, vui lòng thử lại" : "Không kết nối được máy chủ"),
        errors: response?.data?.errors ?? [],
        data: response?.data ?? null,
      })
    );
  }
);

export default api;