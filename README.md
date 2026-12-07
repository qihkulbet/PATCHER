# QIHZZ PATCHER

Website front-end untuk pemrosesan video di browser menggunakan FFmpeg.wasm.

## Menjalankan
1. Ekstrak ZIP.
2. Upload tiga file (`index.html`, `style.css`, `app.js`) ke hosting statis seperti Vercel.
3. Buka URL website melalui browser.

Untuk uji lokal, jalankan server statis (jangan membuka `index.html` langsung sebagai `file://`):
- Python: `python -m http.server 8000`
- Lalu buka `http://localhost:8000`

## Mode
- **Zero Re-encoding**: remux dengan `-c copy`. Stream video/audio tidak dikompres ulang; FPS dan resolusi sumber tetap.
- **FPS & Scale Processing**: encode ulang untuk target FPS dan dimensi skala. Ini bukan AI upscaling.

## Catatan penting
- FFmpeg.wasm diunduh dari CDN pada penggunaan pertama; koneksi internet diperlukan.
- File diproses di browser dan tidak diunggah ke server aplikasi.
- File besar dapat gagal pada ponsel karena batas RAM, CPU, browser, atau dukungan codec.
- Tidak semua codec/container dapat dipindahkan langsung ke MP4. Jika mode Zero Re-encoding gagal, coba file MP4 dengan codec yang kompatibel.
- Browser tidak dapat menciptakan frame gerakan baru yang benar-benar setara dengan interpolasi AI hanya dengan mengubah angka FPS.
- Untuk penggunaan produksi, pin dan host sendiri versi FFmpeg/core, uji codec target, serta tambahkan batas ukuran file dan penanganan error yang lebih lengkap.
