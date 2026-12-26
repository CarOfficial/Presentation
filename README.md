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

### 🖼 نمونهٔ خروجی واقعی PPTX با تصاویر مدل محلی

خروجی واقعی ساخته‌شده با کمترین پرامپت («هوش مصنوعی در آموزش»، ۶ اسلاید، حالت هوشمند) که پس از خروجی PPTX مستقیماً در PowerPoint رندر شده است؛ تصاویر هر اسلاید با مدل لوکال DreamShaper 8 و seed یکتا تولید شده‌اند:

| اسلاید ۱ — جلد | اسلاید ۲ | اسلاید ۳ (نمودار) |
|---|---|---|
| ![اسلاید ۱](screenshots/presenton-smart-01.png) | ![اسلاید ۲](screenshots/presenton-smart-02.png) | ![اسلاید ۳](screenshots/presenton-smart-03.png) |

| اسلاید ۴ | اسلاید ۵ | اسلاید ۶ |
|---|---|---|
| ![اسلاید ۴](screenshots/presenton-smart-04.png) | ![اسلاید ۵](screenshots/presenton-smart-05.png) | ![اسلاید ۶](screenshots/presenton-smart-06.png) |

---

## ✨ ویژگی‌ها

- **ساخت ارائه از پرامپت یا سند**: موضوع را بنویسید یا فایل (PDF، Word، PowerPoint، HTML، متن و ...) پیوست کنید.
- **دو حالت تولید**: «هوشمند» (چیدمان بر پایهٔ محتوا) و «استاندارد» (بر پایهٔ قالب انتخابی).
- **کاملاً محلی و خصوصی**: مدل زبانی از طریق Ollama روی همین سیستم اجرا می‌شود؛ داده‌ها به اینترنت فرستاده نمی‌شوند.
- **تولید تصویر محلی**: تولید تصویر اسلایدها با مدل محلی DreamShaper 8 روی GPU (بدون کلید API و بدون شبکه)؛ برای هر اسلاید/تصویر یک seed یکتا و ترکیب‌بندی نورپردازی و زاویهٔ دید متفاوت اعمال می‌شود تا تصاویر تکراری نشوند. امکان استفاده از Pollinations نیز وجود دارد.
- **استفاده از تصاویر واقعی فایل ورودی**: هنگام ساخت ارائه از فایل‌های PPTX، DOCX، PDF، Markdown/HTML و فایل‌های تصویری، تصاویر موجود در فایل به‌صورت خودکار استخراج، حذف تکراری و در کتابخانهٔ تصاویر ذخیره می‌شوند؛ مدل هر تصویر واقعی را متناسب با موضوع اسلاید انتخاب می‌کند و برای اسلایدهایی که تصویر مناسبی ندارند تصویر تازه تولید می‌شود.
- **ویرایش تصویر با پرامپت**: در ویرایشگر تصویر (تب Edit ← بخش «Edit image with AI prompt») می‌توان تصویر فعلی را با یک دستور متنی (مثلاً «به منظرهٔ غروب تبدیل کن») با روش img2img لوکال ویرایش کرد؛ همچنین از طریق چت ارائه (ابزار `generateAssets` با `source_image_url`) می‌توان تصویر اسلاید را با پرامپت تغییر داد.
- **درج واقعی تصاویر در PPTX**: پنل‌های تصویری (با گوشه‌های گرد، سایه و گرادیان) به‌صورت PNG شفاف و تصاویر اصلی به‌صورت JPG در فایل PPTX جاسازی می‌شوند؛ مسیر دارایی‌ها هنگام خروجی به same-origin (`/app_data/...`) نرمال‌سازی می‌شود تا کوکی نشست روی پروکسی Next.js ارسال شود و خطای 401 رخ ندهد.
- **رابط کاربری فارسی و راست‌به‌چپ**: ترجمهٔ کامل فارسی (`fa.json`)، فونت‌های وزیرمتن و B Nazanin، و تم روشن/تیره.
- **قالب آمادهٔ «Modern RTL»**: قالب `templates/modern-rtl` به‌صورت خودکار از قالب Modern ساخته شده و در همهٔ متن‌ها و جدول‌ها راست‌چین و فونت فارسی است.
- **خروجی PPTX قابل ویرایش با پشتیبانی RTL**: پس‌پردازش فایل PPTX (`utils/pptx_rtl.py`) جهت راست‌به‌چپ متن‌ها و انتخاب فونت مناسب فارسی را اعمال می‌کند.
- **تاریخچهٔ ارائه‌ها**: صفحهٔ `history` برای مرور و بازگشت به ارائه‌های ساخته‌شده.
- **ویرایشگر کشیدن و رها کردن**: ویرایش اسلایدها پیش از خروجی نهایی.
- **احراز هویت محلی**: ورود با نام کاربری و گذرواژه (پیش‌فرض `admin` / `Admin123@`؛ از طریق متغیرهای محیطی قابل تغییر است).
- **خروجی PDF و PPTX**: دریافت فایل نهایی از همان صفحهٔ ارائه.
- **اجرای خودکار در ویندوز**: اسکریپت `start-presenton.ps1` همهٔ سرویس‌ها (Ollama، FastAPI، Next.js) را با تنظیمات لوکال از جمله `IMAGE_PROVIDER=local` بالا می‌آورد؛ اسکریپت `scripts\install-autostart.ps1` یک لانچر مخفی در Startup ویندوز می‌سازد تا پس از هر ورود به سیستم، ارائه‌ساز و مدل تصویرساز به‌صورت خودکار در پس‌زمینه فعال باشند.
- **پاسخ‌دهی سریع‌تر در تولیدهای بعدی**: مدل تصویرساز پس از اولین بارگذاری در حافظهٔ GPU باقی می‌ماند و تصاویر اسلایدهای بعدی در چند ثانیه تولید می‌شوند.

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

**فعال‌سازی اجرای خودکار پس از روشن شدن سیستم (بدون نیاز به ادمین):**

```powershell
PowerShell -ExecutionPolicy Bypass -File .\scripts\install-autostart.ps1
# حذف اجرای خودکار:
PowerShell -ExecutionPolicy Bypass -File .\scripts\uninstall-autostart.ps1
```

این اسکریپت فایل `presenton-autostart.vbs` را در پوشهٔ Startup کاربر جاری می‌سازد؛ پس از ورود به ویندوز، `start-presenton.ps1 -NoBrowser` به‌صورت مخفی اجرا می‌شود و Ollama (در صورت نبود)، FastAPI و Next.js را بالا می‌آورد. اگر سرویس‌ها از قبل در حال اجرا باشند، دوباره راه‌اندازی نمی‌شوند.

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
6. در ویرایشگر، اسلایدها را بازبینی و ویرایش کنید. برای تغییر تصاویر، روی تصویر کلیک کنید و در تب **Edit** پرامپت تغییر را بنویسید؛ یا از چت ارائه بخواهید متن، چیدمان یا تصویر را ویرایش کند.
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
├── scripts/                  # ابزارهای ساخت قالب، همگام‌سازی خروجی، اصلاح فونت PPTX و نصب/حذف استارت‌آپ
├── screenshots/              # تصاویر سامانه و نمونه اسلایدها (شامل نمونهٔ خروجی PPTX هوشمند)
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
| تولید تصویر محلی (DreamShaper 8) | `servers/fastapi/utils/local_image_generator.py`، `services/image_generation_service.py`، `models/image_prompt.py` |
| استخراج و استفاده از تصاویر فایل ورودی | `servers/fastapi/services/source_image_extractor.py`، `servers/fastapi/api/v1/ppt/endpoints/presentation.py` (اتصال)، `servers/fastapi/utils/llm_calls/generate_smart_presentation.py` (`resolve_smart_source_images`) |
| ویرایش تصویر با پرامپت (img2img) | `servers/fastapi/utils/local_image_generator.py` (`render_local_img2img_image`)، `servers/fastapi/api/v1/ppt/endpoints/images.py` (`POST /api/v1/ppt/images/edit`)، `servers/fastapi/services/chat/tools.py` (`generateAssets`)، `servers/nextjs/app/(presentation-generator)/components/ImageEditor.tsx` |
| seed یکتا و تنوع تصاویر هر اسلاید | `servers/fastapi/api/v1/ppt/endpoints/presentation.py` (`_materialize_smart_slide_images`، `_SMART_IMAGE_VARIATIONS`) |
| پرامپت‌های تصویر و طراحی هوشمند | `servers/fastapi/utils/llm_calls/generate_smart_presentation.py` |
| نرمال‌سازی same-origin دارایی‌ها در خروجی | `servers/nextjs/utils/api.ts`، `servers/nextjs/app/(export)/pdf-maker/PdfMakerPage.tsx` |
| استارت‌آپ خودکار ویندوز | `scripts/install-autostart.ps1`، `scripts/uninstall-autostart.ps1`، `start-presenton.ps1` |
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
| تصاویر در PPTX خالی یا ۴۰۱ هستند | سرویس FastAPI باید روی `127.0.0.1:8000` و Next.js روی `localhost:3200` باشد؛ مسیر دارایی‌ها در خروجی به `/app_data/...` (same-origin) تبدیل می‌شود تا از پروکسی Next.js رد شود. |
| سرویس‌ها بعد از بوت بالا نمی‌آیند | `scripts\install-autostart.ps1` را اجرا کنید و وجود `presenton-autostart.vbs` در Startup کاربر را بررسی کنید؛ سپس `start-presenton.ps1 -NoBrowser` را دستی اجرا کنید. |
| فونت فارسی درست نمایش داده نمی‌شود | فونت‌های وزیرمتن یا B Nazanin را روی سیستم نصب کنید؛ خروجی PPTX از فونت‌های موجود استفاده می‌کند. |
| PDF ساخته نمی‌شود | Chrome/Chromium نصب باشد و مسیر `PUPPETEER_EXECUTABLE_PATH` درست باشد. |

---

## 📄 مجوز و اعتبار

این پروژه مشتق از [Presenton](https://github.com/presenton/presenton) و تحت مجوز **Apache 2.0** است. فایل‌های `LICENSE` و `NOTICE` را ببینید. تغییرات محلی (رابط فارسی، پشتیبانی RTL، تولید تصویر محلی و اسکریپت‌های اجرا) در همین مخزن نگهداری می‌شوند.

ساخته شده برای استفادهٔ داخلی و محلی.
