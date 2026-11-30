# Thời khóa biểu

Ứng dụng tra cứu TKB chạy hoàn toàn trên trình duyệt (React + Vite + Tailwind + SheetJS).

```
npm install
npm run dev      # http://localhost:5173
npm run build    # bản tĩnh trong dist/
npm run check    # tự kiểm tra phần giải mã TKB / trùng lịch
```

Dữ liệu: file `.xlsx` (sheet `LopHocPhan`, cột `MalopHP, TenLopHP, MaGV, TKB, TuanHoc, KyhieulopX`) và tùy chọn `.csv` giảng viên (`MaGV, GiangVien, GhiChu`).
Dữ liệu đã nạp và lịch cá nhân được lưu trong `localStorage` của trình duyệt.
