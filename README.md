# VPLAY Studio

موقع استوديو مستقل لتطوير ألعاب وتطبيقات الهواتف (Android وiOS). موقع ثابت (HTML وCSS وJavaScript) بلا خادم ولا خدمات مدفوعة.

## بنية المشروع

```
vplay-studio/
├── index.html            الصفحة الرئيسية (السلايدر والمنتجات)
├── articles.html         قائمة المقالات والأخبار
├── about.html  contact.html  privacy.html  terms.html  cookies.html  disclaimer.html
├── articles/             صفحة مستقلة لكل مقال
├── assets/
│   ├── css/style.css     كل التصميم
│   ├── js/apps.js        بيانات المنتجات + البحث والتصفية
│   ├── js/site.js        قائمة الهاتف + السلايدر
│   ├── images/           صور الموقع (ضع هنا الصور الحقيقية لاحقاً)
│   └── icons/favicon.svg أيقونة الموقع
├── templates/article-template.html   قالب مقال جديد
├── robots.txt   _headers             إعدادات للمحركات والنشر
└── README.md
```

## إضافة منتج جديد (لعبة أو تطبيق)
افتح `assets/js/apps.js` وانسخ كتلة المنتج الموجودة في قائمة `products`، ثم غيّر بياناتها (الاسم والوصف والنوع والمنصة `platform` والإصدار `version`). عند صدور المنتج أضف رابط التحميل الرسمي `downloadUrl`، ورابط صفحة الإصدار `releaseUrl` إن وُجد. سيظهر المنتج تلقائياً في البطاقات والبحث والتصفية.
لإضافة شريحة للسلايدر: انسخ كتلة `<article class="slide ...">` في `index.html`، وستُنشأ نقطة التنقل تلقائياً.

## إضافة مقال جديد (3 خطوات)
1. انسخ `templates/article-template.html` إلى مجلد `articles/` باسم إنجليزي قصير بشرطات، مثل `my-new-article.html`.
2. استبدل كل نص بين `{{ }}` (العنوان والوصف والتاريخ والأقسام، وروابط المقالات ذات الصلة). عدد الأقسام مفتوح: انسخ كتلة `<section>` وعنوانها وفهرسها.
3. افتح `articles.html` وانسخ بطاقة مقال موجودة داخل الموضع المعلّم بـ `ARTICLES-START` ثم عدّل رابطها وعنوانها وتصنيفها.

نصائح: اجعل العنوان والوصف فريدين لكل مقال، والوصف أقل من 155 حرفاً، ولا تضع تاريخاً غير حقيقي.

## النشر على Cloudflare Pages
الموقع ثابت ولا يحتاج بناءً، فالإعدادات:

| الإعداد | القيمة |
|---|---|
| Production branch | `main` |
| Framework preset | `None` |
| Build command | اتركه فارغاً |
| Build output directory | `/` (جذر المستودع) |

بعد كل `git push` إلى `main` يُنشر الموقع تلقائياً. الروابط في الموقع نسبية، فتعمل محلياً بفتح `index.html` مباشرة وعلى Cloudflare بلا تعديل.

## عند ربط نطاق (دومين) خاص لاحقاً
- أضف رابط `canonical` في كل صفحة، ومنه `og:url`، بعد تحديد النطاق النهائي.
- أنشئ `sitemap.xml` وأضف سطر `Sitemap:` إلى `robots.txt`.
- عند قبول AdSense أضف ملف `ads.txt` الذي توفره Google في جذر الموقع.
