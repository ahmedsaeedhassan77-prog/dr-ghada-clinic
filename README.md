# عيادة د. غادة سيد صلاح

موقع عيادة نساء وتوليد — مركز ببا، بني سويف.

- الكشف: 250 جنيه
- المواعيد: السبت – الخميس، من 1 م إلى 7 م
- التليفون: 01203294647

## الصفحات
- `index.html` — صفحة العيادة والحجز
- `admin.html` — لوحة الحجوزات (تسجيل دخول بإيميل وباسورد من Supabase Auth)

## الأمان (مهم قبل أي تعديل)

**مفتاح المتصفح.** `config.js` فيه `supabaseKey` بس، وده المفتاح العام (publishable) — آمن إنه يظهر في المتصفح. ممنوع تحط في أي ملف في الموقع مفتاح `service_role` أو `sb_secret_...` أو أي سر تاني. أي حاجة سرية بتتعمل في قاعدة البيانات أو من لوحة Supabase بس.

**قاعدة البيانات.** الجدول `bookings` عليه Row Level Security:
- الزائر (`anon`) معندوش أي صلاحية قراءة/تعديل/حذف على الجدول.
- إضافة الحجز بتتم من خلال دالة `create_booking(...)` بس، وهي اللي بتتحقق من الاسم والتليفون والتاريخ والميعاد والملاحظات وحجم صورة التحويل.
- القراءة والتعديل والحذف مسموحين بس لمستخدم مسجّل دخول موجود في جدول `clinic_admins` (الدالة `is_clinic_admin()`).

**الدخول.** `admin.html` بتسجّل الدخول على Supabase Auth:
- باسورد: إيميل + باسورد.
- أو رابط دخول على الإيميل (زرار «ابعتلي رابط دخول»).

**إضافة أدمن جديد.** لازم يبقى له مستخدم في Supabase Auth (Authentication → Users)، وبعدين صف في `clinic_admins`:

```sql
insert into public.clinic_admins (user_id, email)
select id, email from auth.users where email = 'someone@example.com';
```

**الهيدرز.** GitHub Pages مبيسمحش بهيدرز HTTP، فالحماية اللي ممكنة اتعملت في الصفحات نفسها:
- Content-Security-Policy وreferrer policy عبر `<meta>`.
- منع التضمين في iframe بالجافاسكريبت (لأن `frame-ancestors` في الميتا مش مدعوم).
- لو الموقع انتقل لاستضافة بتسمح بهيدرز (Cloudflare Pages أو Netlify)، يتضاف `X-Frame-Options: DENY` و`frame-ancestors 'none'` كـهيدر حقيقي.

**السكربتات.** كل الجافاسكريبت في ملفات خارجية (`boot.js`, `intro.js`, `site.js`, `app.js`, `admin.js`) عشان الـCSP يشتغل من غير `unsafe-inline`. أي سكربت أو ستايل جديد لازم يبقى ملف خارجي، وإلا المتصفح هيمنعه.
