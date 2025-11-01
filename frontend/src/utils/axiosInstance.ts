import axios from "axios";

const api = axios.create({
    baseURL: "http://127.0.0.1:5000",
});

// Gắn token tự động
api.interceptors.request.use(
    (config) => {
        const token = localStorage.getItem("token");
        if (token) config.headers.Authorization = `Bearer ${token}`;
        return config;
    },
    (error) => Promise.reject(error)
);

// Xử lý token hết hạn hoặc invalid
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response && error.response.status === 401) {
            const msg = error.response.data.message || "";

            if (msg.includes("expired") || msg.includes("invalid")) {
                alert("Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại!");
                localStorage.removeItem("token");
                localStorage.removeItem("user");
                window.location.href = "/login";
            }
        }
        return Promise.reject(error);
    }
);

export default api;
