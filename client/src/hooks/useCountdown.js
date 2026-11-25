import { useEffect, useRef, useState } from "react";

// Tính theo mốc deadline thay vì trừ dần, tab bị throttle vẫn không lệch giờ
export default function useCountdown(seconds, onExpire) {
    const deadline = useRef(Date.now() + seconds * 1000);
    const cb = useRef(onExpire);
    cb.current = onExpire;
    const [left, setLeft] = useState(seconds);

    useEffect(() => {
        const id = setInterval(() => {
        const s = Math.max(0, Math.ceil((deadline.current - Date.now()) / 1000));
        setLeft(s);
        if (s === 0) {
            clearInterval(id);
            cb.current();
        }
        }, 1000);
        return () => clearInterval(id);
    }, []);

    return left;
}