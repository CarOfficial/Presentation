# ارائه‌ساز هوشمند (Presenton) — تولید ارائه با هوش مصنوعی، کاملاً محلی

سامانه وب محلی برای ساخت ارائهٔ پاورپوینت (`.pptx`) و PDF از روی یک پرامپت یا سند ورودی، با مدل زبانی محلی (Ollama) و تولید تصویر محلی. این نسخه بر پایهٔ پروژهٔ متن‌باز [Presenton](https://github.com/presenton/presenton) (مجوز Apache 2.0) ساخته شده و برای زبان فارسی، چیدمان راست‌به‌چپ و استفادهٔ کاملاً آفلاین سفارشی‌سازی شده است.

> نسخهٔ اصلی مستندات انگلیسی در [README.en.md](README.en.md) موجود است.

---

## 📸 تصاویر سامانه

| صفحهٔ ورود | میز کار ساخت ارائه |
|---|---|
| ![ورود](screenshots/presenton-01-login.png) | ![ساخت ارائه](screenshots/presenton-02-upload.png) |

| داشبورد | تنظیمات مدل و تصویر |
|---|---|
| ![داشبورد](screenshots/presenton-03-dashboard.png) | ![تنظیمات](screenshots/presenton-04-settings.png) |

| تاریخچهٔ ارائه‌ها | پیش‌نمایش اسلایدهای تولیدشده (فارسی / RTL) |
|---|---|
| ![تاریخچه](screenshots/presenton-05-history.png) | ![اسلاید ۱](screenshots/rtl-page-1.png) |

اسلایدهای بیشتر از خروجی واقعی سامانه:

| اسلاید ۲ | اسلاید ۳ | اسلاید ۴ |
|---|---|---|
| ![اسلاید ۲](screenshots/rtl-page-2.png) | ![اسلاید ۳](screenshots/rtl-page-3.png) | ![اسلاید ۴](screenshots/rtl-page-4.png) |

| اسلاید ۵ | اسلاید ۶ | خروجی انگلیسی (PDF) |
|---|---|---|
| ![اسلاید ۵](screenshots/rtl-page-5.png) | ![اسلاید ۶](screenshots/rtl-page-6.png) | ![PDF](screenshots/pdf-page-1.png) |

---

## ✨ ویژگی‌ها

- **ساخت ارائه از پرامپت یا سند**: موضوع را بنویسید یا فایل (PDF، Word، PowerPoint، HTML، متن و ...) پیوست کنید.
- **دو حالت تولید**: «هوشمند» (چیدمان بر پایهٔ محتوا) و «استاندارد» (بر پایهٔ قالب انتخابی).
- **کاملاً محلی و خصوصی**: مدل زبانی از طریق Ollama روی همین سیستم اجرا می‌شود؛ داده‌ها به اینترنت فرستاده نمی‌شوند.
- **تولید تصویر محلی**: تولید تصویر اسلایدها با مدل محلی DreamShaper 8 (بدون کلید API و بدون شبکه) و امکان استفاده از Pollinations.
- **رابط کاربری فارسی و راست‌به‌چپ**: ترجمهٔ کامل فارسی (`fa.json`)، فونت‌های وزیرمتن و B Nazanin، و تم روشن/تیره.
- **قالب آمادهٔ «Modern RTL»**: قالب `templates/modern-rtl` به‌صورت خودکار از قالب Modern ساخته شده و در همهٔ متن‌ها و جدول‌ها راست‌چین و فونت فارسی است.
- **خروجی PPTX قابل ویرایش با پشتیبانی RTL**: پس‌پردازش فایل PPTX (`utils/pptx_rtl.py`) جهت راست‌به‌چپ متن‌ها و انتخاب فونت مناسب فارسی را اعمال می‌کند.
- **تاریخچهٔ ارائه‌ها**: صفحهٔ `history` برای مرور و بازگشت به ارائه‌های ساخته‌شده.
- **ویرایشگر کشیدن و رها کردن**: ویرایش اسلایدها پیش از خروجی نهایی.
- **احراز هویت محلی**: ورود با نام کاربری و گذرواژه (پیش‌فرض `admin` / `Admin123@`؛ از طریق متغیرهای محیطی قابل تغییر است).
- **خروجی PDF و PPTX**: دریافت فایل نهایی از همان صفحهٔ ارائه.
- **اجرای خودکار در ویندوز**: اسکریپت `start-presenton.ps1` همهٔ سرویس‌ها (Ollama، FastAPI، Next.js) را بالا می‌آورد.

---

## 🏗 معماری

| بخش | مسیر | پورت | توضیح |
|---|---|---|---|
| رابط کاربری (Next.js) | `servers/nextjs` | `3200` | صفحات ورود، میز کار، داشبورد، تنظیمات، تاریخچه و ویرایشگر اسلاید |
| بک‌اند (FastAPI) | `servers/fastapi` | `8000` | API ساخت ارائه، اسلایدها، خروجی و مدیریت قالب‌ها |
| مدل زبانی | Ollama | `11434` | مدل محلی مانند `qwen2.5:14b-instruct-q4_K_M` |
| خروجی نهایی (Node) | `presentation-export` | — | موتور تولید PPTX/PDF (به‌صورت خودکار همگام‌سازی می‌شود) |
| قالب‌ها | `templates/` | — | ۱۷ قالب داخلی از جمله `modern-rtl` |

جریان کار:

```
کاربر → Next.js (3200) → FastAPI (8000) → Ollama (11434) + تولید تصویر محلی
                                   ↓
                    قالب انتخابی + پرامپت/سند
                                   ↓
                 فایل PPTX (سازگار با RTL) / PDF
```

---

## 📋 پیش‌نیازها

1. **Windows 10/11** (۶۴ بیت) — اجرای مستقیم؛ یا لینوکس/مک با `run-local.sh` و Docker.
2. **Python 3.11** و محیط مجازی در `servers/fastapi/.venv`.
3. **Node.js 20+** (برای Next.js 16 و موتور خروجی).
4. **Ollama** — [ollama.com](https://ollama.com) و مدل:
   ```bash
   ollama pull qwen2.5:14b-instruct-q4_K_M
   ```
5. **کارت گرافیک NVIDIA** (توصیه‌شده برای سرعت تولید تصویر) — اختیاری.
6. Chrome/Chromium برای تولید PDF (مسیر در `PUPPETEER_EXECUTABLE_PATH`).

---

## 🚀 نصب و راه‌اندازی

### ۱) نصب وابستگی‌ها

```powershell
# بک‌اند
cd servers\fastapi
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e .

# رابط کاربری
cd ..\nextjs
npm install

# ماژول خروجی (در ریشهٔ پروژه)
cd ..\..
node scripts/sync-presentation-export.cjs
```

### ۲) اجرا

**ویندوز (توصیه‌شده):**

```powershell
PowerShell -ExecutionPolicy Bypass -File .\start-presenton.ps1
# یا بدون باز شدن مرورگر:
PowerShell -ExecutionPolicy Bypass -File .\start-presenton.ps1 -NoBrowser
```

این اسکریپت به‌صورت خودکار Ollama (در صورت نیاز)، FastAPI روی پورت ۸۰۰۰ و Next.js روی پورت ۳۲۰۰ را اجرا می‌کند و آدرس `http://localhost:3200` را باز می‌کند. لاگ‌ها در `app_data/logs/` نوشته می‌شوند.

**لینوکس / مک / Git Bash:**

```bash
./run-local.sh
```

**Docker:**

```bash
docker compose up -d
```

### ۳) ورود

آدرس `http://localhost:3200` را باز کنید و وارد شوید. مقادیر پیش‌فرض: نام کاربری `admin` و گذرواژه `Admin123@`.

---

## ⚙️ تنظیمات محیطی

متغیرهای اصلی (در `start-presenton.ps1` یا فایل `.env`):

| متغیر | مقدار پیش‌فرض | توضیح |
|---|---|---|
| `NEXT_PUBLIC_URL` | `http://localhost:3200` | آدرس رابط کاربری |
| `NEXT_PUBLIC_FAST_API` | `http://127.0.0.1:8000` | آدرس بک‌اند |
| `LLM` | `ollama` | ارائه‌دهندهٔ مدل زبانی (ollama / openai / google / ...) |
| `OLLAMA_URL` | `http://127.0.0.1:11434` | آدرس Ollama |
| `OLLAMA_MODEL` | `qwen2.5:14b-instruct-q4_K_M` | مدل زبانی |
| `IMAGE_PROVIDER` | `local` | منبع تصویر (local / pollinations / ...) |
| `LOCAL_IMAGE_MODEL_DIR` | `models/dreamshaper-8` | مسیر مدل تصویرساز محلی |
| `DISABLE_IMAGE_GENERATION` | `false` | غیرفعال‌کردن تولید تصویر |
| `AUTH_USERNAME` / `AUTH_PASSWORD` | `admin` / `Admin123@` | اطلاعات ورود |
| `MEM0_ENABLED` | `false` | حافظهٔ معنایی (خارج از حالت محلی) |
| `PRESENTON_COMMUNITY_ENABLED` | `false` | قابلیت‌های انجمن/آنلاین |
| `DISABLE_ANONYMOUS_TRACKING` | `true` | غیرفعال‌کردن رهگیری |
| `USER_CONFIG_PATH` | `app_data/userConfig.json` | مسیر فایل تنظیمات کاربر |

تنظیمات مدل زبانی و تصویر را می‌توان از صفحهٔ **تنظیمات** (`/settings`) هم تغییر داد.

---

## 🎯 نحوهٔ استفاده

1. وارد سامانه شوید.
2. در میز کار، موضوع ارائه را در کادر بنویسید یا با گیرهٔ کاغذ سند پشتیبان پیوست کنید.
3. حالت تولید را انتخاب کنید: **هوشمند** یا **استاندارد**.
4. تعداد اسلاید، زبان و قالب را تعیین کنید. قالب **Modern RTL** برای ارائهٔ فارسی مناسب است.
5. دکمهٔ ساخت را بزنید. ابتدا رئوس مطالب (Outline) ساخته می‌شود، سپس اسلایدها با تصویر و متن تولید می‌شوند.
6. در ویرایشگر، اسلایدها را بازبینی و ویرایش کنید.
7. خروجی را به‌صورت **PPTX** یا **PDF** دریافت کنید.

---

## 📁 ساختار پروژه

```
presenton/
├── servers/
│   ├── fastapi/              # بک‌اند FastAPI
│   │   ├── api/              # مسیرهای API (ارائه، تصویر، قالب و ...)
│   │   ├── services/         # تولید متن، تصویر، خروجی
│   │   ├── utils/            # ابزارها؛ از جمله local_image_generator.py و pptx_rtl.py
│   │   └── tests/            # تست‌های واحد
│   └── nextjs/               # رابط کاربری Next.js
│       ├── app/              # صفحات: upload، outline، presentation، dashboard، settings، history
│       ├── components/       # کامپوننت‌ها؛ از جمله workspace/ و GitHubProjectCard
│       ├── messages/         # ترجمه‌ها؛ fa.json (فارسی)، en.json و ...
│       └── public/           # فونت‌های فارسی (وزیرمتن و B Nazanin) و لوگو
├── templates/                # قالب‌های ارائه؛ شامل modern-rtl
├── scripts/                  # ابزارهای ساخت قالب، همگام‌سازی خروجی و اصلاح فونت PPTX
├── screenshots/              # تصاویر سامانه و نمونه اسلایدها
├── start-presenton.ps1       # اجرای خودکار روی ویندوز
├── run-local.sh              # اجرای محلی روی لینوکس/مک
├── Dockerfile / docker-compose.yml
├── README.md                 # این فایل (فارسی)
└── README.en.md              # مستندات اصلی انگلیسی
```

---

## 🧩 سفارشی‌سازی‌های این نسخه

| مورد | فایل‌های مرتبط |
|---|---|
| ترجمه و رابط فارسی | `servers/nextjs/messages/fa.json`، `app/workspace.css`، `components/workspace/*` |
| قالب Modern RTL | `templates/modern-rtl/`، `scripts/make-modern-rtl-template.py` |
| پشتیبانی RTL در PPTX | `servers/fastapi/utils/pptx_rtl.py`، `scripts/fix-pptx-fonts.cjs`، `servers/nextjs/lib/pptx-font.ts` |
| تولید تصویر محلی (DreamShaper 8) | `servers/fastapi/utils/local_image_generator.py` |
| فونت‌های فارسی | `servers/nextjs/public/vendor/fonts/sans_serif/` |
| تاریخچهٔ ارائه‌ها | `servers/nextjs/app/(presentation-generator)/history/` |
| پشتیبانی سند HTML | `servers/fastapi/services/documents_loader.py`، `constants/documents.py` |
| اجرای محلی بدون Docker | `run-local.sh`، `start-presenton.ps1` |

---

## 🧪 تست‌ها

```bash
# تست‌های اسکریپت‌های ریشه
npm test

# تست‌های بک‌اند (نمونه)
cd servers/fastapi
.\.venv\Scripts\python.exe -m pytest tests/unit/test_pptx_rtl.py tests/unit/test_html_document_support.py
```

---

## 🔧 عیب‌یابی

| مشکل | راه‌حل |
|---|---|
| صفحه باز نمی‌شود | بررسی کنید پورت‌های `3200` و `8000` آزاد باشند؛ لاگ‌ها در `app_data/logs/`. |
| خطای اتصال به مدل | `ollama serve` در حال اجرا باشد و مدل با `ollama pull` دریافت شده باشد. |
| تصویر تولید نمی‌شود | مسیر `models/dreamshaper-8` و نصب `torch`/`diffusers` را بررسی کنید؛ یا `IMAGE_PROVIDER=pollinations` بگذارید. |
| فونت فارسی درست نمایش داده نمی‌شود | فونت‌های وزیرمتن یا B Nazanin را روی سیستم نصب کنید؛ خروجی PPTX از فونت‌های موجود استفاده می‌کند. |
| PDF ساخته نمی‌شود | Chrome/Chromium نصب باشد و مسیر `PUPPETEER_EXECUTABLE_PATH` درست باشد. |

---

## 📄 مجوز و اعتبار

این پروژه مشتق از [Presenton](https://github.com/presenton/presenton) و تحت مجوز **Apache 2.0** است. فایل‌های `LICENSE` و `NOTICE` را ببینید. تغییرات محلی (رابط فارسی، پشتیبانی RTL، تولید تصویر محلی و اسکریپت‌های اجرا) در همین مخزن نگهداری می‌شوند.

ساخته شده برای استفادهٔ داخلی و محلی.
