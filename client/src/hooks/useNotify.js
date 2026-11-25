import { useMemo, useRef } from "react";
import { useToast } from "../components/Toast";

export default function useNotify() {
    const toast = useToast();
    const ref = useRef(toast);
    ref.current = toast;
    // Trả object ổn định để dùng an toàn trong deps của hook
    return useMemo(
        () => ({
            error: (m) => ref.current.showToast(m, "error"),   // ← chỉnh theo Toast.jsx
            success: (m) => ref.current.showToast(m, "success"), // ← chỉnh theo Toast.jsx
        }),
        []
    );
}