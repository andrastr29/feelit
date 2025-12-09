--

## Gambaran Besar: Kita Sedang Membangun Apa

Kita membangun **platform curhat anonim berbasis web** bernama **feelit / feelit**.

Bukan aplikasi kesehatan mental klinis.
Bukan AI psikolog.
Bukan terapi.

Ini **tempat orang “ngeluarin isi kepala”**, lalu **AI cuma dengerin dan membalas dengan empati ringan**.

---

## Tujuan Produk

Memberi ruang aman bagi pengguna untuk:

* menulis curhat (capek, marah, sedih, bingung, cemas, dll)
* didengar oleh AI yang:

  * netral
  * tidak menghakimi
  * tidak sok ngasih solusi
  * tidak mendiagnosis apa pun
* tetap **anonim**
* dengan **kontrol penuh atas data** (boleh/tidak dipakai buat training)

Target utamanya:

> *orang merasa “didengar”, bukan “diperbaiki”*

---

## Filosofi Inti Produk

Beberapa prinsip yang tidak boleh dilanggar oleh AI agent atau kode apa pun:

1. **Venting-first, bukan solution-first**
   AI tidak langsung memberi tips, list, atau langkah hidup.
   Default-nya: dengarkan, pantulkan perasaan.

2. **Non-clinical**
   Tidak mengklaim terapi, psikolog, konselor, atau diagnosis mental.

3. **Anonimitas absolut (V1)**
   Tidak ada:

   * login
   * akun
   * email
   * nama
   * histori personal di UI

4. **Consent eksplisit**
   User bebas memilih apakah curhatannya boleh dipakai untuk peningkatan AI.

---

## Alur Pengguna (User Flow)

Alur **sangat sederhana**:

1. User buka website.
2. Masuk halaman curhat.
3. Pilih mood (opsional).
4. Menulis curhat di textarea.
5. (Opsional) mencentang izin data untuk training.
6. Menekan tombol kirim.
7. AI membalas dengan respons empatik singkat.
8. Selesai. User bisa menutup atau curhat lagi.

Tidak ada percakapan panjang.
Setiap curhat = satu sesi.

---

## Perilaku AI yang Diinginkan

AI dalam platform ini **bukan problem solver**.

AI harus:

* memvalidasi perasaan
* mengulang atau memantulkan emosi user
* menjaga nada manusiawi dan tenang
* membalas **pendek** (1–3 paragraf)

AI **tidak boleh**:

* memberi diagnosis (depresi, anxiety disorder, dsb)
* mengaku profesional
* memberi nasihat medis
* memberi langkah teknis “harus ngapain”
* memakai bullet list atau ceramah panjang
* jadi motivator IG quotes

### Kasus khusus (self-harm / bahaya)

Kalau user menunjukkan tanda bahaya:

* AI tetap empatik
* menegaskan keselamatan itu penting
* mendorong mencari bantuan manusia nyata
* **tanpa detail tindakan**

---

## Data & Penyimpanan

Setiap curhat disimpan sebagai **Vent Session** anonim:

* isi teks curhat
* mood
* flag risiko (kalau ada)
* jawaban AI
* izin training (boolean)

Tidak ada identitas personal.

Data hanya digunakan untuk:

* menjalankan fitur
* analisis internal
* training **hanya jika user mengizinkan**

---

## Ruang Lingkup (Scope)

### Yang ADA di V1:

* 1 halaman curhat
* 1 endpoint backend
* AI listener
* penyimpanan curhat
* safety dasar

### Yang TIDAK ADA di V1:

* akun / login
* histori user
* dashboard
* monetisasi
* fine-tuning model besar
* fitur sosial

Ini disengaja.

---

## Posisi Produk Secara Eksternal

Kalau dijelaskan ke pihak luar (AI provider, reviewer, user):

> “feelit adalah platform curhat anonim berbasis AI yang berfokus pada emotional venting non-klinikal. AI hanya berperan sebagai pendengar empatik, bukan terapi atau diagnosis.”

Kalimat ini **harus konsisten di semua tempat**.

---

## Inti yang Harus Dipahami AI Agent Lo

Kalau AI agent lo hanya memahami satu hal, maka ini:

> **feelit bukan aplikasi untuk memperbaiki hidup orang, tapi untuk membuat orang merasa tidak sendirian saat sedang capek.**

Kalau kode atau prompt mulai keluar dari prinsip itu — **itu salah arah**.
