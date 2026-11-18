# أصول أسماء بلدات العينة: قرار الإدراج المنشور والتطبيق الفعلي

تاريخ التطبيق: 2026-10-27. الهدف الوحيد: `127.0.0.1:5433/qaryati_db`، الفرع `feature/villages-geography`.

أجاز المستخدم إدراج الرواية المحلية والفرضية اللغوية المنشورتين، دون اشتراط تحقق تاريخي مستقل. الصياغات تحفظ الاحتمال والخلاف؛ إدراجها لا يحوّلها إلى حقائق تاريخية مثبتة. حافظنا على نص إرطاس الأكاديمي الموجود حرفيًا.

التقرير السابق [مراجعة الموسوعة](west-bank-name-origin-palqura-review.md) و[بياناته](west-bank-name-origin-palqura-review.json) محفوظان كما كانا، ويمثلان سياسة المرحلة السابقة. قرار التطبيق الحالي موثق في [بيانات الأدلة الجديدة](west-bank-name-origin-published.json)؛ وهو الذي يحكم حقول `name_origin` في [البذرة القابلة للتكرار](../../prisma/data/west-bank-geography-enrichment.json). الروايات الـ22 المستبعدة من البذرة السابقة محفوظة في `archivedNameOriginResearch` وليست حذوفات من سجل البحث.

التصنيف A: تفسير له تأييد مستقل، لا تصديق لكل تفاصيله؛ B: تفسير أو تقليد منشور غير محسوم؛ C: تفسيرات منشورة متنافسة؛ D: لم يُعثر على تفسير قابل للإدراج في المواد المراجَعة. لا يشترط القرار الحالي استقلال المصدر لفئتي B وC.

## القيم النهائية من PostgreSQL

| ID | البلدة | الفئة الحالية | name_origin النهائي |
|---:|---|:---:|---|
| 1 | بيت فوريك | C | توجد روايتان تفسّران اسم بيت فوريك بارتباطه بجماعة فينيقية، أو بأصل كنعاني يعني بيت العبادة. |
| 2 | جماعين | C | توجد تفسيرات تربط جماعين باجتماع العلماء أو الجيوش، وأخرى تربط جماعيل بعبارة آرامية تعني عين الإله. |
| 3 | حوارة | A | يُفسَّر اسم حوارة بالحُوّار، أي التراب الأبيض، في إشارة إلى طبيعة أرضها. |
| 4 | إماتين | C | توجد تفسيرات تربط إماتين بالمكان الأول أو المفضّل، وأهل الخير، والمكان المرتفع، ورواية أخرى عن أمتين سكنتا القرية. |
| 5 | جيت | B | تربط رواية المجلس القروي اسم جيت بلفظ قيل إنه لاتيني ويعني بلد الزيت. |
| 6 | كفر قدوم | C | يُرجّح تفسير كفر قدوم بالقرية المتقدمة أو الشرقية، وتُروى حكاية أخرى تربط الاسم بآلة القدوم وختان الخليل. |
| 7 | رمانة | C | توجد تفسيرات تربط اسم رمانة بثمرة الرمان، وأخرى تربطه بالآثار والزيتون الرومي القديم، دون حسم. |
| 8 | زبوبا | C | تتعدد روايات اسم زبوبا بين لفظ قديم للذباب ونسبته إلى زنوبيا أو زبيبة، دون حسم. |
| 9 | الجلمة | B | يُقال إن اسم الجلمة يعني الموضع المرتفع قليلًا، في ارتباط بطبيعة موقع القرية. |
| 10 | بردلة | B | تُروى رواية تنسب اسم بردلة إلى أمير قديم اسمه بردويل، ارتبط اسمه بالمنطقة. |
| 11 | عين البيضا | B | يُقال إن اسم عين البيضا مرتبط بعين ماء كانت تجري في القرية قديمًا. |
| 12 | تياسير | B | يُرجّح ارتباط تياسير بموقع قديم قيل إن اسمه يعني السعيد، دون إثبات واضح لتحول الاسم. |
| 13 | كفر اللبد | C | توجد تفسيرات تربط كفر اللبد بكثافة الأشجار أو الإقامة بالأرض، وأخرى تفسّر اللفظ باللباد النسيجي. |
| 14 | كفا | D | NULL |
| 15 | إكتابا | C | يُرجّح اشتقاق إكتابا من «قتابا» السريانية بمعنى الميل للخصام، وتربطها رواية أخرى بعين ماء اسمها عين تابا. |
| 16 | دير إستيا | C | توجد تفسيرات تربط دير إستيا بلفظ سرياني يعني الحائط، أو بلقب شيخ صنعة أو قائد، دون حسم. |
| 17 | مردا | C | تتعدد تفسيرات اسم مردا بين المكان الحصين والتمرد والأرض الرملية المنبسطة، ولا يُحسم أحدها. |
| 18 | كفر الديك | B | تُروى حكاية تنسب اسم كفر الديك إلى رجل لُقّب بالديك واستقر في البلدة قديمًا. |
| 19 | بلعين | C | تُفسَّر بلعين في رواية بمعنى بلا عيون ماء، وتوجد رواية أخرى عن قائد روماني. |
| 20 | كفر نعمة | C | تُروى حكاية عن امرأة اسمها نعمة يعترض عليها باحثون، ورواية أخرى تربط الاسم بقصر زعيم حمل الاسم نفسه. |
| 21 | بيت سيرا | C | يُربط اسم بيت سيرا بمسار القوافل، ويُرجّح له أيضًا أصل آرامي، دون تفسير محسوم. |
| 22 | الجفتلك | B | يُقال إن اسم الجفتلك مأخوذ من لفظة تركية تعني المزرعة، وترتبط التسمية بالمصطلح الزراعي العثماني. |
| 23 | فصايل | C | توجد تفسيرات تربط فصايل بالخيول الأصيلة أو باسم فاسائيل، وأخرى تربطها بفصل نهر الأردن بين أراضي الغور. |
| 24 | الزبيدات | B | تُروى رواية تربط اسم الزبيدات بعشيرة الزبيدات التي قدم أفراد منها من منطقة بئر السبع. |
| 25 | بيت دقو | B | تُروى حكاية تربط بيت دقو بلقب الدقّاق وأحد شيوخ التصوف، دون توثيق مستقل حاسم. |
| 26 | القبيبة | B | تُنسب تسمية القبيبة، بحسب رواية منشورة، إلى الأبنية ذات القباب في القرية. |
| 27 | بيت سوريك | B | تُروى رواية تربط تسمية بيت سوريك بمغارة قديمة تحمل اسم القرية. |
| 28 | بتير | C | تتعدد تفسيرات اسم بتير بين بيت الطير وحظيرة الغنم والجذر الدال على القطع، دون حسم. |
| 29 | إرطاس | A | اسمها مشتق من «هورتوس» اللاتينية، ومعناها الحديقة. |
| 30 | وادي فوكين | B | تُفسَّر وادي فوكين في رواية منشورة بوادي الشوك، عبر تحولات لغوية لم تُثبت بدراسة مستقلة. |
| 31 | بيت عينون | B | يُرجّح ارتباط اسم بيت عينون ببيت عنوت، الذي يُفسَّر بمعنى بيت الإلهة الكنعانية عناة. |
| 32 | بيت مقدوم | D | NULL |
| 33 | قلقس | D | NULL |

المحصلة: **30 قيمة معبأة** (29 أضيفت، وإرطاس بقيت كما هي)، و**3 قيم NULL**. كل نص جديد جملة من 10–30 كلمة؛ إرطاس استثناء محفوظ حرفيًا بطلب المستخدم.

## أدلة كل بلدة ومحددات القراءة

الروابط أدناه هي روابط المقالات/الوثائق الفعلية؛ السنة لا تعني تاريخ التسمية. السنة غير المعروفة تبقى غير معروفة ولا تُستنتج من تاريخ الزحف أو اسم المجلد. محدد الفقرة/الصفحة والإسناد محفوظان أيضًا في JSON والبذرة وفي ملاحظات المصادر.

### 1. بيت فوريك — PCBS 151090

التصنيف السابق: D؛ الحالي: C. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [ARIJ Beit Furik locality profile](http://vprofile.arij.org/nablus/pdfs/vprofile/Beit%20Furik_vp_en.pdf) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2014. محدد القراءة: PDF physical p6, History. إسناد وحدود: ARIJ / Beit Furik council 2013: Phoenician-group and Canaanite house-of-worship narratives; neither selected as proven.

### 2. جماعين — PCBS 151245

التصنيف السابق: C؛ الحالي: C. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [جماعين — روايات التسمية](https://palqura.com/ar/article/1081/%D8%AC%D9%85%D8%A7%D8%B9%D9%8A%D9%86%3A-%D8%AC%D9%85%D8%A7%D8%B9%D9%8A%D9%84-%D9%85%D9%86-%D9%82%D8%B1%D9%89-%D8%A7%D9%84%D9%83%D8%B1%D8%B3%D9%8A) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; ARIJ physical PDF p6, History. إسناد وحدود: PalQura reports competing interpretations attributed to Dabbagh; Yaqut attests a name form, not the Aramaic derivation. ARIJ council 2013 adds armies alongside scholars.

- [ARIJ Jamma'in locality profile](http://vprofile.arij.org/nablus/pdfs/vprofile/Jamma%27in_vp_en.pdf) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2014. محدد القراءة: سبب التسمية; ARIJ physical PDF p6, History. إسناد وحدود: PalQura reports competing interpretations attributed to Dabbagh; Yaqut attests a name form, not the Aramaic derivation. ARIJ council 2013 adds armies alongside scholars.

### 3. حوارة — PCBS 151185

التصنيف السابق: A؛ الحالي: A. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [حوارة — روايات التسمية](https://palqura.com/ar/article/1063/%D8%AD%D9%88%D8%A7%D8%B1%D8%A9) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; Palmer printed p229, sheet XIV, Np. إسناد وحدود: PalQura and Palmer independently support white-marl semantics, not a proven Syriac root or naming event. ARIJ poplar mistranslation excluded.

- [The Survey of Western Palestine: Arabic and English Name Lists](https://archive.org/stream/surveyofwesternp00conduoft/surveyofwesternp00conduoft_djvu.txt) — Palestine Exploration Fund — E. H. Palmer؛ السنة: 1881. محدد القراءة: سبب التسمية; Palmer printed p229, sheet XIV, Np. إسناد وحدود: PalQura and Palmer independently support white-marl semantics, not a proven Syriac root or naming event. ARIJ poplar mistranslation excluded.

### 4. إماتين — PCBS 201020

التصنيف السابق: C؛ الحالي: C. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [إماتين — روايات التسمية](https://palqura.com/ar/article/1291/%D8%A5%D9%85%D9%91%D9%8E%D8%A7%D8%AA%D9%90%D9%8A%D9%86) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; ARIJ physical PDF p6, History. إسناد وحدود: PalQura / Dabbagh preference-first and people-of-goodness interpretations; ARIJ council tradition elevated-place / two nations. Farata narrative is another locality and excluded.

- [ARIJ Immatin locality profile](http://vprofile.arij.org/qalqiliya/pdfs/vprofile/immatin_vp_en.pdf) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2013. محدد القراءة: سبب التسمية; ARIJ physical PDF p6, History. إسناد وحدود: PalQura / Dabbagh preference-first and people-of-goodness interpretations; ARIJ council tradition elevated-place / two nations. Farata narrative is another locality and excluded.

### 5. جيت — PCBS 200945

التصنيف السابق: B؛ الحالي: B. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [جيت — روايات التسمية](https://palqura.com/ar/article/926/%D8%A7%D9%84%D8%B3%D9%83%D8%A7%D9%86) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; ARIJ History when cited. إسناد وحدود: قسم سبب التسمية ينسب تفسير جييت وبلد الزيت إلى المجلس القروي. قائمة المراجع تضم دليل أريج؛ إعادة الرواية ليست استقلالًا. بالمر ص187 يسجل اسم المكان دون إثبات المعنى اللاتيني المزعوم. جيت قلقيلية، لا جت المثلث ولا جيت قرى أخرى.

- [ARIJ Jit locality profile](http://vprofile.arij.org/qalqiliya/pdfs/vprofile/jit_vp_en.pdf) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2013. محدد القراءة: سبب التسمية; ARIJ History when cited. إسناد وحدود: قسم سبب التسمية ينسب تفسير جييت وبلد الزيت إلى المجلس القروي. قائمة المراجع تضم دليل أريج؛ إعادة الرواية ليست استقلالًا. بالمر ص187 يسجل اسم المكان دون إثبات المعنى اللاتيني المزعوم. جيت قلقيلية، لا جت المثلث ولا جيت قرى أخرى.

### 6. كفر قدوم — PCBS 200925

التصنيف السابق: C؛ الحالي: C. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [كفر قدوم — روايات التسمية](https://palqura.com/ar/article/964/%D8%A7%D9%84%D8%B3%D9%83%D8%A7%D9%86) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; Palmer printed p183. إسناد وحدود: Dabbagh-attributed Syriac front/east interpretation versus religious folk account concerning the adze and Abraham; no historical validation of the circumcision tale.

- [The Survey of Western Palestine: Arabic and English Name Lists](https://archive.org/stream/surveyofwesternp00conduoft/surveyofwesternp00conduoft_djvu.txt) — Palestine Exploration Fund — E. H. Palmer؛ السنة: 1881. محدد القراءة: سبب التسمية; Palmer printed p183. إسناد وحدود: Dabbagh-attributed Syriac front/east interpretation versus religious folk account concerning the adze and Abraham; no historical validation of the circumcision tale.

### 7. رمانة — PCBS 010010

التصنيف السابق: C؛ الحالي: C. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [رمانة — روايات التسمية](https://palqura.com/ar/article/1061/youtube) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; Palestine Heritage Trail Rummana–Burqin locality description. إسناد وحدود: PalQura speculation about Roman remains/olives contrasts with Palestine Heritage Trail pomegranate explanation. Same Jenin locality; Palmer p133 explicitly rejected as a different Rummaneh.

- [Rummana to Burqin](https://www.paltrails.ps/content/hike-trail/rummana-to-burqin.html) — Palestinian Heritage Trail؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; Palestine Heritage Trail Rummana–Burqin locality description. إسناد وحدود: PalQura speculation about Roman remains/olives contrasts with Palestine Heritage Trail pomegranate explanation. Same Jenin locality; Palmer p133 explicitly rejected as a different Rummaneh.

### 8. زبوبا — PCBS 010005

التصنيف السابق: C؛ الحالي: C. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [زبوبا — روايات التسمية](https://palqura.com/ar/article/1406/%D8%B2%D9%8E%D8%A8%D9%8F%D9%88%D8%A8%D9%8E%D8%A7) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; الباحث والمراجع. إسناد وحدود: PalQura reproduces three folk interpretations and points to Palestine Remembered Article_9115 of 2008-03-28; republication is not independent evidence.

### 9. الجلمة — PCBS 010030

التصنيف السابق: D؛ الحالي: B. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [الجلمة — روايات التسمية](https://palqura.com/ar/article/1123/%D8%B3%D8%A8%D8%A8-%D8%A7%D9%84%D8%AA%D8%B3%D9%85%D9%8A%D8%A9) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: المشكلات التي تعاني منها القرية, first paragraph; NOT the سبب التسمية list. إسناد وحدود: Published meaning elevated slightly appears in the Jenin-locality article body. Attribution to article compilation, not falsely to a named linguistic study; article credits Muhammad Mahmoud Abu Farha.

### 10. بردلة — PCBS 050420

التصنيف السابق: D؛ الحالي: B. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [ARIJ Bardala locality profile](http://vprofile.arij.org/tubas/?page=villages&mod=info&do=get_vp&id=97) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2006. محدد القراءة: PDF physical p4, History. إسناد وحدود: ARIJ 2006 publishes the prince Bardaweel local narrative; PalQura page has no naming section and is not the evidence.

### 11. عين البيضا — PCBS 050450

التصنيف السابق: D؛ الحالي: B. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [ARIJ 'Ein el Beida locality profile](http://vprofile.arij.org/tubas/?page=villages&mod=info&do=get_vp&id=98) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2006. محدد القراءة: PDF physical p4, History. إسناد وحدود: ARIJ 2006 publishes the old spring naming tradition; no claim about current spring flow.

### 12. تياسير — PCBS 050550

التصنيف السابق: B؛ الحالي: B. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [تياسير — روايات التسمية](https://palqura.com/ar/article/1362/%D8%A7%D9%84%D8%B3%D9%83%D8%A7%D9%86) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; ARIJ History when cited. إسناد وحدود: القسم يذكر اشيد ومعنى سعيد وعهدًا رومانيًا باسم اسر. الربط ببلدة قديمة اقتراح، لا سلسلة لغوية موثقة لأصل تياسير. يختلف رسم الاسم القديم عن أشير في البحث السابق؛ لا نصحح الروايتين بالتخمين ولا نستورد الاسم البديل.

- [ARIJ Tayasir locality profile](http://vprofile.arij.org/tubas/?page=villages&mod=info&do=get_vp&id=104) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2006. محدد القراءة: سبب التسمية; ARIJ History when cited. إسناد وحدود: القسم يذكر اشيد ومعنى سعيد وعهدًا رومانيًا باسم اسر. الربط ببلدة قديمة اقتراح، لا سلسلة لغوية موثقة لأصل تياسير. يختلف رسم الاسم القديم عن أشير في البحث السابق؛ لا نصحح الروايتين بالتخمين ولا نستورد الاسم البديل.

### 13. كفر اللبد — PCBS 100690

التصنيف السابق: C؛ الحالي: C. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [كفر اللبد — روايات التسمية](https://palqura.com/ar/article/1118/%D8%B3%D8%A8%D8%A8-%D8%A7%D9%84%D8%AA%D8%B3%D9%85%D9%8A%D8%A9) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; Palmer printed p184. إسناد وحدود: PalQura gives forest/labada-residing interpretations; Palmer interprets felt cloth. Etymologies and claimed Canaanite language unproven.

- [The Survey of Western Palestine: Arabic and English Name Lists](https://archive.org/stream/surveyofwesternp00conduoft/surveyofwesternp00conduoft_djvu.txt) — Palestine Exploration Fund — E. H. Palmer؛ السنة: 1881. محدد القراءة: سبب التسمية; Palmer printed p184. إسناد وحدود: PalQura gives forest/labada-residing interpretations; Palmer interprets felt cloth. Etymologies and claimed Canaanite language unproven.

### 14. كفا — PCBS 100710

التصنيف السابق: D؛ الحالي: D. لم يُعثر في المواد التي روجعت على تفسير منشور يخص كفا؛ لا يُشتق الاسم من كلمة مشابهة أو من قرية شوفة المجاورة.

- لم يُعثر على صفحة موسوعة مستقلة مطابقة لكفا في البحث السابق. راجع [سجل البحث لكل البلديات](west-bank-name-origin-palqura-review.json) و[البحث الجغرافي السابق](west-bank-missing-geography-research.json)؛ لا تُنقل رواية شوفة المجاورة ولا يُشتق سبب التسمية من تشابه الكلمات.

### 15. إكتابا — PCBS 100595

التصنيف السابق: D؛ الحالي: C. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [إكتابا: موجز عن القرية](https://www.palestineremembered.com/GeoPoints/Iktaba_2084/Article_8392.html) — فلسطين في الذاكرة — مشاركة منشورة؛ السنة: 2008. محدد القراءة: Palestine Remembered first locality paragraph; Seba FM التسمية. إسناد وحدود: Anonymous/compiled 2008 Qtabā hypothesis and 2016 Ain Taba tradition. Modern Tulkarm locality matched, not an unrelated place. Neither language derivation independently proven.

- [بلدة إكتابا](https://www.sebafm.net/?app=article.show.846) — صبا أف أم؛ السنة: 2016. محدد القراءة: Palestine Remembered first locality paragraph; Seba FM التسمية. إسناد وحدود: Anonymous/compiled 2008 Qtabā hypothesis and 2016 Ain Taba tradition. Modern Tulkarm locality matched, not an unrelated place. Neither language derivation independently proven.

### 16. دير إستيا — PCBS 251250

التصنيف السابق: C؛ الحالي: C. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [دير إستيا — روايات التسمية](https://palqura.com/ar/article/1247/%D8%A7%D9%84%D8%A8%D9%84%D8%AF%D8%A9-%D9%88%D8%A7%D8%AA%D9%81%D8%A7%D9%82-%D8%A3%D9%88%D8%B3%D9%84%D9%88) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; ARIJ physical p6; Najah thesis printed p73 section 5:1. إسناد وحدود: Dabbagh-attributed Syriac wall versus Abu Hajla/local craft-master or leader derivation. Unread Isaiah hypothesis not used as evidence. Thesis full-download limitation recorded in source metadata.

- [ARIJ Deir Istiya locality profile](http://vprofile.arij.org/salfit/pdfs/vprofile/Deir.pdf) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2013. محدد القراءة: سبب التسمية; ARIJ physical p6; Najah thesis printed p73 section 5:1. إسناد وحدود: Dabbagh-attributed Syriac wall versus Abu Hajla/local craft-master or leader derivation. Unread Isaiah hypothesis not used as evidence. Thesis full-download limitation recorded in source metadata.

- [Reviving and Developing the Historical Center — Deir Istiya](https://scholar.najah.edu/sites/default/files/all-thesis/reviving_and_developing_the_historical_center.pdf) — جامعة النجاح الوطنية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; ARIJ physical p6; Najah thesis printed p73 section 5:1. إسناد وحدود: Dabbagh-attributed Syriac wall versus Abu Hajla/local craft-master or leader derivation. Unread Isaiah hypothesis not used as evidence. Thesis full-download limitation recorded in source metadata.

### 17. مردا — PCBS 251300

التصنيف السابق: C؛ الحالي: C. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [مردا — روايات التسمية](https://palqura.com/ar/article/1226/%D8%A7%D9%84%D8%B3%D9%83%D8%A7%D9%86) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; ARIJ History when cited. إسناد وحدود: قسم سبب التسمية يستخدم يعتقد وقد تعني، ويعرض ثلاثة معانٍ. النص السابق في أريج يكرر الاحتمالات؛ هذا لا يثبت استقلالًا. لا يُختار معنى التحصين لمجرد ملاءمته للموقع.

- [ARIJ Marda locality profile](http://vprofile.arij.org/salfit/pdfs/vprofile/Marda_vp_en.pdf) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2013. محدد القراءة: سبب التسمية; ARIJ History when cited. إسناد وحدود: قسم سبب التسمية يستخدم يعتقد وقد تعني، ويعرض ثلاثة معانٍ. النص السابق في أريج يكرر الاحتمالات؛ هذا لا يثبت استقلالًا. لا يُختار معنى التحصين لمجرد ملاءمته للموقع.

### 18. كفر الديك — PCBS 251425

التصنيف السابق: B؛ الحالي: B. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [كفر الديك — روايات التسمية](https://palqura.com/ar/article/1371/%D8%A7%D9%84%D8%B3%D9%83%D8%A7%D9%86) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; ARIJ History when cited. إسناد وحدود: قسم سبب التسمية يصرح بالمجلس وأريج. الاسم السابق كفير بن مهنا جزء من الرواية نفسها؛ لا يوصف اسمًا تاريخيًا مثبتًا ولا يضاف إلى Village_Names. وجود باحث محلي في قائمة المراجع لا يثبت كل تفصيل من الرواية.

- [ARIJ Kafr ad Dik locality profile](http://vprofile.arij.org/salfit/pdfs/vprofile/Kafr%20ad%20Dik_tp_en.pdf) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2013. محدد القراءة: سبب التسمية; ARIJ History when cited. إسناد وحدود: قسم سبب التسمية يصرح بالمجلس وأريج. الاسم السابق كفير بن مهنا جزء من الرواية نفسها؛ لا يوصف اسمًا تاريخيًا مثبتًا ولا يضاف إلى Village_Names. وجود باحث محلي في قائمة المراجع لا يثبت كل تفصيل من الرواية.

### 19. بلعين — PCBS 301760

التصنيف السابق: C؛ الحالي: C. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [بلعين — روايات التسمية](https://palqura.com/ar/article/1056/%D8%B3%D8%A8%D8%A8-%D8%A7%D9%84%D8%AA%D8%B3%D9%85%D9%8A%D8%A9) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; ARIJ History when cited. إسناد وحدود: القسم المفهرس يقول بلا عين ماء؛ أريج ص6 ينقل عن مجلس 2010 رواية القائد بل يين. مقابلة منشورة لدى مدار 2013 تكرر تفسير بلا عين، لكنها ليست دراسة اشتقاق ولا تفسر التعارض. تعذر فتح بعض مسارات المقال مباشرة؛ النص مفهرس لا معاينة حية مضمونة.

- [ARIJ Bil'in locality profile](http://vprofile.arij.org/ramallah/pdfs/vprofile/Bi%27lin.pdf) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2012. محدد القراءة: سبب التسمية; ARIJ History when cited. إسناد وحدود: القسم المفهرس يقول بلا عين ماء؛ أريج ص6 ينقل عن مجلس 2010 رواية القائد بل يين. مقابلة منشورة لدى مدار 2013 تكرر تفسير بلا عين، لكنها ليست دراسة اشتقاق ولا تفسر التعارض. تعذر فتح بعض مسارات المقال مباشرة؛ النص مفهرس لا معاينة حية مضمونة.

### 20. كفر نعمة — PCBS 301755

التصنيف السابق: C؛ الحالي: C. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [كفر نعمة — روايات التسمية](https://palqura.com/ar/article/1264/%D9%83%D9%81%D8%B1-%D9%86%D8%B9%D9%85%D8%A9) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; ARIJ physical p6, History. إسناد وحدود: Woman Ni’ma account attributed to Dabbagh and challenged by Ahmad Dhiab; ARIJ council narrative refers to a leader’s palace. No single origin endorsed.

- [ARIJ Kafr Ni'ma locality profile](http://vprofile.arij.org/ramallah/pdfs/vprofile/Kafr%20Ni%27ma_vp_en.pdf) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2012. محدد القراءة: سبب التسمية; ARIJ physical p6, History. إسناد وحدود: Woman Ni’ma account attributed to Dabbagh and challenged by Ahmad Dhiab; ARIJ council narrative refers to a leader’s palace. No single origin endorsed.

### 21. بيت سيرا — PCBS 301850

التصنيف السابق: C؛ الحالي: C. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [بيت سيرا — روايات التسمية](https://palqura.com/ar/article/1254/%D8%A7%D9%84%D9%85%D9%88%D9%82%D8%B9-%D9%88%D8%A7%D9%84%D9%85%D8%B3%D8%A7%D8%AD%D8%A9) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; ARIJ History when cited. إسناد وحدود: القسم المفهرس يعرض طريق القوافل وSeira ومعاني الحبل والصف والسلسلة. وجود إحالة للدباغ لا يحول الاعتقاد إلى يقين؛ أريج ليس شاهدًا مستقلًا إذا أعاد النقل. الوصول المباشر لبعض المسارات تعذر؛ لم يخترع رابط قسم رقمي.

- [ARIJ Beit Sira locality profile](http://vprofile.arij.org/ramallah/pdfs/vprofile/Beit_Sira_vp_en.pdf) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2012. محدد القراءة: سبب التسمية; ARIJ History when cited. إسناد وحدود: القسم المفهرس يعرض طريق القوافل وSeira ومعاني الحبل والصف والسلسلة. وجود إحالة للدباغ لا يحول الاعتقاد إلى يقين؛ أريج ليس شاهدًا مستقلًا إذا أعاد النقل. الوصول المباشر لبعض المسارات تعذر؛ لم يخترع رابط قسم رقمي.

### 22. الجفتلك — PCBS 351140

التصنيف السابق: D؛ الحالي: B. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [ARIJ Al Jiftlik locality profile](http://vprofile.arij.org/jericho/pdfs/vprofile/Al%20Jiftlik_en_FINAL.pdf) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2012. محدد القراءة: PDF physical p6, History. إسناد وحدود: ARIJ / Al Jiftlik council 2011: Turkish agricultural term farm; no claim that empty PalQura library page supports it.

### 23. فصايل — PCBS 351510

التصنيف السابق: C؛ الحالي: C. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [دليل قرية فصايل — النسخة العربية](https://palqura.com/books/%D9%82%D8%B1%D9%8A%D8%A9-%D9%81%D8%B5%D8%A7%D9%8A%D9%84.pdf) — معهد الأبحاث التطبيقية — القدس (أريج)؛ السنة: 2012. محدد القراءة: ARIJ Arabic physical p6, printed p5 History; Najah indexed paragraph printed p123. إسناد وحدود: Council 2011 الأصايل / thoroughbred-horses narrative versus Phasael/Herodian interpretation cited via Muhammad Muhammad Hasan Shurrab and the thesis author’s Arabic fasala / river-separation hypothesis. English factions translation rejected. Naming event and archaeological continuity not asserted.

- [بحث أسماء الأماكن — فقرة فصايل وفاسائيل](https://repository.najah.edu/server/api/core/bitstreams/696401fb-83b1-4105-ae39-3da24debb96b/content) — جامعة النجاح الوطنية — المستودع المؤسسي؛ السنة: غير موثقة. محدد القراءة: ARIJ Arabic physical p6, printed p5 History; Najah indexed paragraph printed p123. إسناد وحدود: Council 2011 الأصايل / thoroughbred-horses narrative versus Phasael/Herodian interpretation cited via Muhammad Muhammad Hasan Shurrab and the thesis author’s Arabic fasala / river-separation hypothesis. English factions translation rejected. Naming event and archaeological continuity not asserted.

### 24. الزبيدات — PCBS 351110

التصنيف السابق: D؛ الحالي: B. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [ARIJ Az Zubeidat locality profile](http://vprofile.arij.org/jericho/pdfs/vprofile/Az%20Zubeidat_en_Final.pdf) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2012. محدد القراءة: PDF physical p6, History. إسناد وحدود: ARIJ / Az Zubeidat council 2011: tribe from Beersheba. Do not confuse Az Zubeidat Jericho with PalQura Zubeid Safad article735.

### 25. بيت دقو — PCBS 401930

التصنيف السابق: B؛ الحالي: B. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [بيت دقو — روايات التسمية](https://palqura.com/ar/article/1149/%D8%A7%D9%84%D8%AD%D8%AF%D9%88%D8%AF) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; ARIJ History. إسناد وحدود: Daqaq title / Sufi sheikh local narrative; competing personal names not selected or introduced into final field.

- [ARIJ Beit Duqqu locality profile](http://vprofile.arij.org/jerusalem/pdfs/vprofile/Beit%20Duqqu_EN.pdf) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2012. محدد القراءة: سبب التسمية; ARIJ History. إسناد وحدود: Daqaq title / Sufi sheikh local narrative; competing personal names not selected or introduced into final field.

### 26. القبيبة — PCBS 401980

التصنيف السابق: B؛ الحالي: B. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [القبيبة — روايات التسمية](https://palqura.com/ar/article/1052/%D8%A7%D9%84%D9%82%D8%A8%D9%8A%D8%A8%D8%A9-%D9%82%D8%A8%D9%8A%D8%A8%D8%A9-%D8%B9%D9%85%D9%88%D8%A7%D8%B3) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; Palmer printed p313, sheet XVII, Ls. إسناد وحدود: PalQura and ARIJ domed-building tradition for Jerusalem Al Qubeiba. Palmer supports little-dome semantics only. Not Ramla or Hebron Al Qubeiba.

- [ARIJ Al Qubeiba locality profile](http://vprofile.arij.org/jerusalem/pdfs/vprofile/Al%20Qubeiba_EN.pdf) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2012. محدد القراءة: سبب التسمية; Palmer printed p313, sheet XVII, Ls. إسناد وحدود: PalQura and ARIJ domed-building tradition for Jerusalem Al Qubeiba. Palmer supports little-dome semantics only. Not Ramla or Hebron Al Qubeiba.

- [The Survey of Western Palestine: Arabic and English Name Lists](https://archive.org/stream/surveyofwesternp00conduoft/surveyofwesternp00conduoft_djvu.txt) — Palestine Exploration Fund — E. H. Palmer؛ السنة: 1881. محدد القراءة: سبب التسمية; Palmer printed p313, sheet XVII, Ls. إسناد وحدود: PalQura and ARIJ domed-building tradition for Jerusalem Al Qubeiba. Palmer supports little-dome semantics only. Not Ramla or Hebron Al Qubeiba.

### 27. بيت سوريك — PCBS 402020

التصنيف السابق: D؛ الحالي: B. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [مجلة الحكم المحلي، العدد 17، كانون الأول 2013 — بيت سوريك](https://www.molg.pna.ps/uploads/userfiles/file/pdfs/MolgMagazine17.pdf) — وزارة الحكم المحلي الفلسطينية — أحمد عمر الجمل، رئيس المجلس المحلي؛ السنة: 2013. محدد القراءة: Physical PDF p50, printed p48, Beit Surik article. إسناد وحدود: Ahmad Omar Al Jamal, local council chair, Ministry of Local Government magazine17 December2013: cave naming tradition. Not an independently established naming event.

### 28. بتير — PCBS 452175

التصنيف السابق: C؛ الحالي: C. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [بتير — روايات التسمية](https://palqura.com/ar/article/951/%D8%A7%D9%84%D8%AD%D8%AF%D9%88%D8%AF) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; ARIJ History when cited. إسناد وحدود: القسم يعرض بيت إير وبت تيرا وبتر، دون أصل علمي لكل دعوى. تقرير قادر، ص18 الفعلية، يعرض القطع، في مقابل احتمالات أريج السابقة. تكرار تفسير واحد لا يبطل الآخرين ولا يكفي لاعتماده. الأسماء القديمة لا تثبت معنى الأصل؛ المطابقة لبتير/بيت لحم لا بتير الأردن.

- [ARIJ Battir locality profile](http://vprofile.arij.org/bethlehem/pdfs/VP/Battir_vp_en.pdf) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2010. محدد القراءة: سبب التسمية; ARIJ History when cited. إسناد وحدود: القسم يعرض بيت إير وبت تيرا وبتر، دون أصل علمي لكل دعوى. تقرير قادر، ص18 الفعلية، يعرض القطع، في مقابل احتمالات أريج السابقة. تكرار تفسير واحد لا يبطل الآخرين ولا يكفي لاعتماده. الأسماء القديمة لا تثبت معنى الأصل؛ المطابقة لبتير/بيت لحم لا بتير الأردن.

### 29. إرطاس — PCBS 452300

التصنيف السابق: A؛ الحالي: A. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [Memories of Home and Stories of Displacement: The Women of Artas and the Peasant Past](https://ciaotest.cc.columbia.edu/journals/jps/v38i4/f_0025852_21144.pdf) — Falestin Naïli / Journal of Palestine Studies 38(4)؛ السنة: 2009. محدد القراءة: Naïli, JPS38(4), physical PDF p2 / printed p64; Qleibo, Levant Letters1/2014. إسناد وحدود: Preserve exact existing academically documented hortus/Latin garden explanation. PalQura alternative claims are not applied.

- [Serendipity in Artas – Portrait of a Palestinian Village](https://www.fime.fi/wp-content/uploads/2017/02/Levant-Letters-1-2014.pdf) — Ali Qleibo / Finnish Institute in the Middle East, Levant Letters 1/2014؛ السنة: 2014. محدد القراءة: Naïli, JPS38(4), physical PDF p2 / printed p64; Qleibo, Levant Letters1/2014. إسناد وحدود: Preserve exact existing academically documented hortus/Latin garden explanation. PalQura alternative claims are not applied.

### 30. وادي فوكين — PCBS 452235

التصنيف السابق: B؛ الحالي: B. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [وادي فوكين — روايات التسمية](https://palqura.com/ar/article/871/%D8%B3%D8%A8%D8%A8-%D8%A7%D9%84%D8%AA%D8%B3%D9%85%D9%8A%D8%A9) — موسوعة القرى الفلسطينية؛ السنة: غير موثقة. محدد القراءة: سبب التسمية; ARIJ History when cited. إسناد وحدود: القسم يسرد سوك ثم فوك ثم فوكين. قائمة المراجع تشير لأريج؛ التطابق ليس استقلالًا. بالمر ص333 يسجل وادي فوكين دون تأكيد معنى الشوك. لا تُحوَّل سلسلة أصوات محتملة إلى تاريخ مثبت.

- [ARIJ Wadi Fukin locality profile](http://vprofile.arij.org/bethlehem/pdfs/VP/Wadi%20Fukin_vp_en.pdf) — Applied Research Institute – Jerusalem (ARIJ)؛ السنة: 2010. محدد القراءة: سبب التسمية; ARIJ History when cited. إسناد وحدود: القسم يسرد سوك ثم فوك ثم فوكين. قائمة المراجع تشير لأريج؛ التطابق ليس استقلالًا. بالمر ص333 يسجل وادي فوكين دون تأكيد معنى الشوك. لا تُحوَّل سلسلة أصوات محتملة إلى تاريخ مثبت.

### 31. بيت عينون — PCBS 502680

التصنيف السابق: D؛ الحالي: B. النص يوثق تفسيرًا منشورًا ولا يثبت واقعة التسمية تاريخيًا.

- [الجغرافية التاريخية لمدينة الخليل في الفترة الإسلامية (11–922هـ/634–1517م)](https://dspace.hebron.edu/jspui/bitstream/123456789/1302/1/%D8%A7%D9%84%D8%AC%D8%BA%D8%B1%D8%A7%D9%81%D9%8A%D8%A9%20%D8%A7%D9%84%D8%AA%D8%A7%D8%B1%D9%8A%D8%AE%D9%8A%D8%A9%20%D9%84%D9%85%D8%AF%D9%8A%D9%86%D8%A9%20%D8%A7%D9%84%D8%AE%D9%84%D9%8A%D9%84%20%D9%81%D9%8A%20%D8%A7%D9%84%D9%81%D8%AA%D8%B1%D8%A9%20%D8%A7%D9%84%D8%A5%D8%B3%D9%84%D8%A7%D9%85%D9%8A%D8%A9%2811-922%D9%87%D9%80634-1517%D9%85%29.pdf) — جامعة الخليل — محمد هشام حجوج؛ السنة: غير موثقة. محدد القراءة: Physical PDF p29, footnote4. إسناد وحدود: Muhammad Hisham Hajouj, Hebron University thesis, citing Shurrab and Khammar: Beit Anun/Einun near Ash Shuyukh, Hebron, interpreted as house of Anat. Not Beit Anath in Galilee; ancient-modern continuity unproved.

### 32. بيت مقدوم — PCBS 502765

التصنيف السابق: D؛ الحالي: D. اسم مقيدة/مكيده ورد كاسم موقع تاريخي، لا كتفسير لأصل بيت مقدوم؛ وقصة الكوم تخص تجمعًا آخر في الدليل المشترك.

- [صفحة الموسوعة التي روجعت](https://palqura.com/ar/article/841/%D8%AA%D8%AC%D9%85%D8%B9-%D9%82%D8%B1%D9%88%D9%8A-%D8%AE%D8%B1%D8%A8%D8%A9-%D8%A7%D9%84%D9%83%D9%88%D9%85-%D8%A7%D9%84%D9%85%D9%88%D8%B1%D9%82-%D8%A8%D9%8A%D8%AA-%D9%85%D9%82%D8%AF%D9%88%D9%85-%D8%AD%D9%85%D8%B5%D8%A9)؛ لم تُدرج كمصدر يثبت أصل تسمية. راجع الأسباب أعلاه والبحثين السابقين؛ وجود اسم تاريخي محتمل لا يكفي لاشتقاق سبب التسمية.

### 33. قلقس — PCBS 502855

التصنيف السابق: D؛ الحالي: D. لم يُعثر في المواد التي روجعت على تفسير تسمية منشور يخص قلقس؛ لا يُستنتج اشتقاق نباتي أو تُنقل رواية قلقيلية إليها.

- [صفحة الموسوعة التي روجعت](https://palqura.com/ar/article/1219/%D9%82%D9%84%D9%82%D8%B3)؛ لم تُدرج كمصدر يثبت أصل تسمية. راجع الأسباب أعلاه والبحثين السابقين؛ وجود اسم تاريخي محتمل لا يكفي لاشتقاق سبب التسمية.

## فصل النشر عن التحقق

- أُعيد فحص D: أريج يورد روايتي بيت فوريك، وحكاية بردويل لبردلة، وعين الماء لعين البيضا، والمصطلح التركي للجفتلك، وعشيرة الزبيدات. النص الخاص بالجلمة في فقرة المشكلات، وليس قائمة القرى المتشابهة في قسم التسمية.
- إكتابا: مشاركة فلسطين في الذاكرة تورد فرضية «قتابا»، وصبا أف أم تورد «عين تابا»؛ الموضع يطابق إكتابا طولكرم، و«جنين» في ترويسة الوكالة ليست محافظة البلدة. لم تُستورد أي معلومات إدارية قديمة من هاتين الصفحتين.
- بيت سوريك: مقال أحمد عمر الجمل، رئيس المجلس المحلي، في مجلة وزارة الحكم المحلي 17/كانون الأول 2013، يربط الاسم بالمغارة؛ نُقلت كرواية لا كبرهان أثري. لم يُستورد اسم مغارة بديل أو أبعادها.
- بيت عينون: حاشية رسالة جامعة الخليل تحدد بيت عنون/عينون قرب الشيوخ وتعرض تفسير عناة؛ الصياغة احتمالية ولا تثبت استمرارية الموقع القديم. لم يُستخدم بيت عناث في الجليل أو خبر بلدة مجاورة بدلًا من موضعنا.
- فصايل: العربية «الأصايل» تعني الخيول الأصيلة، لا الفصائل السياسية. أُدرجت معها رواية فاسائيل وفرضية الفصل بين أراضي الغور؛ لا ترجيح تاريخي قاطع.
- وردت قراءات النص المفهرس للأطروحتين المنشورتين في مستودع النجاح: ملف دير إستيا تعذر تنزيله كاملًا بسبب المهلة، وملف أسماء الأماكن يتجاوز حد حجم قارئ المتصفح. مواضع القراءة محددة؛ لم نزعم قراءة الملفين كاملين أو معرفة سنة/مؤلف لم يُتحقق منهما. عنوان مصدر فصايل في الفهرس وصفٌ ببليوغرافي للفقرة، لا ادعاء بعنوان الرسالة الرسمي.
- استُبعد مدخل رمانة الآخر عند بالمر ص133، وقرى الجلمة/القبيبة المتشابهة، ورواية فرعتا من إماتين، وقصة الكوم من بيت مقدوم. لا توجد قيمة مشتقة بالتخمين من تشابه الكلمات.

## النسخة الاحتياطية وسلامة التطبيق

النسخة الجديدة: `backups/name-origins-apply-20261027/qaryati_db-before-name-origins.dump` داخل مجلد متجاهَل من Git. الحجم **62454 بايت**؛ SHA-256: `c63e0f259e5211dea04a0f0d349d9b5bee4ac1c7a8af7825332650d448c1ce46`. جرى التحقق من PGDMP وTOC لكل الجداول الخمسة عشر وفك الأرشيف كاملًا إلى `/dev/null` باستخدام `pg_restore`، دون استعادة فوق التطوير. لا يتضمن هذا ادعاء اختبار استعادة في قاعدة مستقلة. الأرشيف كامل للقاعدة بما فيه البنية والبيانات والتسلسلات والمالكون والصلاحيات؛ تعريف أدوار العنقود خارج نطاقه.

وقت النسخة UTC: `2026-10-27T15:30:10.614Z`؛ وقت التحقق بعد التطبيق UTC: `2026-10-27T15:57:08.462Z`. لا تظهر بيانات الاتصال أو كلمات المرور في التقرير.

تم التحقق من عنوان الاتصال واسم القاعدة ومن ربط Docker الخارجي الحصري `127.0.0.1:5433`. يقرأ مشغّل التشغيل الخاص اتصال التطوير محليًا دون طباعته، ثم يمرره صراحةً في `ENRICHMENT_DATABASE_URL` بعد الحارس الصارم. البذرة العامة لا تحمل `.env` ولا تستعمل بديل `DATABASE_URL`. جرى فحص READ ONLY، ثم طبقت دالة البذرة الآمنة نفسها ضمن معاملة Serializable واحدة؛ قارنت جميع صفوف وجداول القاعدة مع لقطة النسخة قبل التطبيق، واستخدمت قفلًا وفحص هوية وتحديث NULL فقط، ثم قارنت النتائج داخل المعاملة قبل COMMIT. لم يُتجاوز حارس البذرة.

| البيان | قبل | بعد |
|---|---:|---:|
| المحافظات | 11 | 11 |
| البلدات | 33 | 33 |
| أصل التسمية | 1 | 30 |
| المساحات بالدونم المتري | 26 | 26 |
| الارتفاعات | 30 | 30 |
| الأوصاف | 33 | 33 |
| أزواج الإحداثيات | 33 | 33 |
| الإدارة المحلية | 33 | 33 |
| المصادر | 44 | 72 |
| التهجئات الإضافية | 4 | 4 |
| علاقات الجوار | 12 | 12 |

أُضيف 28 مصدرًا دون تكرار رابط موحّد، وأُعيد استخدام 44 مصدرًا. أُلحقت إحالات التسمية بملاحظات 22 مصدرًا موجودًا، مع حفظ النص السابق وكل الحقول الببليوغرافية والتواريخ. مصادر التسمية الخمسون (الجديدة والمعاد استخدامها) تسجل ID وPCBS والتصنيف والقيمة والإسناد ومحدد القراءة والرابط. حقل Village.name_origin ليس له Source FK؛ هذه إحالة موثقة في الملاحظات والملفات وليست علاقة FK مستحدثة.

تحققت مقارنة الصفوف من حفظ جميع القيم غير الفارغة للقرى، ومنها نص إرطاس، وكل ID من 1–33 وأسماء القرى والمحافظات والحقول الجغرافية وcreated_at/updated_at. بقيت المساحات الـ26 نفسها تمامًا؛ لم تتغير الجداول الـ13 الأخرى أو تسلسلاتها. زاد تسلسل Sources فقط لإنشاء المصادر الموثقة. بقيت 12 علاقة جوار و4 تهجئات إضافية دون تعديل. لا تغيير في schema أو migrations.

الفحص الجاف اللاحق: صفر تحديثات قرى، صفر إدراج مصادر، صفر إلحاقات ملاحظات، صفر أسماء/علاقات جديدة. راجع [سجل التطبيق والتحقق الفعلي](west-bank-name-origin-apply.json).

## التكرار والتحقق

البذرة الافتراضية قراءة فقط. بعد ضبط `ENRICHMENT_DATABASE_URL` صراحةً إلى الاتصال المحلي المسموح دون نشره:

```powershell
npm.cmd run seed:geography
```

للتركيب المستقبلي بعد المراجعة والنسخ الاحتياطي، فقط عند الحاجة إلى كتابة قيم ناقصة:

```powershell
npm.cmd run seed:geography -- --apply
```

القيمة غير الفارغة المتعارضة تمنع التطبيق؛ لا تُستبدل تلقائيًا. لا حاجة لتطبيق جديد على القاعدة الحالية. [استعلامات DBeaver للقراءة فقط](../sql/verify-west-bank-name-origins.sql) تقارن القيم الـ33 حرفيًا وتفحص الإحالات والمجاميع.

نجحت فحوص typecheck وbuild وtest:typecheck وOpenAPI (15 عملية)، واختبارات الوحدة/HTTP (53)، واختبارات PostgreSQL (41 موزعة على خمس قواعد مؤقتة ينشئها المشغّل ويحذفها)، واختبارات أساس الأداء (7). فحص API الفعلي نجح عبر 216 طلب GET على خادم Express محلي مؤقت، واتصالات قاعدة البيانات READ ONLY، بما فيه كل القرى والجغرافيا والأسماء والجوار والبحث العربي/الإنجليزي والتصفية والصفحات. لم يُشغّل اختبار تحميل k6 لهذه المهمة. نجح `git diff --check`، واجتازت الملفات الجديدة فحص المسافات أيضًا. التحقق من استعلامات SQL نجح، وكل قواعد الاختبارات الخمس المؤقتة حُذفت.

## ملفات هذه المهمة

أُنشئت:

- `docs/data/west-bank-name-origin-published.json`: قرارات وأدلة جميع المعرّفات الـ33.
- `docs/data/west-bank-name-origin-apply.json`: القياسات الفعلية للتطبيق والحفظ وAPI وSQL.
- `docs/data/west-bank-name-origin-apply.md`: هذا التقرير والقيم النهائية وروابطها.
- `docs/sql/verify-west-bank-name-origins.sql`: مقارنة حرفية للقراءة فقط.

عُدلت:

- `prisma/data/west-bank-geography-enrichment.json`: القيم المعتمدة والإحالات وأرشفة قرار الاستبعاد السابق.
- `prisma/pilot/geography-enrichment.ts`: التحقق من فئة الدليل والإحالة، وإلحاق ملاحظات المصدر دون تكرار أو استبدال بيانات قديمة.
- `tests/villages/geography-enrichment.test.ts` و`tests/integration/geography-enrichment.test.ts`: تغطية السياسة الجديدة وحفظ البيانات والتكرار والتراجع والقراءة عبر API.
- `docs/data/west-bank-geography-enrichment.md`: عنوان تحديث يميز التطبيق الحالي عن الأحداث السابقة.
- `docs/sql/verify-west-bank-geography-enrichment.sql`: المجاميع الحالية والقيم الثلاث المجهولة.
- `docs/villages-geography-design.md` و`docs/villages-geography-requirements-checklist.md`: التغطية والسياسة الحالية.

أُعيد استخدام وتشغيل مشغّل النسخ/التطبيق في `backups/name-origins-apply-20261027/`، وأضيفت أدوات تجهيز التقرير والتحقق الخاصة بالمهمة داخل المجلد المتجاهَل نفسه. البذرة العامة القابلة للتكرار واختباراتها أعلاه محفوظة في ملفات المشروع؛ أدوات التشغيل الخاصة ليست مطلوبة للتركيب المستقبلي. المقارنة ببصمات الملفات السابقة للمهمة أكدت أن تغييرات API/DTO السابقة والـschema والمهاجرات وتقارير البحث والتطبيق التاريخية لم تُكتب فوقها.

لم يُعدَّل مصدر برمجي من وحدات الزملاء، ولم يُجرَ commit أو push أو merge. التغييرات السابقة للمهمة محفوظة.
