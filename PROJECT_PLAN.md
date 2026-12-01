# Footicket — Loyihaning Keng Qamrovli Arxitektura va Rivojlanish Rejasi (Master Plan)

Ushbu hujjat **Footicket** platformasining toʻliq texnik arxitekturasi, biznes mantigʻi, xavfsizlik choralari va bosqichma-bosqich rivojlanish yoʻl xaritasini (Roadmap) oʻz ichiga oladi.

---

## 1. Loyiha haqida qisqacha

* **Loyiha nomi:** Footicket
* **Maqsadi:** Futbol klublari, stadionlar va muxlislar uchun qulay, yuqori yuklamalarga chidamli (high-load), xalqaro miqyosdagi chipta sotish, kassa faoliyatini boshqarish va kirish nazorati platformasi.
* **Qamrovi:** Oʻzbekistondan boshlanib, butun Markaziy Osiyo (Qozogʻiston, Qirgʻiziston, Tojikiston va h.k.) bozoriga moslashtirilgan.

---

## 2. Texnologik Stek (Technical Stack)

| Qatlam | Texnologiya | Sababi va Vazifasi |
| :--- | :--- | :--- |
| **Frontend & API** | **Next.js (React, App Router, TypeScript)** | SSR (SEO va tezlik), Server Actions, qulay DX va yagona full-stack muhit. |
| **Styling & UI** | **Tailwind CSS + Shadcn UI** | Chiroyli, moslashuvchan (responsive) va yuqori tezlikda yuklanuvchi dizayn. |
| **Maʼlumotlar Bazasi** | **Neon PostgreSQL (Serverless)** | Autoscaling, branching, yuqori quvvat va relyatsion barqarorlik. |
| **ORM** | **Prisma ORM** | 100% Type-safety, avtomatik migratsiyalar va qulay maʼlumotlar modeli. |
| **Xavfsizlik & Kirish** | **RBAC (Role-Based Access Control)** | Rollar boʻyicha qatʼiy ruxsatnomalar tizimi. |
| **Kesh & Qulflash** | **Redis / Upstash (Time-lock, Rate-limit)** | Chiptalarni 10 daqiqalik band qilish (Time-lock) va botlardan himoya. |
| **Qalqon & CDN** | **Cloudflare** | DDoS himoyasi, rasmlar/chiptalar uchun R2 Storage, Virtual Waiting Room. |
| **Infratuzilma** | **Load Balancer + Bir nechta VPS** | Yuqori yuklamali oʻyin kunlarida serverlarning yiqilmasligini taʼminlash. |

---

## 3. Foydalanuvchi Rollari va Vakolatlari (RBAC)

1. **SUPER_ADMIN (Platforma Rahbari):**
   * Yangi davlatlar, ligalar va klublarni roʻyxatdan oʻtkazish.
   * Butun platforma boʻyicha moliyaviy aylanma va komissiyalarni koʻrish.
   * Global sozlamalarni boshqarish.

2. **CLUB_ADMIN / STADIUM_ADMIN (Klub yoki Stadion Menejeri):**
   * Oʻz stadionining sektorlari, andazasi va oʻrindiqlarini sozlash.
   * Yangi oʻyinlar yaratish va har bir sektor uchun narxlarni belgilash.
   * Kassirlarni tayinlash, ularning sotuv hisobotlarini koʻrish.
   * Biletni qaytarish (refund) siyosatini boshqarish (yoqish/oʻchirish).

3. **CASHIER (Stadion Kassiri):**
   * Jismoniy kassada navbatdagi odamlarga tezkor bilet sotish.
   * Toʻlov turi: Naqd pul (Cash) yoki Terminal (Karta).
   * Kassa smenasini ochish va yopish (Z-hisobot olish).
   * Termal printer orqali chiptalarni chop etish.

4. **CONTROLLER (Stadion Nazoratchisi / Turniket):**
   * Stadion kirish eshigida turib, muxlislarning QR-kodli chiptalarini telefon orqali skanerlash.
   * Bitta chiptaning takroran ishlatilishiga yoʻl qoʻymaslik.

5. **FAN / USER (Muxlis - Onlayn Xaridor):**
   * Oʻyinlarni koʻrish, stadion xaritasidan joy tanlash (bitta oʻyinga koʻpi bilan 4–6 ta joy).
   * 10 daqiqalik vaqt ichida toʻlovni amalga oshirish.
   * Oʻz chiptasini PDF yoki QR-kod shaklida saqlash.

---

## 4. Stadion Xaritasi va Oʻrindiqlar Mantigʻi (Seat Map Architecture)

Stadionlar boʻyicha **2 bosqichli interaktiv yondashuv** qoʻllaniladi:

### 1-Bosqich: Stadion va Sektorlar (Umumiy koʻrinish)
* **Bosh sahifada narxlar koʻrsatilmaydi:** Faqat oʻyin nomi, jamoalar, sana, stadion va "Joy tanlash" tugmasi boʻladi. Har bir sektorning oʻz aniq narxi stadion ichiga kirgandagina koʻrsatiladi.
* **Tayyor Andazalar (Baza/Bepul tarif):**
  * *Toʻrtburchak stadion* (faqat futbol uchun zamonaviy arenalar — "Bunyodkor", "Jar");
  * *Oval stadion* (yugurish yoʻlagi bor klassik stadionlar — "Paxtakor", "Markaziy");
  * *Kichik zallar* (futzal, basketbol arenalari).
* **Maxsus dizayn (Premium Onboarding - pullik xizmat):**
  * Katta klublar uchun ularning stadioni aynan oʻzinikidek qilib maxsus SVG koʻrinishida chiziladi va tizimga ulanadi.

### 2-Bosqich: Sektor Ichidagi Oʻrindiqlar va VIP Tizimi
* **Sektorlar Konstruktori (Sector Builder & Manager):**
  - **Sektor statuslari (Sector Statuses):**
    - `ACTIVE` — Faol, sotuvga ochiq;
    - `UNDER_MAINTENANCE` — Taʼmirda (qurilish/taʼmirlash, sotuvga yopiq, xaritada maxsus belgi bilan koʻrinadi);
    - `CLOSED` — Yopiq (xavfsizlik vajidan bufer zona yoki ushbu oʻyinda foydalanilmaydi);
    - `RESERVED` — Bron qilingan (homiylar, delegatsiya yoki maxsus mehmonlar uchun);
    - `AWAY_FANS` — Faqat mehmon jamoa muxlislari uchun.
  - **Sektor qoʻshish/oʻchirish:** Admin shablondagi sektorlarni xohlagancha oʻchirishi yoki yangi sektorlar qoʻshishi mumkin (Sharq, Gʻarb, Shimol, Janub tribunasiga).
  - **Sektorni boʻlish (Split/Tiers):** Sektorni 1-qavat (pastki yarus) va 2-qavat (yuqori yarus) ga ajratish.
  - **Maxsus zonalar:** "Mehmon muxlislar sektori" (Away fans), bufer zonalari va maxsus ehtiyojli shaxslar (nogironlar aravachasi) joylari.
* **Sektor turlari (Zone Types):**
  1. `STANDARD` — Oddiy qatorlar va oʻrindiqlar (Admin kiritgan qator va joy soniga qarab avtomat generatsiya qilinadi).
  2. `VIP_SEATS` — Ochiq VIP tribuna (kengaytirilgan charm kreslolar, alohida stolcha).
  3. `VIP_SKYBOX` (Kabinalar/Lojalar) — Stadionning yuqori qismida joylashgan alohida xonalar/kabinalar:
     - Kabina joylashuvi (markaziy yuqori, gʻarb, sharq);
     - Kabina sigʻimi (8–12 kishilik);
     - Maydonga qaragan 1-2 qatorli qulay yumshoq oʻrindiqlar tartibi;
     - Sotuv modeli: Butun kabinani bitta paket qilib sotish YOKI alohida kreslolarni sotish.
  4. `FAN_ZONE` — Tik turadigan oʻrindiqsiz zonalar (umumiy sigʻim soni boʻyicha sotuv).

---

## 5. Chiptaning Hayot Sikli va Xavfsizlik Qoidalari

### Oʻrindiq Statuslari (Seat Statuses - 3 ta holat):
* ⚪ **`AVAILABLE` (Boʻsh):** Ochiq, sotib olish mumkin.
* 🟡 **`LOCKED` (10 daqiqaga band):** Kimdir tanlagan, toʻlov qilish jarayonida (taymer ketmoqda).
* 🔴 **`SOLD` (Band / Sotilgan):** Toʻlov oʻtgan yoki kassadan urilgan.

### Time-Lock Taymerini Uzaytirish Mantigʻi (+5 daqiqa):
1. **Dastlabki qulf vaqti:** 10 daqiqa.
2. **Uzaytirish soʻrovi:** Vaqt tugashiga **1.5 daqiqa (90 soniya)** qolganda ekranda modal oyna chiqadi:
   * ⏳ *"Toʻlovni yakunlash uchun yana +5 daqiqa qoʻshilsinmi?"* (30 soniyalik teskari taymer bilan).
   * Agar foydalanuvchi "HA" ni bossa — roppa-rosa **+5 daqiqa** qoʻshiladi (faqat 1 marta).
   * Agar 30 soniya ichida javob berilmasa yoki "YO'Q" bosilsa — vaqt uzaytirilmaydi.

### Toʻlov Jarayonidagi Kechikishlar va Fintex Xavfsizligi (Payment Protection):
1. **`PENDING_PAYMENT` (Muzlatish holati):**
   * Foydalanuvchi "Toʻlash" tugmasini bosishi bilan oʻrindiqlar toʻlov holatiga oʻtadi va qoʻshimcha **5 daqiqalik qatʼiy tranzaksiya xavfsizlik oynasi** beriladi.
2. **Tranzaksiya muddati (Timeout - 5 daqiqa):**
   * Agar toʻlov 5 daqiqa ichida bank tomonidan tasdiqlanmasa (SMS kiritilmasa yoki bekor qilinsa), buyurtma avtomatik bekor qilinadi va joylar umumiy sotuvga (`AVAILABLE`) qaytariladi.
3. **Avtomatik Pulni Qaytarish (Instant Auto-Refund):**
   * Agar bank tizimidagi fors-major kechikish sababli pul qulf muddati tugaganidan keyin yechilsa va bu oʻrindiq allaqachon boshqa xaridorga oʻtib ketgan boʻlsa:
   * Tizim zudlik bilan toʻlov tizimi orqali toʻlovni bekor qiladi va mablagʻni avtomatik ravishda mijozning kartasiga qaytaradi (Auto-Refund) hamda SMS xabarnoma yuboradi.

```
[ AVAILABLE (Bo'sh) ]
      │
      ▼ (Foydalanuvchi tanlaganda)
  [ LOCKED (10 daqiqa band) ]
      ├───▶ (1.5 daqiqa qolganda +5 daqiqa uzaytirish imkoni)
      ├───▶ (Vaqt tugasa va to'lov boshlanmasa) ─▶ [ AVAILABLE (Yana bo'shaydi) ]
      │
      ▼ ("To'lash" bosilganda: PENDING_PAYMENT)
      ├───▶ (To'lov 5 daqiqada o'tmasa) ────────▶ [ AVAILABLE (Bekor qilinadi) ]
      │
      ▼ (To'lov muvaffaqiyatli bo'lsa)
   [ SOLD (Band / Sotildi) ]
      └───▶ (Eshikda skaner qilinganda chipta holati: USED bo'ladi)
```

### Xavfsizlik va Anti-Spam / Anti-Troll Qoidalari:
1. **Xarid Limiti:** Bitta odam / telefon raqamga bitta oʻyinga maksimal **5 tagacha** chipta olish mumkin.
2. **Muvaffaqiyatsiz urinishlar nazorati (Anti-Hoarding):**
   * Agar foydalanuvchi ketma-ket **4 marta muvaffaqiyatsiz urinish** qilsa (joyni band qilib toʻlamay tashlab ketish yoki rad etilgan toʻlovlar);
   * Ushbu foydalanuvchi oʻsha kuni **soat 23:00 gacha** chipta sotib olishdan avtomatik bloklanadi.
3. **Double-Booking himoyasi:** Bitta joy bir vaqtda ikkita odamga sotilmasligi uchun PostgreSQL tranzaksiyalari va Redis/Time-lock mexanizmi.
4. **QR-kod firibgarligi himoyasi:** Har bir QR-kod ichida unikal shifrlangan token boʻladi. Birinchi skanerdan soʻng chipta statusi `USED` boʻlib, takroriy kirish bloklanadi.
5. **Xodimlar uchun Xarid Eslatmasi (Staff Purchase Modal):**
   * Tizimda roli bor xodimlar (Admin, Kassir, Nazoratchi) bilet sotib olayotganda, ularga eslatma chiqadi: *"Siz tizimda xodimsiz va oʻyinga bepul kirish imkoningiz boʻlishi mumkin. Agar oilangiz/doʻstlaringiz uchun olayotgan boʻlsangiz, davom eting"*. Bu ularni cheklamaydi, lekin xabardor qiladi.

---

## 6. Kassa Tizimi (Kassirlar Faoliyati)

* **Smena Boshqaruvi:** Kassir ish boshlashda smena ochadi, ish tugagach yopadi.
* **Tezkor Sotuv (Quick Pick):** Navbatni tezlashtirish uchun joylarni birma-bir bosmasdan, *"Sektor B dan 3 ta joy"* tugmasi orqali 1 soniyada eng yaxshi yonma-yon joylarni avtomat tanlash.
* **Toʻlovlar:** Naqd pul va Karta (Terminal) hisobi alohida yuritiladi.
* **Chop etish:** Termal chek printerlariga moslashtirilgan ixcham bilet va QR-kod formati.

---

## 7. Markaziy Osiyo Miqyosidagi Arxitektura (Multi-Country)

Platforma boshidanoq xalqaro kengayishga tayyor tuziladi:
* Har bir stadion, liga va oʻyin jadvalida `country: 'UZ' | 'KZ' | 'KG' ...` kodi boʻladi.
* **Maʼlumotlar bazasi shardingi:**
  * Oʻzbekiston oʻyinlari — Oʻzbekiston serveridagi bazada (mahalliy qonunchilik talabi boʻyicha).
  * Qozogʻiston oʻyinlari — Qozogʻiston bazasida.
* **Mahalliy toʻlov tizimlari:**
  * Oʻzbekiston: Click, Payme, Uzum.
  * Qozogʻiston: Kaspi, Halyk Bank.

---

## 8. Bosqichma-bosqich Rivojlanish Yoʻl Xaritasi (Roadmap)

### 📌 1-BOSQICH: Poydevor va Kassa MVP (Hozirgi maqsad)
- [ ] Next.js (TypeScript, Tailwind, Shadcn UI) loyihasini oʻrnatish.
- [ ] Prisma va Neon PostgreSQL ulanishini sozlash.
- [ ] Baza sxemasini yaratish (`User`, `Role`, `Stadium`, `Sector`, `Seat`, `Match`, `Ticket`, `Order`, `Shift`).
- [ ] RBAC autentifikatsiyasi (Admin, Kassir, Muxlis).
- [ ] Time-Lock (10 daqiqalik qulf) mexanizmini joriy qilish.
- [ ] Kassir uchun bilet sotish va smena hisoboti interfeysi.

### 📌 2-BOSQICH: Interaktiv Xarita va Toʻlovlar
- [ ] Stadion tayyor andazalari (Toʻrtburchak va Oval SVG).
- [ ] Sektor ichidagi oʻrindiqlarning avtomatik grid-generatori.
- [ ] Payme va Click toʻlov tizimlarini integratsiya qilish.
- [ ] QR-kodli chipta generatsiyasi (PDF & Mobil koʻrinish).
- [ ] Stadion eshigidagi nazoratchi uchun QR-skaner ilovasi/sahifasi.

### 📌 3-BOSQICH: Xalqaro Kengayish (Multi-Country) va Optimizatsiya
- [ ] Multi-country bazalar dispetcheri (UZ / KZ ajratish).
- [ ] Kaspi va xalqaro toʻlov integratsiyalari.
- [ ] Cloudflare kesh, R2 storage va Virtual Waiting Room (Navbat zali).
- [ ] Klublar uchun premium maxsus SVG stadionlar onboarding xizmati.

### 📌 4-BOSQICH: Futbol Maʼlumotlari va Real-Time (Kelajakda)
- [ ] Jonli oʻyin hisoblari va voqealar lentasi (Live match center).
- [ ] Jamoalar va oʻyinchilar profillari, reytinglari va statistikasi.
- [ ] Muxlislar faolligi va jonli bildirishnomalar (Push notifications).
