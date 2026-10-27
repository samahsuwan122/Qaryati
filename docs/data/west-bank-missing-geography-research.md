# مراجعة المعلومات الجغرافية والإدارية الناقصة — 27 أكتوبر 2026

بحث وتقرير فقط، غير معتمد للتطبيق. جرت قراءة محمية بمعاملة READ ONLY للهدف المحلي 127.0.0.1:5433/qaryati_db. لم تتغير PostgreSQL أو البذور أو المخطط أو المهاجرات. ملف JSON المرافق سجل بحث، وليس ملف seed. لم تُنشأ تجمعات أو مصادر أو علاقات جديدة.

الحالة المقروءة: 33 تجمعًا، 11 محافظة، 34 مصدرًا، 11 علاقة جوار، صفر أسماء إضافية؛ 23 ارتفاعًا محفوظًا. name_origin وlocal_administration وland_area فارغة في الـ33. مطابقة الهوية بالمعرف الحقيقي الحالي، رمز PCBS، الاسم والمحافظة؛ لم تُستخدم معرفات التقارير التاريخية القديمة.

المقارنة أدناه تعرض ارتفاعًا محفوظًا أو مقترحًا، ومساحة تاريخية موثقة بالمصدر، **ولا تمثل بيانات مطبقة**. الارتفاع بالمتر نسبة إلى سطح البحر، وليس بالضرورة ارتفاع نقطة الإحداثيات. المساحة بالدونم المتري، والإجمالي مختلف عن المساحة المبنية. جميع مقترحات land_area للكتابة تبقى NULL إلى حين الاتفاق على وحدة التطبيق ونطاق القياس.

الإدارة من [دليل لجنة الانتخابات 2025](https://www.elections.ps/Portals/0/dalel2025.pdf)، المتاح أيضًا بصيغة [Excel](https://www.elections.ps/Portals/0/dalel2025ex.xlsx). الدليل أُعد بالتعاون مع الحكم المحلي وPCBS، ويربط التجمع بهيئته، وليس فقط بتطابق الاسم. هذه حالة إصدار 2025، لا ضمان لعدم حدوث تعديل لاحق. لا يتغير administrative_area_id، الذي يمثل المحافظة. لا تساوي البلدية تلقائيًا تصنيف حضري في تعداد 2017.

## جدول التجمعات الـ33

NULL: لا قيمة مقترحة آمنة. «جديد»: ملء حقل ارتفاع فارغ فقط. «مشروط»: تعارض في عنوان جدول المصدر. أصل الاسم للصفوف غير إرطاس يبقى NULL؛ أسباب الاستبعاد الفردية في سجل الأدلة أدناه.

| ID | التجمع | أصل الاسم المقترح | الإدارة المحلية | الارتفاع م | إجمالي الأراضي بالدونم | حالة التحقق |
|---|---|---|---|---:|---:|---|
| 1 | بيت فوريك | NULL | بلدية بيت فوريك | 520 | 28,552 | ارتفاع محفوظ؛ مساحة تاريخية |
| 2 | جماعين | NULL | بلدية جماعين | 542 | 19,420 | ارتفاع محفوظ؛ مساحة تاريخية |
| 3 | حوارة | NULL | بلدية حوارة | 503 | 8,398 | ارتفاع محفوظ؛ مساحة تاريخية |
| 4 | إماتين | NULL | مجلس قروي إماتين | NULL | NULL | ارتفاع معلّق؛ الإجمالي غير محسوم |
| 5 | جيت | NULL | مجلس قروي جيت | 501 | 6,354 | ارتفاع محفوظ؛ مساحة تاريخية |
| 6 | كفر قدوم | NULL | مجلس قروي كفر قدوم | 379 | 18,783 | ارتفاع محفوظ؛ مساحة تاريخية |
| 7 | رمانة | NULL | مجلس قروي رمانة | NULL | 9,650 | ارتفاع معلّق؛ مساحة تاريخية |
| 8 | زبوبا | NULL | مجلس قروي زبوبا | 100 | 1,750 | ارتفاع جديد؛ مساحة تاريخية |
| 9 | الجلمة | NULL | مجلس قروي الجلمة | 120 | 3,700 | ارتفاع جديد؛ مساحة تاريخية |
| 10 | بردلة | NULL | مجلس قروي بردلة | -71 | 20,000 | ارتفاع محفوظ؛ مساحة تاريخية |
| 11 | عين البيضا | NULL | مجلس قروي عين البيضا | -166 | 15,000 | ارتفاع محفوظ؛ مساحة تاريخية |
| 12 | تياسير | NULL | مجلس قروي تياسير | 300 | 26,000 | ارتفاع محفوظ؛ مساحة تاريخية |
| 13 | كفر اللبد | NULL | بلدية كفر اللبد | 320 | NULL | ارتفاع جديد؛ الإجمالي غير محسوم |
| 14 | كفا | NULL | بلدية طولكرم | 150 | NULL | ارتفاع جديد؛ الإجمالي غير محسوم |
| 15 | إكتابا | NULL | مجلس قروي إكتابا | 170 | NULL | ارتفاع جديد؛ الإجمالي غير محسوم |
| 16 | دير إستيا | NULL | بلدية دير إستيا | 379 | 34,129 | ارتفاع محفوظ؛ مساحة تاريخية |
| 17 | مردا | NULL | مجلس قروي مردا | 449 | 8,816 | ارتفاع محفوظ؛ مساحة تاريخية |
| 18 | كفر الديك | NULL | بلدية كفر الديك | 375 | 15,529 | ارتفاع محفوظ؛ مساحة تاريخية |
| 19 | بلعين | NULL | مجلس قروي بلعين | 350 | 4,659 | ارتفاع محفوظ؛ مساحة تاريخية |
| 20 | كفر نعمة | NULL | مجلس قروي كفر نعمة | 494 | 8,191 | ارتفاع محفوظ؛ مساحة تاريخية |
| 21 | بيت سيرا | NULL | مجلس قروي بيت سيرا | 285 | 5,614 | ارتفاع محفوظ؛ مساحة تاريخية |
| 22 | الجفتلك | NULL | مجلس قروي الجفتلك | -189 | 185,032 | ارتفاع محفوظ؛ مساحة تاريخية |
| 23 | فصايل | NULL | مجلس قروي فصايل | -281 | 46,826 | ارتفاع محفوظ؛ مساحة تاريخية |
| 24 | الزبيدات | NULL | مجلس قروي الزبيدات | -275 | 4,123 | ارتفاع محفوظ؛ مساحة تاريخية |
| 25 | بيت دقو | NULL | مجلس قروي بيت دقو | 664 | 5,512 | ارتفاع محفوظ؛ مساحة تاريخية |
| 26 | القبيبة | NULL | بلدية القبيبة | 751 | 2,160 | ارتفاع محفوظ؛ مساحة تاريخية |
| 27 | بيت سوريك | NULL | بلدية بيت سوريك | NULL | 5,778 | ارتفاع معلّق؛ مساحة تاريخية |
| 28 | بتير | NULL | بلدية بتير | 761 | 6,795 | ارتفاع محفوظ؛ مساحة مشروطة |
| 29 | إرطاس | اسمها مشتق من «هورتوس» اللاتينية، ومعناها الحديقة. | مجلس قروي إرطاس | 732 | 3,514 | ارتفاع محفوظ؛ مساحة تاريخية |
| 30 | وادي فوكين | NULL | مجلس قروي وادي فوكين | 643 | 3,262 | ارتفاع محفوظ؛ مساحة تاريخية |
| 31 | بيت عينون | NULL | بلدية سعير | 960 | NULL | ارتفاع جديد؛ الإجمالي غير محسوم |
| 32 | بيت مقدوم | NULL | بلدية الكوم المورق | 450 | NULL | ارتفاع جديد؛ الإجمالي غير محسوم |
| 33 | قلقس | NULL | بلدية الخليل | 850 (مختلف عليه) | 7,000 | تعارض ارتفاع محفوظ؛ مساحة تاريخية |

## أدلة كل تجمع ومقارنة الحقول

روابط الصفحات أدناه تشير إلى الصفحة الفعلية داخل PDF (العد من 1). لا تُستخدم أرقام صفحات دليل لجنة الانتخابات المطبوعة بديلًا لها. في Excel: ورقة «المحافظات»، ملف XML ‏xl/worksheets/sheet3.xml، رمز التجمع في J والاسم في I، واسم/نوع/رمز الهيئة في C/E/F؛ الخلايا المدمجة موروثة من صف الهيئة الصحيح. تفصيل الصف والرمز والقيم الحالية/المقترحة في JSON.

| ID | الهيئة: صفحة PDF / صف Excel | مصدر الارتفاع | مصدر المساحة والنطاق | أصل الاسم: سبب NULL أو الدليل |
|---|---|---|---|---|
| 1 | [ص19](https://www.elections.ps/Portals/0/dalel2025.pdf#page=19) / صف 183؛ رمز 151090 | [أريج 520، ص5](http://vprofile.arij.org/nablus/pdfs/vprofile/Beit%20Furik_vp_en.pdf#page=5) | [أريج ص5: إجمالي 28,552 / مبني NULL](http://vprofile.arij.org/nablus/pdfs/vprofile/Beit%20Furik_vp_en.pdf#page=5)؛ حدود الهيئات المحلية 2011؛ ملف أريج 2014 | روايتان متنافستان: فينيقية وكنعانية. [الرواية المستبعدة](http://vprofile.arij.org/nablus/pdfs/vprofile/Beit%20Furik_vp_en.pdf#page=6) |
| 2 | [ص19](https://www.elections.ps/Portals/0/dalel2025.pdf#page=19) / صف 191؛ رمز 151245 | [أريج 542، ص5](http://vprofile.arij.org/nablus/pdfs/vprofile/Jamma%27in_vp_en.pdf#page=5) | [أريج ص5: إجمالي 19,420 / مبني NULL](http://vprofile.arij.org/nablus/pdfs/vprofile/Jamma%27in_vp_en.pdf#page=5)؛ حدود الهيئات المحلية 2011؛ ملف أريج 2014 | روايتا اجتماع العلماء والجيوش غير محسومتين. [الرواية المستبعدة](http://vprofile.arij.org/nablus/pdfs/vprofile/Jamma%27in_vp_en.pdf#page=6) |
| 3 | [ص19](https://www.elections.ps/Portals/0/dalel2025.pdf#page=19) / صف 193؛ رمز 151185 | [أريج 503، ص5](http://vprofile.arij.org/nablus/pdfs/vprofile/Huwwara_tp_en.pdf#page=5) | [أريج ص5: إجمالي 8,398 / مبني NULL](http://vprofile.arij.org/nablus/pdfs/vprofile/Huwwara_tp_en.pdf#page=5)؛ حدود الهيئات المحلية 2011؛ ملف أريج 2014 | اشتقاق سرياني/تربة بيضاء منقول بلا تأييد مستقل. [الرواية المستبعدة](http://vprofile.arij.org/nablus/pdfs/vprofile/Huwwara_tp_en.pdf#page=6) |
| 4 | [ص22](https://www.elections.ps/Portals/0/dalel2025.pdf#page=22) / صف 243؛ رمز 201020 | [أريج 432–518 m، ص5](http://vprofile.arij.org/qalqiliya/pdfs/vprofile/immatin_vp_en.pdf#page=5) | [أريج ص12: إجمالي 9,003 / مبني 360](http://vprofile.arij.org/qalqiliya/pdfs/vprofile/immatin_vp_en.pdf#page=12)؛ 9003 دونم في ملف إماتين وفرعتا القديم؛ لا تثبت مساحة إماتين وحدها بعد الفصل الإداري. | روايتا المكان المرتفع وأمتين متعارضتان. [الرواية المستبعدة](http://vprofile.arij.org/qalqiliya/pdfs/vprofile/immatin_vp_en.pdf#page=6) |
| 5 | [ص22](https://www.elections.ps/Portals/0/dalel2025.pdf#page=22) / صف 247؛ رمز 200945 | [أريج 501، ص5](http://vprofile.arij.org/qalqiliya/pdfs/vprofile/jit_vp_en.pdf#page=5) | [أريج ص11: إجمالي 6,354 / مبني 222](http://vprofile.arij.org/qalqiliya/pdfs/vprofile/jit_vp_en.pdf#page=11)؛ ARIJ GIS 2013 | اشتقاق لاتيني مزعوم غير مؤيد لغويًا. [الرواية المستبعدة](http://vprofile.arij.org/qalqiliya/pdfs/vprofile/jit_vp_en.pdf#page=6) |
| 6 | [ص23](https://www.elections.ps/Portals/0/dalel2025.pdf#page=23) / صف 271؛ رمز 200925 | [أريج 379، ص5](http://vprofile.arij.org/qalqiliya/pdfs/vprofile/kafqaddum-vp-en.pdf#page=5) | [أريج ص11: إجمالي 18,783 / مبني 396](http://vprofile.arij.org/qalqiliya/pdfs/vprofile/kafqaddum-vp-en.pdf#page=11)؛ ARIJ GIS 2013 | الاشتقاق السرياني محتمل لا محسوم. [الرواية المستبعدة](http://vprofile.arij.org/qalqiliya/pdfs/vprofile/kafqaddum-vp-en.pdf#page=6) |
| 7 | [ص11](https://www.elections.ps/Portals/0/dalel2025.pdf#page=11) / صف 48؛ رمز 010010 | [PCBS 150، ص23](https://www.pcbs.gov.ps/Downloads/book608.pdf#page=23)؛ [دليل المسارات 170](https://www.mahmiyat.ps/uploads/HSF_Guidebook_NC.pdf) | [PCBS ص23: إجمالي 9,650 / مبني 224.2](https://www.pcbs.gov.ps/Downloads/book608.pdf#page=23)؛ دليل PCBS التاريخي؛ ليست مساحة ما قبل 1949 | روايتا الرمان والزيتون الروماني غير محسومتين. |
| 8 | [ص11](https://www.elections.ps/Portals/0/dalel2025.pdf#page=11) / صف 52؛ رمز 010005 | [PCBS 100، ص21](https://www.pcbs.gov.ps/Downloads/book608.pdf#page=21) | [PCBS ص21: إجمالي 1,750 / مبني 253](https://www.pcbs.gov.ps/Downloads/book608.pdf#page=21)؛ دليل PCBS التاريخي | لم يثبت أصل التسمية في المصادر المراجعة. |
| 9 | [ص10](https://www.elections.ps/Portals/0/dalel2025.pdf#page=10) / صف 5؛ رمز 010030 | [PCBS 120، ص31](https://www.pcbs.gov.ps/Downloads/book608.pdf#page=31) | [PCBS ص31: إجمالي 3,700 / مبني 353](https://www.pcbs.gov.ps/Downloads/book608.pdf#page=31)؛ دليل PCBS التاريخي | لم يثبت أصل التسمية في المصادر المراجعة. |
| 10 | [ص14](https://www.elections.ps/Portals/0/dalel2025.pdf#page=14) / صف 104؛ رمز 050420 | [أريج -71، ص3](http://vprofile.arij.org/tubas/?page=villages&mod=info&do=get_vp&id=97#page=3) | [أريج ص3: إجمالي 20,000 / مبني 480](http://vprofile.arij.org/tubas/?page=villages&mod=info&do=get_vp&id=97#page=3)؛ أريج 2006 | رواية بردويل الأمير غير مؤيدة بسجل تسمية. [الرواية المستبعدة](http://vprofile.arij.org/tubas/?page=villages&mod=info&do=get_vp&id=97#page=4) |
| 11 | [ص14](https://www.elections.ps/Portals/0/dalel2025.pdf#page=14) / صف 115؛ رمز 050450 | [أريج -166، ص3](http://vprofile.arij.org/tubas/?page=villages&mod=info&do=get_vp&id=98#page=3) | [أريج ص3: إجمالي 15,000 / مبني 480](http://vprofile.arij.org/tubas/?page=villages&mod=info&do=get_vp&id=98#page=3)؛ أريج 2006 | ارتباط الاسم بالعين رواية محلية دون تثبيت تاريخ التسمية. [الرواية المستبعدة](http://vprofile.arij.org/tubas/?page=villages&mod=info&do=get_vp&id=98#page=4) |
| 12 | [ص14](https://www.elections.ps/Portals/0/dalel2025.pdf#page=14) / صف 105؛ رمز 050550 | [أريج 300، ص3](http://vprofile.arij.org/tubas/?page=villages&mod=info&do=get_vp&id=104#page=3) | [أريج ص3: إجمالي 26,000 / مبني 500](http://vprofile.arij.org/tubas/?page=villages&mod=info&do=get_vp&id=104#page=3)؛ أريج 2006 | الاشتقاق الكنعاني المنقول غير مؤيد لغويًا. [الرواية المستبعدة](http://vprofile.arij.org/tubas/?page=villages&mod=info&do=get_vp&id=104#page=4) |
| 13 | [ص17](https://www.elections.ps/Portals/0/dalel2025.pdf#page=17) / صف 157؛ رمز 100690 | [PCBS 320، ص73](https://www.pcbs.gov.ps/Downloads/book619.pdf#page=73) | [PCBS ص73: إجمالي 14,757 / مبني 368](https://www.pcbs.gov.ps/Downloads/book619.pdf#page=73)؛ [LRC: إجمالي 11,917 / مبني 732](https://poica.org/2009/08/%D8%A3%D8%B9%D9%85%D8%A7%D9%84-%D8%AA%D9%88%D8%B3%D9%8A%D8%B9-%D9%81%D9%8A-%D9%85%D8%B3%D8%AA%D8%B9%D9%85%D8%B1%D8%A9-%D8%A3%D9%81%D9%86%D9%8A-%D8%AD%D9%8A%D9%81%D8%AA%D8%B3-%D8%B9%D9%84%D9%89/)؛ 14757 دونم في PCBS مقابل 11917 دونم في LRC 2009؛ نطاق وتاريخ مختلفان محتملان، فلا يُختار أحدهما تلقائيًا. | لم يثبت أصل التسمية في المصادر المراجعة. |
| 14 | [ص16](https://www.elections.ps/Portals/0/dalel2025.pdf#page=16) / صف 144؛ رمز 100710 | [PCBS 150، ص76](https://www.pcbs.gov.ps/Downloads/book619.pdf#page=76) | [PCBS ص76: إجمالي NULL / مبني NULL](https://www.pcbs.gov.ps/Downloads/book619.pdf#page=76)؛ لم تثبت مساحة إجمالية في المصادر المراجعة. | لم يثبت أصل التسمية في المصادر المراجعة. |
| 15 | [ص16](https://www.elections.ps/Portals/0/dalel2025.pdf#page=16) / صف 121؛ رمز 100595 | [PCBS 170، ص52](https://www.pcbs.gov.ps/Downloads/book619.pdf#page=52) | [PCBS ص52: إجمالي NULL / مبني 177](https://www.pcbs.gov.ps/Downloads/book619.pdf#page=52)؛ 177 دونم مساحة مبنية فقط؛ المساحة الإجمالية غير مثبتة. | لم يثبت أصل التسمية في المصادر المراجعة. |
| 16 | [ص25](https://www.elections.ps/Portals/0/dalel2025.pdf#page=25) / صف 281؛ رمز 251250 | [أريج 379، ص5](http://vprofile.arij.org/salfit/pdfs/vprofile/Deir.pdf#page=5) | [أريج ص11: إجمالي 34,129 / مبني 492](http://vprofile.arij.org/salfit/pdfs/vprofile/Deir.pdf#page=11)؛ ARIJ GIS 2012 | الاشتقاق السرياني مصاغ كاحتمال. [الرواية المستبعدة](http://vprofile.arij.org/salfit/pdfs/vprofile/Deir.pdf#page=6) |
| 17 | [ص25](https://www.elections.ps/Portals/0/dalel2025.pdf#page=25) / صف 293؛ رمز 251300 | [أريج 449، ص5](http://vprofile.arij.org/salfit/pdfs/vprofile/Marda_vp_en.pdf#page=5) | [أريج ص12: إجمالي 8,816 / مبني 279](http://vprofile.arij.org/salfit/pdfs/vprofile/Marda_vp_en.pdf#page=12)؛ ARIJ GIS 2012 | تفسيرات لغوية متنافسة. [الرواية المستبعدة](http://vprofile.arij.org/salfit/pdfs/vprofile/Marda_vp_en.pdf#page=6) |
| 18 | [ص25](https://www.elections.ps/Portals/0/dalel2025.pdf#page=25) / صف 291؛ رمز 251425 | [أريج 375، ص5](http://vprofile.arij.org/salfit/pdfs/vprofile/Kafr%20ad%20Dik_tp_en.pdf#page=5) | [أريج ص11: إجمالي 15,529 / مبني 621](http://vprofile.arij.org/salfit/pdfs/vprofile/Kafr%20ad%20Dik_tp_en.pdf#page=11)؛ ARIJ GIS 2012 | قصة صاحب اسم الديك منقولة دون تأييد مستقل. [الرواية المستبعدة](http://vprofile.arij.org/salfit/pdfs/vprofile/Kafr%20ad%20Dik_tp_en.pdf#page=6) |
| 19 | [ص27](https://www.elections.ps/Portals/0/dalel2025.pdf#page=27) / صف 315؛ رمز 301760 | [أريج 350، ص5](http://vprofile.arij.org/ramallah/pdfs/vprofile/Bi%27lin.pdf#page=5) | [أريج ص11: إجمالي 4,659 / مبني 390](http://vprofile.arij.org/ramallah/pdfs/vprofile/Bi%27lin.pdf#page=11)؛ ARIJ GIS 2012 | قصة القائد الروماني غير مسندة بمرجع تاريخي محدد. [الرواية المستبعدة](http://vprofile.arij.org/ramallah/pdfs/vprofile/Bi%27lin.pdf#page=6) |
| 20 | [ص29](https://www.elections.ps/Portals/0/dalel2025.pdf#page=29) / صف 376؛ رمز 301755 | [أريج 494، ص5](http://vprofile.arij.org/ramallah/pdfs/vprofile/Kafr%20Ni%27ma_vp_en.pdf#page=5) | [أريج ص11: إجمالي 8,191 / مبني 860](http://vprofile.arij.org/ramallah/pdfs/vprofile/Kafr%20Ni%27ma_vp_en.pdf#page=11)؛ ARIJ GIS 2012 | قصة الزعيم نعمة غير مؤيدة بسجل مستقل. [الرواية المستبعدة](http://vprofile.arij.org/ramallah/pdfs/vprofile/Kafr%20Ni%27ma_vp_en.pdf#page=6) |
| 21 | [ص27](https://www.elections.ps/Portals/0/dalel2025.pdf#page=27) / صف 318؛ رمز 301850 | [أريج 285، ص5](http://vprofile.arij.org/ramallah/pdfs/vprofile/Beit_Sira_vp_en.pdf#page=5) | [أريج ص11: إجمالي 5,614 / مبني 357](http://vprofile.arij.org/ramallah/pdfs/vprofile/Beit_Sira_vp_en.pdf#page=11)؛ ARIJ GIS 2012 | روايات القوافل والاشتقاق الآرامي واليوناني غير محسومة. [الرواية المستبعدة](http://vprofile.arij.org/ramallah/pdfs/vprofile/Beit_Sira_vp_en.pdf#page=6) |
| 22 | [ص31](https://www.elections.ps/Portals/0/dalel2025.pdf#page=31) / صف 389؛ رمز 351140 | [أريج -189، ص5](http://vprofile.arij.org/jericho/pdfs/vprofile/Al%20Jiftlik_en_FINAL.pdf#page=5) | [أريج ص11: إجمالي 185,032 / مبني 972](http://vprofile.arij.org/jericho/pdfs/vprofile/Al%20Jiftlik_en_FINAL.pdf#page=11)؛ ARIJ GIS 2011 | المعنى المعجمي التركي لا يثبت وحده واقعة تسمية التجمع. [الرواية المستبعدة](http://vprofile.arij.org/jericho/pdfs/vprofile/Al%20Jiftlik_en_FINAL.pdf#page=6) |
| 23 | [ص31](https://www.elections.ps/Portals/0/dalel2025.pdf#page=31) / صف 394؛ رمز 351510 | [أريج -281، ص5](http://vprofile.arij.org/jericho/pdfs/vprofile/Fasayil_vp_Final.pdf#page=5) | [أريج ص11: إجمالي 46,826 / مبني 322](http://vprofile.arij.org/jericho/pdfs/vprofile/Fasayil_vp_Final.pdf#page=11)؛ ARIJ GIS 2011؛ خطأ فرعي في عنوان مجموع الأراضي الصالحة للزراعة لا يغيّر الإجمالي المتطابق مع الفقرة | رواية فرق الخيل غير مؤيدة؛ لا يُفترض تطابق التجمع مع موقع أثري قديم. [الرواية المستبعدة](http://vprofile.arij.org/jericho/pdfs/vprofile/Fasayil_vp_Final.pdf#page=6) |
| 24 | [ص31](https://www.elections.ps/Portals/0/dalel2025.pdf#page=31) / صف 390؛ رمز 351110 | [أريج -275، ص5](http://vprofile.arij.org/jericho/pdfs/vprofile/Az%20Zubeidat_en_Final.pdf#page=5) | [أريج ص11: إجمالي 4,123 / مبني 131](http://vprofile.arij.org/jericho/pdfs/vprofile/Az%20Zubeidat_en_Final.pdf#page=11)؛ ARIJ GIS 2011 | نسبة الاسم للعشيرة منقولة؛ لم يثبت تاريخ التسمية استقلالًا. [الرواية المستبعدة](http://vprofile.arij.org/jericho/pdfs/vprofile/Az%20Zubeidat_en_Final.pdf#page=6) |
| 25 | [ص33](https://www.elections.ps/Portals/0/dalel2025.pdf#page=33) / صف 416؛ رمز 401930 | [أريج 664، ص5](http://vprofile.arij.org/jerusalem/pdfs/vprofile/Beit%20Duqqu_EN.pdf#page=5) | [أريج ص11: إجمالي 5,512 / مبني 206](http://vprofile.arij.org/jerusalem/pdfs/vprofile/Beit%20Duqqu_EN.pdf#page=11)؛ ARIJ GIS 2012 | قصة المؤسس الدقاق غير مؤيدة بسجل تأسيس. [الرواية المستبعدة](http://vprofile.arij.org/jerusalem/pdfs/vprofile/Beit%20Duqqu_EN.pdf#page=6) |
| 26 | [ص33](https://www.elections.ps/Portals/0/dalel2025.pdf#page=33) / صف 410؛ رمز 401980 | [أريج 751، ص5](http://vprofile.arij.org/jerusalem/pdfs/vprofile/Al%20Qubeiba_EN.pdf#page=5) | [أريج ص11: إجمالي 2,160 / مبني 535](http://vprofile.arij.org/jerusalem/pdfs/vprofile/Al%20Qubeiba_EN.pdf#page=11)؛ ARIJ GIS 2012 | اشتقاق القباب مطروح كاحتمال. [الرواية المستبعدة](http://vprofile.arij.org/jerusalem/pdfs/vprofile/Al%20Qubeiba_EN.pdf#page=6) |
| 27 | [ص33](https://www.elections.ps/Portals/0/dalel2025.pdf#page=33) / صف 417؛ رمز 402020 | [أريج 829 m below sea level (suspect sign)، ص5](http://vprofile.arij.org/jerusalem/pdfs/vprofile/Beit%20Surik_Tp_En.pdf#page=5) | [أريج ص11: إجمالي 5,778 / مبني 315](http://vprofile.arij.org/jerusalem/pdfs/vprofile/Beit%20Surik_Tp_En.pdf#page=11)؛ ARIJ GIS 2012 | لم يثبت أصل التسمية في المصادر المراجعة. |
| 28 | [ص35](https://www.elections.ps/Portals/0/dalel2025.pdf#page=35) / صف 448؛ رمز 452175 | [أريج 761، ص5](http://vprofile.arij.org/bethlehem/pdfs/VP/Battir_vp_en.pdf#page=5) | [أريج ص11: إجمالي 6,795 / مبني 159](http://vprofile.arij.org/bethlehem/pdfs/VP/Battir_vp_en.pdf#page=11)؛ ARIJ GIS 2008؛ فقرة بتير صريحة لكن عنوان جدول الاستعمالات يسمي وادي رحال خطأً؛ رقم مشروط بتأييد إضافي | روايتا باتارا وبيت الطيور غير محسومتين. [الرواية المستبعدة](http://vprofile.arij.org/bethlehem/pdfs/VP/Battir_vp_en.pdf#page=6) |
| 29 | [ص35](https://www.elections.ps/Portals/0/dalel2025.pdf#page=35) / صف 446؛ رمز 452300 | [أريج 732، ص5](http://vprofile.arij.org/bethlehem/pdfs/VP/Artas_vp_en.pdf#page=5) | [أريج ص11: إجمالي 3,514 / مبني 180](http://vprofile.arij.org/bethlehem/pdfs/VP/Artas_vp_en.pdf#page=11)؛ ARIJ GIS 2008 | [2009 ص2](https://ciaotest.cc.columbia.edu/journals/jps/v38i4/f_0025852_21144.pdf#page=2)؛ [2014 ص1](https://www.fime.fi/wp-content/uploads/2017/02/Levant-Letters-1-2014.pdf#page=1) |
| 30 | [ص36](https://www.elections.ps/Portals/0/dalel2025.pdf#page=36) / صف 485؛ رمز 452235 | [أريج 643، ص5](http://vprofile.arij.org/bethlehem/pdfs/VP/Wadi%20Fukin_vp_en.pdf#page=5) | [أريج ص11: إجمالي 3,262 / مبني 51](http://vprofile.arij.org/bethlehem/pdfs/VP/Wadi%20Fukin_vp_en.pdf#page=11)؛ ARIJ GIS 2009 | سلسلة اشتقاق آرامي بلا مرجع لغوي محدد. [الرواية المستبعدة](http://vprofile.arij.org/bethlehem/pdfs/VP/Wadi%20Fukin_vp_en.pdf#page=6) |
| 31 | [ص41](https://www.elections.ps/Portals/0/dalel2025.pdf#page=41) / صف 590؛ رمز 502680 | [PCBS 960، ص82](https://www.pcbs.gov.ps/Downloads/book627.pdf#page=82) | [PCBS ص82: إجمالي NULL / مبني 225](https://www.pcbs.gov.ps/Downloads/book627.pdf#page=82)؛ 225 دونم مساحة مبنية فقط؛ المساحة الإجمالية غير مثبتة. | لم يثبت أصل التسمية في المصادر المراجعة. |
| 32 | [ص39](https://www.elections.ps/Portals/0/dalel2025.pdf#page=39) / صف 534؛ رمز 502765 | [PCBS 450، ص100](https://www.pcbs.gov.ps/Downloads/book627.pdf#page=100) | [PCBS ص100: إجمالي NULL / مبني 133](https://www.pcbs.gov.ps/Downloads/book627.pdf#page=100)؛ [أريج ص5: إجمالي 7,000 / مبني 400](http://vprofile.arij.org/hebron/pdfs/Al%20Kum-Al%20Muwaraq-Beit%20Maqdum-humsa_pr_en.pdf#page=5)؛ 133 دونم مساحة مبنية في PCBS؛ 7000 دونم في أريج مجموع أربع تجمعات، وليست مساحة بيت مقدوم منفردة. | لم يثبت أصل التسمية في المصادر المراجعة. |
| 33 | [ص38](https://www.elections.ps/Portals/0/dalel2025.pdf#page=38) / صف 505؛ رمز 502855 | [أريج 850، ص5](http://vprofile.arij.org/hebron/pdfs/Qalqas.pdf#page=5)؛ [PCBS 860، ص131](https://www.pcbs.gov.ps/Downloads/book627.pdf#page=131) | [أريج ص5: إجمالي 7,000 / مبني 300](http://vprofile.arij.org/hebron/pdfs/Qalqas.pdf#page=5)؛ أريج 2009 | لم يثبت أصل التسمية في المصادر المراجعة. |

## القياسات والتعارضات

- جميع الارتفاعات الـ23 الحالية تطابق الأرقام المرئية في ملفات أريج ذات البصمات المطابقة للسجل السابق. لا يثبت ذلك دقتها المساحية الحالية أو أن موضع القياس هو نقطة الإحداثيات. لا تصحيح تلقائي لأي قيمة محفوظة.
- الارتفاعات الجديدة المقترحة: زبوبا 100، الجلمة 120، كفر اللبد 320، كفا 150، إكتابا 170، بيت عينون 960، بيت مقدوم 450 مترًا؛ من أدلة PCBS التاريخية المحددة لكل صف.
- رمانة: 150 مترًا في [PCBS ص23](https://www.pcbs.gov.ps/Downloads/book608.pdf#page=23)، مقابل 170 في [دليل المسارات، ص26 المطبوعة](https://www.mahmiyat.ps/uploads/HSF_Guidebook_NC.pdf)؛ تبقى NULL لحين تحديد موضع/مرجع القياس.
- قلقس: المحفوظ 850 في أريج 2009، مقابل [860 في PCBS ص131](https://www.pcbs.gov.ps/Downloads/book627.pdf#page=131). كلاهما موثق؛ لا دليل يكفي لوصف 850 بأنه خطأ أو لاستبداله.
- إماتين: نطاق 432–518 مترًا و9003 دونم في ملف إماتين وفرعتا قبل الفصل. لا يبرران رقمًا مفردًا لإماتين الحالية. دليل 2025 يفصل الهيئتين.
- بيت سوريك: نص أريج يذكر 829 مترًا تحت سطح البحر؛ إشارة مشكوك فيها، ولا يُفترض +829 دون مصدر مستقل. تبقى NULL.
- بيت مقدوم: 450 مترًا للتجمع في PCBS؛ 400 متر و7000 دونم في أريج تمثل مجموعة الكوم/المورق/بيت مقدوم/حمصة، وليست قيمة منفردة لبيت مقدوم. المبني المنفرد 133 دونم لا يُستعمل كمساحة إجمالية.
- كفر اللبد: 14757 دونم (PCBS) مقابل 11917 (LRC، 2009)؛ المبني 368 مقابل 732. تغير النطاق أو التاريخ محتمل ولم يثبت؛ تبقى المساحة المقترحة NULL.
- بتير: فقرة الموقع والاستعمالات تذكر 6795 دونم بوضوح، لكن عنوان جدول الاستعمالات يقول Wadi Rahhal. سُجل الرقم مشروطًا لا جاهزًا للتطبيق، ويحتاج تأييدًا مستقلًا.
- فصايل: إجمالي 46826 متطابق بين الفقرة والجدول؛ عنوان مجموع جزئي للأرض الصالحة للزراعة لا يطابق جمع فئاته. لا يُنقل ذلك المجموع الجزئي كحقيقة موثقة.
- إرطاس: 3514 دونم من استعمالات أريج GIS 2008؛ أرقام أقدم في منشورات أخرى قد تعتمد حدودًا مختلفة، فلا تُستعمل لادعاء تغير مساحة مسجل. الرقم تاريخي وليس مساحة مساحية حالية.
- تصحيح أخطاء قراءة PDF قبل التقرير: بيت فوريك 28552 لا 255882؛ حوارة 8398 لا 8938؛ بيت سيرا 5614 دونم والمبني 357. تمت قراءة الأرقام من الصور، وليس من استخراج النص ذي الخط المشفر. البذور والسجلات التاريخية السابقة لم تُعدّل.

وحدة land_area في Prisma هي Decimal(10,2) دون تعريف وحدة في المخطط أو عقد API أو قرار تطبيق مشترك. [الدونم المتري = 1000 م²](https://www.pcbs.gov.ps/Downloads/book326.pdf)، والدونم = 0.001 كم². لا تعتمد وحدة جديدة هنا: مثلًا الجفتلك 185032 دونم = 185032000 م²، وهذا يتجاوز سقف Decimal(10,2) إذا اختير م²؛ و28552 دونم = 28.552 كم²، وتخزين 28.55 يفقد دقة دونمين. يلزم قرار وحدة/دقة/نطاق قبل أي seed للمساحة، دون تعديل المخطط في هذه المرحلة.

## الأسماء الإضافية المقترحة

| ID | الاسم | النوع | الدليل | القيد |
|---|---|---|---|---|
| 3 | Huwwara | transliteration / en | [Table 5, PCBS locality 151185](https://www.pcbs.gov.ps/Downloads/book2498.pdf#page=42) | تهجئة إنجليزية للاسم الحالي، وليست اسمًا تاريخيًا. |
| 8 | زبوبة | alternative_spelling / ar | [عنوان التجمع](https://www.pcbs.gov.ps/Downloads/book608.pdf#page=21) | تهجئة في دليل أقدم للتجمع نفسه؛ ليست إثباتًا لتغيير تاريخي للاسم. |
| 11 | عين البيضاء | alternative_spelling / ar | [جدول دائرة طوباس، عين البيضاء](https://www.elections.ps/tabid/828/language/ar-PS/Default.aspx) | تهجئة عربية موثقة؛ لا تعني هيئة إدارية مختلفة. |
| 29 | Ertas | transliteration / en | [PS.txt row geonameid 284868, alternate names column](https://download.geonames.org/export/dump/PS.zip) | نقل لاتيني في معجم جغرافي؛ ليس إثباتًا لاسم تاريخي. حقل الارتفاع فارغ و708 قيمة DEM، فلا تُستخدم لتعديل 732 مترًا. |

أربعة أسماء لأربعة تجمعات، مختلفة عن الاسم المحفوظ بعد مقارنة النص. ليست أربعة أسماء تاريخية. لا يُعتمد Artasium من قائمة GeoNames وحدها. ظهر Ortas/Urtas/Ourtass في نتائج فهارس بحث، لكن النص الكامل المقصود من Jerusalem Quarterly تعذر التحقق منه (403/خطأ شهادة)، فاستُبعد ولم يُتجاوز فحص TLS. جرى التأكد من سجل Ertas ببلد PS ونوع P/PPL والمعرف 284868 وموقعه، لا بمطابقة الاسم وحدها. GeoNames مرخص CC BY 4.0.

## علاقات الجوار

| معرفا التجمعين | الاسمان | الحالة | الدليل |
|---|---|---|---|
| 1 ↔ 22 | بيت فوريك — الجفتلك | موجودة، تُحفظ | [Applied Research Institute – Jerusalem (ARIJ) ص5](http://vprofile.arij.org/nablus/pdfs/vprofile/Beit%20Furik_vp_en.pdf#page=5) |
| 2 ↔ 3 | جماعين — حوارة | موجودة، تُحفظ | [Applied Research Institute – Jerusalem (ARIJ) ص5](http://vprofile.arij.org/nablus/pdfs/vprofile/Jamma%27in_vp_en.pdf#page=5)؛ [Applied Research Institute – Jerusalem (ARIJ) ص5](http://vprofile.arij.org/nablus/pdfs/vprofile/Huwwara_tp_en.pdf#page=5) |
| 2 ↔ 17 | جماعين — مردا | موجودة، تُحفظ | [Applied Research Institute – Jerusalem (ARIJ) ص5](http://vprofile.arij.org/nablus/pdfs/vprofile/Jamma%27in_vp_en.pdf#page=5)؛ [Applied Research Institute – Jerusalem (ARIJ) ص5](http://vprofile.arij.org/salfit/pdfs/vprofile/Marda_vp_en.pdf#page=5) |
| 4 ↔ 5 | إماتين — جيت | موجودة، تُحفظ | [Applied Research Institute – Jerusalem (ARIJ) ص5](http://vprofile.arij.org/qalqiliya/pdfs/vprofile/jit_vp_en.pdf#page=5) |
| 4 ↔ 6 | إماتين — كفر قدوم | موجودة، تُحفظ | [Applied Research Institute – Jerusalem (ARIJ) ص5](http://vprofile.arij.org/qalqiliya/pdfs/vprofile/kafqaddum-vp-en.pdf#page=5) |
| 4 ↔ 16 | إماتين — دير إستيا | موجودة، تُحفظ | [Applied Research Institute – Jerusalem (ARIJ) ص5](http://vprofile.arij.org/salfit/pdfs/vprofile/Deir.pdf#page=5) |
| 5 ↔ 6 | جيت — كفر قدوم | موجودة، تُحفظ | [Applied Research Institute – Jerusalem (ARIJ) ص5](http://vprofile.arij.org/qalqiliya/pdfs/vprofile/jit_vp_en.pdf#page=5)؛ [Applied Research Institute – Jerusalem (ARIJ) ص5](http://vprofile.arij.org/qalqiliya/pdfs/vprofile/kafqaddum-vp-en.pdf#page=5) |
| 10 ↔ 11 | بردلة — عين البيضا | موجودة، تُحفظ | [Applied Research Institute – Jerusalem (ARIJ) ص3](http://vprofile.arij.org/tubas/?page=villages&mod=info&do=get_vp&id=97#page=3)؛ [Applied Research Institute – Jerusalem (ARIJ) ص3](http://vprofile.arij.org/tubas/?page=villages&mod=info&do=get_vp&id=98#page=3) |
| 19 ↔ 20 | بلعين — كفر نعمة | موجودة، تُحفظ | [Applied Research Institute – Jerusalem (ARIJ) ص5](http://vprofile.arij.org/ramallah/pdfs/vprofile/Bi%27lin.pdf#page=5)؛ [Applied Research Institute – Jerusalem (ARIJ) ص5](http://vprofile.arij.org/ramallah/pdfs/vprofile/Kafr%20Ni%27ma_vp_en.pdf#page=5) |
| 22 ↔ 23 | الجفتلك — فصايل | موجودة، تُحفظ | [Applied Research Institute – Jerusalem (ARIJ) ص5](http://vprofile.arij.org/jericho/pdfs/vprofile/Al%20Jiftlik_en_FINAL.pdf#page=5)؛ [Applied Research Institute – Jerusalem (ARIJ) ص5](http://vprofile.arij.org/jericho/pdfs/vprofile/Fasayil_vp_Final.pdf#page=5) |
| 25 ↔ 26 | بيت دقو — القبيبة | موجودة، تُحفظ | [Applied Research Institute – Jerusalem (ARIJ) ص5](http://vprofile.arij.org/jerusalem/pdfs/vprofile/Beit%20Duqqu_EN.pdf#page=5)؛ [Applied Research Institute – Jerusalem (ARIJ) ص5](http://vprofile.arij.org/jerusalem/pdfs/vprofile/Al%20Qubeiba_EN.pdf#page=5) |
| 7 ↔ 8 | رمانة — زبوبا | مقترح جديد فقط | [الجهاز المركزي للإحصاء الفلسطيني ص21](https://www.pcbs.gov.ps/Downloads/book608.pdf#page=21) |

كل زوج يُمثل مرة واحدة دون انعكاس مكرر أو رابط ذاتي. المسافات كلها NULL؛ مصدر الجوار وصف أراضٍ/حدود في زمنه وليس قياس مسافة أو إثبات حدود قانونية حديثة. لا إنشاء لتجمعات مجاورة خارج الـ33، ولا مقترحات لروابط بأسماء ليس لها سجل مسجل. عدم وجود زوج جديد لتجمع لا يعني عدم وجود جيران له.

## الحصيلة وحدود الجاهزية

| الحقل | موثق في هذه المراجعة | تغيير محتمل بعد الموافقة | ما يبقى NULL/معلّقًا |
|---|---:|---|---|
| الإدارة المحلية | 33 صف تجمع: 13 تتبع بلدية، 20 مجلسًا قرويًا | 33 قيمة نصية وفق دليل 2025 | لا شيء ضمن الدليل، دون ضمان تعديلات لاحقة |
| أصل الاسم | 1: إرطاس | 1 قيمة قصيرة | 32؛ روايات غير محسومة أو لا دليل كافٍ |
| الارتفاع | 23 محفوظًا + 7 مقترحة | ملء 7 حقول فارغة؛ لا استبدال | 3؛ ويظل تعارض قلقس محفوظًا للمراجعة |
| إجمالي الأرض | 27 رقمًا تاريخيًا، منها 26 بلا تعارض عنوان و1 مشروط | صفر جاهز للكتابة | 33 في قاعدة البيانات بسبب الوحدة؛ 6 دون إجمالي منفرد محسوم |
| Village_Names | 4 تهجئات/نقول لاتينية، صفر أسماء تاريخية معتمدة | 4 مقترحات | لا يُخترع اسم إضافي لبقية 29 |
| Village_Relations | 11 محفوظة + زوج جديد موثق | زوج 7–8 فقط | جميع المسافات؛ لا تخمين |

الإدارات الخاصة التي جرى فحص صفوفها المدمجة بصريًا: كفا ← بلدية طولكرم، بيت عينون ← بلدية سعير، بيت مقدوم ← بلدية الكوم المورق، قلقس ← بلدية الخليل. إكتابا مجلس قروي مستقل في الدليل؛ والقبيبة وبتير بلديتان، فلا يُنسخ تصنيف المجلس القروي من ملفات أريج الأقدم. لا يُستنتج التصنيف الريفي/الحضري من نوع الهيئة.

حقول القرية المفردة وعلاقات الجوار لا تحتوي source_id في المخطط الحالي؛ تبقى أدلتها على مستوى الحقل في سجل البحث. VillageName يدعم مصدرًا؛ لكن لا تُخترع معرفات مصادر جديدة: JSON يسجل existingSourceIds من مطابقة URL فقط، ولا يقترح أي INSERT. لم تُحذف أو تُعدّل المصادر الـ34.

## فحص التقرير دون تطبيق

تمت مطابقة IDs 1–33 والأسماء والمحافظات مع اللقطة الحالية، وفحص تفرد الأسماء المقترحة وأزواج الجوار وصحة أطرافها وعدم وجود روابط ذاتية، وعدّ الحقول والرفض الصريح لأي مساحة جاهزة للكتابة. أُعيد فحص الجداول الخمسة بمعاملة READ ONLY ومقارنتها باللقطة السابقة لإثبات عدم تغيرها أثناء البحث. هذه فحوص بحثية وليست اختبارات تطبيق؛ لم يُشغّل seed أو apply أو ترحيل أو اختبار يكتب إلى قاعدة التطوير.

## ملفات الأدلة وإعادة المراجعة

[سجل البحث المفصل JSON](west-bank-missing-geography-research.json) يحتوي جميع القيم الحالية والمقترحة، URLs، الصفحات، الصفوف، رموز المطابقة، أسباب الاستبعاد، الناشر، سنة المصدر إن ثبتت وبصمات المستندات المنزلة. لا يحتوي بيانات اتصال أو كلمات مرور. بصمات الملفات وسيلة لإعادة التحقق من النسخة وليست توقيعًا من الناشر.

رُوجعت نسخ أريج الـ26 ذات البصمات المطابقة لسجل الإثراء، وأعيد فحص روابطها (26/26 أعادت HTTP 200 PDF). بعض روابط أريج الأصلية HTTP؛ لم يُعطل التحقق من شهادات HTTPS. النشر تاريخي ولا يثبت حداثة القياسات. نسخ التنزيل والصور الوسيطة في backups/geography-missing-research-20261027/ المهمل بواسطة Git؛ التقرير لا يعتمد على هذه النسخ وحدها، إذ يسجل URLs عامة ومواقع الأدلة. المصدر الذي تعذر فتحه لم يُرقّ إلى قيمة معتمدة.

لا يوجد أمر تطبيق لهذه الدفعة البحثية. يُنتظر اعتماد القيم ومعالجة الوحدة/التعارضات قبل تحديث أي seed أو قاعدة بيانات.
