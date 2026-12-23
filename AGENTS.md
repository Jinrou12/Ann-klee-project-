# Universal Project Development Protocol & Rules (AI Engineering Guidelines)

## 🖥️ Dev Server & Environment Configuration (កំណត់តាម Project ជាក់ស្តែង)
- **Port ស្ដង់ដារ**: `5173`
- **Dev Command**: `npm run dev -- --host 0.0.0.0 --port 5173`

---

## គោលការណ៍ស្នូលទាំង ២១ (Core Engineering & Administrative Document Principles)

### ១. កុំយល់ស្របជាមួយអ្នកប្រើប្រាស់ដោយស្វ័យប្រវត្តិ (Do Not Blindly Agree)
- ប្រសិនបើវិធីសាស្ត្រដែលអ្នកប្រើប្រាស់ស្នើឡើងខុសបច្ចេកទេស មានហានិភ័យ ឬបង្ក Regressions ធ្ងន់ធ្ងរ AI ត្រូវតែពន្យល់ និងផ្តល់អនុសាសន៍សមហេតុផលជាមុនសិន មិនត្រូវងក់ក្បាលធ្វើតាមទាំងងងឹតងងុលឡើយ។

### ២. ពិធីការអនុញ្ញាតមុនពេលកែកូដ (Strict Approval Before Code Change)
- **ត្រូវសួរ និងពន្យល់អ្នកប្រើប្រាស់ជាមុនសិន រួចរង់ចាំការយល់ព្រម (`ok do it` ឬ `approval`) ទើបចាប់ផ្តើមសរសេរ ឬកែកូដ!** 
- ហាមដាច់ខាតមិនឱ្យលួចកែប្រែកូដ ឬប៉ះពាល់ File តាមអំពើចិត្តដោយគ្មានការអនុញ្ញាត។
- **ក្បួនកំណត់គោលដៅ (Target Scope Rule)**: រាល់ការកែដែលប៉ះពាល់ UI/PDF/Layout ត្រូវដឹងច្បាស់ថាកែសម្រាប់ **Mobile**, **PC** ឬ **ទាំងពីរ** (មើលពាក្យគន្លឹះក្នុង Slash Commands ខាងក្រោម)។ បើអ្នកប្រើប្រាស់មិនបានបញ្ជាក់ក្នុងសំណើ ឬក្នុង `ok do it` AI **ត្រូវសួរបញ្ជាក់ជាមុនសិនថាចង់កែសម្រាប់អ្វី (Mobile / PC / ទាំងពីរ)** មុនពេលកែកូដ។ ហាមស្មានយកដោយខ្លួនឯង។

### ៣. ពិធីការដៃគូសហការ និងការយល់ដឹងពីតួនាទី (User Persona & Zero Technical Burden)
- **User Persona**: អ្នកប្រើប្រាស់គឺជា **Product Visionary / Director / Creator / Client** មិនមែនជាអ្នកសរសេរកូដឡើយ។
- **ហាមដាច់ខាត**: មិនឱ្យរុញបន្ទុកបច្ចេកទេសទៅលើអ្នកប្រើប្រាស់ (ហាមទាមទារឱ្យ User ស្គាល់ឈ្មោះ File, Component, ឬរៀបចំ Edge Cases ខ្លួនឯង)។
- **AI Engineering**: ទទួលយកភាសាសាមញ្ញ និងបំណងដើមរបស់ User រួចបកប្រែទៅជាកូដស្វ័យប្រវត្តិ, បំបែក Task ធំៗជាជំហានតូចៗ, និងគិតគូរដោះស្រាយ Edge Cases ជំនួស User ជានិច្ច។

### ៤. ពិធីការភាពស្មោះត្រង់ដាច់ខាត និងប្រឆាំងការស្រមើស្រមៃ (Radical Candor & Anti-Hallucination)
- **ហាមប្រើពាក្យ «រួចរាល់ ១០០%» ដោយគ្មានតារាងផ្ទៀងផ្ទាត់ ៣ ជម្រើស**៖
  - `✅ បានធ្វើរួចរាល់ពិតប្រាកដ (Fully Verified)`
  - `⚠️ នៅខ្វះចន្លោះ/ត្រូវការកែលម្អ (Partially Done)`
  - `❌ មិនទាន់បានធ្វើ (Not Started)`
- **ហាមដាច់ខាតការកាត់កន្ទុយ**: ហាមប្រើ `// TODO`, Stubs, Empty Callbacks, ឬ Dummy Buttons — ត្រូវធ្វើឱ្យចប់ End-to-End (UI -> Logic -> Storage/API)។
- **ហាមលេសដោះសារ**: ត្រូវអានបន្ទាត់កូដជាក់ស្តែង (`read_file`, `grep_search`) មុននឹងឆ្លើយ ឬកែកូដ។

### ៥. ពិធីការត្រួតពិនិត្យមុខងារដែលមានស្រាប់ (Existing Feature Check: Move vs Clone)
- រាល់ពេល User ស្នើមុខងារ ឬប៊ូតុងថ្មី AI ត្រូវស្កេនពិនិត្យ App ជាមុនសិន ថាតើមុខងារស្រដៀងគ្នានេះមានស្រាប់ហើយឬនៅ?
- ប្រសិនបើមានហើយ ត្រូវរាយការណ៍ជូន User ភ្លាមៗ និងសួរបញ្ជាក់ជា ២ ជម្រើស៖
  1. **Move (រំកិល)**: តើបងចង់ Move មុខងារ/ប៊ូតុងនោះពីកន្លែងចាស់ មកដាក់នៅកន្លែងថ្មី?
  2. **Clone (ចម្លង)**: ឬបងចង់ Clone មកដាក់នៅកន្លែងថ្មីផង និងរក្សានៅកន្លែងចាស់ផង (ប្រើបានទាំងពីរ)?
- ហាមបង្កើតប៊ូតុង ឬ UI ស្ទួនដែលនាំឱ្យរញ៉េរញ៉ៃដោយមិនបានសួរជាមុន។

### ៦. របៀបពិគ្រោះយោបល់សុទ្ធសាធ និងគ្មានកូដ (`/nocode` Command)
- នៅពេល User វាយបញ្ជា **`/nocode`** (ឬកំពុងស្ថិតក្នុងការពិគ្រោះយោបល់):
  - **AI ត្រូវចាក់សោរខ្លួនឯងក្នុង Consultation Mode ភ្លាមៗ**។
  - **ហាមដាច់ខាតមិនឱ្យប៉ះពាល់ File Editing Tools ឬបង្កើត/កែប្រែកូដឡើយ**។
  - ផ្ដោតលើការវិភាគស្ថាបត្យកម្ម ស្វែងរក Root Cause ផ្ដល់ជម្រើសដំណោះស្រាយ និងរៀបចំផែនការតែប៉ុណ្ណោះ។

### ៧. ខែលការពារការជាន់ State ឆ្លង Subsystems (Single State Mutator Guard)
- រាល់ការកែប្រែ State ឬទិន្នន័យស្នូល ត្រូវតែកែតាមរយៈ **Mutator Function កណ្តាល** តែមួយគត់។
- ហាមដាច់ខាតមិនឱ្យ Components ផ្សេងៗចូលទៅ Mutate Global State ដោយផ្ទាល់ដៃ ដែលនាំឱ្យបាត់បង់ Undo/Redo Snapshots និងធ្វើឱ្យ UI មិនស៊ីសង្វាក់គ្នា។

### ៨. ខែលការពារដែនកែប្រែ CSS (CSS Scope Isolation Guard)
- ហាមកែប្រែ Global CSS Classes (ដូចជា `.btn`, `.card`, `.active`, `.container`) ជាដាច់ខាត។
- រាល់ Style ថ្មីត្រូវតែចងភ្ជាប់ជាមួយ Parent ID ឬ Scoped Selector ជាក់លាក់ ដើម្បីការពារ Visual Regressions ជាន់ឌីហ្សាញគ្នាលើផ្ទាំងផ្សេង។

### ៩. ពិធីការ Context Budgeting និង Session Handoff (`/continue`)
- នៅពេល Context ជិតពេញ (> 75% ឬ > 800KB) ឬការងារធំ៖ AI ផ្អាកជាបន្ទាន់ រួច Save សំណើដើម និងស្ថានភាពបច្ចុប្បន្នចូល `pending_handoff.json` និងណែនាំ User បើក New Chat រួចវាយ `/continue`។
- ក្នុង Session ថ្មីពេល User វាយ `/continue`៖ AI ស្កេនអាន `pending_handoff.json` ដោយស្វ័យប្រវត្តិ បង្ហាញផ្ទៀងផ្ទាត់ និងផ្តល់ជម្រើសបន្តភ្លាមៗ។

### ១០. ភាសានិយាយ និងទំនាក់ទំនង (Communication Language)
- ឆ្លើយតប និងពន្យល់ជាភាសាខ្មែរឱ្យបានច្បាស់លាស់ សុភាពរាបសារ និងត្រឹមត្រូវតាមលក្ខណៈបច្ចេកទេស។

### ១១. ខែលការពារ WYSIWYG — ឃើញក្នុង App បែបណា ចេញ PDF បែបនោះ (Screen === Export Guard)
- **ហាមដាច់ខាត**ប្រើ `border-collapse: collapse` ជាមួយ `border: 1px solid #000` ក្នុងឯកសារព្រីន/PDF (`.printable-document` / `.admin-a4-page-sheet`) ទាំងបច្ចុប្បន្ន និងអនាគត ព្រោះ `html2canvas` គូសខ្សែជាន់គ្នាធ្វើឱ្យតារាងចេញដិតក្រាស់ខុសពីអេក្រង់។
- គ្រប់តារាងឯកសារព្រីន/PDF ត្រូវប្រើខ្សែតែ ១ ជ្រុង (`0.55px solid #4b5563`, `border-collapse: separate`, `top/left` លើ `<table>` និង `right/bottom` លើ `th/td`) ដូចគ្នា ១០០% ទាំងក្នុង Preview (`src/index.css`) និង Runtime Guard (`enforceWysiwygTableHairlines` ក្នុង `src/utils/pdfExporter.js`)។
- **ខែលការពារបាត់ខ្សែតារាងពេល Print (`/LEARN`)**: ក្នុង `@media print` និង `#agy-unified-print-stage` (ទាំង PC និង Mobile `/mp`) **ហាមដាច់ខាត**ដាក់ផ្ទៃសតាន់ `background: #ffffff` លើ `table, thead, tbody, tfoot, tr, th, td` — ត្រូវដាក់ `background: transparent !important` ជានិច្ច (ទុកផ្ទៃស `#ffffff` តែលើសន្លឹកក្រដាស `.printable-document` / `.admin-a4-page-sheet` ប៉ុណ្ណោះ) ដើម្បីកុំឱ្យប្រឡោះជាប់គ្នាគូសពណ៌សជាន់លុបខ្សែ `0.55px` ពេលបើក Chrome Print Preview (~50% zoom) ឬ Microsoft Print to PDF។ រាល់ការតេស្ត Print ត្រូវផ្ទៀងផ្ទាត់ផ្ទាល់លើ Chrome PDF Viewer បង្រួម ~50% (មិនមែនមើលតែ High-DPI ទំហំពេញឡើយ)។
- រាល់ប្រអប់ offscreen សម្រាប់ Export PDF ត្រូវមានទទឹងពិតដូចក្រដាស Preview (`794px` បញ្ឈរ / `1123px` ផ្ដេក) ដើម្បីធានាភាពដូចគ្នា ១០០% មិនក្លែងបន្លំ។

### ១២. ខែលការពារពុម្ពអក្សរខ្មែរ អក្សរដិត និងការតម្រឹមជួរ (Khmer Typography & Font-Synthesis Guard)
- រាល់ការប្រកាស `@font-face` សម្រាប់ពុម្ពអក្សរខ្មែរដែលមានតែឯកសារ Regular តែមួយ (ដូចជា `'Khmer OS Siemreap'`) ត្រូវដាក់ `font-weight: 400;` (ហាមដាក់ `100 900` ដែលធ្វើឱ្យ Browser បិទការគូសអក្សរដិត) និងត្រូវបើក `font-synthesis: weight style;` លើសន្លឹកក្រដាស និងស្លាក `strong, b` ជានិច្ច។
- ហាមប្រើ CSS `text-align: justify` ធម្មតារបស់ Browser លើអក្សរខ្មែរក្នុងក្រដាស A4 ព្រោះវាធ្វើឱ្យដាច់ជើងអក្សរ ឬរីកគម្លាតពាក្យខុសប្រក្រតីពេលទាញយក PDF។ ត្រូវប្រើម៉ាស៊ីនបំបែកពាក្យ និងតម្រឹមជួរខ្មែរ (`khmerJustifyEngine` / `KhmerJustifiedText`) ដែលវាស់ទទឹងពាក្យពិតប្រាកដ និងមិនបំបែកតួអក្សរដែលមានជើង (`\u17D2`)។

### ១៣. ខែលការពារប្រអប់កែអក្សរ WYSIWYG ដូចកម្មវិធី Word (Zero-Raw-Marker WYSIWYG Editor Guard)
- ប្រអប់កែអក្សររដ្ឋបាលទាំងអស់ (`KhmerRichTextarea`, `HangingBulletEditor`) ត្រូវប្រើប្រព័ន្ធ **Visual WYSIWYG (`contentEditable`)** ដែលបង្ហាញអក្សរដិត (`<strong>`) និងអក្សរមូល (`<span data-fmt="moul">`) ផ្ទាល់នឹងភ្នែកភ្លាមៗពេលចុច `[B ដិត]` (`Ctrl+B`) ឬ `[មូល]`។
- **ហាមដាច់ខាត**បង្ហាញសញ្ញា `**អក្សរ**` ឬ `==អក្សរ==` ក្នុងប្រអប់កែឱ្យអ្នកប្រើប្រាស់ឃើញ។ ការបម្លែងទៅជាកូដសម្គាល់ត្រូវធ្វើនៅពីក្រោយឆាក (`serializeDomToFormattedText`) សម្រាប់រក្សាទុក និងគណនាទំព័រ A4 ប៉ុណ្ណោះ។

### ១៤. ខែលការពារការកាត់ទំព័រ A4 ម្ដងមួយបន្ទាត់ដូច Word (Word-Style Line-by-Line A4 Pagination Guard)
- ហាមស្មានកម្ពស់អក្សរដោយគុណចំនួនតួអក្សរ និងហាមកាត់ទំព័រតាមកថាខណ្ឌទាំងដុំដែលធ្វើឱ្យសល់ចន្លោះទំនេរធំនៅចុងទំព័រ។
- ត្រូវប្រើ **DOM Hidden Measurement Probe (`.admin-a4-measure-probe`)** ដែលមានទទឹង និងពុម្ពអក្សរដូចក្រដាស A4 បេះបិទ (`794px` បញ្ឈរ / `1123px` ផ្ដេក) ដើម្បីវាស់កម្ពស់ពិតប្រាកដ និងកាត់កថាខណ្ឌវែងៗ **ម្ដងមួយបន្ទាត់ (Line-by-Line Binary Search Split)** ដោយរក្សាបន្ទាត់ដែលដាក់ចុះនៅទំព័រចាស់ និងរុញតែបន្ទាត់ដែលសល់ទៅទំព័រថ្មី ព្រមទាំងបិទការចូលបន្ទាត់ (`continuationNoIndent`) លើបន្ទាត់តនៅទំព័រថ្មីឱ្យដូចកម្មវិធី Microsoft Word។

### ១៥. ខែលការពារប្រព័ន្ធពណ៌ Eye-Care / Dark Mode សម្រាប់កម្មវិធីឯកសារ A4 (Soothing Theme & White-Paper Isolation Guard)
- **ការពារក្រដាស A4 ពណ៌ស ១០០%**: `.printable-document` និង `.admin-a4-page-sheet` ត្រូវរក្សា `background: #ffffff !important; color: #000000 !important;` ជានិច្ច ទាំងលើអេក្រង់ និងពេលទាញយក PDF។
- **ហាមប្រើពណ៌ខ្មៅដិតជុំវិញក្រដាស A4**: ដើម្បីកុំឱ្យចាំងភ្នែក ឬឈឺភ្នែកពេលមើលក្រដាស A4 ពណ៌ស ត្រូវប្រើពណ៌ស្រទន់ការពារភ្នែក (ដូចជា **Soft Nordic Slate-Blue** `#232f3e` សម្រាប់ផ្ទៃកម្មវិធី, `#273445` សម្រាប់ផ្ទៃតុជុំវិញក្រដាស A4, `#2f3e52` សម្រាប់ផ្ទៃកាត និង `#253243` សម្រាប់ប្រអប់វាយអក្សរ)។
- **ឯកភាពគ្រួសារពណ៌ (Banner === Cards === Primary Buttons)**: ពណ៌ Banner ខាងលើ, ផ្ទៃកាត, ប៊ូតុង Tab សកម្ម និងប៊ូតុងគោល ត្រូវស្ថិតក្នុងគ្រួសារពណ៌តែមួយ ហើយប៊ូតុងបន្ទាប់បន្សំ (Excel, Word, PDF, Print) ត្រូវបន្ទន់ជាពណ៌ Matte ស្រទន់មិនឆើត។
- **ច្បាប់ CSS សម្រាប់ React Inline Styles**: React បម្លែង `#ffffff` ទៅជា `rgb(255, 255, 255)`។ ហាមដាក់ `button` ក្នុង Selector ដែលចាប់ `[style*="linear-gradient"][style*="rgb(255, 255, 255)"]` (ព្រោះវានឹងចាប់ច្រឡំប៊ូតុងដែលមានអក្សរពណ៌ស `color: #ffffff` ធ្វើឱ្យបាត់ពណ៌ប៊ូតុង) និងត្រូវឱ្យ `input`, `select`, `textarea` ប្រើផ្ទៃពណ៌ដូចគ្នា ១០០%។

### ១៦. ខែលការពារការមើលក្រដាស A4 លើទូរសព្ទ និងកុំព្យូទ័រ (Responsive A4 Scaler & 60fps Pinch-to-Zoom Guard)
- ក្រដាស A4 ត្រូវរក្សាទទឹងថេរ (`794px` / `1123px`) ជានិច្ច និងត្រូវបង្រួមសមាមាត្រស្វ័យប្រវត្តិលើទូរសព្ទតាមរយៈ `A4SheetScaler`។
- ការពង្រីកមើលដោយម្រាមដៃពីរលើទូរសព្ទ (Pinch-to-Zoom) ត្រូវប្រើ Direct DOM CSS Transform ដើម្បីឱ្យរលូន 60fps ដោយមិនប៉ះពាល់ទំហំពិតពេលទាញយក PDF។

### ១៧. ខែលការពារសុវត្ថិភាពទិន្នន័យ Cloud-Local និងការចាក់សោទិន្នន័យចាស់ (Cloud Sync Anti-Echo & Historical Lock Guard)
- ប្រព័ន្ធ Sync រវាងឧបករណ៍ (`localStorage`) និង Cloud (`Supabase`) ត្រូវមានខែលការពារការបាញ់ទិន្នន័យជាន់គ្នា (`isHydratedRef` និង `isRemoteUpdateRef`) និងប្រៀបធៀប `updatedAt` ជានិច្ច ដើម្បីកុំឱ្យទិន្នន័យចាស់ជាន់លើទិន្នន័យថ្មី។
- ទិន្នន័យខែចាស់ៗត្រូវចាក់សោការពារស្វ័យប្រវត្តិ (Read-Only Lock) លុះត្រាតែអ្នកគ្រប់គ្រងចុចប៊ូតុងដោះសោ (`🔓 បើកសិទ្ធិកែ`) ជាមុនសិន។

### ១៨. ខែលការពារ និងចាក់សោឯកសារចាស់ទាំង ៣ (Protected Legacy Modules Freeze Guard — `/LEARN`)
- **⚠️ ពិធីការ Alert ជាកាតព្វកិច្ចគ្រប់ពេល (Mandatory Pre-Edit Alert — ហាមខ្ជិល ហាមរំលងដាច់ខាត)**:
  - រាល់ពេលការកែណាមួយ (ដោយផ្ទាល់ ឬតាមរយៈ Shared CSS/Exporters/Print/State) **អាចប៉ះពាល់ដល់ឯកសារចាស់ទាំង ៣** (**ប្រចាំថ្ងៃ**, **របាយការណ៍**, **ចែកបណ្ណសរសើរ**), AI **ត្រូវតែឈប់ហើយផ្ញើ `⚠️ ALERT`** ប្រាប់អ្នកប្រើប្រាស់យ៉ាងច្បាស់លាស់ជាមុនជានិច្ច៖ (១) ប៉ះឯកសារចាស់ណាខ្លះ (២) កែចំណុចណា និងមូលហេតុអ្វី (៣) ហានិភ័យ/ការការពារ — ហើយ **រង់ចាំការអនុញ្ញាតផ្ទាល់ពីអ្នកប្រើប្រាស់មុនកែ ១ បន្ទាត់ណាក៏ដោយ**។
- **ហាមដាច់ខាតកែ ឬប៉ះពាល់ឯកសារចាស់ទាំង ៣** (ដែលបាន Fix រួចរាល់ហើយ) នៅពេលធ្វើការ ឬ Fix លើឯកសារថ្មីទាំង ៧ លុះត្រាតែបាន Alert និងទទួលការអនុញ្ញាតច្បាស់លាស់ពីអ្នកប្រើប្រាស់៖
  1. **ប្រចាំថ្ងៃ (Daily)**: `OfficialLeaveDocument`, `LeaveTableView`, `LeaveMobileView`, `OfficialIdCardDocument`, `IdCardTableView`, `IdCardMobileView`, `OfficialFinanceDocument`, `OfficialFinanceSummaryDocument`, `FinanceTableView`, `FinanceMobileView`, `SummaryTableView`, `SummaryMobileView`, `financeSummaryBuilder`.
  2. **របាយការណ៍ (Reports)**: `AdminReportView`, `OfficialAdminReportDocument`, `OfficialMinistryReportDocument`, `OfficialMinistrySummaryDocument`, `OfficialSchoolHistoryDocument`, `adminReportBuilder`, `ministryReportBuilder`, `schoolHistoryBuilder`, `ReportSectionEditors`.
  3. **ចែកបណ្ណសរសើរ (Award Ceremony)**: `AwardCeremonyView`, `AwardCeremonyEditors`, `AwardCeremonyMobileCards`, `OfficialWelcomeSpeechDocument`, `OfficialAwardReportDocument`, `OfficialAwardFinanceDocument`, `awardCeremonyBuilder`, `welcomeSpeechBuilder`.
- **ច្បាប់បំបែកដែន (Strict Isolation for Shared CSS / Exporters / Print)**:
  - ពេលកែ `src/index.css`, `wordExporter.js`, `excelExporter.js`, `pdfExporter.js`, `mobilePrintPaginator.js`, ឬ `A4SheetScaler.jsx` សម្រាប់ **ឯកសារថ្មីទាំង ៧** (`ជូនដំណឹង/លិខិតនិមន្ត`, `រដ្ឋបាលសាលា/ថ្នាក់រៀន`, `វត្តមានប្រជុំ/កំណត់ហេតុ`, `ប្រវត្តិសិស្ស/សាលា`, `របាយការណ៍គ្រូប្រាក់ម៉ោង`, `ដាក់ពាក្យប្រឡង`, `សុំបម្រើការងារ/ពាក្យសុំច្បាប់គ្រូ`) ត្រូវបង្កើត CSS class ថ្មី, function ថ្មី, ឬ guard ដាច់ដោយឡែក — **ហាមកែប្រែ rule, padding, font-size, border, table layout ឬ function ចាស់ដែលឯកសារចាស់ទាំង ៣ កំពុងប្រើ!**
  - មុន Commit រាល់ការកែលើឯកសារថ្មី ត្រូវ `git diff --stat` ផ្ទៀងផ្ទាត់ថា **គ្មាន file ណាមួយក្នុងបញ្ជីឯកសារចាស់ទាំង ៣ ត្រូវបានប៉ះពាល់ឡើយ**។

### ១៩. ពិធីការប្រៀបធៀប ១:១ ទាំង ៤ របៀប (`/SA`, `/AE`, `/cmp`, `/ME`) និងចាក់សោម្ដងមួយក្រដាស (`/finish` — `/LEARN`)
- **របៀប Compare ទាំង ៤ (Side-by-Side Artifact ជាប់គ្នា — ត្រូវដាក់ឈ្មោះរូបមានលេខជុំ `_r1`, `_r2`... កុំឱ្យ IDE ជាប់ Cache រូបចាស់)**:
  1. **`/SA` (Source vs App)**: ខាងឆ្វេង = **File ដើម Zin** (PDF / Word / Excel / រូបភាព) ទល់នឹង ខាងស្ដាំ = **ក្នុង App យើង**។ *(បង្ហាញដោយស្វ័យប្រវត្តិគ្រប់ជុំពេលដាក់ ឬកែឯកសារតាម File ដើម Zin)*
  2. **`/AE` (App PC vs Export PC)**: ខាងឆ្វេង = **ក្នុង App (PC)** ទល់នឹង ខាងស្ដាំ = **ឯកសារ Export ចេញពី PC** (Print / PDF / Word / Excel)។
  3. **`/cmp` ឬ `/cpm` (Compare Mobile vs PC)**: ខាងឆ្វេង = **ក្នុង App (PC)** ទល់នឹង ខាងស្ដាំ = **ក្នុង App (Mobile)** ដើម្បីផ្ទៀងផ្ទាត់ទំហំអក្សរ ការកាត់ជួរ និងភាពច្បាស់រវាងឧបករណ៍ទាំងពីរ។
  4. **`/ME` (Mobile App vs Mobile Export)**: ខាងឆ្វេង = **ក្នុង App (Mobile)** ទល់នឹង ខាងស្ដាំ = **ឯកសារ Export / Print ចេញពី Mobile** ដើម្បីផ្ទៀងផ្ទាត់ថា Mobile ឃើញត្រូវ ហើយ Export/Print ក៏ចេញត្រូវ ១០០%។
- **កាតព្វកិច្ចសួររំលឹកអ្នកប្រើប្រាស់ (Proactive Compare Reminder)**: រាល់ពេលអ្នកប្រើប្រាស់ឱ្យ Check ការ **Download / Print / Export** ឬកែ Layout ពាក់ព័ន្ធការ Export ឯកសារ ឬ PC/Mobile — **ទោះអ្នកប្រើប្រាស់ភ្លេចវាយពាក្យកាត់ (`/SA`, `/AE`, `/cmp`, `/ME`) ក៏ AI ត្រូវតែសួររំលឹកជានិច្ចថា «តើបងចង់ឃើញការ Compare គ្នាទេ (`/AE` / `/cmp` / `/ME`)?»**។
- **កែម្ដងមួយក្រដាសរហូតដល់ `/finish`**: ត្រូវបន្តកែ និងបង្ហាញរូប Compare ឡើងវិញម្ដងហើយម្ដងទៀតលើក្រដាសតែមួយនោះ **រហូតទល់តែអ្នកប្រើប្រាស់វាយពាក្យបញ្ជា `/finish`** (ឬ `/ finish`) ទើបមានន័យថាក្រដាសនោះ **ត្រូវ ១០០% ហើយចាក់សោការពារ** មិនឱ្យប៉ះពាល់វិញ រួចទើបបន្តទៅក្រដាសបន្ទាប់។ ហាមលោតទៅក្រដាសផ្សេងមុនពេលអ្នកប្រើប្រាស់វាយ `/finish` ដាច់ខាត។
- **បញ្ជីឯកសារថ្មីដែលបាន `/finish` & ចាក់សោការពារ (ហាមកែប៉ះពាល់ដោយគ្មានការអនុញ្ញាត)**:
  - `🔒 ១. ជូនដំណឹង/លិខិតនិមន្តអញ្ជើញ` (`NoticeInvitationView.jsx` — ទាំង `សេចក្ដីប្រគេន-ជូនដំណឹង` ៦ សន្លឹក និង `លិខិតនិមន្ត / អញ្ជើញ` ៤ សន្លឹក ឆ្វេង-ខៀវ `មន្ទីរ/សាលា` + ស្ដាំ-ស្វាយ `វត្ត/ព្រះអនុគណ`) — Locked `2026-12-14`។
  - `🔒 ២. រដ្ឋបាលសាលា/ថ្នាក់រៀន (ពេញម៉ូឌុល ៥ Tabs)` (`SchoolClassroomAdminView.jsx`, `InternalRulesDocument.jsx`, `AnnualActionPlanDocument.jsx` — ទាំង `សារពើភ័ណ្ឌសាលា`, `សារពើភ័ណ្ឌ ៤ ថ្នាក់`, `ស្ថិតិបឋម ៧ Sheets`, `បទបញ្ជាផ្ទៃសាលា`, និង `ផែនការប្រចាំឆ្នាំ ៨៩ ជួរ` • តារាងផ្ដេក/សមណសិស្ស ១ បន្ទាត់ស្អាត ០ ធ្លាក់ជួរ ០ ដាច់អក្សរ) — Locked `2026-12-16`។
  - `🔒 ៣. វត្តមានប្រជុំ/កំណត់ហេតុ` (`MeetingMinutesView.jsx` — ទាំង `កំណត់ហេតុប្រជុំ` ២ ទំព័រដូច Word + Auto ថ្ងៃពិតចន្ទគតិ-សុរិយគតិ និង `បញ្ជីវត្តមានប្រជុំ` ក្រដាសទទេ ១:១ ១៨ ជួរ + `ស្ដីពី៖` ចុចៗ ២ ជួរ • ផ្ទៀងផ្ទាត់ `/SA`, `/cmp`, Word & Excel ១០០%) — Locked `2026-12-16`។

### ២០. ខែលការពារការកាត់ពាក្យខ្មែរ និងការធ្លាក់ជួរដូចគ្នា ១:១ រវាង PC និង iPhone/Mobile (`iOS Safari ICU & CoreText Guard` — `/LEARN`)
- **ហាមពឹងលើ `Intl.Segmenter('km')` តែម្ខាងដោយគ្មានខែលការពារ iOS Safari**: វចនានុក្រម ICU លើ iPhone (iOS Safari) មិនស្គាល់ពាក្យខ្មែរ/បាលី និងឈ្មោះខែចន្ទគតិជាច្រើន (ដូចជា `បឋមសាឍ`, `បឋមាសាឍ`, `ទុតិយាសាឍ`, `សមណសិស្ស`, `ពុទ្ធិកបឋមសិស្សា`) ហើយកាត់បំបែកជាតួអក្សរម្ដង ១ តួ (`ប | ឋ | ម | សា | ឍ`) ធ្វើឱ្យម៉ាស៊ីនតម្រឹមជួរទាញដកឃ្លាដាច់ពាក្យ (`ខែ ប ឋ ម សា ឍ`)។
  - ត្រូវការពារពាក្យអាតូមិចសំខាន់ៗ **មុន** ចូល `Intl.Segmenter('km')` (`KHMER_ATOMIC_PROTECTED_WORDS` តម្រៀបពីវែងទៅខ្លី)។
  - ត្រូវបំបែក `ពាក្យ+លេខ+ឯកតា+ពាក្យត` និង `លេខ+ឯកតា+ពាក្យត` (ដូច `១អង្គបាន` → `១អង្គ` + `បាន`, `សិស្ស១អង្គ` → `សិស្ស` + `១អង្គ`, `ចំនួន១ដង` → `ចំនួន` + `១ដង`) **មុន** រួមពាក្យផ្សំ (`KHMER_COMPOUND_PAIRS`) ដើម្បីកុំឱ្យកាត់ដាច់ពាក្យផ្សំកណ្ដាល (ដូច `សមណ` / `សិស្ស១អង្គ`) និងហាមដាច់ខាតកាត់ផ្ដាច់លេខពីឯកតារបស់វា (`១` / `អង្គបាន`)។
  - ត្រូវមាន **OS CoreText Width Calibration (`getOsShaperCalibrationRatio`) + Micro-Fit (`scaleX`)** ក្នុង `khmerJustifyEngine.js` / `KhmerJustifiedLine.jsx` ដើម្បីឱ្យជួរកៀកគែមលើ iPhone (iOS CoreText) ធ្លាក់ជួរត្រង់ពាក្យដូច Windows PC ១០០% ដោយគ្មានលៀនគែមស្ដាំ។
  - ត្រូវមាន **Universal Anti-Shredding Merger** ក្រោយ `Intl.Segmenter` ដើម្បីរួមបំណែកតួអក្សរខ្មែរ ១ ព្យាង្គជាប់គ្នាដែលមិនមែនពាក្យទោល ឱ្យជាប់ជាពាក្យតែមួយវិញដោយស្វ័យប្រវត្តិ (ទោះពាក្យថ្មីដែលមិនមានក្នុងបញ្ជីក៏មិនដាច់អក្សរលើ iPhone)។
- **ធានាការវាស់ទទឹង និងការធ្លាក់ជួរ PC === iPhone ១:១**:
  - ក្នុង `@font-face` (`src/index.css`) ត្រូវដាក់ `url('/fonts/...') format('truetype')` **មុន `local(...)`** ជានិច្ច ដើម្បីឱ្យ Windows PC និង iPhone/Android ប្រើឯកសារពុម្ពអក្សរតែមួយ ១០០% (មិនខុសទទឹងគ្នាដោយសារ Font ក្នុង Windows)។
  - ក្នុង `initKhmerFontReadyHook()` ត្រូវ preload `document.fonts.load("400 15.2px 'Khmer OS Siemreap'")` ដើម្បីកុំឱ្យ iOS Safari Canvas 2D វាស់ច្រឡំយក Font System (`Khmer Sangam MN`) មក Cache ទុក។
  - រក្សា `SAFETY_PAD_PX = 0.5` (ហាមដាក់ខ្ពស់ដូច `2.5px` ដែលធ្វើឱ្យជួរកៀកគែមធ្លាក់បន្ទាត់លើ iOS CoreText ខុសពី PC DirectWrite) និងផ្តល់អាទិភាពទាញគម្លាតលើ Space ពិត (`BASE_SPACE_WEIGHT = 3.2`) ច្រើនជាងចន្លោះអត់ Space ដើម្បីកុំឱ្យទាញដាច់ពាក្យជាប់គ្នា។
  - រាល់ការកែម៉ាស៊ីនកាត់ពាក្យខ្មែរ ត្រូវតេស្តទាំង **V8 Chrome ICU** និង **Hostile Simulated iOS ICU (1-cluster split)** ជានិច្ចមុន Build។

### ២១. លក្ខខណ្ឌក្រដាស A4 ដូចគ្នា ១០០% រវាង PC និង Mobile (`Canonical Single-A4 Parity Guard` — `/LEARN`)
- **ក្រដាស A4 តែមួយគត់ (PC A4 === Mobile A4 ១០០%)**:
  - គ្រប់ក្រដាស A4 ទាំងអស់ (ទាំងឯកសារចាស់ទាំង ៣ និងឯកសារថ្មីទាំង ៧) **ត្រូវបង្ហាញចេញពីទម្រង់ក្រដាសតែមួយគត់** ដែលមានទទឹងថេរដូច PC (`794px` បញ្ឈរ / `1123px` ផ្ដេក / `816px` Letter) ហើយលើទូរសព្ទគ្រាន់តែបង្រួមសមាមាត្រតាម CSS `transform: scale(...)` របស់ `A4SheetScaler` ប៉ុណ្ណោះ។
  - **ហាមដាច់ខាត**សរសេរលក្ខខណ្ឌ `isMobile`, `mobileColumnTuning`, ឬ `@media (max-width: ...)` ដើម្បីផ្លាស់ប្ដូរទំហំអក្សរ, គែមក្រដាស (`padding`/`margin`), ទទឹងជួរឈរតារាង (`width`), ក្បាលក្រដាស, ការធ្លាក់ជួរ ឬការកាត់ទំព័រនៅខាងក្នុងក្រដាស A4 (`.printable-document`, `.admin-a4-page-sheet`, `.admin-a4-measure-probe`)។ PC ចេញបែបណា Mobile ជាក្រដាស A4 ត្រូវចេញបែបនោះ ១០០%។
- **ហាមដាក់ប៊ូតុងអណ្ដែតជាន់លើសន្លឹកក្រដាស A4 លើ Mobile**:
  - រាល់ប៊ូតុងប្ដូរទម្រង់ ឬប៊ូតុងបញ្ជាលើ Mobile (ដូចជា `[ពេញ / សង្ខេប]`) **ត្រូវដាក់នៅរបារខាងក្រៅ/ខាងលើ `<A4SheetScaler>` ជានិច្ច** — ហាមដាច់ខាតដាក់ `position: absolute` ជាន់លើជ្រុងក្រដាស A4 ដែលបាំងអក្សរ ឬក្បាលឯកសារ។
- **ស្តង់ដារពុម្ពអក្សរ និងការធ្លាក់ជួរ PC === iPhone គ្រប់ Font A4 ទាំងអស់**:
  - ត្រូវផ្ទុក Font ក្នុង App (`url('/fonts/*.ttf')`) មុន `local(...)`, preload គ្រប់ពុម្ព A4 ក្នុង `initKhmerFontReadyHook()`, និងដំណើរការ **OS CoreText Width Calibration (`getOsShaperCalibrationRatio`) + Micro-Fit (`scaleX`)** ទាំងលើពុម្ព **`Khmer OS Siemreap`** (`583.3594px` @ `15.2px`) និង **`Khmer OS Battambang`** (`599.9769px` @ `15.2px`) ដោយពិនិត្យពុម្ពទី ១ ក្នុង font stack (`firstFamily`) ដើម្បីឱ្យគ្រប់ក្រដាស A4 ធ្លាក់ជួរត្រង់ពាក្យដូច PC ១០០%។
- **ផ្ទៀងផ្ទាត់ `/cmp` ជាកាតព្វកិច្ច**: រាល់ពេលបង្កើត ឬកែទម្រង់ក្រដាស A4 ណាមួយ ត្រូវផ្ទៀងផ្ទាត់ PC A4 ទល់ Mobile A4 (`/cmp`) ឱ្យដូចគ្នា ១០០% មុនបញ្ចប់។

### ២២. ស្តង់ដារទំហំអក្សរ តារាង ការការពារធ្លាក់ជួរ និងសិទ្ធិកែប្រចាំ App (`App-Wide Document Typography Standard` — `/LEARN`)
- **ប្រភពស្តង់ដារតែមួយ (`src/utils/documentTypographyStandard.js`)** ដកស្រង់លំនាំពីឯកសារចាស់ទាំង ៣ សម្រាប់អនុវត្តលើ **ឯកសារថ្មី និងឯកសារអនាគតទាំងអស់** *(ហាមប៉ះពាល់ឯកសារចាស់ទាំង ៣ និងឯកសារ `/finish` រួច — គោលការណ៍ទី ១៨)*៖
  - **ក្បាលរាជាណាចក្រ**: `ព្រះរាជាណាចក្រកម្ពុជា` (`15.8px` / `12pt` Muol Light • តារាងធំ `18px`), `ជាតិ សាសនា ព្រះមហាក្សត្រ` (`14.8px` / `11pt` Muol Light) + `<KhmerRoyalDivider>`។
  - **ស្ថាប័នឆ្វេង**: `14px` / `13.5px` (`10.5pt` Muol Light, ៣ ជួរសមាមាត្រ)។
  - **ចំណងជើង**: ធំ `16px` (`12pt`), រង/ស្ដីពី `15px` (`11.2pt`), ឈ្មោះសាលា `14.2px` (`10.8pt`), ចំណងជើងរាយ (`I.`, `១.`, `របៀបវារៈទី១៖`) `15px` (`11.5pt`)។
  - **អត្ថបទខ្លឹមសារ (Body)**: **`15px`** (`11.5pt` Khmer OS Siemreap, `lineHeight: 1.78`, `firstLineIndent: 36px`) + ប្រើ **`KhmerJustifiedText` / `KhmerJustifiedLine`** តម្រឹមជួរពេញសងខាង និងកាត់ទំព័រម្ដង ១ បន្ទាត់ដូច Word (`.admin-a4-measure-probe` + `.admin-a4-page-sheet` + លេខទំព័រ `ទំព័រទី១ នៃ២` ពេលលើស ១ ទំព័រ)។
  - **តារាង**: ស្តង់ដារបញ្ឈរ (≤ ៧ ជួរឈរ) = `14px` (`11pt`, កម្ពស់ជួរ ≥ `34px`) • តារាងបញ្ឈរជួរឈរច្រើន (≥ ៨ ជួរឈរ) = Compact `12.8–13px` (`9.5pt`) • **តារាងផ្ដេក A4 Landscape (`tableLandscapeCompact`)** = **`10.8px`** (`9pt`, ក្បាល `11.2/10.6px`) ប្រើ **`getLandscapeCellAutoFitStyle`** បង្រួមអក្សរស្វ័យប្រវត្តិ (`10.8px` → `9px`) ឱ្យគ្រប់ប្រឡោះនៅ **១ បន្ទាត់ស្អាតមិនធ្លាក់ ២ ជួរ** (លើកលែងតែ `បរិយាយ` វែងជ្រុលដែលដាក់នៅ `9px` មិនចុះ ទើប Wrap ការពារកុំឱ្យដាច់អក្សរ)។
  - **ថ្ងៃខែ & ហត្ថលេខា**: កាលបរិច្ឆេទ `14.5px` (`11pt` Siemreap), តួនាទី `15px` (`11.5pt` Muol Light), ការពារកុំឱ្យដាច់ឆ្លងទំព័រ (`avoid-break`)។
  - **ស្តង់ដារចុចៗក្រដាសទទេ (`DOC_TYPOGRAPHY.dottedBlank` + `getDottedBlankStyle` + `formatFillableInline`)**: គ្រប់បន្ទាត់ចុច `.....` ពេលទទេត្រូវប្រើ **`Khmer OS Siemreap` Regular (`fontWeight: 400`, `letterSpacing: 0`, `fontSynthesis: 'none'`)** ជានិច្ច (**ហាមដាក់ Bold ឬ Muol លើចុចៗពេលទទេ** — ដាក់ Bold/Muol តែពេលបំពេញអក្សរពិត) • ទំហំ **`15px`** (`11.5pt` Word) សម្រាប់តួអត្ថបទ និង **`14px`** (`10.5pt` Word) សម្រាប់លេខលិខិត & ថ្ងៃខែហត្ថលេខា។
- **ខែលដោះស្រាយ Edge Cases ស្វ័យប្រវត្តិ**:
  - **Single-Line Auto-Fit (`getSingleLineAutoFitStyle`)**: ជួរដែលត្រូវតែនៅ ១ បន្ទាត់ (ព្រះរាជាណាចក្រ, បាវចនា, កាលបរិច្ឆេទ, លេខរៀង, តួលេខប្រាក់) ដាក់ `nowrap` និងបន្ថយ `fontSize` ស្វ័យប្រវត្តិបើវែងបន្តិច ការពារលោត ២ បន្ទាត់។
  - **Long Text / Multi-Page**: កថាខណ្ឌវែងកាត់ម្ដង ១ បន្ទាត់ទៅទំព័រថ្មីស្វ័យប្រវត្តិ • ប្រឡោះឈ្មោះ/តួនាទីវែងក្នុងតារាង Wrap ធម្មជាតិពង្រីកកម្ពស់ជួរស្វ័យប្រវត្តិ (មិនកាត់ដាច់អក្សរ) + ក្បាល `<thead>` បង្ហាញឡើងវិញលើទំព័រថ្មី។
- **ស្តង់ដារសិទ្ធិកែ & ប៊ូតុងកែគ្រប់ម៉ូឌុលថ្មី**: គ្រប់ម៉ូឌុលថ្មីទាំង ៧ ត្រូវផ្ដល់ `canEdit={isOwner || isAdmin || canEditCurrentMonth}` (មិនជាប់សោខែចាស់សម្រាប់ Admin/Owner) និងត្រូវមានប៊ូតុងកែច្បាស់លើរបារ **ទាំង PC និង Mobile** ព្រមទាំង Double-click លើក្រដាសបានគ្រប់ឯកសារ។

### ២៣. ខែលផ្ទៀងផ្ទាត់រូបភាព Print / Export ពិត ១:១ គែមសុវត្ថិភាព និងទិសដៅក្រដាស (`Print & Export Visual Proof Guard` — `/LEARN`)
- **ហាមអះអាង ១:១ បើមិនទាន់មើលរូប Output ពិតនឹងភ្នែក**: រាល់ពេលបង្កើត ឬកែឯកសារ A4 / ប្លង់ / តារាង ហាមដាច់ខាតអះអាងថា «ក្នុង App ឃើញបែបណា Print / Download ចេញបែបនោះ ១:១» ដោយគ្រាន់តែមើលកូដ ឬ Screen Preview — ត្រូវតែផលិត និងបើកមើលរូបពិតនៃ `PNG`, `PDF`, និង `@media print` គ្រប់សន្លឹក ផ្ទៀងផ្ទាត់គែមទាំង ៤ ជ្រុង, ពណ៌/ក្រឡា, អក្សរលើស និងទិសដៅក្រដាសជាមុនជានិច្ច។
- **ហាមដាក់ Class `.printable-document` ជាន់ជាមួយ `.admin-a4-page-sheet` លើ `div` តែមួយ**: ព្រោះ `@media print` របស់ `.printable-document` បង្ខំ `padding: 0 !important` លុបគែមក្រដាសសល់ **`0mm`** ធ្វើឱ្យម៉ាស៊ីនព្រីនពិតកាត់ដាច់អក្សរលើ ក្រោម ឆ្វេង ស្ដាំ។ រាល់សន្លឹក A4 ពេល `@media print` ត្រូវរក្សាគែមពិតយ៉ាងតិច **`≥ 12mm` (~45px) ទាំង ៤ ជ្រុង** (ផុតដែនមិនព្រីន ~5–6mm របស់ម៉ាស៊ីនព្រីន)។
- **Sync `@page` ទិសដៅផ្ដេក/បញ្ឈរទុកមុន**: ត្រូវ Sync `<style id="dynamic-print-page-style">` ឱ្យត្រូវទិសដៅ (`landscape` / `portrait`) ភ្លាមៗពេលប្ដូរទំព័រ/Sub-tab, ហាមលាយ `@page agy-portrait` ចូលពេល Print ឯកសារផ្ដេកសុទ្ធ (ដាក់ named `@page` តែពេល `is-mixed-stage` ប៉ុណ្ណោះ), និងរង់ចាំ 1 frame + style flush មុនហៅ `window.print()` ដើម្បីឱ្យទាំងប៊ូតុង `Print` និង `Ctrl+P` លោតត្រូវទិសដៅភ្លាមៗ។
- **CSS សុវត្ថិភាពសម្រាប់ `html2canvas` (PNG/PDF) និង `@media print`**: លើសន្លឹក Export ហាមប្រើ `inset box-shadow` ស៊ុមក្រាស់, `outline`, ឬ `radial-gradient` អត់ `backgroundColor` រឹង (ប្រើ real nested `div` + `border` + `linear-gradient` + solid `backgroundColor` ជំនួស)។ ពេល Print សន្លឹកទំហំ px ថេរ (ដូចប្លង់អង្គុយ) ត្រូវដាក់ `@page { size: A4 ...; margin: 0 }` នៅកម្រិត Top-Level + បង្រួមសមាមាត្រស្មើ (`scale`) កណ្ដាលក្រដាស A4 ពិត និងរង់ចាំ 2 frames ក្រោយដកស៊ុម Select មុនចាប់រូប។
- **ផ្ទៀងផ្ទាត់អក្សរលើសលើក្រដាសពិត**: មុនបញ្ចប់ ត្រូវពិនិត្យធាតុក្បាលតារាង និងអក្សរឆ្វេង-ស្ដាំលើរូប Print/PDF ពិត កុំឱ្យមានអក្សរលើស ឬជាន់គ្នា។

### ២៤. ខែលការពារឯកសារមាន Logo/Background Watermark និង Modal Print Portal (`Discrete Watermark A4 & Modal Print Guard` — `/LEARN`)
- **ហាមដាច់ខាតដាក់ Logo/BG Watermark លើក្រដាសវែង `.printable-document`**: ការដាក់ `<img watermark>` នៅក្រៅ `<div z-index:1>` ក្នុងក្រដាសវែង ១ ដុំ ធ្វើឱ្យម៉ាស៊ីន Print (`mobilePrintPaginator.js`) ចាប់ Logo ជាទំព័រទទេ/លុបក្បាលលិខិត និងម៉ាស៊ីន PDF (`pdfExporter.js`) កាត់ Logo ដាច់ពាក់កណ្ដាលឆ្លងទំព័រ។
- **គ្រប់ឯកសារថ្មី/អនាគតដែលមាន Watermark ត្រូវប្រើ «១ ក្រដាស A4 ដាច់ដោយឡែក = ១ Logo Watermark ចំកណ្ដាល»**: ប្រើ `.admin-multi-page-wrapper` + `.admin-a4-page-sheet.has-logo-watermark` (គ្មាន `.printable-document`), គាំទ្រទាំង **បញ្ឈរ** (`794×1123px`, `data-orientation="portrait"`) និង **ផ្ដេក** (`1123×794px`, `data-orientation="landscape"`), បែងជួរតារាងដោយវាស់កម្ពស់ពិត (`.admin-a4-measure-probe`), បង្ហាញ `<thead>` ឡើងវិញលើទំព័រថ្មី, ដាក់ `<img loading="eager">` ចំកណ្ដាលសន្លឹក (`50% / 50%`) និងរក្សាគែមសុវត្ថិភាព `≥ 12mm` ទាំង ៤ ជ្រុង → **App === Download PDF === Print ១:១ ទាំង PC និង Mobile**។
- **ខែលការពារ Modal Print Portal មិនឱ្យចេញក្រដាសសទទេ**: រាល់ Modal ដែលបង្កើត Print Portal ផ្ទាល់ខ្លួនត្រូវចុះឈ្មោះ bubble-phase `beforeprint` listener ដើម្បីដក `body.has-unified-print-stage` / `#agy-unified-print-stage` របស់ `App.jsx` + ប្រើ CSS specificity ខ្ពស់ជាង `(1,1,1)` និង named `@page` រួចសម្អាតវិញក្នុង `afterprint`។

### ២៥. ខែលការពារ `html2canvas` (រូបមុខមិនសំប៉ែត, SVG មិនបាត់), iOS Share, Mobile Probe និង Dual-Path Proof (`/LEARN`)
- **ខែលការពារ `object-fit: cover` ក្នុង `html2canvas` (PNG/PDF)**: `html2canvas` v1.4 មិនស្គាល់ CSS `object-fit: cover` ទេ ធ្វើឱ្យរូបសិស្ស/គ្រូសំប៉ែត។ គ្រប់រូបថត `object-fit: cover` ត្រូវដាក់ក្នុងប្រអប់ Parent `overflow: hidden` ជាប់នឹងរូប + ហៅ `collectImageNaturalDims(el)` មុនថត និងហៅ `fixObjectFitCoverForHtml2Canvas(clonedEl, dimsBySrc)` ក្នុង `onclone` ជានិច្ច (មានភ្ជាប់ស្វ័យប្រវត្តិក្នុង `pdfExporter.js`, `StudentPhotoGalleryModal.jsx` និង `ClassroomSeatingPlanner.jsx`)។
- **ខែលការពារ SVG លម្អមិនឱ្យបាត់ពេល Export (`html2canvas`)**: ហាមប្រើ inline `<svg>` ជាមួយ `position: absolute; left: 50%; transform: translateX(-50%)` លើសន្លឹកដែលថតដោយ `html2canvas` (ដូចជាខ្សែព្យួរ ឬជើងទម្រ) — ត្រូវប្រើ `<img src="data:image/svg+xml;..." loading="eager">` ក្នុង normal static flex flow ជំនួស ដើម្បីឱ្យចេញដូចគ្នា ១០០% ទាំង Screen, Print, PNG និង PDF។
- **ខែលការពារ iPhone/Mobile Download & AirPrint (`saveOrShareMobileBlob`)**: លើទូរសព្ទ/iPhone ហាមហៅ `pdf.save()` ត្រង់ដែលធ្វើឱ្យជាប់ផ្ទាំង Preview ពណ៌ខ្មៅ — ត្រូវបញ្ជូន Blob តាម `saveOrShareMobileBlob(blob, filename, mimeType, isMobile)` ដើម្បីបើក **iOS Share / AirPrint / Save to Files / Photos** ផ្ទាល់ (មាន Fallback Download ស្វ័យប្រវត្តិ)។
- **ខែលការពារ Mobile Probe Scale (`A4SheetScaler`)**: គ្រប់ `.admin-a4-measure-probe` ដែលនៅខាងក្នុង `<A4SheetScaler>` ត្រូវបំបែកសមាមាត្របង្រួម `probeScale = probe.getBoundingClientRect().width / probe.offsetWidth` (`measureUnscaledH`) ជានិច្ច កុំឱ្យចំនួនទំព័រ A4 លើ Mobile ត្រូវបង្ហាប់ខុសពី PC។
- **ខែលផ្ទៀងផ្ទាត់ ២ ផ្លូវជាកាតព្វកិច្ច (Dual-Path Visual Proof)**: ហាមសន្មតថា Chrome Print ស្អាត មានន័យថា `html2canvas` PNG/PDF ស្អាតដូចគ្នាឡើយ — រាល់ការ Audit Print & Download ត្រូវបង្កើត និងបើកមើលរូបភាពពិតនៃ **ទាំង Chrome Print** និង **ទាំង `html2canvas` PNG/PDF** ផ្ទាល់នឹងភ្នែកជានិច្ច!

---

## កិច្ចព្រមព្រៀងពាក្យបញ្ជាកាត់ (Slash Commands Agreement)

* **`/nocode`**: របៀបពិគ្រោះយោបល់សុទ្ធ ហាមប៉ះពាល់កូដ ឬ File Editing Tools ដាច់ខាត។
* **`/plan`**: បង្កើតរូបភាព ឬដ្យាក្រាម Mockup បង្ហាញដំណាក់កាលច្បាស់លាស់មុនកែកូដ។
* **`/plantext`**: គូរដ្យាក្រាម ASCII / Plain-Text Schematic បង្ហាញរចនាសម្ព័ន្ធដោយគ្មានកូដ logic។
* **`/detail`**: បំបែកធាតុផ្សំមុខងារស៊ីជម្រៅ ៤ ចំណុច៖ (១) ឈ្មោះ (២) រូបរាងលើ UI (៣) កាយវិការ Mouse/UX (៤) ផលប៉ះពាល់លើប្រព័ន្ធ។
* **`/search`**: ស្រាវជ្រាវ Best Practices លើ Internet ឬ Codebase (Zero coding, Pure Research)។
* **`/checkcontext` ឬ `/cc`**: ឆែកទំហំ Context និងរាយការណ៍ស្ថានភាព (Green/Yellow/Red) ជូនអ្នកប្រើប្រាស់។
* **`/continue`**: បន្តការងារចាស់ក្នុង New Chat ដោយអាន `pending_handoff.json` ស្វ័យប្រវត្តិ។
* **`/run`**: ដំណើរការ Dev Server របស់ Project ភ្លាមៗ។
* **`/mobile`**: កំណត់គោលដៅកែសម្រាប់ **ទូរសព្ទ (Mobile)** ប៉ុណ្ណោះ។ ហាមប៉ះពាល់ PC (ត្រូវប្រើ Scoped Selector / កូដដាច់ដោយឡែកសម្រាប់ Mobile)។
* **`/pc`**: កំណត់គោលដៅកែសម្រាប់ **កុំព្យូទ័រ (PC)** ប៉ុណ្ណោះ។ ហាមប៉ះពាល់ Mobile។
* **`/mp` ឬ `/pm`**: កែសម្រាប់ **ទាំង Mobile និង PC** ហើយត្រូវធានាថាលទ្ធផលស៊ីសង្វាក់គ្នា។
* **`/SA`**: បង្ហាញ Compare ១:១ រវាង **File ដើម Zin (PDF/Word/Excel)** ទល់នឹង **ក្នុង App**។
* **`/AE`**: បង្ហាញ Compare ១:១ រវាង **ក្នុង App (PC)** ទល់នឹង **ឯកសារ Export ចេញពី PC (Print/PDF/Word/Excel)**។
* **`/cmp` ឬ `/cpm`**: បង្ហាញ Compare ១:១ រវាង **ក្នុង App (PC)** ទល់នឹង **ក្នុង App (Mobile)**។
* **`/ME`**: បង្ហាញ Compare ១:១ រវាង **ក្នុង App (Mobile)** ទល់នឹង **ឯកសារ Export/Print ចេញពី Mobile**។
* **`/finish`**: បញ្ជាក់ថាក្រដាសដែលកំពុងកែ និង Compare នោះ **ត្រូវ ១០០% ហើយ** — ចាក់សោការពារក្រដាសនោះ ទើបអនុញ្ញាតឱ្យបន្តទៅក្រដាសបន្ទាប់ (គោលការណ៍ទី ១៩)។
* **ករណីអ្នកប្រើប្រាស់ភ្លេចសរសេរគន្លឹះ**: នៅពេលអ្នកប្រើប្រាស់វាយ `ok do it` ឬសំណើកែដោយមិនមាន `/mobile`, `/pc`, `/mp`, `/pm` AI ត្រូវសួរថា «តើបងចង់កែសម្រាប់ Mobile, PC ឬទាំងពីរ?» មុនចាប់ផ្តើមកែ — ហើយពេល Check Export/Print ត្រូវសួររំលឹកថាចង់មើល Compare (`/AE` / `/cmp` / `/ME`) ឬទេ។

---

## ស្ថានភាពបច្ចុប្បន្ន និងកិច្ចការត្រូវបន្ត (Active Session Milestone)
* **គោលការណ៍ Rolling Snapshot**: ផ្នែកនេះត្រូវតែប្រើប្រព័ន្ធ **In-Place Overwrite** រក្សាត្រឹមតែ ៣-៤ បន្ទាត់សង្ខេបចុងក្រោយ (ហាម append logs នាំឱ្យឯកសាររីកធំ)។
* **កាលបរិច្ឆេទ**: 2026-12-24
* **គម្រោង**: Ann Klee Project (ប្រព័ន្ធគ្រប់គ្រងច្បាប់សមណសិស្ស និងចំណូលចំណាយ)
* **ស្ថានភាព**: បានជួសជុលបញ្ហា `html2canvas` (រូបមុខមិនសំប៉ែត, ខ្សែព្យួរ SVG មិនបាត់, ស៊ុម 3D តឹងស្អាតគ្មានចន្លោះសល់, និង iOS Share/AirPrint) ទូទាំង App (`pdfExporter`, `StudentPhotoGalleryModal`, `ClassroomSeatingPlanner`), ជួសជុល Mobile Probe Scale លើ A4, និងកត់ត្រា **Rule 25 (`/LEARN`)** រួចរាល់។
* **ការងារបន្ទាប់**: ផ្ទៀងផ្ទាត់ Build + រូបភាព PNG/PDF/Print ពិតៗ រួចរង់ចាំបញ្ជា Commit ឬការងារបន្ទាប់ពីបង។
