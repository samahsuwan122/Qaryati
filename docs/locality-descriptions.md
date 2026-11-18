> تحديث لاحق: أُعيد ترتيب IDs القرى حسب المحافظة؛ انظري [خريطة المعرّفات الحالية](village-governorate-id-order.md). الأرقام داخل جداول الأحداث والمقارنات السابقة أدناه تاريخية ولا يُعاد تفسيرها كمعرّفات حالية. تقارير JSON الأصلية محفوظة دون تغيير. بيانات البذر الحية تستخدم الخريطة الحالية.

> تحديث 2026-10-28: استُبدلت الهويات القديمة إكتابا15 وبيت عينون31 وبيت مقدوم32 برامين15 وترقوميا31 وصوريف32 قبل تكامل الفريق، بعد موافقة المستخدم وفحص المراجع والنسخ الاحتياطي. بقيت القرى33 والمحافظات11 والمعرفات1–33؛ المساحات والارتفاعات وأصول الأسماء33/33، والمصادر92 والأسماء الإضافية6 والجوار13. انظر [التعيين الحالي ونتيجة التطبيق](data/west-bank-pilot-replacements-20261028.md). الجداول وتقارير الأحداث الأقدم أدناه أدلة تاريخية لهوياتها الأصلية؛ لا تُنقل حقائقها إلى البدائل لمجرد تساويID.

# صياغة الأوصاف العربية للتجمعات الـ33
طُبقت الصياغات بتاريخ 2026-10-26T17:59:59.769Z على **127.0.0.1:5433/qaryati_db فقط**. تغيرت قيم description للـ33 سجلًا داخل معاملة واحدة. كل وصف جملة واحدة من 10–15 كلمة بلا عبارات إسناد أو مسافات أو حدود مضافة.
[سجل المقارنة والتحقق الفعلي](data/locality-description-rewrite.json) يحفظ النص السابق حرفيًا والنص الجديد لكل ID. [بيانات البذرة القابلة لإعادة الإنتاج](../prisma/data/west-bank-locality-descriptions.json) تربط كل نص بكود PCBS وأدلته؛ [بيان الإثراء](../prisma/data/west-bank-geography-enrichment.json) يحمل الأوصاف الحالية أيضًا.

## النسخة الاحتياطية وسلامة التطبيق
أُنشئت نسخة PostgreSQL كاملة جديدة قبل أي كتابة وفُحص فهرسها وتعريفات وبيانات الجداول الـ15 وفُك الأرشيف كاملًا دون استعادته في قاعدة التطوير:
```text
backups/locality-description-rewrite-20261026/qaryati_db-before-description-rewrite.dump
```
الحجم 60120 بايت؛ SHA-256: `c3ffcd7977c09a511943d7a62ea05a5fb914fa79e2ed4311c0059e44f7403f92`. الملف محفوظ في backups/ المهمل في Git، ولا تُعرض بيانات الدخول في الوثائق.
تحقق المشغل من URL المحلي الحصري وحاوية qaryati-postgres ومنفذ 127.0.0.1:5433 ومن current_database()=qaryati_db. طابقت القاعدة لقطة النسخة الاحتياطية قبل التعديل، ثم أُخذ قفل على Villages وأُعيدت المطابقة داخل المعاملة.
استخدم التحديث SQL بمعاملات لقيم النص، وغيّر description فقط؛ لم يغير updated_at أو أي حقل آخر. يجب أن يساوي النص الحالي النص السابق المراجع أو النص الجديد نفسه، وإلا تتراجع الدفعة كاملة. قورنت جميع الصفوف في الجداول الـ15 والتسلسلات قبل COMMIT. لم يُخفف سلوك بذرة الإثراء العام الذي يحفظ القيم غير الفارغة؛ هذه عملية تحرير صريحة منفصلة.
وجد الفحص أن الوصف الفعلي للجفتلك ID 22 احتوى استعلام SQL مخزنًا كنص. أُرشف حرفيًا في سجل المقارنة والنسخة الاحتياطية، وعومل كبيانات مرتبطة بمعامل SQL؛ لم يُنفذ. استُبدل بوصف الموقع المدعوم بدليل القرية.

## مراجعة الأدلة والاختصارات
- الاتجاهات الـ28 المدرجة كانت موجودة صراحة في الأدلة القائمة. لم تُستنتج من الإحداثيات أو قرب نقطة على الخريطة، ولم تضف أرقام مسافات أو حدودًا جديدة.
- إماتين: لم يُستخدم اتجاه غرب قلقيلية المختلف عليه في الملف المشترك مع فرعتا؛ اقتصر النص على التبعية المثبتة للمحافظة.
- كفا وإكتابا: الأدلة المعتمدة تثبت الانتماء لمحافظة طولكرم، دون اتجاه موثق من المدينة؛ لم يُضف اتجاه.
- بيت عينون: حُذف الاستناد إلى «المدخل الشرقي» لتحديد اتجاه التجمع، لأن الجدول يصف مدخلًا/تقاطعًا ولا يكفي وحده لإثبات موقع التجمع بالنسبة للمدينة.
- بيت مقدوم: حُذفت تفاصيل مجموعة التجمعات والاتجاه الجماعي احتياطًا لاختلاف نطاق الملف؛ استُخدمت التبعية الفردية المثبتة لمحافظة الخليل.
- بيت فوريك: استُبدلت عبارة شرق نابلس الأقدم بعبارة جنوب شرق مدينة نابلس، الواردة صراحة في فقرة موقعها بملف أريج.
- اختُصرت قوائم الجوار والحدود والتضاريس الإضافية للتركيز على الموقع والمحافظة. بقيت علاقات الجوار وأدلتها وملاحظاتها كما هي. حُذفت عبارات «يذكر أريج» و«بحسب» و«وفق» من الأوصاف، وبقي الإسناد في الوثائق.
لم يُحذف أو يُعدل أي سجل Source؛ بقيت السجلات الـ34 متطابقة بالكامل مع النسخة السابقة. جميع الروابط السابقة محفوظة في بيان الإثراء ووثيقة الأدلة الأصلية، وتضاف هنا روابط الموقع والتبعية المناسبة لكل وصف.

## المقارنة الكاملة قبل وبعد
تُعرض النصوص السابقة كما قُرئت من PostgreSQL. استُبدل عرض النص الطويل غير الوصفي للجفتلك بإشارة إلى ملحقه أدناه؛ يحتفظ JSON بالمسافات والأسطر الأصلية حرفيًا.
| ID | التجمع | قبل | بعد |
|---:|---|---|---|

| 1 | بيت فوريك | قرية فلسطينية تقع شرق مدينة نابلس | تقع بيت فوريك جنوب شرق مدينة نابلس، وتتبع محافظة نابلس في الضفة الغربية. |
| 2 | جماعين | تقع جماعين جنوب مدينة نابلس، ويذكر ملف أريج حوارة وعينابوس شرقها ومردا ضمن حدودها الجنوبية. | تقع جماعين جنوب مدينة نابلس، وتتبع محافظة نابلس في الضفة الغربية. |
| 3 | حوارة | تقع حوارة جنوب مدينة نابلس، ويذكر أريج جماعين وعينابوس غربها. | تقع حوارة جنوب مدينة نابلس، وتتبع محافظة نابلس في الضفة الغربية. |
| 4 | إماتين | إماتين تجمع في محافظة قلقيلية؛ يتناوله ملف أريج مع تجمع فرعتا، ويذكر جيت وكفر قدوم ضمن الحدود الشمالية. | تقع إماتين في الضفة الغربية من فلسطين، وتتبع محافظة قلقيلية. |
| 5 | رمانة | تقع رمانة شمال غرب مدينة جنين على منحدر تل وفق مسار التراث الفلسطيني. | تقع رمانة شمال غرب مدينة جنين، وتتبع محافظة جنين في الضفة الغربية. |
| 6 | زبوبا | تقع زبوبا شمال غرب جنين بمحاذاة الخط الأخضر وفق دراسة معهد ماس. | تقع زبوبا شمال غرب مدينة جنين، وتتبع محافظة جنين في الضفة الغربية. |
| 7 | الجلمة | تقع قرية الجلمة شمال مدينة جنين بحسب وصف منشور في مركز معلومات وفا. | تقع الجلمة شمال مدينة جنين، وتتبع محافظة جنين في الضفة الغربية. |
| 8 | بردلة | تقع بردلة شمال شرق مدينة طوباس في شمال الأغوار؛ يذكر أريج عين البيضا وكردلة شرقها وجنوب شرقها. | تقع بردلة شمال شرق مدينة طوباس، وتتبع محافظة طوباس والأغوار الشمالية في الضفة الغربية. |
| 9 | عين البيضا | تقع عين البيضا شمال مدينة طوباس في الأغوار الشمالية؛ يذكر أريج نهر الأردن شرقها وبردلة وكردلة غربها. | تقع عين البيضا شمال مدينة طوباس، وتتبع محافظة طوباس والأغوار الشمالية في الضفة الغربية. |
| 10 | تياسير | تقع تياسير شمال مدينة طوباس، ويذكر أريج العقبة شرقها وعقابا غربها وطوباس والثغرة جنوبها. | تقع تياسير شمال مدينة طوباس، وتتبع محافظة طوباس والأغوار الشمالية في الضفة الغربية. |
| 11 | كفر اللبد | تقع كفر اللبد شرق مدينة طولكرم وإلى الجنوب من عنبتا وفق مركز أبحاث الأراضي. | تقع كفر اللبد شرق مدينة طولكرم، وتتبع محافظة طولكرم في الضفة الغربية. |
| 12 | كفا | كفا تجمع فلسطيني ضمن محافظة طولكرم بحسب جداول PCBS لعام 2017. | تقع كفا في الضفة الغربية من فلسطين، وتتبع محافظة طولكرم. |
| 13 | إكتابا | إكتابا تجمع فلسطيني ضمن محافظة طولكرم بحسب جداول PCBS لعام 2017. | تقع إكتابا في الضفة الغربية من فلسطين، وتتبع محافظة طولكرم. |
| 14 | جيت | تقع جيت شمال شرق مدينة قلقيلية، وتجاورها كفر قدوم غربًا وإماتين وفرعتا جنوبًا بحسب أريج. | تقع جيت شمال شرق مدينة قلقيلية، وتتبع محافظة قلقيلية في الضفة الغربية. |
| 15 | كفر قدوم | تقع كفر قدوم شمال شرق مدينة قلقيلية، ويذكر ملف أريج جيت شرقها وإماتين جنوبها. | تقع كفر قدوم شمال شرق مدينة قلقيلية، وتتبع محافظة قلقيلية في الضفة الغربية. |
| 16 | دير إستيا | تقع دير إستيا شمال مدينة سلفيت؛ يذكر أريج إماتين وجينصافوط وكفر لاقف ضمن حدودها الشمالية. | تقع دير إستيا شمال مدينة سلفيت، وتتبع محافظة سلفيت في الضفة الغربية. |
| 17 | مردا | تقع مردا شمال مدينة سلفيت، ويذكر ملف أريج جماعين إلى شمالها وشرقها. | تقع مردا شمال مدينة سلفيت، وتتبع محافظة سلفيت في الضفة الغربية. |
| 18 | كفر الديك | تقع كفر الديك غرب مدينة سلفيت؛ يذكر أريج بروقين شرقها ورافات ودير بلوط غربها. | تقع كفر الديك غرب مدينة سلفيت، وتتبع محافظة سلفيت في الضفة الغربية. |
| 19 | بلعين | تقع بلعين غرب مدينة رام الله، ويذكر أريج كفر نعمة شرقها وصفا جنوبها. | تقع بلعين غرب مدينة رام الله، وتتبع محافظة رام الله والبيرة في الضفة الغربية. |
| 20 | كفر نعمة | تقع كفر نعمة غرب مدينة رام الله، ويذكر أريج بلعين وأراضي صفا إلى غربها. | تقع كفر نعمة غرب مدينة رام الله، وتتبع محافظة رام الله والبيرة في الضفة الغربية. |
| 21 | بيت سيرا | تقع بيت سيرا غرب مدينة رام الله، ويذكر أريج أراضي صفا شمالها وبيت نوبا جنوبها. | تقع بيت سيرا غرب مدينة رام الله، وتتبع محافظة رام الله والبيرة في الضفة الغربية. |
| 22 | الجفتلك | نص SELECT مخزن بدل الوصف؛ انظر الملحق أدناه | تقع الجفتلك شمال مدينة أريحا، وتتبع محافظة أريحا والأغوار في الضفة الغربية. |
| 23 | فصايل | تقع فصايل شمال مدينة أريحا، ويذكر أريج الجفتلك شمالها والعوجا جنوبها. | تقع فصايل شمال مدينة أريحا، وتتبع محافظة أريحا والأغوار في الضفة الغربية. |
| 24 | الزبيدات | تقع الزبيدات شمال مدينة أريحا في الأغوار؛ يذكر أريج مرج نعجة شمالها ومرج الغزال جنوبها. | تقع الزبيدات شمال مدينة أريحا، وتتبع محافظة أريحا والأغوار في الضفة الغربية. |
| 25 | بيت دقو | تقع بيت دقو شمال غرب مدينة القدس، ويذكر أريج القبيبة جنوبها والطيرة شمالها. | تقع بيت دقو شمال غرب مدينة القدس، وتتبع محافظة القدس في الضفة الغربية. |
| 26 | القبيبة | تقع القبيبة شمال غرب مدينة القدس، ويذكر أريج بيت دقو شمالها وبدو غربها وجنوبها. | تقع القبيبة شمال غرب مدينة القدس، وتتبع محافظة القدس في الضفة الغربية. |
| 27 | بيت سوريك | تقع بيت سوريك شمال غرب مدينة القدس، ويذكر أريج بيت إكسا شرقها وبدو شمالها وقطنة غربها. | تقع بيت سوريك شمال غرب مدينة القدس، وتتبع محافظة القدس في الضفة الغربية. |
| 28 | بتير | تقع بتير شمال غرب مدينة بيت لحم، ويذكر أريج بيت جالا والولجة شرقها وحوسان غربها. | تقع بتير شمال غرب مدينة بيت لحم، وتتبع محافظة بيت لحم في الضفة الغربية. |
| 29 | إرطاس | تقع إرطاس جنوب غرب مدينة بيت لحم، ويذكر أريج هندازة شرقها والخضر غربها ووادي رحال جنوبها. | تقع إرطاس جنوب غرب مدينة بيت لحم، وتتبع محافظة بيت لحم في الضفة الغربية. |
| 30 | وادي فوكين | يقع وادي فوكين جنوب غرب مدينة بيت لحم، ويذكر أريج نحالين شرقًا وحوسان شمالًا والجبعة جنوبًا. | يقع وادي فوكين جنوب غرب مدينة بيت لحم، ويتبع محافظة بيت لحم في الضفة الغربية. |
| 31 | بيت عينون | تقع بيت عينون في الجهة الشرقية لمدينة الخليل بحسب جدول المداخل المنشور لدى مركز أبحاث الأراضي. | تقع بيت عينون في الضفة الغربية من فلسطين، وتتبع محافظة الخليل. |
| 32 | بيت مقدوم | تقع بيت مقدوم ضمن مجموعة الكوم والمورق وبيت مقدوم وحمصا غرب مدينة الخليل كما يتناولها ملف أريج المشترك. | تقع بيت مقدوم في الضفة الغربية من فلسطين، وتتبع محافظة الخليل. |
| 33 | قلقس | تقع قلقس جنوب مدينة الخليل، ويذكر أريج خلة الدار شرقها والخليل شمالها ويطا جنوبها ودورا غربها. | تقع قلقس جنوب مدينة الخليل، وتتبع محافظة الخليل في الضفة الغربية. |


### النص السابق للجفتلك — أرشيف بيانات فقط
النص التالي هو قيمة الحقل القديمة، وليس أمرًا مطلوبًا تشغيله:
```text
SELECT
    ROW_NUMBER() OVER (ORDER BY v.id) AS row_number,
    v.id,
    v.name_ar,
    v.name_en,
    a.name_ar AS governorate,
    v.description,
    v.latitude,
    v.longitude,
    v.elevation
FROM public."Villages" v
JOIN public."Administrative_Areas" a
    ON v.administrative_area_id = a.id
ORDER BY v.id ASC;
```

## الإسناد لكل وصف
| ID | الكلمات | نطاق الموقع | الأدلة القائمة |
|---:|---:|---|---|

| 1 | 13 | جنوب شرق مدينة نابلس | [Applied Research Institute – Jerusalem (ARIJ); 2014](http://vprofile.arij.org/nablus/pdfs/vprofile/Beit%20Furik_vp_en.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 42, PCBS 2017 locality table |
| 2 | 11 | جنوب مدينة نابلس | [Applied Research Institute – Jerusalem (ARIJ); 2014](http://vprofile.arij.org/nablus/pdfs/vprofile/Jamma%27in_vp_en.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 42, PCBS 2017 locality table |
| 3 | 11 | جنوب مدينة نابلس | [Applied Research Institute – Jerusalem (ARIJ); 2014](http://vprofile.arij.org/nablus/pdfs/vprofile/Huwwara_tp_en.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 42, PCBS 2017 locality table |
| 4 | 10 | التبعية للمحافظة فقط | [Applied Research Institute – Jerusalem (ARIJ); 2013](http://vprofile.arij.org/qalqiliya/pdfs/vprofile/immatin_vp_en.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 44, PCBS 2017 locality table |
| 5 | 12 | شمال غرب مدينة جنين | [Palestinian Heritage Trail; التاريخ غير محدد](https://www.paltrails.ps/content/hike-trail/rummana-to-burqin.html)؛ locality/location paragraph or eastern-entry table<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 34, PCBS 2017 locality table |
| 6 | 12 | شمال غرب مدينة جنين | [Palestine Economic Policy Research Institute (MAS); التاريخ غير محدد](https://mas.ps/cached_uploads/download/migrated_files/20142210142134-1640016321.pdf)؛ printed page 16, Zububa locality paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 34, PCBS 2017 locality table |
| 7 | 11 | شمال مدينة جنين | [WAFA information center / Palestinian Electricity Transmission Company; التاريخ غير محدد](https://info.wafa.ps/pages/details/30667)؛ locality/location paragraph or eastern-entry table<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 34, PCBS 2017 locality table |
| 8 | 14 | شمال شرق مدينة طوباس | [Applied Research Institute – Jerusalem (ARIJ); 2006](http://vprofile.arij.org/tubas/?page=villages&mod=info&do=get_vp&id=97)؛ PDF page 3, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 38, PCBS 2017 locality table |
| 9 | 14 | شمال مدينة طوباس | [Applied Research Institute – Jerusalem (ARIJ); 2006](http://vprofile.arij.org/tubas/?page=villages&mod=info&do=get_vp&id=98)؛ PDF page 3, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 38, PCBS 2017 locality table |
| 10 | 13 | شمال مدينة طوباس | [Applied Research Institute – Jerusalem (ARIJ); 2006](http://vprofile.arij.org/tubas/?page=villages&mod=info&do=get_vp&id=104)؛ PDF page 3, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 38, PCBS 2017 locality table |
| 11 | 12 | شرق مدينة طولكرم | [Land Research Center (LRC), published by POICA; 2009](https://poica.org/2009/08/%D8%A3%D8%B9%D9%85%D8%A7%D9%84-%D8%AA%D9%88%D8%B3%D9%8A%D8%B9-%D9%81%D9%8A-%D9%85%D8%B3%D8%AA%D8%B9%D9%85%D8%B1%D8%A9-%D8%A3%D9%81%D9%86%D9%8A-%D8%AD%D9%8A%D9%81%D8%AA%D8%B3-%D8%B9%D9%84%D9%89/)؛ locality/location paragraph or eastern-entry table<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 39, PCBS 2017 locality table |
| 12 | 10 | التبعية للمحافظة فقط | [Palestinian Central Bureau of Statistics; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ PDF page 39, Table 4<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 39, PCBS 2017 locality table |
| 13 | 10 | التبعية للمحافظة فقط | [Palestinian Central Bureau of Statistics; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ PDF page 39, Table 4<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 39, PCBS 2017 locality table |
| 14 | 12 | شمال شرق مدينة قلقيلية | [Applied Research Institute – Jerusalem (ARIJ); 2013](http://vprofile.arij.org/qalqiliya/pdfs/vprofile/jit_vp_en.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 44, PCBS 2017 locality table |
| 15 | 13 | شمال شرق مدينة قلقيلية | [Applied Research Institute – Jerusalem (ARIJ); 2013](http://vprofile.arij.org/qalqiliya/pdfs/vprofile/kafqaddum-vp-en.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 44, PCBS 2017 locality table |
| 16 | 12 | شمال مدينة سلفيت | [Applied Research Institute – Jerusalem (ARIJ); 2013](http://vprofile.arij.org/salfit/pdfs/vprofile/Deir.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 46, PCBS 2017 locality table |
| 17 | 11 | شمال مدينة سلفيت | [Applied Research Institute – Jerusalem (ARIJ); 2013](http://vprofile.arij.org/salfit/pdfs/vprofile/Marda_vp_en.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 46, PCBS 2017 locality table |
| 18 | 12 | غرب مدينة سلفيت | [Applied Research Institute – Jerusalem (ARIJ); 2013](http://vprofile.arij.org/salfit/pdfs/vprofile/Kafr%20ad%20Dik_tp_en.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 46, PCBS 2017 locality table |
| 19 | 14 | غرب مدينة رام الله | [Applied Research Institute – Jerusalem (ARIJ); 2012](http://vprofile.arij.org/ramallah/pdfs/vprofile/Bi%27lin.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 49, PCBS 2017 locality table |
| 20 | 15 | غرب مدينة رام الله | [Applied Research Institute – Jerusalem (ARIJ); 2012](http://vprofile.arij.org/ramallah/pdfs/vprofile/Kafr%20Ni%27ma_vp_en.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 49, PCBS 2017 locality table |
| 21 | 15 | غرب مدينة رام الله | [Applied Research Institute – Jerusalem (ARIJ); 2012](http://vprofile.arij.org/ramallah/pdfs/vprofile/Beit_Sira_vp_en.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 49, PCBS 2017 locality table |
| 22 | 12 | شمال مدينة أريحا | [Applied Research Institute – Jerusalem (ARIJ); 2012](http://vprofile.arij.org/jericho/pdfs/vprofile/Al%20Jiftlik_en_FINAL.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 50, PCBS 2017 locality table |
| 23 | 12 | شمال مدينة أريحا | [Applied Research Institute – Jerusalem (ARIJ); 2012](http://vprofile.arij.org/jericho/pdfs/vprofile/Fasayil_vp_Final.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 50, PCBS 2017 locality table |
| 24 | 12 | شمال مدينة أريحا | [Applied Research Institute – Jerusalem (ARIJ); 2012](http://vprofile.arij.org/jericho/pdfs/vprofile/Az%20Zubeidat_en_Final.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 50, PCBS 2017 locality table |
| 25 | 13 | شمال غرب مدينة القدس | [Applied Research Institute – Jerusalem (ARIJ); 2012](http://vprofile.arij.org/jerusalem/pdfs/vprofile/Beit%20Duqqu_EN.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 51, PCBS 2017 locality table |
| 26 | 12 | شمال غرب مدينة القدس | [Applied Research Institute – Jerusalem (ARIJ); 2012](http://vprofile.arij.org/jerusalem/pdfs/vprofile/Al%20Qubeiba_EN.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 51, PCBS 2017 locality table |
| 27 | 13 | شمال غرب مدينة القدس | [Applied Research Institute – Jerusalem (ARIJ); 2012](http://vprofile.arij.org/jerusalem/pdfs/vprofile/Beit%20Surik_Tp_En.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 51, PCBS 2017 locality table |
| 28 | 14 | شمال غرب مدينة بيت لحم | [Applied Research Institute – Jerusalem (ARIJ); 2010](http://vprofile.arij.org/bethlehem/pdfs/VP/Battir_vp_en.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 53, PCBS 2017 locality table |
| 29 | 14 | جنوب غرب مدينة بيت لحم | [Applied Research Institute – Jerusalem (ARIJ); 2010](http://vprofile.arij.org/bethlehem/pdfs/VP/Artas_vp_en.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 53, PCBS 2017 locality table |
| 30 | 15 | جنوب غرب مدينة بيت لحم | [Applied Research Institute – Jerusalem (ARIJ); 2010](http://vprofile.arij.org/bethlehem/pdfs/VP/Wadi%20Fukin_vp_en.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 53, PCBS 2017 locality table |
| 31 | 11 | التبعية للمحافظة فقط | [Land Research Center (LRC), published by POICA; 2023](https://poica.org/2023/11/%D8%A7%D9%84%D8%AD%D8%B1%D8%A8-%D8%B9%D9%84%D9%89-%D9%82%D8%B7%D8%A7%D8%B9-%D8%BA%D8%B2%D8%A9-%D8%A7%D9%84%D9%85%D8%AD%D8%A7%D8%B5%D8%B1-%D8%AA%D9%84%D9%82%D9%8A-%D8%A8%D8%B8%D9%84%D8%A7%D9%84%D9%87/)؛ locality/location paragraph or eastern-entry table<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 55, PCBS 2017 locality table |
| 32 | 11 | التبعية للمحافظة فقط | [Applied Research Institute – Jerusalem (ARIJ); 2009](http://vprofile.arij.org/hebron/pdfs/Al%20Kum-Al%20Muwaraq-Beit%20Maqdum-humsa_pr_en.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 56, PCBS 2017 locality table |
| 33 | 11 | جنوب مدينة الخليل | [Applied Research Institute – Jerusalem (ARIJ); 2009](http://vprofile.arij.org/hebron/pdfs/Qalqas.pdf)؛ PDF page 5, location paragraph<br>[PCBS; 2019](https://www.pcbs.gov.ps/Downloads/book2498.pdf)؛ Physical PDF page 56, PCBS 2017 locality table |


## التحقق الفعلي والبذرة المستقبلية
- جميع الأوصاف الـ33 في PostgreSQL تساوي النصوص المراجعة. نجح فحص API عبر 119 طلب GET بجلسات READ ONLY؛ فُحصت النصوص في القائمة وتفاصيل وجغرافيا كل ID، مع البحث والتصفية والترقيم والجوار.
- بقيت IDs 1–33 والمحافظات الـ11 والإحداثيات والارتفاعات وكل القيم الأخرى كما هي. بقيت المصادر الـ34 وعلاقات الجوار الـ11 والطوابع الزمنية والتسلسلات دون تعديل.
- أثبتت المقارنة النهائية للقراءة فقط عدم تغير أي جدول أو تسلسل بعد فحص API. تقترح بذرة الإثراء صفر تحديثات ولا تعرض اختلافات نص وصف عن البيانات الحالية.
- تضع بذرة pilot النصوص الجديدة عند إنشاء السجلات المفقودة، بالبحث عن كود PCBS بدل افتراض ID رقمي. حُفظت قاعدة عدم تعديل السجلات الموجودة في تلك البذرة. اختُبر تثبيت فارغ يحصل على النصوص الـ33 نفسها ثم إعادة البذرة دون تغيير. وتستعمل بذرة الإثراء النصوص نفسها عند ملء الوصف NULL.
- اختُبر فشل بعد آخر تحديث والتراجع الكامل، وتعارض نص غير مراجع في آخر سجل والتراجع عن التحديثات السابقة، وحفظ بقية البيانات، والتكرار دون تعديل. النص السابق الذي يشبه SQL لم يُنفذ في الاختبارات أو القاعدة الفعلية.
| الفحص | النتيجة |
|---|---|
| npm.cmd test | 48 ناجحًا |
| npm.cmd run test:integration | 32 ناجحًا، كل مجموعة في قاعدة جديدة معزولة |
| npm.cmd run typecheck | ناجح |
| npm.cmd run build | ناجح |
| npm.cmd run test:typecheck | ناجح |
| npm.cmd run docs:validate | ناجح، 15 عملية OpenAPI |
| npm.cmd run perf:validate | 7 ناجحة |
| git diff --check | ناجح |
اختبارات PostgreSQL استخدمت خدمة مؤقتة على 127.0.0.1:55437، مشروع qaryati-description-rewrite-20261026، ولم تستخدم قاعدة التطوير للتجارب. تُنظف قواعد الاختبار وحاويته فقط؛ تُحفظ النسخة الاحتياطية.

## الملفات الخاصة بهذه الدفعة
الجديدة:
- prisma/data/west-bank-locality-descriptions.json — النصوص المراجعة والمقارنة والأدلة.
- prisma/pilot/locality-descriptions.ts — تحديث الوصف فقط مع المطابقة والتراجع.
- tests/integration/locality-descriptions.test.ts — اختبارات العملية والبذرة الجديدة المعزولة.
- docs/data/locality-description-rewrite.json — نتائج التطبيق والمقارنة والتحقق.
- docs/locality-descriptions.md — هذا التقرير.
المعدلة:
- prisma/data/west-bank-geography-enrichment.json — قيم description الحالية فقط.
- prisma/pilot/west-bank.ts — وضع النص المعتمد عند إنشاء سجل جديد، وحذف description من قائمة الحقول غير الموثقة.
- tests/integration/geography.test.ts — التحقق من وصف السجلات الجديدة وحفظ القديمة.
- tests/run-integration.cjs — تشغيل مجموعة الاختبار الجديدة في قاعدة منفصلة.
- docs/data/west-bank-geography-enrichment.md — عرض الأوصاف الحالية مع إبقاء المراجع وسجل الأحداث.
- docs/villages-geography-pilot-dataset.md — رابط التحديث وسلوك البذرة الجديد.
لم يتغير schema أو migrations أو وحدات التطبيق أو وحدات الزملاء أو تبعيات المشروع. لم يُنفذ commit أو push أو merge.
