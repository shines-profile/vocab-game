# Star TOEIC — Sci-Fi Space Adventure

Ứng dụng web game học từ vựng TOEIC tương tác (mobile-first dọc, hiển thị khung điện thoại căn giữa trên desktop) theo chủ đề **Vũ trụ & Robot Phi hành gia**.

## Cách mở nhanh
- Mở trực tiếp file [`index.html`](index.html) bằng Chrome / Edge / Safari (không cần cài Node.js, không cần server nhờ dữ liệu đã biên dịch sẵn vào `src/data/toeic_vocab.js`).

## Cấu trúc thư mục
```text
Web/
├── index.html                          # Trang chính của game
├── chamtoeic_tu_vung (1).csv           # Bộ dữ liệu Gói 1
├── chamtoeic_tu_vung (2).csv           # Bộ dữ liệu Gói 2
├── chamtoeic_tu_vung (3).csv           # Bộ dữ liệu Gói 3
├── scripts/
│   ├── build-data.ps1                  # Chuẩn hóa 3 file CSV -> JSON & JS bundle
│   └── extract-assets.ps1              # Tách sprite nền trong suốt từ sprite sheet
├── public/
│   └── assets/
│       ├── images/                     # Hình nền parallax, Robot, Drone, Hex, Props
│       ├── icons/                      # Bộ icon SVG neon chủ đề vũ trụ
│       └── audio/                      # Đặt file MP3 tùy chọn (có synth fallback)
└── src/
    ├── data/
    │   ├── toeic_vocab.json            # Dữ liệu chuẩn hóa dạng JSON
    │   └── toeic_vocab.js              # Bundle JS (chạy mượt qua file://)
    ├── styles/
    │   └── main.css                    # Hệ thống giao diện Sci-Fi neon & responsive
    └── js/
        ├── assets.js                   # Quản lý asset & SVG fallback tự động
        ├── storage.js                  # Lưu sao, điểm cao nhất, cài đặt vào localStorage
        ├── audio.js                    # Tải MP3 + Web Audio API synth + SpeechSynthesis
        ├── csv-parser.js               # Nạp & lọc file CSV trực tiếp ngay trên web
        ├── particles.js                # Hiệu ứng sao nhấp nháy & nổ hạt năng lượng
        ├── game-engine.js              # Tạo câu hỏi 1 đúng + 5 nhiễu, timer, sao
        └── app.js                      # Điều phối màn hình Home / Play / Pause / Summary
```

## Dữ liệu đã xử lý
- **Gói 1** (`chamtoeic_tu_vung (1).csv`): 12 bài, **199 từ hợp lệ** (lọc bỏ 56 dòng thiếu nghĩa/từ).
- **Gói 2** (`chamtoeic_tu_vung (2).csv`): 23 bài, **654 từ hợp lệ** (lọc bỏ 15 dòng thiếu nghĩa/từ).
- **Gói 3** (`chamtoeic_tu_vung (3).csv`): 23 bài, **673 từ hợp lệ** (lọc bỏ 22 dòng thiếu nghĩa/từ).
- **Tổng cộng:** 3 gói, 58 bài, **1,526 từ vựng** (đã tự động bỏ ký tự lỗi `r` ở cột `Loại từ` và lọc trùng trong cùng bài).

## Cách thay 3 file CSV mới
- **Cách 1 (trực tiếp trên web):** Nhấn nút `↑ CSV` ở màn hình chọn bài, chọn Gói 1/2/3 và tải lên file CSV mới.
- **Cách 2 (cập nhật vĩnh viễn):** Ghi đè 3 file `chamtoeic_tu_vung (1..3).csv` ở thư mục gốc rồi chạy:
  ```powershell
  powershell -ExecutionPolicy Bypass -File scripts/build-data.ps1
  ```

## Cách thay asset hình ảnh & âm thanh thật
- **Hình ảnh:** Ghi đè đúng tên file trong `public/assets/images/` (`bg_space_sky.png`, `bg_planets_far.png`, `bg_lunar_ground.png`, `robot_idle.png`, `robot_win.png`, `robot_sad.png`, `drone_star_hint.png`, `hex_button_normal.png`, `hex_button_correct.png`, `hex_button_wrong.png`, `badge_vietnamese_word.png`, `hud_star_counter.png`, `hud_shield_lives.png`, `hud_timer_capsule.png`). Nếu thiếu file nào, game tự fallback sang SVG/CSS đẹp.
- **Âm thanh:** Đặt các file MP3 (`bgm_space_adventure.mp3`, `sfx_laser_correct.mp3`, `sfx_error_buzz.mp3`, `sfx_pop_button.mp3`, `sfx_victory.mp3`, `sfx_gameover.mp3`) vào `public/assets/audio/`. Nếu chưa có, game tự phát âm thanh tổng hợp Sci-Fi bằng Web Audio API.

## Phím tắt trên máy tính
- `1` – `6`: Chọn nhanh 6 ô lục giác
- `H`: Kích hoạt Drone ngôi sao gợi ý (loại 2 đáp án sai)
- `P` hoặc `Esc`: Tạm dừng / Tiếp tục
