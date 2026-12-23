import { prisma } from './prisma';
import { seedStarterLearningContent } from './learning-seed';

interface StarterLessonSpec {
  title: string;
  summary: string;
  category: string;
  extraCategories?: string[];
  challengeSlug: string | null;
  extraChallengeSlugs?: string[];
  challengeName: string | null;
  difficulty: 'Easy' | 'Medium';
  targetTeam: 'RED' | 'BLUE' | null;
  sortOrder: number;
  links: Array<{ label: string; url: string }>;
  content: string;
}

// Materiale teorike fillestare (të pastra, në shqip, të strukturuara sipas kategorive dhe sfidave ekzistuese).
// Vendosen automatikisht nëse tabela `lessons` është bosh ose kur admini shtyp "Ngarko Mësimet Fillestare".
export const STARTER_LESSONS: StarterLessonSpec[] = [
  {
    title: 'Hyrje në Sigurinë Web & DevTools të Shfletuesit',
    summary: 'Bazat e inspektimit të një faqeje web, arkitekturës SPA (client-side routing) dhe rrezikut të "Security through Obscurity" pa zbuluar zgjidhjen e sfidës.',
    category: 'Miscellaneous',
    challengeSlug: null,
    // Lidhje granulare me sfidën #1 pa prishur fallback-un e kategorisë për sfidat e tjera Miscellaneous.
    extraChallengeSlugs: ['juice-01-score-board'],
    challengeName: null,
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 1,
    // Burime të pastra teorike (hequr guida e jashtme me zgjidhje të gatshme — Anti-Spoiler).
    links: [
      { label: 'MDN — Browser DevTools', url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Howto/Tools_and_setup/What_are_browser_developer_tools' },
      { label: 'MDN — Client-side Web APIs & Routing', url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Client-side_APIs/Introduction' },
      { label: 'OWASP — Security through Obscurity', url: 'https://owasp.org/www-community/Security_by_Obscurity' },
    ],
    content: `# Hyrje në Sigurinë Web & DevTools

Përpara se të zgjidhësh një sfidë Web, mendo si një detektiv që vëzhgon çfarë ndodh pas skenës në shfletues. Kjo njësi mbulon **konceptet bazë** pa dhënë zgjidhje të gatshme.

## Si funksionon një aplikacion SPA (Single Page Application)?
- Në një faqe moderne SPA, shfletuesi shkarkon një herë strukturën HTML dhe paketat statike **JavaScript (bundles)** në kompjuterin e përdoruesit.
- Navigimi mes pamjeve bëhet nga vetë klienti (**client-side routing**), prandaj harta e rrugëve (routes) ekziston shpesh brenda kodit që merr shfletuesi.
- **Rregull kyç:** Gjithçka që dërgohet në shfletues është e lexueshme nga përdoruesi. Asnjë sekret ose faqe e ndjeshme nuk duhet të mbrohet thjesht duke mos ia vendosur një buton në menu.

## Pse "Security through Obscurity" është dobësi?
- Fshehja e një adrese (p.sh. mos-shfaqja e një linku në navigim) nuk është autorizim real.
- Nëse **serveri (backend)** nuk kontrollon kush lejohet ta hapë një burim, kushdo që kupton strukturën e aplikacionit mund ta arrijë atë.

## Çfarë duhet të kontrollosh me DevTools?
- **View Page Source (\`Ctrl+U\`)**: sheh HTML-in fillestar që ka dërguar serveri (komente, meta-të dhëna, referenca skedarësh).
- **Elements / Inspector (\`F12\`)**: analizon strukturën e faqes ashtu siç është renderuar në moment.
- **Sources / Debugger**: lexon burimet statike JavaScript të ngarkuara në shfletues dhe përdor kërkimin (\`Ctrl+Shift+F\`).
- **Network Tab**: sheh çdo kërkesë HTTP (\`GET\`, \`POST\`), kodet e përgjigjes (\`200\`, \`403\`, \`404\`, \`500\`), header-at dhe trupin JSON.
- **Application Tab**: kontrollon Cookies, LocalStorage dhe SessionStorage.

## Këshillë e artë (Mendimi Kritik)
Kur një funksionalitet duket i padukshëm nga butonat e faqes, pyet veten: **çfarë i ka dërguar tashmë serveri shfletuesit tim dhe ku mund ta vëzhgoj atë?**`,
  },
  {
    title: 'Application Reconnaissance, UI Navigation Mapping & Dokumentet Ligjore',
    summary: 'Mëso si bëhet hartëzimi sistematik (Application Mapping) i pamjeve publike dhe atyre pas autentikimit në një aplikacion web, përpara testimit aktiv.',
    category: 'Miscellaneous',
    // Mësim i dedikuar për sfidën #4 pa prekur Mësimet #1, #2 dhe #3 apo sortOrder-in e tyre.
    challengeSlug: 'juice-04-privacy-policy',
    challengeName: '4. Privacy Policy',
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 2,
    // Burime të pastra teorike (pa walkthrough të sfidës — Anti-Spoiler).
    links: [
      { label: 'OWASP WSTG — Map Execution Paths Through Application', url: 'https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/01-Information_Gathering/07-Map_Execution_Paths_through_Application' },
      { label: 'MDN — Web Navigation & Accessibility Landmarks', url: 'https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Roles/navigation_role' },
      { label: 'OWASP WSTG — Review Webpage Content for Information Leakage', url: 'https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/01-Information_Gathering/05-Review_Webpage_Content_for_Information_Leakage' },
    ],
    content: `# Application Reconnaissance & UI Navigation Mapping

Përpara çdo testimi aktiv sigurie, inxhinieri bën **hartëzimin e aplikacionit (Application Mapping)**: identifikon çdo pamje, menu, rrjedhë dhe dokument që ofron ndërfaqja.

## Çfarë përfshin Application Mapping?
- **Zonat publike (anonime):** faqet dhe lidhjet që duken pa pasur nevojë për autentikim (p.sh. faqja kryesore, navigimi bazë, footer).
- **Zonat pas autentikimit:** seksionet dhe meny të reja që shfaqen vetëm kur përdoruesi identifikohet me një llogari normale.
- **Dokumentet ligjore & compliance:** lidhje dytësore si njoftimet e privatësisë, kushtet e përdorimit dhe deklaratat e të dhënave, që shpesh japin kontekst mbi funksionet e aplikacionit.

## Ku duhen vëzhguar lidhjet dytësore në një SPA?
- Header / menu kryesore, menu anësore (*drawer*) dhe *footer*.
- Seksionet e profilit ose cilësimeve të llogarisë pas identifikimit.
- Harta e rrugëve (*client-side routes*) në burimet statike të ngarkuara nga shfletuesi.

## Pse fillon gjithmonë me hartëzim?
- Shumë dobësi logjike ose ekspozime të dhënash fshihen në seksione dytësore që vizitori i shpejtë i anashkalon.
- Një testues sistematik krahason gjithmonë **pamjen e vizitorit anonim** me **pamjen e përdoruesit të autentikuar** dhe mban shënime të qarta (Metoda Cornell).`,
  },
  {
    title: 'Cross-Site Scripting (XSS) — Si Funksionon dhe Si Mbrohet',
    summary: 'Kupto dallimin mes DOM-based, Reflected dhe Stored XSS, konceptet Source & Sink, dhe pse sanitizimi sipas kontekstit në klient është thelbësor.',
    category: 'XSS',
    challengeSlug: null,
    // Lidhje granulare me sfidën #2 duke ruajtur fallback-un e kategorisë për juice-03-bonus-payload.
    extraChallengeSlugs: ['juice-02-dom-xss'],
    challengeName: null,
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 3,
    // Burime teorike & konceptuale (pa walkthrough të sfidës — Anti-Spoiler).
    links: [
      { label: 'OWASP — XSS Overview', url: 'https://owasp.org/www-community/attacks/xss/' },
      { label: 'PortSwigger — DOM-based XSS', url: 'https://portswigger.net/web-security/cross-site-scripting/dom-based' },
      { label: 'OWASP — DOM XSS Prevention Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/DOM_based_XSS_Prevention_Cheat_Sheet.html' },
      { label: 'MDN — Cross-site scripting (XSS)', url: 'https://developer.mozilla.org/en-US/docs/Glossary/Cross-site_scripting' },
    ],
    content: `# Cross-Site Scripting (XSS)

XSS ndodh kur një aplikacion web merr të dhëna të pabesuara (input nga përdoruesi ose nga URL-ja) dhe i trajton si kod HTML/JavaScript të ekzekutueshëm në shfletuesin e viktimës, në vend që t'i shfaqë si tekst të thjeshtë.

## Llojet kryesore të XSS
- **DOM-based XSS**: vetë kodi JavaScript në klient lexon të dhëna nga një burim (*Source*) dhe i fut në DOM përmes një destinacioni të pasigurt (*Sink*), pa i pastruar — shpesh pa u procesuar domosdoshmërisht nga serveri.
- **Reflected XSS**: të dhënat e dërguara në një kërkesë HTTP kthehen menjëherë nga serveri në përgjigjen HTML të asaj kërkese.
- **Stored XSS**: të dhënat ruhen në bazën e të dhënave dhe ekzekutohen sa herë një përdorues tjetër hap faqen përkatëse.

## Modeli Source → Sink në DOM XSS
- **Source (Burimi)**: çdo vend ku hyjnë të dhëna të kontrollueshme nga jashtë, si \`location.hash\`, \`location.search\`, \`document.referrer\`, ose vlerat e fushave DOM të ndryshuara nga përdoruesi.
- **Sink (Destinacioni)**: funksione ose veti që interpretojnë tekstin si HTML/JS, si \`innerHTML\`, \`outerHTML\`, \`document.write()\`, \`eval()\`, ose metoda framework-esh si \`bypassSecurityTrustHtml\`.
- **Rregull kyç:** Dobësia lind sa herë një *Source* i pabesuar rrjedh drejtpërdrejt te një *Sink* i rrezikshëm pa kodim ose sanitizim sipas kontekstit.

## Si të arsyetosh me mendim kritik?
- Gjurmo në **DevTools (Elements / Sources / Event Listeners)** ku shfaqet në DOM një tekst i pafajshëm që fut përdoruesi.
- Pyet veten: a futet ai tekst si nyjë teksti e thjeshtë, apo interpretohet si strukturë HTML / atribut?

## Si mbrohet një aplikacion?
- Përdor veti të sigurta teksti (\`textContent\`, \`innerText\`) në vend të \`innerHTML\`.
- Zbato **Context-Aware Output Encoding** (HTML, atribut, JS, URL).
- Përdor biblioteka sanitizimi të provuara (p.sh. **DOMPurify**) kur HTML i pasur është realisht i nevojshëm.
- Aktivizo një **Content Security Policy (CSP)** strikte si shtresë shtesë mbrojtjeje.`,
  },
  {
    title: 'HTML5 DOM Parsing, Filter Bypass & Vektorë Alternativë XSS',
    summary: 'Kupto si parser-i HTML5 trajton elementet e injektuara përmes innerHTML, pse filtrat blacklist dështojnë dhe si mbrohet DOM-i me sanitizim të strukturuar.',
    category: 'XSS',
    // Mësim i dedikuar për sfidën #3 pa prekur Mësimin #2 (2. DOM XSS) apo sortOrder-in e mësimeve të tjera.
    challengeSlug: 'juice-03-bonus-payload',
    challengeName: '3. Bonus Payload',
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 4,
    // Burime të pastra teorike (pa walkthrough të sfidës — Anti-Spoiler).
    links: [
      { label: 'OWASP — XSS Filter Evasion Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/XSS_Filter_Evasion_Cheat_Sheet.html' },
      { label: 'MDN — Element.innerHTML & Security Considerations', url: 'https://developer.mozilla.org/en-US/docs/Web/API/Element/innerHTML#security_considerations' },
      { label: 'MDN — HTML Sanitizer API', url: 'https://developer.mozilla.org/en-US/docs/Web/API/HTML_Sanitizer_API' },
      { label: 'DOMPurify — Documentation (OWASP / Cure53)', url: 'https://github.com/cure53/DOMPurify' },
    ],
    content: `# HTML5 DOM Parsing, Filter Bypass & Vektorë Alternativë XSS

Kur një aplikacion lejon renderimin e HTML-it dinamik, **siguria nuk varet vetëm nga bllokimi i një tag-u të vetëm**. Për të kuptuar mbrojtjen reale, duhet të njohim si punon **HTML5 DOM Parser** në shfletues.

## Pse \`<script>\` nuk ekzekutohet gjithmonë me \`innerHTML\`?
- Sipas standardit **HTML5**, etiketat \`<script>\` të futura dinamikisht përmes \`innerHTML\` **nuk ekzekutohen automatikisht** nga shfletuesi.
- Megjithatë, shfletuesi vazhdon të parsojë dhe renderojë **elemente të tjera HTML** (p.sh. media, imazhe, korniza) dhe **atribute eventesh** (\`onerror\`, \`onload\`), të cilat mund të shkaktojnë sjellje të paautorizuar ose ekzekutim kodi.

## Pse filtrat me lista të zeza (Blacklisting) dështojnë?
- Një filtër i thjeshtë që heq vetëm fjalën \`<script>\` ose disa karaktere të veçanta mund të anashkalohet lehtësisht sepse standardi HTML5 ka qindra tag-e, atribute dhe kombinime të shkronjave/kodimeve.
- Edhe kur një vektor klasik bllokohet, vektorët alternativë (embed-e të jashtme, event handlers, URI skema të pabesuara) mbeten aktivë nëse nuk ka **allowlist** të rreptë.

## Si të vëzhgosh me mendim kritik?
- Hap **DevTools → Elements (Inspector)** dhe shiko saktësisht si e ka ndërtuar parser-i pemën DOM pas një teksti ose tag-u të thjeshtë testimi (p.sh. \`<b>test</b>\`).
- Kontrollo cilat tag-e ose atribute hiqen, cilat mbeten dhe cilat interpretohen si nyje HTML.

## Mbrojtja e vërtetë (Sanitizim i Strukturuar)
- Përdor **Allowlist** në vend të Blacklist.
- Për tekst të thjeshtë përdor gjithmonë \`textContent\`.
- Kur HTML i pasur ose embed-e janë realisht të nevojshme, përdor biblioteka të provuara si **DOMPurify** ose **HTML Sanitizer API**, të kombinuara me **Content Security Policy (CSP)** strikte (\`frame-src\`, \`script-src\`).`,
  },
  {
    title: 'Konfigurim i Pasigurt & Trajtimi i Gabimeve',
    summary: 'Pse Debug Mode, stack traces dhe mungesa e Global Exception Handler në prodhim zbulojnë informacione të brendshme të serverit.',
    category: 'Security Misconfiguration',
    challengeSlug: null,
    // Lidhje granulare me sfidën #5 pa dubluar mësim (KISS).
    extraChallengeSlugs: ['juice-05-error-handling'],
    challengeName: null,
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 5,
    // Burime të pastra teorike (pa walkthrough të sfidës — Anti-Spoiler).
    links: [
      { label: 'OWASP Top 10 — Security Misconfiguration', url: 'https://owasp.org/Top10/A05_2021-Security_Misconfiguration/' },
      { label: 'OWASP — Improper Error Handling', url: 'https://owasp.org/www-community/Improper_Error_Handling' },
      { label: 'OWASP WSTG — Testing for Error Handling', url: 'https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/08-Testing_for_Error_Handling/01-Testing_For_Improper_Error_Handling' },
      { label: 'MDN — HTTP Response Status Codes (4xx/5xx)', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Status' },
    ],
    content: `# Security Misconfiguration & Improper Error Handling

Edhe një aplikacion me logjikë të mirë bëhet i cenueshëm kur serveri shfaq më shumë informacion teknik sesa duhet gjatë gabimeve.

## Çfarë është Improper Error Handling?
- Kur një aplikacion merr të dhëna të papritura, tipe të gabuara ose kërkesa të keqformuara dhe nuk ka një **Global Exception Handler** të konfiguruar për prodhim, ai mund të kthejë një **stack trace** të plotë.
- **Debug Mode / \`NODE_ENV=development\` në prodhim:** zbulon shtigje skedarësh (\`/var/www/...\`, \`C:\\...\`), versione framework-esh, librari të brendshme dhe fragmente query-sh.

## DALLIMI: Përgjigje për klientin vs. Log-et e brendshme
- **Klienti (HTTP Response):** merr vetëm një kod statusi të saktë (\`400\`, \`403\`, \`404\`, \`500\`) dhe një mesazh gjenerik të sigurt (*"Ndodhi një gabim i brendshëm"*).
- **Serveri (Internal Logs):** regjistron detajet teknike, \`traceId\` dhe kontekstin për analizë nga inxhinierët.

## Praktikat e mira
- Kufizo ekspozimin e direktorive publike dhe çaktivizo rrugët/endpoint-et e testimit në prodhim.
- Përdor blloqe \`try/catch\` të pastra dhe një **Global Exception Handler** qendror.
- Vëzhgo me mendim kritik në **DevTools → Network** diferencën mes \`400 Bad Request\` (input i pavlefshëm) dhe \`500 Internal Server Error\` (gabim i pakapur në server).`,
  },
  {
    title: 'Ekspozimi i të Dhënave të Ndjeshme (Sensitive Data Exposure)',
    summary: 'Si zbulohen dhe si mbrohen dokumentet e brendshme, kopjet rezervë dhe burimet statike që nuk duhet të jenë publike.',
    category: 'Sensitive Data Exposure',
    challengeSlug: null,
    // Lidh direkt sfidën #6 me Mësimin #4 (pa dubluar mësim, pasi është e vetmja sfidë starter në këtë kategori).
    extraChallengeSlugs: ['juice-06-confidential-document'],
    challengeName: null,
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 6,
    links: [
      { label: 'OWASP Top 10 — Cryptographic Failures', url: 'https://owasp.org/Top10/A02_2021-Cryptographic_Failures/' },
      { label: 'OWASP WSTG — Review Old Backup and Unreferenced Files for Sensitive Information', url: 'https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/02-Configuration_and_Deployment_Management_Testing/04-Review_Old_Backup_and_Unreferenced_Files_for_Sensitive_Information' },
      { label: 'OWASP Top 10 — Broken Access Control', url: 'https://owasp.org/Top10/A01_2021-Broken_Access_Control/' },
      { label: 'MDN — HTTP Caching', url: 'https://developer.mozilla.org/en-US/docs/Web/HTTP/Caching' },
    ],
    content: `# Ekspozimi i të Dhënave të Ndjeshme

Shumë incidente sigurie nuk fillojnë me sulme të ndërlikuara, por me dokumente të brendshme, skedarë rezervë (backup) ose të dhëna të lëna gabimisht në burime publike të serverit web.

## Pse ndodh ekspozimi?
- **Direktoritë publike & Directory Listing:** Kur web serveri ka aktivizuar listimin e dosjeve (\`autoindex\`), çdo vizitor anonim mund të shohë përmbajtjen e dosjeve statike (\`public/\`, \`static/\`, \`assets/\`, \`docs/\`).
- **Security through Obscurity ≠ Siguri:** Heqja e një linku nga menyja e faqes nuk e mbron skedarin në server nëse mungon kontrolli i autorizimit.
- **Përgjigje API & header-at e cache-it:** API-të që kthejnë fusha të panevojshme ose dokumente private pa header-at e duhur \`Cache-Control\` rrisin ekspozimin e të dhënave.

## Si zbulohet me mendim kritik?
- Analizo në **DevTools → Network** nga cilat rrugë/dosje statike ngarkohen asetet dhe dokumentet ekzistuese të aplikacionit.
- Kontrollo nëse serveri zbaton autentikim/autorizim në backend për çdo skedar të ndjeshëm, jo vetëm në ndërfaqe (UI).

## Si mbrohet?
- **Least Privilege & Webroot Hygiene:** Ruaji skedarët e brendshëm **jashtë** \`webroot\`-it publik dhe çaktivizo *Directory Listing* në prodhim.
- **Authorization Enforcement:** Çdo dokument jo-publik duhet shërbyer pas kontrollit të sesionit dhe rolit në backend.
- **Enkriptim & Hashing:** Përdor **HTTPS** në tranzit, \`Cache-Control: no-store\` për të dhëna private dhe hashing modern (\`bcrypt\` / \`argon2\`) për fjalëkalimet.`,
  },
  {
    title: 'Validimi i Inputeve & Ridrejtimet e Pavaliduara',
    summary: 'Pse validimi vetëm në frontend nuk mjafton dhe si funksionojnë Open Redirect vulnerabilities.',
    category: 'Improper Input Validation',
    extraCategories: [],
    challengeSlug: null,
    // Sfida #9 ka mësim të dedikuar (Faza 9), ndaj hiqet nga `extraChallengeSlugs` i Mësimit #5 për të shmangur gate të dyfishtë.
    extraChallengeSlugs: ['juice-07-zero-stars'],
    challengeName: null,
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 7,
    links: [
      { label: 'OWASP — Input Validation Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html' },
      { label: 'OWASP — Unvalidated Redirects', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html' },
      { label: 'OWASP Top 10 — Insecure Design', url: 'https://owasp.org/Top10/A04_2021-Insecure_Design/' },
      { label: 'MDN — Client-side form validation', url: 'https://developer.mozilla.org/en-US/docs/Learn_web_development/Extensions/Forms/Form_validation' },
    ],
    content: `# Validimi i Inputeve në Server

Një rregull bazë në siguri kibernetike është: **mos i beso kurrë inputit që vjen nga klienti**.

## Pse nuk mjafton validimi në HTML/JS?
- Kufizimet si \`min="1"\`, butonat e çaktivizuar ose kontrolli që dy fjalëkalime të jenë të njëjta mund të anashkalohen lehtësisht përmes **DevTools** ose duke modifikuar kërkesën HTTP (p.sh. me Burp Suite ose \`curl\`).
- Çdo rregull biznesi (vlera minimale, lloji i të dhënave, përputhja e fjalëkalimeve) duhet të ri-verifikohet te backend-i.

## Ridrejtimet e Pavaliduara (Open Redirect)
- Kur një faqe ka parametër si \`/goto?url=...\`, serveri duhet të kontrollojë **domain-in e saktë** me allowlist strikte dhe të heqë rrugët e vjetra që nuk përdoren më.`,
  },
  // Mësim i dedikuar (Faza 8 — 8. Repetitive Registration, KISS: nuk prek Mësimin #5 të Fazës 7).
  {
    title: 'Validimi Semantik, Konsistenca Ndër-Fushë & Schema Enforcement',
    summary: 'Dallimi mes validimit sintaksor të një fushe të vetme dhe validimit semantik ndër-fushë (cross-field) me skema në backend.',
    category: 'Improper Input Validation',
    challengeSlug: 'juice-08-repetitive-registration',
    challengeName: '8. Repetitive Registration',
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 8,
    links: [
      { label: 'OWASP — Input Validation Cheat Sheet (Syntactic & Semantic Validation)', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html#syntactic-and-semantic-validation' },
      { label: 'OWASP ASVS — V5 Validation, Sanitization and Encoding', url: 'https://owasp.org/www-project-application-security-verification-standard/' },
      { label: 'MDN — Constraint validation', url: 'https://developer.mozilla.org/en-US/docs/Web/HTML/Constraint_validation' },
    ],
    content: `# Validimi Semantik & Konsistenca Ndër-Fushë

Edhe kur çdo fushë e veçantë duket e saktë në format (validim **sintaksor**), një kërkesë mund të jetë e pavlefshme në kuptim dhe rregulla biznesi (validim **semantik**).

## Field-Level vs. Cross-Field Validation
- **Field-Level (Sintaksor):** A është \`email\` një email i vlefshëm? A është \`startDate\` një datë?
- **Cross-Field (Semantik):** A përputhet \`email\` me \`confirmEmail\`? A është \`endDate\` pas \`startDate\`?

## Pse nuk mjafton validimi në frontend?
- Kontrollet e konsistencës në UI (JavaScript / HTML Constraint Validation) shërbejnë vetëm për UX.
- Çdo klient mund të dërgojë një kërkesë HTTP POST direkt me trup JSON jokonsistent duke anashkaluar formularin.

## Schema Enforcement në Backend
- Përdor biblioteka skemash (si **Zod**, **Joi** ose **Yup**) me rregulla ndër-fushë (\`.refine()\`, \`Joi.ref()\`).
- Refuzo çdo mospërputhje në backend me \`400 Bad Request\` / \`422 Unprocessable Entity\` para ruajtjes në databazë.`,
  },
  // Mësim i dedikuar (Faza 9 — 9. Outdated Allowlist, shmang gate-in e dyfishtë me Mësimin #5).
  {
    title: 'Unvalidated Redirects, Open Redirect & Mirëmbajtja e Allowlist',
    summary: 'Si funksionojnë ridrejtimet e pavaliduara (CWE-601), pse dështon blacklist/includes() dhe si ndërtohet një allowlist e sigurt.',
    category: 'Unvalidated Redirects',
    challengeSlug: 'juice-09-outdated-allowlist',
    challengeName: '9. Outdated Allowlist',
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 9,
    links: [
      { label: 'OWASP — Unvalidated Redirects and Forwards Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Unvalidated_Redirects_and_Forwards_Cheat_Sheet.html' },
      { label: 'OWASP WSTG — Testing for Client-side URL Redirect', url: 'https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/11-Client-side_Testing/04-Testing_for_Client-side_URL_Redirect' },
      { label: 'CWE-601 — URL Redirection to Untrusted Site', url: 'https://cwe.mitre.org/data/definitions/601.html' },
    ],
    content: `# Unvalidated Redirects & Mirëmbajtja e Allowlist

Një **Open Redirect (CWE-601)** ndodh kur një aplikacion pranon një URL destinacioni nga përdoruesi (p.sh. \`/goto?url=https://example.com\`) dhe e ridrejton shfletuesin atje pa verifikim strikt.

## Ridrejtimi HTTP vs. Client-Side
- **Server-Side:** Serveri kthen kodin \`301\`/\`302\` me header-in \`Location: ...\`.
- **Client-Side:** JavaScript ndryshon \`window.location\` bazuar në parametrin e URL-së.

## Pse dështon Blacklist & Validimi i Dobët?
- **\`includes()\` / \`startsWith()\`:** Mund të anashkalohen me subdomene mashtruese (p.sh. \`https://trusted.test.evil.test\`) ose parametra query.
- **Allowlist e vjetruar:** Destinacionet e harruara të partnerëve ose fushatave të mbyllura mbeten porta të hapura për **Phishing** ose vjedhje të token-ave OAuth.

## Mbrojtja e Sigurt
- Përdor **rrugë relative** të brendshme ose **ID/slug të mapuar në server** (p.sh. \`?dest=docs\` → tabela e serverit).
- Nëse duhen URL të jashtme, valido me parser të plotë \`new URL()\`, kontrollo **exact match** të \`protocol\` (\`https:\`) dhe \`origin\`/\`hostname\`, dhe pastro rregullisht allowlist-in.`,
  },
  // Mësim i dedikuar (Faza 10 — 10. Bully Chatbot, lë Mësimin #1 të paprekur dhe ruan kategorinë `Miscellaneous` në sfidë).
  {
    title: 'Broken Anti-Automation, Logjika Bisedore & Siguria e Chatbot-ëve',
    summary: 'Si funksionojnë asistentët virtualë me rregulla/state-machine, dobësitë e Broken Anti-Automation dhe mbrojtja e veprimeve të ndjeshme.',
    category: 'Miscellaneous',
    challengeSlug: 'juice-10-bully-chatbot',
    challengeName: '10. Bully Chatbot',
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 10,
    links: [
      { label: 'OWASP Automated Threats to Web Applications (OAT)', url: 'https://owasp.org/www-project-automated-threats-to-web-applications/' },
      { label: 'OWASP Top 10 — Insecure Design', url: 'https://owasp.org/Top10/A04_2021-Insecure_Design/' },
      { label: 'OWASP Top 10 for Large Language Model Applications', url: 'https://owasp.org/www-project-top-10-for-large-language-model-applications/' },
    ],
    content: `# Broken Anti-Automation & Siguria e Chatbot-ëve

Asistentët virtualë (si chatbot-ët e mbështetjes teknike) shpesh zbatohen si **makina gjendjesh (state machines)** me rregulla. Pa kontrolle të forta të biznesit dhe anti-automatizimit, ata mund të shtyhen drejt degëzimeve të pambrojtura.

## Çfarë është Broken Anti-Automation?
- Mungesa e **Rate Limiting**, e kuotave për sesion/përdorues ose e kufijve të tranzicionit të gjendjeve lejon përsëritjen e shpejtë ose këmbënguljen e pandërprerë ndaj të njëjtit endpoint.
- Edhe chatbot-ët e thjeshtë me rregulla (pa LLM) mund të shfaqin **Business Logic Flaws** nëse ruajnë gjendje të manipulueshme ose japin vendime të ndjeshme pa verifikim shtesë.

## Parimet e Mbrojtjes
- **Authority Limits:** Asistenti virtual nuk duhet të ketë autoritet të pakufizuar për të lëshuar zbritje, privilegje ose veprime të ndjeshme.
- **Rate Limiting & Anti-Automation:** Kufizo frekuencën e mesazheve për sesion/IP dhe gjurmo sjelljen abuzive.
- **Server-Side State & Audit:** Gjendja e bisedës dhe rregullat e biznesit duhet të validohen në backend, me log-im për auditim.`,
  },
  {
    title: 'Bazat e JWT (JSON Web Token) & Red Team Audit',
    summary: 'Si ndërtohet një JWT (Header.Payload.Signature), pse alg:none është kritik dhe si auditohet.',
    category: 'Web Security',
    challengeSlug: 'jwt-casino-red',
    challengeName: 'JWTCasino — Red Team (Scavenger Hunt)',
    difficulty: 'Medium',
    targetTeam: 'RED',
    sortOrder: 21,
    links: [
      { label: 'RFC 7519 — JSON Web Token (JWT)', url: 'https://datatracker.ietf.org/doc/html/rfc7519' },
      { label: 'OWASP — JWT Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html' },
      { label: 'PortSwigger — JWT attacks', url: 'https://portswigger.net/web-security/jwt' },
      { label: 'CWE-347 — Improper Verification of Cryptographic Signature', url: 'https://cwe.mitre.org/data/definitions/347.html' },
    ],
    content: `# JSON Web Token (JWT) — Perspektiva Red Team

Një JWT përbëhet nga tre pjesë të koduara me **Base64URL** dhe të ndara me pika:
\`Header.Payload.Signature\`

- **Header**: tregon tipin e token-it dhe algjoritmin (p.sh. \`HS256\`, \`RS256\`).
- **Payload**: përmban claims (si \`id\`, \`username\`, \`role\`, \`exp\`). **Base64URL NUK është enkriptim** — kushdo mund ta lexojë.
- **Signature**: vula kriptografike që garanton se token-i nuk është ndryshuar.

## Dobësia klasike: \`jwt.decode()\` vs \`jwt.verify()\` (CWE-347)
- Nëse serveri përdor vetëm \`decode()\` (pa \`verify()\`), ai lexon rolin nga payload-i pa kontrolluar fare nënshkrimin!
- Si rezultat, ndryshimi i fushës \`role\` ose algjoritmit (\`alg: "none"\`) nuk zbulohet nga serveri.

## Horizontal vs. Vertical Privilege Escalation
- **Horizontal Escalation:** Aksesimi i të dhënave të një përdoruesi tjetër me të njëjtin rol (p.sh. duke ndryshuar ID-në në token).
- **Vertical Escalation:** Ngritja e privilegjeve drejt një roli më të lartë (p.sh. nga përdorues i thjeshtë në administrator) kur serveri beson claims të pa-verifikuara.

## Metodologjia e testimit
- Vëzhgo **burimet publike dhe header-at HTTP** për informacione konfigurimi.
- Shih strukturën e token-it të sesionit pasi identifikohesh dhe verifiko nëse serveri zbaton kontroll të plotë kriptografik për endpoint-et e mbrojtura.`,
  },
  {
    title: 'Hetimi SOC & Mbrojtja e JWT (Blue Team)',
    summary: 'Si korrelohen log-et HTTP, token-at e kapur, kodi burimor dhe baza e të dhënave gjatë një incidenti.',
    category: 'Web Security',
    challengeSlug: 'jwt-casino-blue',
    challengeName: 'JWTCasino — Blue Team (SOC Scavenger Hunt)',
    difficulty: 'Medium',
    targetTeam: 'BLUE',
    sortOrder: 22,
    links: [
      { label: 'OWASP — Logging Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html' },
      { label: 'RFC 7519 — JSON Web Token (JWT)', url: 'https://datatracker.ietf.org/doc/html/rfc7519' },
      { label: 'OWASP — JSON Web Token Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/JSON_Web_Token_for_Java_Cheat_Sheet.html' },
      { label: 'NIST SP 800-92 — Guide to Computer Security Log Management', url: 'https://csrc.nist.gov/publications/detail/sp/800-92/final' },
      { label: 'MITRE ATT&CK — Forge Web Credentials: JSON Web Tokens (T1606.001)', url: 'https://attack.mitre.org/techniques/T1606/001/' },
    ],
    content: `# Hetimi SOC & Mbrojtja e JWT (Blue Team)

Kur një incident sigurie ndodh në prodhim, analisti SOC duhet të lidhë **4 burime provash**:

1. **Log-et HTTP**: gjej kërkesat e dyshimta (\`403\` të përsëritura që pasohen nga një \`200 OK\` në endpoint kritik), IP-në burim dhe \`traceId\`.
2. **Token-at e kapur (Captures)**: dekodo Header-in dhe Payload-in Base64URL për të parë algjoritmin (\`alg\`), rolin e pretenduar dhe \`traceId\`.
3. **Auditimi i kodit**: verifiko nëse middleware-i përdor \`jwt.verify()\` me allowlist algjoritmi (p.sh. vetëm \`['HS256']\`).
4. **Auditimi i DB-së**: krahaso \`claimed_role\` në token me rolin real në tabelën \`users\`.

## Timeline, Event Correlation & IOC Extraction (SOC / DFIR)
- **Timeline kronologjik:** Rendit ngjarjet sipas \`timestamp\`-it për të dalluar fazën e **reconnaissance** (\`401\`/\`403\`) nga faza e **exploitation** (\`200 OK\` e papritur).
- **Event Correlation:** Lidh IP burimore, \`User-Agent\`, ID e llogarisë dhe \`traceId\` mes log-eve HTTP, audit logs dhe token-ave të dekoduar për të konfirmuar një *True Positive*.
- **IOC Extraction & MITRE ATT&CK:** Dokumento artefaktet (IP burimore, header/algjoritëm i manipuluar, claims të falsifikuara) nën teknikën **T1606.001 (Forge Web Credentials: JSON Web Tokens)**.

## Rregullat e detyrueshme për mbrojtje të plotë
- **Verify Signature**: gjithmonë \`jwt.verify(token, secret, { algorithms: ['HS256'] })\`.
- **Allowed Algorithm**: mos lejo \`ANY\` ose \`none\`.
- **Check Expiration (\`exp\`)**: refuzo çdo token të skaduar.
- **Check DB Role**: për veprime kritike, ri-konfirmo rolin në bazën e të dhënave.`,
  },
  // Mësim i dedikuar (Faza 13 — 11. Admin Section, Broken Access Control & Forced Browsing).
  {
    title: 'Broken Access Control, Forced Browsing & Ekspozimi i Rrugëve në SPA',
    summary: 'Si funksionon Forced Browsing (CWE-425), rreziku i rrugëve të fshehura në routing-un e klientit dhe zbatimi i RBAC në backend.',
    category: 'Broken Access Control',
    challengeSlug: 'juice-11-admin-section',
    challengeName: '11. Admin Section',
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 11,
    links: [
      { label: 'OWASP Top 10 — Broken Access Control (A01)', url: 'https://owasp.org/Top10/A01_2021-Broken_Access_Control/' },
      { label: 'OWASP WSTG — Testing for Bypassing Authorization Schema / Forced Browsing', url: 'https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/05-Authorization_Testing/02-Testing_for_Bypassing_Authorization_Schema' },
      { label: "CWE-425 — Direct Request ('Forced Browsing')", url: 'https://cwe.mitre.org/data/definitions/425.html' },
    ],
    content: `# Broken Access Control, Forced Browsing & Rrugët në SPA

**Broken Access Control (OWASP A01)** ndodh kur një aplikacion nuk zbaton kufij të besueshëm të autorizimit dhe u lejon përdoruesve të aksesojnë funksione ose të dhëna jashtë privilegjeve të tyre.

## Forced Browsing (CWE-425) & Client-Side Routing
- Në një Single Page Application (SPA), tabela e rrugëve (routes) shpesh shkarkohet në shfletues si pjesë e bundle-it JavaScript.
- **Forced Browsing** do të thotë të kërkosh direkt një URL ose rrugë të fshehur që nuk shfaqet në menunë kryesore të ndërfaqes (UI).

## Fshehja në UI vs. Server-Side RBAC
- Heqja e një linku nga menyja nuk është mekanizëm sigurie (**Security through Obscurity**).
- Çdo endpoint administrativ duhet të mbrohet me **Role-Based Access Control (RBAC)** në backend duke zbatuar parimin **Deny by Default**: pa rol të verifikuar → \`403 Forbidden\` (ose \`401 Unauthorized\` kur mungon sesioni).

## Praktikat e Mira
- Përdor middleware të dedikuar autorizimi në çdo API administrative.
- Mos u mbështet vetëm te guards në frontend; frontend-i kontrollon vetëm përvojën e përdoruesit (UX).
- Log-o tentativat e paautorizuara (\`401\`/\`403\`) për auditim sigurie.`,
  },
  // Mësim i dedikuar (Faza 14 — 12. View Basket, IDOR & BOLA, pa prekur Sfidën #11).
  {
    title: 'IDOR (Insecure Direct Object Reference) & Broken Object Level Authorization (BOLA)',
    summary: 'Si funksionojnë referencat direkte me ID, dallimi mes AuthN dhe ownership check, dhe mbrojtja nga OWASP API1 / CWE-639.',
    category: 'Broken Access Control',
    challengeSlug: 'juice-12-view-basket',
    challengeName: '12. View Basket',
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 12,
    links: [
      { label: 'OWASP — Insecure Direct Object Reference Prevention Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Insecure_Direct_Object_Reference_Prevention_Cheat_Sheet.html' },
      { label: 'OWASP API Security Top 10 — API1: Broken Object Level Authorization (BOLA)', url: 'https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/' },
      { label: 'CWE-639 — Authorization Bypass Through User-Controlled Key', url: 'https://cwe.mitre.org/data/definitions/639.html' },
    ],
    content: `# IDOR & Broken Object Level Authorization (BOLA)

**IDOR / BOLA (OWASP API1 / CWE-639)** ndodh kur një aplikacion pranon një identifikues objekti të kontrolluar nga përdoruesi (p.sh. ID sekuenciale \`1, 2, 3...\`) dhe kthen ose modifikon burimin pa kontrolluar nëse ai i përket vërtet sesionit aktiv.

## Authentication vs. Ownership Check
- **Authentication (AuthN):** *"Kush je ti?"* — verifikon identitetin e përdoruesit të loguar.
- **Object-Level Authorization (AuthZ / Ownership):** *"A ke të drejtë mbi **këtë** objekt?"* — krahason \`resource.userId === req.user.id\`.

## Pse UUID nuk e zëvendëson kontrollin e pronësisë?
- Ndryshimi nga ID sekuenciale (\`104\`) në UUID e bën identifikuesin më të vështirë për t’u gjetur me hamendje, por **nuk** e zgjidh dobësinë nëse UUID-ja rrjedh në log-e, linke apo API.
- Çdo query në databazë duhet të filtrohet gjithmonë sipas përdoruesit të autentikuar (\`WHERE id = ? AND userId = ?\`).`,
  },
  // Mësim i dedikuar (Faza 15 — 13. Login Admin, SQL Injection & Authentication Bypass).
  {
    title: 'SQL Injection (SQLi): Bashkimi i Stringjeve vs. Prepared Statements & Authentication Bypass',
    summary: 'Dallimi mes të dhënave dhe kodit në SQL, logjika booleane në WHERE, komentet SQL dhe mbrojtja me Prepared Statements (CWE-89 / OWASP A03).',
    category: 'Injection',
    challengeSlug: 'juice-13-login-admin',
    challengeName: '13. Login Admin',
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 13,
    links: [
      { label: 'OWASP — SQL Injection Prevention Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html' },
      { label: 'OWASP Top 10 — Injection (A03)', url: 'https://owasp.org/Top10/A03_2021-Injection/' },
      { label: 'CWE-89 — Improper Neutralization of Special Elements used in an SQL Command', url: 'https://cwe.mitre.org/data/definitions/89.html' },
    ],
    content: `# SQL Injection (SQLi) & Authentication Bypass

**SQL Injection (OWASP A03 / CWE-89)** ndodh kur inputi i pabesuar i përdoruesit bashkohet direkt me tekstin e një komande SQL (*string concatenation*), duke e lejuar klientin të ndryshojë strukturën dhe logjikën e pyetësorit.

## Të Dhënat (Data) vs. Kodi (Code)
- Një motor SQL duhet të dijë qartë se çfarë është **komandë** (\`SELECT\`, \`WHERE\`, \`OR\`) dhe çfarë është **vlerë e dhënë** (inputi i përdoruesit).
- Kur bashkohen stringjet direkt, karakteret kufizuese (\`'\`) dhe komentet SQL (\`--\`, \`/* */\`) mund të prishin kufirin mes të dhënave dhe kodit.

## Authentication Bypass & Logjika Booleane
- Nëse klauzola \`WHERE\` manipulohet që kushti të vlerësohet si **\`TRUE\`**, ose pjesa e verifikimit të fjalëkalimit komentohet, motori SQL mund të kthejë rreshtin e parë të tabelës pa verifikim të vërtetë.

## Mbrojtja Rrënjësore
- **Prepared Statements / Parameterized Queries (\`?\` / \`$1\`):** Databaza e kompilon strukturën e query-t përpara se të fusë vlerat e parametrave.
- **ORM të sigurta** (p.sh. Prisma me query të parametrizuara) — shmang \`$queryRawUnsafe\`.
- **Least Privilege** për llogarinë e databazës dhe mesazhe gjenerike gabimi në prodhim.`,
  },
  // Mësim i dedikuar (Faza 16 — 14. Exposed Metrics, Monitoring Endpoints & Telemetry Exposure, Anti-Spoiler).
  {
    title: 'Sensitive Data Exposure: Endpoint-et e Monitorimit, Telemetria (Prometheus/OpenMetrics) & Siguria e Observability',
    summary: 'Pse endpoint-et e monitorimit dhe telemetrisë nuk duhet të lihen publike pa autentikim, çfarë zbulon fingerprinting-u i metrikave dhe si mbrohen (CWE-200).',
    category: 'Sensitive Data Exposure',
    challengeSlug: 'juice-14-exposed-metrics',
    challengeName: '14. Exposed Metrics',
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 14,
    links: [
      { label: 'OWASP Top 10 — Security Misconfiguration (A05)', url: 'https://owasp.org/Top10/A05_2021-Security_Misconfiguration/' },
      { label: 'Prometheus — Security Model & Authentication', url: 'https://prometheus.io/docs/operating/security/' },
      { label: 'CWE-200 — Exposure of Sensitive Information to an Unauthorized Actor', url: 'https://cwe.mitre.org/data/definitions/200.html' },
    ],
    content: `# Endpoint-et e Monitorimit & Siguria e Telemetrisë (CWE-200)

Sistemet moderne (*cloud-native* dhe mikroshërbimet) gjenerojnë metrika të performancës dhe shëndetit për t'i ndihmuar ekipet **DevOps / SRE** të dallojnë mbingarkesat, rëniet e shërbimeve dhe gabimet në kohë reale. Kur këto endpoint-e monitorimi lihen publike pa mbrojtje në prodhim, ato shndërrohen në dobësi **Sensitive Data Exposure (CWE-200)**.

## Çfarë Informacioni Zbulojnë Metrikat e Pambrojtura?
- **Fingerprinting teknologjik:** Versionet e runtime-it (Node.js, JVM, Python), sistemi operativ dhe emrat e bibliotekave.
- **Gjendja e brendshme e serverit:** Konsumi i CPU-së, memoria rezidente (\`RAM\`), numri i *handles* / lidhjeve aktive dhe *garbage collection*.
- **Sipërfaqja e API-së:** Rrugët HTTP të vizituara, shpërndarja e kodeve të statusit (\`2xx\`, \`4xx\`, \`5xx\`) dhe vonesat (*latency*).
- **Statistika biznesi:** Numërues të llogarive, porosive, dështimeve të hyrjes ose ngjarjeve të brendshme që ndihmojnë në fazën e **Reconnaissance**.

## Healthcheck Publik Minimal vs. Telemetri e Detajuar
- Një **healthcheck publik** (p.sh. për load balancer) duhet të kthejë vetëm status minimal (\`{"status":"ok"}\`), pa versione, pa memorie dhe pa detaje të brendshme.
- **Telemetria e detajuar** (format *Prometheus / OpenMetrics* në \`text/plain\`) është ekskluzivisht për sistemet e brendshme të monitorimit.

## Mbrojtja Arkitekturore (Defense in Depth)
- **Ndarja e porteve (Dedicated Admin/Metrics Port):** Mos e publiko portin e metrikave në të njëjtin listener/reverse proxy publik me aplikacionin.
- **Internal Network Segmentation & IP Allowlisting:** Lejo leximin e telemetrisë vetëm nga serverët e autorizuar (p.sh. Prometheus / Grafana brenda VLAN-it të menaxhimit).
- **Autentikimi & TLS:** Apliko Basic Auth, Bearer Token ose mTLS nëse trafiku kalon jashtë loopback-ut lokal.
- **Pastrimi i etiketave (Label Hygiene):** Mos vendos kurrë ID personale, email-e apo sekrete si etiketa (*labels*) në metrika.`,
  },
  // Mësim i dedikuar (Faza 17 — 15. Missing Encoding, URL Encoding RFC 3986 & URI Parsing, Anti-Spoiler).
  {
    title: 'Improper Input Validation: URL Encoding (Percent-Encoding RFC 3986), Karakteret e Rezervuara & URI Parsing',
    summary: 'Anatomia e një URI sipas RFC 3986, pse karakteret e rezervuara thyejnë rrugët pa percent-encoding, dallimi encodeURI() vs encodeURIComponent() dhe rreziku i Double Encoding.',
    category: 'Improper Input Validation',
    challengeSlug: 'juice-15-missing-encoding',
    challengeName: '15. Missing Encoding',
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 15,
    links: [
      { label: 'RFC 3986 — Uniform Resource Identifier (URI): Generic Syntax', url: 'https://datatracker.ietf.org/doc/html/rfc3986' },
      { label: 'MDN — encodeURIComponent() vs encodeURI()', url: 'https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/encodeURIComponent' },
      { label: 'OWASP — Input Validation & Output Encoding', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Input_Validation_Cheat_Sheet.html' },
    ],
    content: `# URL Encoding (Percent-Encoding RFC 3986) & URI Parsing

Sipas standardit **RFC 3986**, një **URI / URL** ka strukturë të përcaktuar qartë:
\`\`\`text
scheme://host/path?query#fragment
\`\`\`

Çdo pjesë ndahet nga **karaktere të rezervuara** (*delimiters*) që kanë kuptim strukturor për parser-in e shfletuesit dhe për serverin web.

## Pse Thyejnë Kërkesat Karakteret e Rezervuara?
- **\`#\` (Fragment Identifier):** I tregon shfletuesit ku nis seksioni lokal brenda dokumentit. Pjesa pas \`#\` **nuk i dërgohet kurrë serverit** në kërkesën HTTP — p.sh., \`/files/raporti#2026.pdf\` dërgohet si \`/files/raporti\`.
- **\`?\` dhe \`&\` (Query Delimiters):** Ndajnë rrugën (*path*) nga parametrat dhe parametrat nga njëri-tjetri.
- **\`%\` (Escape Prefix):** Përdoret për të nisur një kod heksadecimal \`%XX\`; një \`%\` i pakoduar mund të shkaktojë gabime parsimi (*malformed URI*).
- **\`/\` dhe hapësirat:** \`/\` ndan segmentet e rrugës, ndërsa hapësirat duhen koduar si \`%20\`.

## Percent-Encoding (\`%XX\`) & Funksionet Kryesore
- Kodet më të zakonshme: \`#\` → **\`%23\`**, \`?\` → **\`%3F\`**, \`&\` → **\`%26\`**, \`%\` → **\`%25\`**, hapësira → **\`%20\`**.
- **\`encodeURI()\`:** E menduar për një URL të plotë — **nuk** kodon \`#\`, \`?\`, \`&\`, \`/\` sepse i konsideron ndarës legjitimë të strukturës.
- **\`encodeURIComponent()\`:** E menduar për një **segment ose vlerë parametri** — kodon të gjitha karakteret e rezervuara (\`#\`, \`?\`, \`&\`, \`/\`, \`%\`, etj.) që të trajtohen si të dhëna të thjeshta.

## Siguria: Missing Encoding vs. Double Encoding
- **Missing Encoding:** Bashkimi i emrave të papërpunuar të skedarëve/inputeve në \`src\`/\`href\` thyen burimin dhe shkakton \`404 Not Found\` ose interpretim të gabuar të parametrave.
- **Double Encoding:** Kodimi i dyfishtë (\`%23\` → \`%2523\`) mund të çorientojë kontrollet e sigurisë në WAF/proxy kur një shtresë dekodon një herë dhe backend-i dekodon sërish (*parser differential*).
- **Rregulli i artë:** Zbato **Context-Aware Encoding** saktësisht një herë kur ndërton URL-në nga komponentët e saj (\`URL\` / \`URLSearchParams\` / \`encodeURIComponent\`).`,
  },
  // Mësim i dedikuar (Faza 18 — 16. Security Policy, RFC 8615 Well-Known URIs & RFC 9116 CVD, Anti-Spoiler).
  {
    title: 'Coordinated Vulnerability Disclosure (CVD), Well-Known URIs (RFC 8615) & Standardi RFC 9116',
    summary: 'Si publikojnë organizatat politika të qarta për raportimin etik të dobësive përmes standardeve RFC 8615 dhe RFC 9116, fushat e detyrueshme dhe rëndësia e nënshkrimit PGP.',
    category: 'Miscellaneous',
    challengeSlug: 'juice-16-security-policy',
    challengeName: '16. Security Policy',
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 16,
    links: [
      { label: 'RFC 9116 — A File Format to Aid in Security Vulnerability Disclosure', url: 'https://www.rfc-editor.org/rfc/rfc9116' },
      { label: 'RFC 8615 — Well-Known Uniform Resource Identifiers (URIs)', url: 'https://www.rfc-editor.org/rfc/rfc8615' },
      { label: 'CISA — Coordinated Vulnerability Disclosure Process', url: 'https://www.cisa.gov/coordinated-vulnerability-disclosure-process' },
    ],
    content: `# Coordinated Vulnerability Disclosure (CVD), RFC 8615 & RFC 9116

Kur një studiues etik i sigurisë zbulon një dobësi në një sistem publik, pyetja e parë është: **ku dhe si ta raportojë atë në mënyrë të sigurt dhe të koordinuar?** Standardet **RFC 8615** dhe **RFC 9116** zgjidhin pikërisht këtë problem.

## Well-Known URIs (RFC 8615)
- **RFC 8615** rezervon një prefiks të standardizuar në nivel rrënjë të domenit për burime metadata të zbulueshme automatikisht (*machine-readable discovery*).
- Shembuj klasikë të standardizuar përfshijnë rrugë si \`/.well-known/change-password\` ose \`/.well-known/openid-configuration\`.
- Shërbehen zakonisht me \`Content-Type\` të përshtatshëm (p.sh. \`text/plain\` për politika tekstuale ose \`application/json\` për konfigurime).

## Standardi RFC 9116 (Deklarata e Politikës së Sigurisë)
- **RFC 9116** përcakton një format të thjeshtë teksti \`key: value\` të vendosur në direktorinë e rezervuar **RFC 8615** për skedarin e politikës së sigurisë së organizatës.
- **Fushat e detyrueshme:**
  - **\`Contact:\`** Kanali zyrtar i raportimit (zakonisht \`mailto:...\` ose një faqe \`https://...\`).
  - **\`Expires:\`** Data dhe ora e skadencës në format ISO 8601, që konfirmon se kontakti është ende aktiv.
- **Fushat opsionale kryesore:**
  - **\`Encryption:\`** Lidhje drejt çelësit publik **PGP/GPG** për raportim të enkriptuar.
  - **\`Acknowledgments:\`** Faqe ku falënderohen studiuesit (*Hall of Fame*).
  - **\`Preferred-Languages:\`** Gjuhët e preferuara për komunikim (p.sh. \`sq, en\`).
  - **\`Canonical:\`** URL-ja kanonike zyrtare e vetë skedarit për të parandaluar falsifikimin.

## Responsible/Coordinated Disclosure vs. Full Disclosure
- **Coordinated Vulnerability Disclosure (CVD):** Studiuesi njofton privatisht ekipin **PSIRT** dhe i jep një afat të arsyeshëm për korrigjim përpara publikimit.
- **Full Disclosure:** Publikimi i menjëhershëm i detajeve të dobësisë pa i dhënë kohë organizatës ta rregullojë, gjë që rrit rrezikun e abuzimit.
- **Higjiena e skedarit:** Skedari i politikës duhet të nënshkruhet me PGP kur është e mundur, të përditësohet para skadencës \`Expires\` dhe të mos përmbajë kredenciale apo detaje të brendshme të serverëve.`,
  },
  // Mësim i dedikuar (Faza 19 — 17. Mass Dislike, Broken Anti-Automation: Rate Limiting, Idempotenca & TOCTOU, Anti-Spoiler).
  {
    title: 'Broken Anti-Automation: Rate Limiting, Idempotenca e Kërkesave & Race Conditions (TOCTOU)',
    summary: 'Pse kufizimet vetëm në UI nuk mbrojnë API-të, si funksionojnë algoritmet e Rate Limiting, idempotenca e operacioneve dhe mbrojtja nga Race Conditions (TOCTOU) me çelësa unikë e veprime atomike.',
    category: 'Broken Anti-Automation',
    challengeSlug: 'juice-17-mass-dislike',
    challengeName: '17. Mass Dislike',
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 17,
    links: [
      { label: 'OWASP Automated Threats to Web Applications (OAT-005 / OAT-019)', url: 'https://owasp.org/www-project-automated-threats-to-web-applications/' },
      { label: 'OWASP API Security Top 10 — API4: Unrestricted Resource Consumption', url: 'https://owasp.org/API-Security/editions/2023/en/0xa4-unrestricted-resource-consumption/' },
      { label: 'CWE-307 / CWE-362 — Improper Restriction of Excessive Attempts & Concurrent Execution', url: 'https://cwe.mitre.org/data/definitions/362.html' },
    ],
    content: `# Broken Anti-Automation: Rate Limiting, Idempotenca & Race Conditions

Një buton që çaktivizohet pas klikimit në shfletues (\`disabled\`) rrit përvojën e përdoruesit, por **nuk ofron asnjë siguri**. Çdo klient mund t'i dërgojë kërkesa HTTP direkt serverit, ndaj mbrojtja duhet të zbatohet gjithmonë në **backend**.

## Pse UI-ja Nuk Mjafton
- Kontrollet e frontend-it (si fshehja ose çaktivizimi i butonit pas një klikimi) mund të anashkalohen lehtësisht duke ripërsëritur kërkesën HTTP.
- Serveri duhet të presupozojë se çdo klient mund të dërgojë kërkesa të përsëritura, të ndryshuara ose **paralele** në çdo kohë.

## Idempotenca e Operacioneve
- Një veprim është **idempotent** kur përsëritja e tij disa herë prodhon të njëjtin rezultat si ekzekutimi i parë.
- Në sistemet e votimit/reagimit, një përdorues duhet të ketë **vetëm një votë unike** për një objekt (p.sh., \`UNIQUE(user_id, item_id)\` në databazë), dhe një \`Idempotency-Key\` parandalon përpunimin e dyfishtë kur rrjeti vonohet.

## Algoritmet e Rate Limiting (HTTP \`429\`)
- **Token Bucket:** Lejon shpërthime të shkurtra trafiku brenda një kapaciteti maksimal dhe i mbush lejet (*tokens*) me ritëm të rregullt.
- **Sliding Window:** Numëron kërkesat në një dritare kohore rrëshqitëse për të shmangur teprimet në kufirin e minutës/sekondës.
- Kur tejkalohet kufiri, API-ja kthen status kodin **\`429 Too Many Requests\`** (shpesh me header-in \`Retry-After\`).

## Race Conditions & TOCTOU (CWE-362)
- **TOCTOU** (*Time-of-Check to Time-of-Use*) ndodh kur serveri fillimisht lexon gjendjen (*"a ka votuar?"*), pastaj e përditëson atë si hap të veçantë.
- Nëse dy ose më shumë kërkesa mbërrijnë njëkohësisht, të gjitha kalojnë kontrollin përpara se e para të ruhet në DB.
- **Mbrojtja rrënjësore:** Kufij unikë në DB (\`UNIQUE constraint\`), transaksione/përditësime atomike dhe bllokime të shpërndara (*atomic locks* në Redis) të kombinuara me Rate Limiting për përdorues/IP.`,
  },
  // Mësim i dedikuar (Faza 20 — 18. Directory Listing, Broken Access Control / CWE-548 Autoindex, Anti-Spoiler).
  {
    title: 'Broken Access Control: Directory Listing (CWE-548), Konfigurimi Autoindex & Siguria e Burimeve Statike',
    summary: 'Si funksionon indeksimi automatik i direktorive në web serverë (Nginx, Apache, Express), pse ekspozimi i listës së skedarëve rrezikon backup-et dhe si zbatohet mbrojtja me autoindex off dhe autorizim.',
    category: 'Broken Access Control',
    challengeSlug: 'juice-18-directory-listing',
    challengeName: '18. Directory Listing',
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 18,
    links: [
      { label: 'CWE-548 — Exposure of Information Through Directory Listing', url: 'https://cwe.mitre.org/data/definitions/548.html' },
      { label: 'OWASP Top 10 — Security Misconfiguration / Broken Access Control', url: 'https://owasp.org/Top10/' },
      { label: 'OWASP WSTG — Enumerate Infrastructure and Application Admin Interfaces', url: 'https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/02-Configuration_and_Deployment_Management_Testing/04-Review_Old_Backup_and_Unreferenced_Files_for_Sensitive_Information' },
    ],
    content: `# Directory Listing (CWE-548), Autoindex & Siguria e Burimeve Statike

Kur një web server merr një kërkesë si \`GET /direktori/\` dhe **nuk gjen një skedar parazgjedhur** (si \`index.html\`), sjellja e tij varet nga konfigurimi i indeksimit. Nëse *Directory Listing* është i aktivizuar, serveri gjeneron automatikisht një faqe HTML me titull **\`Index of /direktori/\`** që liston të gjithë skedarët brenda asaj dosjeje.

## Pse Directory Listing Është Rrezik (CWE-548)
- I jep çdo vizitori ose skaneri të automatizuar një **hartë të plotë** të skedarëve, madhësive dhe datave të modifikimit.
- Zbulon shpesh skedarë që nuk janë të lidhur në UI: kopje rezervë (\`.bak\`, \`.old\`, \`.zip\`), skedarë konfigurimi të vjetër, raporte ose log-e.
- Lehtëson fazën e **Reconnaissance** dhe mund të çojë direkt në ekspozim të të dhënave të ndjeshme.

## Si Çaktivizohet Indeksimi në Web Serverët Kryesorë
- **Nginx:** Vendosni **\`autoindex off;\`** (parazgjedhja e sigurt) dhe refuzoni direkt aksesin te skedarët e ndjeshëm (\`location ~* \\.(bak|old|env)$ { deny all; }\`).
- **Apache:** Shtoni **\`Options -Indexes\`** në konfigurimin e direktorisë ose në \`.htaccess\`.
- **Express.js:** Shmangni përdorimin e middleware-it **\`serve-index\`** në mjediset e prodhimit (përdorni \`express.static\` me \`index\` të sigurt dhe filtrim aksesi).

## Fshehja e Listës ≠ Autorizimi (Authorization)
- Çaktivizimi i *Directory Listing* ndalon vetëm shfaqjen e listës së skedarëve (zakonisht kthen \`403 Forbidden\`), por **nuk mbron një skedar** nëse dikush e di ose e hamendëson emrin e tij.
- Skedarët privatë/sensitivë **nuk** duhet të ruhen kurrë brenda direktorisë publike statike (*web root*). Ata duhet të shërbehen vetëm përmes një endpoint-i backend që verifikon autentikimin dhe **RBAC / Ownership**.`,
  },
  // Mësim i dedikuar (Faza 21 — 19. Web3 Sandbox, Security through Obscurity / CWE-656, Anti-Spoiler).
  {
    title: 'Security through Obscurity (CWE-656): Veçoritë e Fshehura, Feature Flags & Higjiena e Build-it në Prodhim',
    summary: 'Pse fshehja e një veçorie në UI nuk përbën siguri (Parimi i Kerckhoffs), rreziqet e Source Maps dhe Lazy-Loaded Chunks në SPA, dhe si menaxhohen veçoritë eksperimentale me Feature Flags në server e Tree Shaking.',
    category: 'Security through Obscurity',
    challengeSlug: 'juice-19-web3-sandbox',
    challengeName: '19. Web3 Sandbox',
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 19,
    links: [
      { label: 'CWE-656 — Reliance on Security Through Obscurity', url: 'https://cwe.mitre.org/data/definitions/656.html' },
      { label: 'OWASP Top 10 — Security Misconfiguration (A05)', url: 'https://owasp.org/Top10/A05_2021-Security_Misconfiguration/' },
      { label: 'NIST SP 800-123 — Guide to General Server Security', url: 'https://csrc.nist.gov/publications/detail/sp/800-123/final' },
    ],
    content: `# Security through Obscurity (CWE-656): Veçoritë e Fshehura & Higjiena e Build-it

Heqja e një butoni ose linku nga menyja kryesore e një aplikacioni **nuk** e fsheh dhe **nuk** e mbron funksionalitetin. Çdo aplikacion Single-Page (SPA) i dërgon shfletuesit konfigurimet e rrugëve dhe modulet e tij në JavaScript, të cilat mund të inspektohen nga çdo vizitor.

## Parimi i Kerckhoffs & Open Design (Saltzer & Schroeder)
- Siguria e një sistemi duhet të bazohet te **forca e kontrolleve** (autentikim, autorizim, çelësa kriptografikë), **jo** te sekreti i strukturës ose i rrugëve të aplikacionit.
- Fshehja e një URL-je apo e një paneli \`beta\`/\`sandbox\`/\`debug\` dështon sapo dikush analizon skedarët e klientit.

## Source Maps (\`.map\`) & Lazy-Loaded Chunks në SPA
- **Lazy-Loaded Chunks:** Edhe modulet që nuk ngarkohen në faqen kryesore referencohen shpesh në manifestin ose bundle-in kryesor \`JS\`, duke zbuluar ekzistencën e rrugëve të palidhura në meny.
- **Source Maps (\`.js.map\`):** Lejojnë rindërtimin e kodit burimor origjinal (emrat e funksioneve, komentet, logjikën eksperimentale). Në prodhim, **Source Maps** duhen çaktivizuar ose ruajtur privatisht në platformën e monitorimit të gabimeve.

## Feature Flags & Higjiena e Build-it (Build Hygiene)
- **Client-Side Feature Flag:** Kontrollon vetëm shfaqjen në UI; kodi mbetet i pranishëm dhe i aksesueshëm në shfletues.
- **Server-Side Feature Flag:** Kombinuar me **autorizim në backend**, ndalon përdorimin e paautorizuar edhe nëse rruga zbulohet.
- **Dead Code Elimination / Tree Shaking:** Në build time, kodet \`sandbox\`, \`staging\` dhe \`debug\` duhen **hequr plotësisht** nga paketa e prodhimit (*conditional build stripping*).`,
  },
  // Mësim i dedikuar (Faza 22 — 20. Forged Feedback, Broken Access Control / CWE-284 Identity Spoofing, Anti-Spoiler).
  {
    title: 'Broken Access Control: Falsifikimi i Identitetit (Identity Spoofing), Fushat e Fshehura & Verifikimi i Sesionit në Server',
    summary: 'Pse fushat hidden në HTML dhe identiteti në trupin JSON nuk janë të besueshme, dallimi mes IDOR në lexim dhe Identity Spoofing në shkrim, dhe rregulli Session-Derived Identity (req.user.id).',
    category: 'Broken Access Control',
    challengeSlug: 'juice-20-forged-feedback',
    challengeName: '20. Forged Feedback',
    difficulty: 'Easy',
    targetTeam: null,
    sortOrder: 20,
    links: [
      { label: 'OWASP — Authorization Cheat Sheet (Enforce Least Privilege & Server-Side Identity)', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html' },
      { label: 'OWASP API Security Top 10 — API1 / API5: Broken Object & Function Level Authorization', url: 'https://owasp.org/API-Security/editions/2023/en/0x11-t10/' },
      { label: 'CWE-284 — Improper Access Control', url: 'https://cwe.mitre.org/data/definitions/284.html' },
    ],
    content: `# Broken Access Control: Identity Spoofing & Verifikimi i Sesionit në Server

Një dobësi klasike në aplikacionet web dhe API shfaqet kur serveri i beson identifikuesit të autorit të dërguar nga klienti (p.sh. \`authorId\` ose \`reporterId\` në një kërkesë \`POST\`), në vend që ta nxjerrë atë nga **sesioni i autentikuar**.

## Pse Fushat \`hidden\` dhe JSON Payload-i Nuk Janë të Sigurta
- Elementet \`<input type="hidden">\` janë të padukshme në ndërfaqen grafike, por mbeten plotësisht të lexueshme dhe të ndryshueshme në **DevTools (Elements / Network)** ose proxy.
- Çdo parametër identiteti i dërguar në trupin JSON (\`req.body\`) kontrollohet tërësisht nga klienti (*Client-Supplied Identity*).

## IDOR në Lexim vs. Identity Spoofing në Shkrim
- **IDOR në lexim:** Përdoruesi A lexon të dhënat private të Përdoruesit B duke ndryshuar një identifikues në kërkesë.
- **Identity Spoofing në shkrim:** Përdoruesi A krijon ose modifikon një veprim **në emër të Përdoruesit B** (*impersonation*), duke cenuar integritetin dhe gjurmueshmërinë (*auditability*) e sistemit.
- **Mass Assignment:** Kur backend-i kalon direkt \`db.create(req.body)\` pa allowlist, klienti mund të injektojë edhe fusha të ndjeshme si \`authorId\`, \`role\` apo \`isAdmin\`.

## Rregulli i Artë: Session-Derived Identity
- Serveri **nuk duhet kurrë** të pranojë \`authorId\`/\`creatorId\`/\`reporterId\` nga trupi i kërkesës së klientit.
- Identiteti i kryerësit duhet të nxirret ekskluzivisht nga sesioni ose token-i **JWT i verifikuar** në backend (**\`req.user.id\`**), duke aplikuar një **DTO / allowlist** strikt për fushat e tjera të lejuara.`,
  },
  // Mësim i dedikuar (Faza 23 — 21. Login Jim, Medium, Targeted SQL Injection + OSINT / User Enumeration, Anti-Spoiler).
  {
    title: 'Targeted SQL Injection: Zbulimi i Identiteteve (OSINT) & Përzgjedhja Specifike e Llogarisë',
    summary: 'Dallimi mes Generic Authentication Bypass (rreshti i parë i tabelës) dhe Targeted SQL Injection duke përdorur zbulimin e identiteteve publike (OSINT / User Enumeration), komentet SQL (`--`), Prepared Statements dhe Data Minimization.',
    category: 'Injection',
    challengeSlug: 'juice-21-login-jim',
    challengeName: '21. Login Jim',
    difficulty: 'Medium',
    targetTeam: null,
    sortOrder: 23,
    links: [
      { label: 'OWASP — SQL Injection Prevention Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html' },
      { label: 'OWASP WSTG — Testing for SQL Injection (WSTG-INPV-05)', url: 'https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/07-Input_Validation_Testing/05-Testing_for_SQL_Injection' },
      { label: 'CWE-89 — Improper Neutralization of Special Elements used in an SQL Command', url: 'https://cwe.mitre.org/data/definitions/89.html' },
    ],
    content: `# Targeted SQL Injection: OSINT & Përzgjedhja Specifike e Llogarisë

Në fazat e mëparshme pamë si një pyetësor i pasigurt SQL mund të manipulohet me kusht gjithmonë të vërtetë (*tautologji booleane*). Por çfarë ndodh kur nuk duam llogarinë e parë të tabelës, por një **përdorues specifik joadministrativ**? Kjo teknikë njihet si **Targeted SQL Injection**.

## Generic Auth Bypass vs. Targeted SQL Injection
- Kur një aplikacion ekzekuton \`SELECT * FROM users WHERE ...\`, një kusht gjenerik që vlerësohet \`TRUE\` për çdo rresht bën që databaza të kthejë **rreshtin e parë** të tabelës (zakonisht llogaria e parë e krijuar, shpesh administratori).
- Në **Targeted SQL Injection**, në vend të tautologjisë gjenerike, futet **kushti i saktë i barazisë** (\`email = '...'\`) së bashku me një **koment SQL (\`--\`)** që neutralizon verifikimin pasues të fjalëkalimit dhe detyron databazën të kthejë pikërisht atë rresht të synuar.

## Zbulimi i Identiteteve Publike (User Enumeration & OSINT)
- Për të shënjestruar një llogari specifike, sulmuesi duhet së pari të dijë identifikuesin e vlefshëm (p.sh. \`username\` ose adresën \`email\`).
- Këto informacione shpesh zbulohen pa asnjë sulm aktiv përmes **OSINT dhe Information Disclosure**:
  - **Seksionet publike të aplikacionit:** rishikimet e produkteve, komentet, forumet ose postimet ku shfaqet autori.
  - **Përgjigjet JSON të API-t & Network Tab:** disa endpoint-e publike kthejnë të dhëna shtesë të autorit (\`email\`, \`author\`) që nuk duhen shfaqur publikisht.

## Mbrojtja e Dyfishtë: Prepared Statements + Privacy by Design
1. **Parameterized Queries / Prepared Statements (\`?\` / \`$1\`):** Databaza e trajton inputin e klientit rreptësisht si vlerë të dhënë, duke bllokuar mbylljen e thonjëzave dhe komentet \`--\`.
2. **Privacy by Design / Data Minimization:** Ndërfaqja dhe API-të publike **nuk** duhet të ekspozojnë kurrë emaile të plota të përdoruesve në komente apo rishikime — përdorni emra ekrani (*display name*) ose maskim (\`j***@domain.test\`).`,
  },
  // Mësim i dedikuar (Faza 24 — 22. Login Bender, Medium, Contextual OSINT Correlation + SQL Parser Behavior, Anti-Spoiler).
  {
    title: 'SQL Injection & Contextual OSINT: Korrelimi i Identiteteve, Sjellja e Parser-it SQL & Mbrojtja nga Enumeration',
    summary: 'Si korrelohen të dhëna të pjesshme publike me formatin e email-it të organizatës (WSTG-IDNT-04), si zbulohet sjellja e parser-it SQL nga gabimet dhe kufizuesit (\' vs "), dhe mbrojtja me Prepared Statements, Generic Error Handling e Pseudonymization.',
    category: 'Injection',
    challengeSlug: 'juice-22-login-bender',
    challengeName: '22. Login Bender',
    difficulty: 'Medium',
    targetTeam: null,
    sortOrder: 24,
    links: [
      { label: 'OWASP — SQL Injection Prevention Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/SQL_Injection_Prevention_Cheat_Sheet.html' },
      { label: 'OWASP WSTG — Testing for User Enumeration and Guessable User Account (WSTG-IDNT-04)', url: 'https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/03-Identity_Management_Testing/04-Testing_for_Account_Enumeration_and_Guessable_User_Account' },
      { label: 'CWE-89 — Improper Neutralization of Special Elements used in an SQL Command', url: 'https://cwe.mitre.org/data/definitions/89.html' },
    ],
    content: `# SQL Injection & Contextual OSINT: Korrelimi i Identiteteve & Sjellja e Parser-it SQL

Jo gjithmonë një aplikacion ekspozon adresën e plotë të email-it të një përdoruesi në një vend të vetëm. Shpesh, inxhinieri i sigurisë duhet të lidhë fragmente të shpërndara (**Contextual OSINT Correlation**) dhe të kuptojë si reagon **parser-i SQL** ndaj karakterëve të veçantë dhe gabimeve HTTP.

## Contextual OSINT Correlation & User Enumeration (WSTG-IDNT-04)
- **Fragmentet e kontekstit publik:** Emrat e autorëve në postime/komente publike, faqet e ekipit dhe konvencionet e emërtimit të llogarive të dukshme te përdoruesit e tjerë (p.sh. formati \`emri@domeni-organizates.test\`) krijojnë një hipotezë të besueshme për identitetin e saktë të një përdoruesi tjetër.
- **Përgjigjet HTTP si konfirmim indirekt:** Mesazhet e ndryshme të gabimit (*"Përdoruesi nuk ekziston"* vs. *"Fjalëkalim i gabuar"*) ose vonesat e ndryshme (*timing*) shkaktojnë **User Enumeration**.

## Sjellja e Parser-it SQL & Error-Based Enumeration
- Kur inputi bashkohet direkt me SQL, futja e një kufizuesi të vetmuar (\`'\` ose \`"\`) prish bilancin sintaksor të pyetësorit dhe prodhon gabim nga motori SQL (shpesh HTTP \`500\` me gjurmë si \`SQLITE_ERROR: unrecognized token\`).
- **Kufizuesit e stringjeve (\`'\` vs \`"\`):** Disa motorë SQL përdorin thonjëza teke (\`'\`) për tekstin literal, ndërsa thonjëzat dyshe (\`"\`) mund t'i interpretojnë si identifikues kolonash ose anasjelltas — përdorimi i kufizuesit të gabuar shkakton menjëherë gabim sintaksor.
- **Komentet SQL (\`-- \` vs \`/* */\`):** Në dialekte si SQLite/MySQL, komenti me dy vija kërkon shpesh një **hapësirë** pas (\`-- \`) për t'u ndarë nga token-i tjetër, ndërsa \`/* ... */\` mbyll blloqe inline.

## Mbrojtja Arkitekturore e Trefishtë
1. **Parameterized Queries / Prepared Statements (\`?\` / \`$1\`):** Ndalon çdo interpretim sintaksor të \`'\`, \`"\`, \`--\`, apo \`/* */\`.
2. **Generic Error Handling:** Serveri kthen vetëm mesazhe gjenerike (\`"Kredenciale të pavlefshme"\` me \`401\`), pa detaje të motorit SQL (\`500\` stack trace).
3. **Pseudonymization & Data Minimization:** Ndërfaqet publike duhet të shfaqin vetëm *display name* / pseudonime të pavarura nga struktura e email-it të autentikimit.`,
  },
  // Mësim i dedikuar (Faza 25 — 23. Password Strength, Medium, Broken Authentication / CWE-521 & NIST SP 800-63B, Anti-Spoiler).
  {
    title: 'Broken Authentication: Politikat e Fjalëkalimeve (CWE-521), NIST SP 800-63B & Mbrojtja nga Credential Stuffing',
    summary: 'Pse fjalëkalimet e shkurtra ose të parashikueshme thyhen nga Brute-Force, Dictionary Attacks dhe Credential Stuffing, standardi NIST SP 800-63B, matja e entropisë (zxcvbn), ruajtja me Argon2id/bcrypt dhe mbrojtja në backend.',
    category: 'Broken Authentication',
    challengeSlug: 'juice-23-password-strength',
    challengeName: '23. Password Strength',
    difficulty: 'Medium',
    targetTeam: null,
    sortOrder: 25,
    links: [
      { label: 'OWASP — Authentication Cheat Sheet (Implement Proper Password Strength Controls)', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html' },
      { label: 'NIST SP 800-63B — Digital Identity Guidelines (Memorized Secrets)', url: 'https://pages.nist.gov/800-63-3/sp800-63b.html' },
      { label: 'CWE-521 — Weak Password Requirements', url: 'https://cwe.mitre.org/data/definitions/521.html' },
    ],
    content: `# Broken Authentication: Politikat e Fjalëkalimeve (CWE-521) & Standardi NIST SP 800-63B

Kur një aplikacion nuk zbaton kontrolle të forta për fjalëkalimet (**Weak Password Requirements — CWE-521**) ose lë në prodhim kredenciale parazgjedhje (**Default Credentials — CWE-1392**), sulmuesit mund të marrin nën kontroll llogaritë pa pasur nevojë për dobësi në kodin SQL apo XSS.

## Pse Kredencialet e Dobëta Thyhen Brenda Sekondave
- **Brute-Force Attacks:** Testimi i automatizuar i kombinimeve; fjalëkalimet e shkurtra (p.sh. 4–7 karaktere) kanë një hapësirë shumë të vogël kombinimesh dhe zbulohen shpejt.
- **Dictionary Attacks:** Përdorin fjalë të zakonshme, emra, zëvendësime të parashikueshme (\`a -> @\`, \`o -> 0\`, \`s -> $\`) dhe lista publike të kredencialeve tipike.
- **Credential Stuffing:** Sulmuesit ripërdorin çifte \`email:fjalëkalim\` të rrjedhura nga shkelje të tjera të të dhënave, sepse shumë përdorues vendosin të njëjtin fjalëkalim në disa faqe web.

## Standardi Modern NIST SP 800-63B (*Memorized Secrets*)
- **Gjatësia mbi kompleksitetin artificial:** Rekomandohet gjatësi minimale e fortë (p.sh. \`12+\` karaktere ose *passphrase* me disa fjalë të rastësishme) dhe lejimi i fjalëkalimeve të gjata (\`64+\` karaktere) me çdo karakter Unicode.
- **Kontrolli ndaj listave të komprometuara (*Breached Password Lists*):** Gjatë regjistrimit, rivendosjes apo konfigurimit fillestar, backend-i duhet të refuzojë fjalëkalimet e ekspozuara në rrjedhje të mëparshme dhe fjalët e thjeshta të fjalorit.
- **Pa rotacion periodik arbitrar:** NIST SP 800-63B heq detyrimin e ndërrimit çdo 30–90 ditë pa arsye (sepse shkakton modele të parashikueshme si shtimi i një numri në fund), duke kërkuar ndërrim vetëm kur ka dyshim kompromentimi.

## Entropia (\`zxcvbn\`) & Mbrojtja Arkitekturore në Backend
1. **Vlerësimi i Entropisë (\`zxcvbn\`):** Analizon shabllonet gjuhësore, datat dhe sekuencat e tastierës; një *passphrase* e gjatë e rastësishme ka entropi shumë më të lartë sesa një fjalë e shkurtër me simbole.
2. **Validimi Server-Side:** Politika \`validatePasswordPolicy(password)\` duhet ekzekutuar në **server** (kurrë vetëm si mesazh ngjyrash në shfletues) para ruajtjes.
3. **Argon2id / bcrypt + Rate Limiting + MFA:** Fjalëkalimet ruhen me hash rezistent ndaj GPU-ve (**Argon2id** ose **bcrypt**), ndërsa endpoint-et e login-it mbrohen me **Rate Limiting** dhe **Multi-Factor Authentication (MFA)**.`,
  },
  // Mësim i dedikuar (Faza 26 — 24. Five-Star Feedback, Medium, Broken Function Level Authorization / OWASP API5 / CWE-285, Anti-Spoiler).
  {
    title: 'Broken Function Level Authorization (OWASP API5): Mbrojtja e Operacioneve DELETE/PUT & RBAC Middleware',
    summary: 'Dallimi mes BOLA/IDOR (API1) dhe BFLA (API5), pse fshehja e butonave admin në UI nuk mbron API-në, ndërtimi i RBAC Middleware në backend (requireRole) dhe parimi Deny by Default për metodat shkatërruese.',
    category: 'Broken Access Control',
    challengeSlug: 'juice-24-five-star-feedback',
    challengeName: '24. Five-Star Feedback',
    difficulty: 'Medium',
    targetTeam: null,
    sortOrder: 26,
    links: [
      { label: 'OWASP API Security Top 10 — API5: Broken Function Level Authorization', url: 'https://owasp.org/API-Security/editions/2023/en/0xa5-broken-function-level-authorization/' },
      { label: 'OWASP — Authorization Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html' },
      { label: 'CWE-285 — Improper Authorization', url: 'https://cwe.mitre.org/data/definitions/285.html' },
    ],
    content: `# Broken Function Level Authorization (OWASP API5) & Mbrojtja e Metodave DELETE/PUT

Edhe kur një aplikacion kontrollon se kujt i përket një dokument i lexuar me \`GET\`, ai shpesh dështon në kontrollin e **funksionit ose metodës HTTP** (\`DELETE\`, \`PUT\`, \`PATCH\`). Kjo kategori dobësish njihet si **Broken Function Level Authorization (BFLA — OWASP API5 / CWE-285)**.

## BOLA/IDOR (API1) vs. BFLA (API5)
- **BOLA / IDOR (API1):** Përdoruesi i thjeshtë ekzekuton një metodë të lejuar për rolin e tij (p.sh. \`GET\` mbi një faturë), por ndryshon ID-në për të parë **objektin e dikujt tjetër**.
- **BFLA (API5):** Përdoruesi ose vizitori ekzekuton një **funksion ose metodë të privilegjuar** (si \`DELETE\`, \`PUT\` ose një rrugë administrative) që duhej lejuar vetëm për administratorët ose moderatorët.

## Pse Fshehja e Butonit Delete në UI Nuk Mjafton
- Shpesh frontend-i e fsheh butonin **Delete** kur \`user.role !== 'ADMIN'\`. Por endpoint-et REST zakonisht ndajnë të njëjtën rrugë bazë për lexim publik (\`GET /api/v1/reviews\`) dhe fshirje (\`DELETE /api/v1/reviews/:id\`).
- Çdo klient mund të dërgojë një kërkesë \`DELETE\` ose \`PUT\` direkt nga **DevTools / HTTP Client** duke anashkaluar plotësisht ndërfaqen grafike.

## Mbrojtja me RBAC Middleware & Deny by Default
1. **RBAC Middleware i Ripërdorshëm:** Çdo route shkatërruese ose modifikuese në Express/Node duhet të kalojë detyrimisht nëpër middleware të dedikuar si \`requireAuth\` + \`requireRole('ADMIN')\` (ose kontroll pronësie \`ownerId === req.user.id\`).
2. **Deny by Default:** Autorizimi konfigurohet për **çdo metodë HTTP veç e veç** (\`GET\`, \`POST\`, \`PUT\`, \`DELETE\`); mungesa e rolit të lejuar kthen **\`403 Forbidden\`**, ndërsa mungesa e sesionit kthen **\`401 Unauthorized\`**.
3. **Soft Delete & Audit Trail:** Për veprimet e ndjeshme, preferoni *Soft Delete* (\`deletedAt\`) dhe regjistroni **Audit Log** (\`actorId\`, \`action\`, \`targetId\`, \`timestamp\`).`,
  },
  // Mësim i dedikuar (Faza 27 — 25. Weird Crypto, Medium, Cryptographic Failures / OWASP A02 / CWE-327, Anti-Spoiler).
  {
    title: 'Cryptographic Issues (OWASP A02 / CWE-327): Encoding vs. Hashing vs. Encryption & Algoritmet e Thyera',
    summary: 'Dallimi mes Encoding (Base64/Hex/ROT13), Hashing (MD5/SHA-1 vs. SHA-256/SHA-3/Argon2id) dhe Encryption (DES/3DES/RC4/AES-ECB vs. AES-256-GCM/ChaCha20-Poly1305), si dhe Parimi i Kerckhoffs kundrejt Custom Crypto.',
    category: 'Cryptographic Issues',
    challengeSlug: 'juice-25-weird-crypto',
    challengeName: '25. Weird Crypto',
    difficulty: 'Medium',
    targetTeam: null,
    sortOrder: 27,
    links: [
      { label: 'OWASP Top 10 — Cryptographic Failures (A02)', url: 'https://owasp.org/Top10/A02_2021-Cryptographic_Failures/' },
      { label: 'OWASP — Cryptographic Storage Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Cryptographic_Storage_Cheat_Sheet.html' },
      { label: 'CWE-327 — Use of a Broken or Risky Cryptographic Algorithm', url: 'https://cwe.mitre.org/data/definitions/327.html' },
    ],
    content: `# Cryptographic Issues (OWASP A02 / CWE-327): Encoding vs. Hashing vs. Encryption

Shumë dobësi kriptografike lindin jo sepse mungon matematika, por sepse zhvilluesit ngatërrojnë **kodimin (Encoding)** me **enkriptimin**, ose zgjedhin algoritme të thyera historikisht (**Broken or Risky Cryptographic Algorithm — CWE-327**).

## Encoding vs. Hashing vs. Encryption
- **Encoding (\`Base64\`, \`Hex\`, \`ROT13\`):** Transformim publik dhe plotësisht i kthyeshëm **pa çelës**; shërben vetëm për formatim të të dhënave dhe nuk ofron asnjë fshehtësi.
- **Hashing (Integritet & Fjalëkalime):** Funksion njëdrejtimësh; **MD5** dhe **SHA-1** janë të thyer praktikisht nga sulmet *Collision* (dy inpute të ndryshme me të njëjtin hash), ndaj duhen zëvendësuar me **SHA-256 / SHA-3** për integritet dhe **Argon2id / bcrypt** për fjalëkalime.
- **Encryption (Konfidencialitet me Çelës):** Algoritme të vjetruara si **DES**, **3DES**, **RC4** dhe modaliteti **AES-ECB** (*Electronic Codebook*, ku blloqet identike të tekstit japin blloqe identike të shifruara) nuk mbrojnë të dhënat e ndjeshme.

## Parimi i Kerckhoffs & Rreziku i Custom Crypto
- **Parimi i Kerckhoffs:** Një sistem kriptografik duhet të mbetet i sigurt edhe kur çdo detaj i algoritmit është publik — sekreti qëndron te **çelësi kriptografik**, kurrë te fshehja e një formule të shpikur vetë (*"Never Roll Your Own Crypto"*).
- **Standardet Moderne AEAD:** Përdorni gjithmonë biblioteka të audituara me *Authenticated Encryption with Associated Data* (**AES-256-GCM** ose **ChaCha20-Poly1305**), të cilat mbrojnë njëkohësisht si **konfidencialitetin** ashtu edhe **integritetin** e të dhënave.`,
  },
  // Mësim i dedikuar (Faza 28 — 26. Deprecated Interface, Medium, Security Misconfiguration / OWASP A05 / API9, Anti-Spoiler).
  {
    title: 'Security Misconfiguration (OWASP A05 / API9): Ndërfaqet e Vjetruara, Inventari API & Validimi i Content-Type',
    summary: 'Pse Zombie APIs dhe ndërfaqet e vjetruara (legacy XML/SOAP/YAML, v1, ngarkues të vjetër) mbeten rrezik kritik në prodhim, si funksionojnë header-at Content-Type/Accept dhe HTTP 415, dhe cikli Deprecation → Sunset (RFC 8594) → Decommissioning.',
    category: 'Security Misconfiguration',
    challengeSlug: 'juice-26-deprecated-interface',
    challengeName: '26. Deprecated Interface',
    difficulty: 'Medium',
    targetTeam: null,
    sortOrder: 28,
    links: [
      { label: 'OWASP API Security Top 10 — API9: Improper Inventory Management', url: 'https://owasp.org/API-Security/editions/2023/en/0xa9-improper-inventory-management/' },
      { label: 'OWASP Top 10 — Security Misconfiguration (A05)', url: 'https://owasp.org/Top10/A05_2021-Security_Misconfiguration/' },
      { label: 'CWE-1059 — Insufficient Technical Documentation / Legacy Exposure', url: 'https://cwe.mitre.org/data/definitions/1059.html' },
    ],
    content: `# Security Misconfiguration (OWASP A05 / API9): Ndërfaqet e Vjetruara & Inventari API

Kur një aplikacion evoluon nga një arkitekturë ose format i vjetër drejt një standardi të ri, rrugët dhe parser-ët e vjetër shpesh harrohen aktivë në prodhim. Këto ndërfaqe njihen si **Deprecated Interfaces** ose **"Zombie APIs"** dhe përbëjnë dobësinë **OWASP API9: Improper Inventory Management** (brenda **OWASP Top 10 A05: Security Misconfiguration**).

## Pse janë të rrezikshme ndërfaqet e vjetruara?
- **Mungesë e kontrolleve moderne:** Endpoint-et e vjetra (si versionet \`v1\`, formatet legacy \`XML/SOAP/YAML\` ose ngarkuesit e vjetër të skedarëve) zakonisht nuk përfitojnë nga *Rate Limiting*, validimi i rreptë i skemave ose autentikimi i përditësuar.
- **Zinxhiri i parser-ëve alternativë:** Kur një server lë aktiv një parser të vjetër krahas JSON-it modern, sulmuesit mund të dërgojnë formate të papritura për të anashkaluar kontrollet e vendosura vetëm mbi parser-in kryesor.
- **Inventar i padokumentuar:** Pa një katalog të saktë të çdo rruge dhe ambienti, ekipet nuk dinë cilat ndërfaqe duhen monitoruar apo mbyllur.

## Negocimi i Përmbajtjes (\`Content-Type\`, \`Accept\` & HTTP \`415\`)
- **\`Content-Type\`:** Header HTTP që i tregon serverit formatin e trupit të kërkesës (p.sh. \`application/json\`). Serveri **nuk** duhet të pranojë formate arbitrare.
- **\`Accept\`:** Header me të cilin klienti deklaron formatin që pret në përgjigje.
- **\`415 Unsupported Media Type\`:** Kodi standard HTTP që serveri duhet të kthejë menjëherë kur një klient dërgon një \`Content-Type\` jashtë allowlist-it të miratuar.

## Cikli i Jetës së API-ve
1. **Deprecation (Njoftim):** Shënohet ndërfaqja si e vjetruar në dokumentacion dhe me header-in standard **\`Deprecation\`** + **\`Sunset\` (RFC 8594)** që tregon datën e mbylljes.
2. **Monitoring (Monitorim):** Gjurmohen thirrjet reale për të identifikuar klientët që ende varen nga ndërfaqja e vjetër.
3. **Decommissioning (Çaktivizim i plotë):** Hiqet fizikisht rruga nga router-i dhe çaktivizohet parser-i i vjetër nga serveri — njoftimi i vetë nuk mjafton!`,
  },
  // Mësim i dedikuar (Faza 29 — 27. Reflected XSS, Medium, CWE-79 / WSTG-INPV-01, Anti-Spoiler).
  {
    title: 'Reflected XSS (CWE-79 / WSTG-INPV-01): Pasqyrimi i Parametrave URL, Output Encoding & CSP',
    summary: 'Dallimi mes Reflected, Stored dhe DOM-based XSS, gjurmimi i pikës së reflektimit me Canary Strings, Context-Aware Output Encoding, sanitizimi me DOMPurify dhe mbrojtja e shtresuar me Content Security Policy (CSP).',
    category: 'XSS',
    challengeSlug: 'juice-27-reflected-xss',
    challengeName: '27. Reflected XSS',
    difficulty: 'Medium',
    targetTeam: null,
    sortOrder: 29,
    links: [
      { label: 'OWASP — Cross Site Scripting Prevention Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Cross_Site_Scripting_Prevention_Cheat_Sheet.html' },
      { label: 'OWASP WSTG — Testing for Reflected Cross Site Scripting (WSTG-INPV-01)', url: 'https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/07-Input_Validation_Testing/01-Testing_for_Reflected_Cross_Site_Scripting' },
      { label: 'CWE-79 — Improper Neutralization of Input During Web Page Generation', url: 'https://cwe.mitre.org/data/definitions/79.html' },
    ],
    content: `# Reflected XSS (CWE-79 / WSTG-INPV-01): Pasqyrimi i Parametrave URL, Output Encoding & CSP

**Reflected Cross-Site Scripting (Reflected XSS)** ndodh kur një vlerë e dërguar nga klienti në kërkesën HTTP ose në URL pasqyrohet menjëherë në përgjigjen e serverit ose në pamjen e rezultatit pa **kodim të sigurt të daljes (*Output Encoding*)**. Për t’u shfrytëzuar, zakonisht përhapet përmes një linku të manipuluar që viktima e hap në shfletuesin e saj.

## 3 Llojet e Cross-Site Scripting (XSS)
- **Reflected XSS (CWE-79 / WSTG-INPV-01):** Hyrja udhëton në kërkesën HTTP/URL dhe pasqyrohet **menjëherë** në përgjigje ose pamjen e rezultatit, pa u ruajtur në bazën e të dhënave.
- **Stored XSS:** Hyrja ruhet në bazën e të dhënave (p.sh. komente, profile) dhe ekzekutohet sa herë përdoruesit e tjerë hapin faqen.
- **DOM-based XSS:** Burimi (*Source*) dhe ekzekutimi (*Sink*) ndodhin tërësisht në JavaScript të shfletuesit, pa pasur nevojë që serveri ta reflektojë vlerën në HTML-në fillestare.

## Context-Aware Output Encoding & Sanitizimi
- **Kodimi sipas kontekstit:** Karakteret speciale HTML duhet të shndërrohen në entitete të sigurta tekstuale para se të futen në HTML Body/Atribute: \`<\` → \`&lt;\`, \`>\` → \`&gt;\`, \`"\` → \`&quot;\`, \`'\` → \`&#x27;\`.
- **HTML i kufizuar:** Kur aplikacioni lejon formatim të pasur HTML, duhet përdorur një sanitizues i audituar si **DOMPurify** (kurrë filtra blacklist me regex).
- **Cookie të mbrojtura:** Flamuri **\`HttpOnly\`** parandalon leximin e cookie-ve të sesionit nga JavaScript edhe nëse ndodh një XSS.

## Content Security Policy (Defense in Depth)
Një header HTTP i fortë si **\`Content-Security-Policy: script-src 'self'\`** vepron si shtresë e dytë mbrojtëse duke bllokuar ekzekutimin e skripteve inline të paautorizuara dhe burimeve të jashtme të panjohura.`,
  },
  // Mësim i dedikuar (Faza 30 — 28. CSRF, Medium, Broken Access Control / CWE-352 / WSTG-SESS-05, Anti-Spoiler).
  {
    title: 'Cross-Site Request Forgery (CSRF — CWE-352): Kërkesat Kryq-Origjinë, SameSite Cookies & Anti-CSRF Tokens',
    summary: 'Ambient Authority i cookie-ve, pse Same-Origin Policy (SOP) nuk ndalon dërgimin e kërkesave shkruese, Synchronizer Token Pattern, SameSite=Strict/Lax/None, verifikimi Origin/Referer dhe header-at e personalizuar Authorization: Bearer.',
    category: 'Broken Access Control',
    challengeSlug: 'juice-28-csrf',
    challengeName: '28. CSRF',
    difficulty: 'Medium',
    targetTeam: null,
    sortOrder: 30,
    links: [
      { label: 'OWASP — Cross-Site Request Forgery Prevention Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html' },
      { label: 'OWASP WSTG — Testing for Cross Site Request Forgery (WSTG-SESS-05)', url: 'https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/06-Session_Management_Testing/05-Testing_for_Cross_Site_Request_Forgery' },
      { label: 'CWE-352 — Cross-Site Request Forgery (CSRF)', url: 'https://cwe.mitre.org/data/definitions/352.html' },
    ],
    content: `# Cross-Site Request Forgery (CSRF — CWE-352): Kërkesat Kryq-Origjinë & Mbrojtja

**Cross-Site Request Forgery (CSRF)** shfrytëzon një sjellje bazë të shfletuesve të quajtur ***Ambient Authority***: sa herë një shfletues dërgon një kërkesë drejt një domeni, ai bashkëngjit **automatikisht** cookie-t e sesionit të atij domeni — edhe kur kërkesa niset nga një faqe krejtësisht e jashtme.

## Pse Same-Origin Policy (SOP) nuk mjafton?
- **SOP** ndalon faqen e jashtme të **lexojë** përgjigjen HTTP nga domeni tjetër, por **nuk ndalon** dërgimin e kërkesave shkruese (*simple requests* si formularët HTML auto-submit ose etiketat \`<img>\`).
- Nëse serveri pranon një kërkesë shtet-ndryshuese (*state-changing request*) duke u bazuar vetëm te cookie-ja automatike, sulmuesi mund të kryejë veprime në emër të viktimës pa e lexuar fare përgjigjen.

## 3 Shtyllat e Mbrojtjes kundër CSRF
1. **Synchronizer Token Pattern (Anti-CSRF Token):** Serveri gjeneron një token sekret, unik dhe të paparashikueshëm për sesion/kërkesë, dhe refuzon çdo veprim shtet-ndryshues pa këtë token (p.sh. \`X-CSRF-Token\`).
2. **Atributi \`SameSite\` në Cookies:**
   - **\`SameSite=Strict\`:** Cookie dërgohet **vetëm** brenda së njëjtës origjinë (mbrojtja më e rreptë).
   - **\`SameSite=Lax\`:** Lejon lundrimin e thjeshtë kryq-origjinë \`GET\`, por bllokon kërkesat kryq-origjinë \`POST\`.
   - **\`SameSite=None; Secure\`:** Lejon dërgimin kryq-origjinë (kërkon HTTPS dhe mbrojtje shtesë Anti-CSRF).
3. **Header-at \`Origin\` / \`Referer\` & Autentikimi Eksplicit:** Verifikoni që header-i \`Origin\` (ose \`Referer\`) përputhet me domenin e lejuar; alternativisht, përdorni header-a të personalizuar si **\`Authorization: Bearer\`**, të cilët shfletuesit nuk i dërgojnë automatikisht nga një domen i jashtëm.`,
  },
  // Mësim i dedikuar (Faza 31 — 29. Manipulate Basket, Medium, Broken Access Control / CWE-235 & CWE-436, Anti-Spoiler).
  {
    title: 'HTTP Parameter Pollution (HPP), Çelësat e Dyfishtë JSON (RFC 8259) & Parser Differentials (CWE-436)',
    summary: 'Si funksionon HPP (CWE-235) në query strings dhe çelësat e përsëritur JSON (Last-Write-Wins), si lindin Interpretation Conflicts (CWE-436) mes validimit dhe ORM-së, dhe mbrojtja me Strict Schema Validation + Session-Derived Ownership.',
    category: 'Broken Access Control',
    challengeSlug: 'juice-29-manipulate-basket',
    challengeName: '29. Manipulate Basket',
    difficulty: 'Medium',
    targetTeam: null,
    sortOrder: 31,
    links: [
      { label: 'OWASP WSTG — Testing for HTTP Parameter Pollution (WSTG-INPV-04)', url: 'https://owasp.org/www-project-web-security-testing-guide/latest/4-Web_Application_Security_Testing/07-Input_Validation_Testing/04-Testing_for_HTTP_Parameter_Pollution' },
      { label: 'CWE-235 — Improper Handling of Extra Parameters', url: 'https://cwe.mitre.org/data/definitions/235.html' },
      { label: 'CWE-436 — Interpretation Conflict', url: 'https://cwe.mitre.org/data/definitions/436.html' },
    ],
    content: `# HTTP Parameter Pollution (HPP), Çelësat e Dyfishtë JSON & Parser Differentials (CWE-436)

Kur një kërkesë HTTP kalon nëpër disa shtresa (WAF/Proxy → Middleware validimi → Kontrollues → ORM/Databazë), çdo shtresë mund të përdorë një parser të ndryshëm. Kjo mospërputhje quhet **Interpretation Conflict (CWE-436)** ose **Parser Differential** dhe shpesh shfrytëzohet përmes **HTTP Parameter Pollution (HPP — CWE-235)**.

## Formatet e HPP & Çelësat e Dyfishtë JSON (RFC 8259)
- **URL Query Strings:** Dërgimi i parametrave të përsëritur si \`?id=1&id=2\` — disa framework-e marrin vlerën e parë (\`1\`), të tjerët të fundit (\`2\`), ndërsa disa i bashkojnë në një listë/varg (\`['1', '2']\`).
- **Çelësat e Dyfishtë JSON (\`{"folderId": 10, "folderId": 20}\`):** Standardi **RFC 8259** rekomandon që çelësat të jenë unikë, por shumica e parser-ëve (si \`JSON.parse\` në JavaScript) zbatojnë rregullin ***Last-Write-Wins*** dhe mbajnë vlerën e fundit (\`20\`).
- **Konflikti i Interpretimit (CWE-436):** Nëse një shtresë sigurie/regex/validator lexon vlerën e **parë** të pranueshme (\`10\`), ndërsa parser-i kryesor JSON ose ORM-ja përdor vlerën e **fundit** (\`20\`), autorizimi anashkalohet plotësisht!

## Mbrojtja e Qëndrueshme (Single Source of Truth)
1. **Strict Schema Validation:** Përdorni **Zod / Joi / JSON Schema** me refuzim të çelësave të tepërt (\`.strict()\`) dhe parser-ë JSON që refuzojnë çelësat e dyfishtë.
2. **Normalizim i Vetëm:** Pasi të dhënat të parse-ohen një herë të vetme (*Single Source of Truth*), validimi dhe ruajtja në DB duhet të përdorin **të njëjtin** objekt të pastruar.
3. **Session-Derived Ownership:** Identifikuesi i pronarit apo burimit të lidhur me llogarinë duhet të merret gjithmonë nga **sesioni/token-i i verifikuar në server**, kurrë nga trupi JSON i dërguar nga klienti.`,
  },
  // Mësim i dedikuar (Faza 32 — 30. Admin Registration, Medium, Broken Access Control / Mass Assignment CWE-915 & OWASP API3 BOPLA, Anti-Spoiler).
  {
    title: 'Mass Assignment (CWE-915): Autobinding i Objektit, Eskalimi i Privilegjeve & Allowlist DTOs',
    summary: 'Si funksionon Mass Assignment / Autobinding (CWE-915 / OWASP API3: BOPLA) kur req.body i kalon direkt ORM-së, pse fshehja e fushave në UI dhe Denylist-et dështojnë, dhe mbrojtja me Allowlist DTOs + Zod/Joi.',
    category: 'Broken Access Control',
    challengeSlug: 'juice-30-admin-registration',
    challengeName: '30. Admin Registration',
    difficulty: 'Medium',
    targetTeam: null,
    sortOrder: 32,
    links: [
      { label: 'OWASP — Mass Assignment Cheat Sheet', url: 'https://cheatsheetseries.owasp.org/cheatsheets/Mass_Assignment_Cheat_Sheet.html' },
      { label: 'OWASP API Security Top 10 — API3: Broken Object Property Level Authorization (BOPLA)', url: 'https://owasp.org/API-Security/editions/2023/en/0xa3-broken-object-property-level-authorization/' },
      { label: 'CWE-915 — Improperly Controlled Modification of Dynamically-Determined Object Attributes', url: 'https://cwe.mitre.org/data/definitions/915.html' },
    ],
    content: `# Mass Assignment (CWE-915): Autobinding i Objektit & Allowlist DTOs

**Mass Assignment** (e njohur edhe si *Autobinding* ose *Over-Posting*, pjesë e **OWASP API3:2023 — Broken Object Property Level Authorization / BOPLA**) ndodh kur një aplikacion lidh automatikisht të gjitha vetitë e ardhura nga kërkesa HTTP e klientit (\`req.body\`) direkt me një model të brendshëm të databazës.

## Pse Lind Kjo Dobësi?
- **Autobinding i Pakontrolluar në ORM:** Korniza si Sequelize, Prisma, Mongoose, Spring ose Rails e bëjnë shumë të lehtë shkrimin e \`Model.create(req.body)\`, \`Object.assign(user, req.body)\` ose operatorit spread \`{ ...req.body }\`.
- **Iluzioni i Client-Side Trust:** Fshehja e një fushe të ndjeshme në formularin HTML/UI nuk e ndalon aspak një përdorues ta shtojë atë çelës në trupin JSON përmes DevTools ose një proxy HTTP.
- **Denylist vs. Allowlist:**
  - *Denylist (Blacklist):* Heqja manuale e disa fushave të rrezikshme (p.sh. \`delete req.body.isStaff\`) **dështon** sa herë shtohet një kolonë e re në modelin e databazës.
  - *Allowlist (Explicit DTO Picking):* Zgjedhja eksplicite **vetëm** e fushave të lejuara (\`const { fullName, email, password } = req.body;\`) dhe caktimi i vlerave të privilegjit në server (\`accountLevel: 'STANDARD'\`).

## Mbrojtja Praktike me Skema Strikte
1. **Explicit DTO Mapping:** Mos e kaloni kurrë \`req.body\` direkt në shtresën e databazës; ndërtoni një objekt të ri vetëm me fushat e pritshme.
2. **Schema Validation (Zod / Joi):** Përdorni **\`.strict()\`** (refuzon çelësat e panjohur me \`400 Bad Request\`) ose **\`.strip()\`** (i heq heshtazi para se të arrijnë te logjika e biznesit).
3. **Server-Side Defaults:** Atributet e sigurisë (\`accountLevel\`, \`verified\`, \`credits\`) caktohen **gjithmonë në backend** dhe nuk lejohen të mbishkruhen nga klienti.`,
  },
];

// Seed idempotent: fut mësimet starter që nuk ekzistojnë ende (duke u bazuar te `title` + `challengeSlug`).
export async function seedStarterLessons(createdBy = 'system-starter'): Promise<{
  inserted: number;
  skipped: number;
}> {
  let inserted = 0;
  let skipped = 0;

  for (const spec of STARTER_LESSONS) {
    const existing = await prisma.lesson.findFirst({
      where: {
        title: spec.title,
        challengeSlug: spec.challengeSlug,
      },
      select: { id: true },
    });

    if (existing) {
      skipped += 1;
      continue;
    }

    await prisma.lesson.create({
      data: {
        title: spec.title,
        summary: spec.summary,
        content: spec.content,
        category: spec.category,
        extraCategories: spec.extraCategories ?? [],
        challengeSlug: spec.challengeSlug,
        extraChallengeSlugs: spec.extraChallengeSlugs ?? [],
        challengeName: spec.challengeName,
        difficulty: spec.difficulty,
        targetTeam: spec.targetTeam,
        links: spec.links,
        isPublished: true,
        shareWithSia: true,
        sortOrder: spec.sortOrder,
        createdBy,
      },
    });
    inserted += 1;
  }

  return { inserted, skipped };
}

// Hartë me vlerat e vjetra (të dubluara) të sortOrder për migrimin e njëhershëm drejt renditjes unike 1..22.
const LEGACY_STARTER_SORT_ORDERS: Array<{
  category: string;
  challengeSlug: string | null;
  legacySortOrder: number;
}> = [
  { category: 'Miscellaneous', challengeSlug: 'juice-04-privacy-policy', legacySortOrder: 1 },
  { category: 'XSS', challengeSlug: null, legacySortOrder: 2 },
  { category: 'XSS', challengeSlug: 'juice-03-bonus-payload', legacySortOrder: 2 },
  { category: 'Security Misconfiguration', challengeSlug: null, legacySortOrder: 3 },
  { category: 'Sensitive Data Exposure', challengeSlug: null, legacySortOrder: 4 },
  { category: 'Improper Input Validation', challengeSlug: null, legacySortOrder: 5 },
  { category: 'Improper Input Validation', challengeSlug: 'juice-08-repetitive-registration', legacySortOrder: 5 },
  { category: 'Unvalidated Redirects', challengeSlug: 'juice-09-outdated-allowlist', legacySortOrder: 6 },
  { category: 'Miscellaneous', challengeSlug: 'juice-10-bully-chatbot', legacySortOrder: 7 },
  { category: 'Broken Access Control', challengeSlug: 'juice-11-admin-section', legacySortOrder: 8 },
  { category: 'Broken Access Control', challengeSlug: 'juice-12-view-basket', legacySortOrder: 9 },
  { category: 'Injection', challengeSlug: 'juice-13-login-admin', legacySortOrder: 10 },
  { category: 'Sensitive Data Exposure', challengeSlug: 'juice-14-exposed-metrics', legacySortOrder: 11 },
  { category: 'Improper Input Validation', challengeSlug: 'juice-15-missing-encoding', legacySortOrder: 12 },
  { category: 'Miscellaneous', challengeSlug: 'juice-16-security-policy', legacySortOrder: 13 },
  { category: 'Broken Anti-Automation', challengeSlug: 'juice-17-mass-dislike', legacySortOrder: 14 },
  { category: 'Broken Access Control', challengeSlug: 'juice-18-directory-listing', legacySortOrder: 15 },
  { category: 'Security through Obscurity', challengeSlug: 'juice-19-web3-sandbox', legacySortOrder: 16 },
  { category: 'Broken Access Control', challengeSlug: 'juice-20-forged-feedback', legacySortOrder: 17 },
  { category: 'Web Security', challengeSlug: 'jwt-casino-red', legacySortOrder: 6 },
  { category: 'Web Security', challengeSlug: 'jwt-casino-blue', legacySortOrder: 7 },
];

// Krijon në mënyrë idempotente një mësim starter të dedikuar sipas challengeSlug në DB ekzistuese.
async function ensureDedicatedStarterLessonSeeded(
  challengeSlug: string,
  phaseLabel: string
): Promise<void> {
  const exists = await prisma.lesson.findFirst({
    where: { challengeSlug },
    select: { id: true },
  });
  if (exists) return;

  const spec = STARTER_LESSONS.find((l) => l.challengeSlug === challengeSlug);
  if (!spec) return;

  await prisma.lesson.create({
    data: {
      title: spec.title,
      summary: spec.summary,
      content: spec.content,
      category: spec.category,
      extraCategories: spec.extraCategories ?? [],
      challengeSlug: spec.challengeSlug,
      extraChallengeSlugs: spec.extraChallengeSlugs ?? [],
      challengeName: spec.challengeName,
      difficulty: spec.difficulty,
      targetTeam: spec.targetTeam,
      links: spec.links,
      isPublished: true,
      shareWithSia: true,
      sortOrder: spec.sortOrder,
      createdBy: 'system-starter',
    },
  });
  console.log(`[LessonsSeed] Inserted dedicated ${phaseLabel} lesson for ${challengeSlug}.`);
}

// Backfill idempotent për bazat ekzistuese (nuk fshin kurrë të dhëna ekzistuese):
// 1) Sinkronizon lidhjet Anti-Spoiler të mësimeve starter dhe pastron çiftimet e gabuara.
// 2) Plotëson `category` / `challengeSlug` për artikujt ekzistues Wiki, Ushtrime dhe Test.
// 3) Migron `sortOrder`-et e vjetra të dubluara në renditjen unike 1..22.
export async function ensureLessonsAlphaBackfill(): Promise<void> {
  // 1) Përditëso Mësimin #1 (kërkim eksplicit pa indeks array-i: juice-01-score-board + pastrimi i linkut spoiler)
  const starter1 = STARTER_LESSONS.find(
    (l) => l.category === 'Miscellaneous' && l.challengeSlug === null
  );
  if (starter1) {
    const lesson1 = await prisma.lesson.findFirst({
      where: { title: starter1.title },
      select: { id: true, content: true, extraChallengeSlugs: true, links: true },
    });
    if (lesson1) {
      const nextSlugs = Array.from(
        new Set([...(lesson1.extraChallengeSlugs || []), 'juice-01-score-board'])
      );
      const hasLegacySpoilerLink =
        JSON.stringify(lesson1.links || []).includes('pwning.owasp-juice.shop');
      const hasLegacyMainJs = (lesson1.content || '').includes('`main.js`');
      if (
        nextSlugs.length !== (lesson1.extraChallengeSlugs || []).length ||
        hasLegacySpoilerLink ||
        hasLegacyMainJs
      ) {
        await prisma.lesson.update({
          where: { id: lesson1.id },
          data: {
            extraChallengeSlugs: nextSlugs,
            ...(hasLegacySpoilerLink ? { links: starter1.links } : {}),
            ...(hasLegacyMainJs
              ? { summary: starter1.summary, content: starter1.content }
              : {}),
          },
        });
      }
    }
  }

  // 1b) Përditëso Mësimin e XSS (kërkim eksplicit me category === 'XSS' && challengeSlug === null; pa indeks fiks array-i)
  const starterXss = STARTER_LESSONS.find(
    (l) => l.category === 'XSS' && l.challengeSlug === null
  );
  if (starterXss) {
    const lessonXss = await prisma.lesson.findFirst({
      where: { title: starterXss.title },
      select: { id: true, content: true, extraChallengeSlugs: true, links: true },
    });
    if (lessonXss) {
      const nextSlugsXss = Array.from(
        new Set([...(lessonXss.extraChallengeSlugs || []), 'juice-02-dom-xss'])
      );
      const hasLegacyXssSpoiler =
        (lessonXss.content || '').includes('fusha e kërkimit') ||
        (lessonXss.content || '').includes('`<iframe>`') ||
        !(lessonXss.content || '').includes('Source → Sink');
      const missingPreventionLink =
        !JSON.stringify(lessonXss.links || []).includes('DOM_based_XSS_Prevention_Cheat_Sheet');
      if (
        nextSlugsXss.length !== (lessonXss.extraChallengeSlugs || []).length ||
        hasLegacyXssSpoiler ||
        missingPreventionLink
      ) {
        await prisma.lesson.update({
          where: { id: lessonXss.id },
          data: {
            extraChallengeSlugs: nextSlugsXss,
            ...(missingPreventionLink ? { links: starterXss.links } : {}),
            ...(hasLegacyXssSpoiler
              ? { summary: starterXss.summary, content: starterXss.content }
              : {}),
          },
        });
      }
    }
  }

  // 1b-clean) Pastrim idempotent: heq `juice-02-dom-xss` nga `4. Privacy Policy` nëse u shtua më parë nga zhvendosja e indeksit.
  const privacyLesson = await prisma.lesson.findFirst({
    where: { challengeSlug: 'juice-04-privacy-policy' },
    select: { id: true, extraChallengeSlugs: true },
  });
  if (privacyLesson && (privacyLesson.extraChallengeSlugs || []).includes('juice-02-dom-xss')) {
    await prisma.lesson.update({
      where: { id: privacyLesson.id },
      data: {
        extraChallengeSlugs: (privacyLesson.extraChallengeSlugs || []).filter(
          (s) => s !== 'juice-02-dom-xss'
        ),
      },
    });
  }

  // 1c) Përditëso Mësimin #3 (lidhja me juice-05-error-handling + pastrimi i apostrofit/`/ftp` + linqet OWASP/MDN)
  const starter3 = STARTER_LESSONS.find((l) => l.category === 'Security Misconfiguration' && !l.challengeSlug);
  if (starter3) {
    const lesson3 = await prisma.lesson.findFirst({
      where: { title: starter3.title },
      select: { id: true, content: true, extraChallengeSlugs: true, links: true },
    });
    if (lesson3) {
      const nextSlugs3 = Array.from(
        new Set([...(lesson3.extraChallengeSlugs || []), 'juice-05-error-handling'])
      );
      const hasLegacySpoiler3 =
        (lesson3.content || '').includes('apostrof') ||
        (lesson3.content || '').includes('`/ftp`') ||
        !(lesson3.content || '').includes('Global Exception Handler');
      const missingErrorLink =
        !JSON.stringify(lesson3.links || []).includes('Improper_Error_Handling');
      if (
        nextSlugs3.length !== (lesson3.extraChallengeSlugs || []).length ||
        hasLegacySpoiler3 ||
        missingErrorLink
      ) {
        await prisma.lesson.update({
          where: { id: lesson3.id },
          data: {
            extraChallengeSlugs: nextSlugs3,
            ...(missingErrorLink ? { links: starter3.links } : {}),
            ...(hasLegacySpoiler3
              ? { summary: starter3.summary, content: starter3.content }
              : {}),
          },
        });
      }
    }
  }

  // 1d) Përditëso Mësimin #4 (lidhja me juice-06-confidential-document + pastrimi i `/ftp` + linqet OWASP/MDN)
  const starter4 = STARTER_LESSONS.find((l) => l.category === 'Sensitive Data Exposure' && !l.challengeSlug);
  if (starter4) {
    const lesson4 = await prisma.lesson.findFirst({
      where: { title: starter4.title },
      select: { id: true, content: true, extraChallengeSlugs: true, links: true },
    });
    if (lesson4) {
      const nextSlugs4 = Array.from(
        new Set([...(lesson4.extraChallengeSlugs || []), 'juice-06-confidential-document'])
      );
      const hasLegacySpoiler4 =
        (lesson4.content || '').includes('`/ftp`') ||
        !(lesson4.content || '').includes('Webroot Hygiene');
      const missingSdeLink =
        !JSON.stringify(lesson4.links || []).includes('Review_Old_Backup_and_Unreferenced_Files');
      if (
        nextSlugs4.length !== (lesson4.extraChallengeSlugs || []).length ||
        hasLegacySpoiler4 ||
        missingSdeLink
      ) {
        await prisma.lesson.update({
          where: { id: lesson4.id },
          data: {
            extraChallengeSlugs: nextSlugs4,
            ...(missingSdeLink ? { links: starter4.links } : {}),
            ...(hasLegacySpoiler4
              ? { summary: starter4.summary, content: starter4.content }
              : {}),
          },
        });
      }
    }
  }

  // 2) Përditëso Mësimin #5: shto #7, hiq #9 (tashmë ka mësim të dedikuar në Fazën 9), pastro `/redirect?to=...` dhe shto linqet OWASP/MDN.
  const starter5 = STARTER_LESSONS.find(
    (l) => l.title === 'Validimi i Inputeve & Ridrejtimet e Pavaliduara'
  );
  const lesson5 = await prisma.lesson.findFirst({
    where: { title: 'Validimi i Inputeve & Ridrejtimet e Pavaliduara' },
    select: { id: true, content: true, extraCategories: true, extraChallengeSlugs: true, links: true },
  });
  if (lesson5) {
    const nextCats = Array.from(
      new Set((lesson5.extraCategories || []).filter((c) => c !== 'Unvalidated Redirects'))
    );
    const nextSlugs = Array.from(
      new Set([
        ...(lesson5.extraChallengeSlugs || []).filter((s) => s !== 'juice-09-outdated-allowlist'),
        'juice-07-zero-stars',
      ])
    );
    const hadRedirectSpoiler = (lesson5.content || '').includes('/redirect?to=');
    const missingIvLink =
      !!starter5 && !JSON.stringify(lesson5.links || []).includes('Insecure_Design');
    const catsChanged =
      nextCats.length !== (lesson5.extraCategories || []).length;
    const slugsChanged =
      nextSlugs.length !== (lesson5.extraChallengeSlugs || []).length ||
      (lesson5.extraChallengeSlugs || []).includes('juice-09-outdated-allowlist');
    if (catsChanged || slugsChanged || missingIvLink || hadRedirectSpoiler) {
      await prisma.lesson.update({
        where: { id: lesson5.id },
        data: {
          extraCategories: nextCats,
          extraChallengeSlugs: nextSlugs,
          ...(missingIvLink && starter5 ? { links: starter5.links } : {}),
          ...(hadRedirectSpoiler && starter5 ? { content: starter5.content } : {}),
        },
      });
    }
  }

  // 2b) Përditëso mësimin e dedikuar `jwt-casino-blue` (Faza 11: linqet RFC/OWASP/NIST/MITRE + seksioni Timeline/IOC).
  const starterJwtBlue = STARTER_LESSONS.find((l) => l.challengeSlug === 'jwt-casino-blue');
  if (starterJwtBlue) {
    const jwtBlueLesson = await prisma.lesson.findFirst({
      where: { challengeSlug: 'jwt-casino-blue' },
      select: { id: true, content: true, links: true },
    });
    if (jwtBlueLesson) {
      const missingJwtBlueLink =
        !JSON.stringify(jwtBlueLesson.links || []).includes('T1606');
      const missingTimelineSection =
        !(jwtBlueLesson.content || '').includes('Event Correlation');
      if (missingJwtBlueLink || missingTimelineSection) {
        await prisma.lesson.update({
          where: { id: jwtBlueLesson.id },
          data: {
            ...(missingJwtBlueLink ? { links: starterJwtBlue.links } : {}),
            ...(missingTimelineSection ? { content: starterJwtBlue.content } : {}),
          },
        });
      }
    }
  }

  // 2c) Përditëso mësimin e dedikuar `jwt-casino-red` (Faza 12: pastro `/robots.txt`, shto Privilege Escalation + PortSwigger/CWE-347).
  const starterJwtRed = STARTER_LESSONS.find((l) => l.challengeSlug === 'jwt-casino-red');
  if (starterJwtRed) {
    const jwtRedLesson = await prisma.lesson.findFirst({
      where: { challengeSlug: 'jwt-casino-red' },
      select: { id: true, content: true, links: true },
    });
    if (jwtRedLesson) {
      const missingJwtRedLink =
        !JSON.stringify(jwtRedLesson.links || []).includes('CWE-347') &&
        !JSON.stringify(jwtRedLesson.links || []).includes('definitions/347');
      const hasLegacyRobotsRed =
        (jwtRedLesson.content || '').includes('/robots.txt') ||
        !(jwtRedLesson.content || '').includes('Horizontal vs. Vertical');
      if (missingJwtRedLink || hasLegacyRobotsRed) {
        await prisma.lesson.update({
          where: { id: jwtRedLesson.id },
          data: {
            ...(missingJwtRedLink ? { links: starterJwtRed.links } : {}),
            ...(hasLegacyRobotsRed ? { content: starterJwtRed.content } : {}),
          },
        });
      }
    }
  }

  // 3) Plotëso `category` / `challengeSlug` nga mësimi prind aty ku janë ende NULL
  const lessons = await prisma.lesson.findMany({
    select: { id: true, category: true, challengeSlug: true },
  });
  for (const l of lessons) {
    await Promise.all([
      prisma.lessonWikiEntry.updateMany({
        where: { lessonId: l.id, category: null },
        data: { category: l.category, ...(l.challengeSlug ? { challengeSlug: l.challengeSlug } : {}) },
      }),
      prisma.lessonExercise.updateMany({
        where: { lessonId: l.id, category: null },
        data: { category: l.category, ...(l.challengeSlug ? { challengeSlug: l.challengeSlug } : {}) },
      }),
      prisma.lessonQuizQuestion.updateMany({
        where: { lessonId: l.id, category: null },
        data: { category: l.category, ...(l.challengeSlug ? { challengeSlug: l.challengeSlug } : {}) },
      }),
    ]);
  }

  // 4) Sinkronizo `sortOrder` unik (1..22) vetëm për mësimet starter që ruajnë ende numërimin e vjetër të dubluar.
  for (const legacy of LEGACY_STARTER_SORT_ORDERS) {
    const spec = STARTER_LESSONS.find(
      (s) => s.category === legacy.category && s.challengeSlug === legacy.challengeSlug
    );
    if (!spec || spec.sortOrder === legacy.legacySortOrder) continue;
    await prisma.lesson.updateMany({
      where: {
        createdBy: 'system-starter',
        sortOrder: legacy.legacySortOrder,
        ...(spec.challengeSlug
          ? { challengeSlug: spec.challengeSlug }
          : { title: spec.title, challengeSlug: null }),
      },
      data: { sortOrder: spec.sortOrder },
    });
  }
}

// Thirret në startup për të siguruar që mësimet dhe modulet starter (Wiki/Tutoriale/Ushtrime/Test) ekzistojnë.
export async function ensureStarterLessonsSeeded(): Promise<void> {
  const count = await prisma.lesson.count();
  if (count === 0) {
    const result = await seedStarterLessons('system-starter');
    console.log(`[LessonsSeed] Inserted ${result.inserted} starter lesson(s).`);
  } else {
    // Siguron krijimin idempotent të mësimeve të dedikuara JWTCasino (Fazat 11–12) edhe kur DB nuk është bosh.
    await ensureDedicatedStarterLessonSeeded('jwt-casino-red', 'Phase 12');
    await ensureDedicatedStarterLessonSeeded('jwt-casino-blue', 'Phase 11');
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 23 (`juice-21-login-jim`) në DB ekzistuese.
    await ensureDedicatedStarterLessonSeeded('juice-21-login-jim', 'Phase 23');
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 24 (`juice-22-login-bender`) në DB ekzistuese.
    await ensureDedicatedStarterLessonSeeded('juice-22-login-bender', 'Phase 24');
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 25 (`juice-23-password-strength`) në DB ekzistuese.
    await ensureDedicatedStarterLessonSeeded('juice-23-password-strength', 'Phase 25');
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 26 (`juice-24-five-star-feedback`) në DB ekzistuese.
    await ensureDedicatedStarterLessonSeeded('juice-24-five-star-feedback', 'Phase 26');
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 27 (`juice-25-weird-crypto`) në DB ekzistuese.
    await ensureDedicatedStarterLessonSeeded('juice-25-weird-crypto', 'Phase 27');
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 28 (`juice-26-deprecated-interface`) në DB ekzistuese.
    await ensureDedicatedStarterLessonSeeded('juice-26-deprecated-interface', 'Phase 28');
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 29 (`juice-27-reflected-xss`) në DB ekzistuese.
    await ensureDedicatedStarterLessonSeeded('juice-27-reflected-xss', 'Phase 29');
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 30 (`juice-28-csrf`) në DB ekzistuese.
    await ensureDedicatedStarterLessonSeeded('juice-28-csrf', 'Phase 30');
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 31 (`juice-29-manipulate-basket`) në DB ekzistuese.
    await ensureDedicatedStarterLessonSeeded('juice-29-manipulate-basket', 'Phase 31');
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 32 (`juice-30-admin-registration`) në DB ekzistuese.
    await ensureDedicatedStarterLessonSeeded('juice-30-admin-registration', 'Phase 32');
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 3 (`juice-03-bonus-payload`) në DB ekzistuese.
    const hasBonusLesson = await prisma.lesson.findFirst({
      where: { challengeSlug: 'juice-03-bonus-payload' },
      select: { id: true },
    });
    if (!hasBonusLesson) {
      const spec = STARTER_LESSONS.find((l) => l.challengeSlug === 'juice-03-bonus-payload');
      if (spec) {
        await prisma.lesson.create({
          data: {
            title: spec.title,
            summary: spec.summary,
            content: spec.content,
            category: spec.category,
            extraCategories: spec.extraCategories ?? [],
            challengeSlug: spec.challengeSlug,
            extraChallengeSlugs: spec.extraChallengeSlugs ?? [],
            challengeName: spec.challengeName,
            difficulty: spec.difficulty,
            targetTeam: spec.targetTeam,
            links: spec.links,
            isPublished: true,
            shareWithSia: true,
            sortOrder: spec.sortOrder,
            createdBy: 'system-starter',
          },
        });
        console.log('[LessonsSeed] Inserted dedicated Phase 3 lesson for juice-03-bonus-payload.');
      }
    }
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 4 (`juice-04-privacy-policy`) në DB ekzistuese.
    const hasPrivacyLesson = await prisma.lesson.findFirst({
      where: { challengeSlug: 'juice-04-privacy-policy' },
      select: { id: true },
    });
    if (!hasPrivacyLesson) {
      const spec = STARTER_LESSONS.find((l) => l.challengeSlug === 'juice-04-privacy-policy');
      if (spec) {
        await prisma.lesson.create({
          data: {
            title: spec.title,
            summary: spec.summary,
            content: spec.content,
            category: spec.category,
            extraCategories: spec.extraCategories ?? [],
            challengeSlug: spec.challengeSlug,
            extraChallengeSlugs: spec.extraChallengeSlugs ?? [],
            challengeName: spec.challengeName,
            difficulty: spec.difficulty,
            targetTeam: spec.targetTeam,
            links: spec.links,
            isPublished: true,
            shareWithSia: true,
            sortOrder: spec.sortOrder,
            createdBy: 'system-starter',
          },
        });
        console.log('[LessonsSeed] Inserted dedicated Phase 4 lesson for juice-04-privacy-policy.');
      }
    }
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 8 (`juice-08-repetitive-registration`) në DB ekzistuese.
    const hasRepetitiveRegLesson = await prisma.lesson.findFirst({
      where: { challengeSlug: 'juice-08-repetitive-registration' },
      select: { id: true },
    });
    if (!hasRepetitiveRegLesson) {
      const spec = STARTER_LESSONS.find((l) => l.challengeSlug === 'juice-08-repetitive-registration');
      if (spec) {
        await prisma.lesson.create({
          data: {
            title: spec.title,
            summary: spec.summary,
            content: spec.content,
            category: spec.category,
            extraCategories: spec.extraCategories ?? [],
            challengeSlug: spec.challengeSlug,
            extraChallengeSlugs: spec.extraChallengeSlugs ?? [],
            challengeName: spec.challengeName,
            difficulty: spec.difficulty,
            targetTeam: spec.targetTeam,
            links: spec.links,
            isPublished: true,
            shareWithSia: true,
            sortOrder: spec.sortOrder,
            createdBy: 'system-starter',
          },
        });
        console.log('[LessonsSeed] Inserted dedicated Phase 8 lesson for juice-08-repetitive-registration.');
      }
    }
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 9 (`juice-09-outdated-allowlist`) në DB ekzistuese.
    const hasAllowlistLesson = await prisma.lesson.findFirst({
      where: { challengeSlug: 'juice-09-outdated-allowlist' },
      select: { id: true },
    });
    if (!hasAllowlistLesson) {
      const spec = STARTER_LESSONS.find((l) => l.challengeSlug === 'juice-09-outdated-allowlist');
      if (spec) {
        await prisma.lesson.create({
          data: {
            title: spec.title,
            summary: spec.summary,
            content: spec.content,
            category: spec.category,
            extraCategories: spec.extraCategories ?? [],
            challengeSlug: spec.challengeSlug,
            extraChallengeSlugs: spec.extraChallengeSlugs ?? [],
            challengeName: spec.challengeName,
            difficulty: spec.difficulty,
            targetTeam: spec.targetTeam,
            links: spec.links,
            isPublished: true,
            shareWithSia: true,
            sortOrder: spec.sortOrder,
            createdBy: 'system-starter',
          },
        });
        console.log('[LessonsSeed] Inserted dedicated Phase 9 lesson for juice-09-outdated-allowlist.');
      }
    }
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 10 (`juice-10-bully-chatbot`) në DB ekzistuese.
    const hasBullyLesson = await prisma.lesson.findFirst({
      where: { challengeSlug: 'juice-10-bully-chatbot' },
      select: { id: true },
    });
    if (!hasBullyLesson) {
      const spec = STARTER_LESSONS.find((l) => l.challengeSlug === 'juice-10-bully-chatbot');
      if (spec) {
        await prisma.lesson.create({
          data: {
            title: spec.title,
            summary: spec.summary,
            content: spec.content,
            category: spec.category,
            extraCategories: spec.extraCategories ?? [],
            challengeSlug: spec.challengeSlug,
            extraChallengeSlugs: spec.extraChallengeSlugs ?? [],
            challengeName: spec.challengeName,
            difficulty: spec.difficulty,
            targetTeam: spec.targetTeam,
            links: spec.links,
            isPublished: true,
            shareWithSia: true,
            sortOrder: spec.sortOrder,
            createdBy: 'system-starter',
          },
        });
        console.log('[LessonsSeed] Inserted dedicated Phase 10 lesson for juice-10-bully-chatbot.');
      }
    }
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 13 (`juice-11-admin-section`) në DB ekzistuese.
    const hasAdminSectionLesson = await prisma.lesson.findFirst({
      where: { challengeSlug: 'juice-11-admin-section' },
      select: { id: true },
    });
    if (!hasAdminSectionLesson) {
      const spec = STARTER_LESSONS.find((l) => l.challengeSlug === 'juice-11-admin-section');
      if (spec) {
        await prisma.lesson.create({
          data: {
            title: spec.title,
            summary: spec.summary,
            content: spec.content,
            category: spec.category,
            extraCategories: spec.extraCategories ?? [],
            challengeSlug: spec.challengeSlug,
            extraChallengeSlugs: spec.extraChallengeSlugs ?? [],
            challengeName: spec.challengeName,
            difficulty: spec.difficulty,
            targetTeam: spec.targetTeam,
            links: spec.links,
            isPublished: true,
            shareWithSia: true,
            sortOrder: spec.sortOrder,
            createdBy: 'system-starter',
          },
        });
        console.log('[LessonsSeed] Inserted dedicated Phase 13 lesson for juice-11-admin-section.');
      }
    }
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 14 (`juice-12-view-basket`) në DB ekzistuese.
    const hasViewBasketLesson = await prisma.lesson.findFirst({
      where: { challengeSlug: 'juice-12-view-basket' },
      select: { id: true },
    });
    if (!hasViewBasketLesson) {
      const spec = STARTER_LESSONS.find((l) => l.challengeSlug === 'juice-12-view-basket');
      if (spec) {
        await prisma.lesson.create({
          data: {
            title: spec.title,
            summary: spec.summary,
            content: spec.content,
            category: spec.category,
            extraCategories: spec.extraCategories ?? [],
            challengeSlug: spec.challengeSlug,
            extraChallengeSlugs: spec.extraChallengeSlugs ?? [],
            challengeName: spec.challengeName,
            difficulty: spec.difficulty,
            targetTeam: spec.targetTeam,
            links: spec.links,
            isPublished: true,
            shareWithSia: true,
            sortOrder: spec.sortOrder,
            createdBy: 'system-starter',
          },
        });
        console.log('[LessonsSeed] Inserted dedicated Phase 14 lesson for juice-12-view-basket.');
      }
    }
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 15 (`juice-13-login-admin`) në DB ekzistuese.
    const hasLoginAdminLesson = await prisma.lesson.findFirst({
      where: { challengeSlug: 'juice-13-login-admin' },
      select: { id: true },
    });
    if (!hasLoginAdminLesson) {
      const spec = STARTER_LESSONS.find((l) => l.challengeSlug === 'juice-13-login-admin');
      if (spec) {
        await prisma.lesson.create({
          data: {
            title: spec.title,
            summary: spec.summary,
            content: spec.content,
            category: spec.category,
            extraCategories: spec.extraCategories ?? [],
            challengeSlug: spec.challengeSlug,
            extraChallengeSlugs: spec.extraChallengeSlugs ?? [],
            challengeName: spec.challengeName,
            difficulty: spec.difficulty,
            targetTeam: spec.targetTeam,
            links: spec.links,
            isPublished: true,
            shareWithSia: true,
            sortOrder: spec.sortOrder,
            createdBy: 'system-starter',
          },
        });
        console.log('[LessonsSeed] Inserted dedicated Phase 15 lesson for juice-13-login-admin.');
      }
    }
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 16 (`juice-14-exposed-metrics`) në DB ekzistuese.
    const hasExposedMetricsLesson = await prisma.lesson.findFirst({
      where: { challengeSlug: 'juice-14-exposed-metrics' },
      select: { id: true },
    });
    if (!hasExposedMetricsLesson) {
      const spec = STARTER_LESSONS.find((l) => l.challengeSlug === 'juice-14-exposed-metrics');
      if (spec) {
        await prisma.lesson.create({
          data: {
            title: spec.title,
            summary: spec.summary,
            content: spec.content,
            category: spec.category,
            extraCategories: spec.extraCategories ?? [],
            challengeSlug: spec.challengeSlug,
            extraChallengeSlugs: spec.extraChallengeSlugs ?? [],
            challengeName: spec.challengeName,
            difficulty: spec.difficulty,
            targetTeam: spec.targetTeam,
            links: spec.links,
            isPublished: true,
            shareWithSia: true,
            sortOrder: spec.sortOrder,
            createdBy: 'system-starter',
          },
        });
        console.log('[LessonsSeed] Inserted dedicated Phase 16 lesson for juice-14-exposed-metrics.');
      }
    }
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 17 (`juice-15-missing-encoding`) në DB ekzistuese.
    const hasMissingEncodingLesson = await prisma.lesson.findFirst({
      where: { challengeSlug: 'juice-15-missing-encoding' },
      select: { id: true },
    });
    if (!hasMissingEncodingLesson) {
      const spec = STARTER_LESSONS.find((l) => l.challengeSlug === 'juice-15-missing-encoding');
      if (spec) {
        await prisma.lesson.create({
          data: {
            title: spec.title,
            summary: spec.summary,
            content: spec.content,
            category: spec.category,
            extraCategories: spec.extraCategories ?? [],
            challengeSlug: spec.challengeSlug,
            extraChallengeSlugs: spec.extraChallengeSlugs ?? [],
            challengeName: spec.challengeName,
            difficulty: spec.difficulty,
            targetTeam: spec.targetTeam,
            links: spec.links,
            isPublished: true,
            shareWithSia: true,
            sortOrder: spec.sortOrder,
            createdBy: 'system-starter',
          },
        });
        console.log('[LessonsSeed] Inserted dedicated Phase 17 lesson for juice-15-missing-encoding.');
      }
    }
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 18 (`juice-16-security-policy`) në DB ekzistuese.
    const hasSecurityPolicyLesson = await prisma.lesson.findFirst({
      where: { challengeSlug: 'juice-16-security-policy' },
      select: { id: true },
    });
    if (!hasSecurityPolicyLesson) {
      const spec = STARTER_LESSONS.find((l) => l.challengeSlug === 'juice-16-security-policy');
      if (spec) {
        await prisma.lesson.create({
          data: {
            title: spec.title,
            summary: spec.summary,
            content: spec.content,
            category: spec.category,
            extraCategories: spec.extraCategories ?? [],
            challengeSlug: spec.challengeSlug,
            extraChallengeSlugs: spec.extraChallengeSlugs ?? [],
            challengeName: spec.challengeName,
            difficulty: spec.difficulty,
            targetTeam: spec.targetTeam,
            links: spec.links,
            isPublished: true,
            shareWithSia: true,
            sortOrder: spec.sortOrder,
            createdBy: 'system-starter',
          },
        });
        console.log('[LessonsSeed] Inserted dedicated Phase 18 lesson for juice-16-security-policy.');
      }
    }
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 19 (`juice-17-mass-dislike`) në DB ekzistuese.
    const hasMassDislikeLesson = await prisma.lesson.findFirst({
      where: { challengeSlug: 'juice-17-mass-dislike' },
      select: { id: true },
    });
    if (!hasMassDislikeLesson) {
      const spec = STARTER_LESSONS.find((l) => l.challengeSlug === 'juice-17-mass-dislike');
      if (spec) {
        await prisma.lesson.create({
          data: {
            title: spec.title,
            summary: spec.summary,
            content: spec.content,
            category: spec.category,
            extraCategories: spec.extraCategories ?? [],
            challengeSlug: spec.challengeSlug,
            extraChallengeSlugs: spec.extraChallengeSlugs ?? [],
            challengeName: spec.challengeName,
            difficulty: spec.difficulty,
            targetTeam: spec.targetTeam,
            links: spec.links,
            isPublished: true,
            shareWithSia: true,
            sortOrder: spec.sortOrder,
            createdBy: 'system-starter',
          },
        });
        console.log('[LessonsSeed] Inserted dedicated Phase 19 lesson for juice-17-mass-dislike.');
      }
    }
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 20 (`juice-18-directory-listing`) në DB ekzistuese.
    const hasDirectoryListingLesson = await prisma.lesson.findFirst({
      where: { challengeSlug: 'juice-18-directory-listing' },
      select: { id: true },
    });
    if (!hasDirectoryListingLesson) {
      const spec = STARTER_LESSONS.find((l) => l.challengeSlug === 'juice-18-directory-listing');
      if (spec) {
        await prisma.lesson.create({
          data: {
            title: spec.title,
            summary: spec.summary,
            content: spec.content,
            category: spec.category,
            extraCategories: spec.extraCategories ?? [],
            challengeSlug: spec.challengeSlug,
            extraChallengeSlugs: spec.extraChallengeSlugs ?? [],
            challengeName: spec.challengeName,
            difficulty: spec.difficulty,
            targetTeam: spec.targetTeam,
            links: spec.links,
            isPublished: true,
            shareWithSia: true,
            sortOrder: spec.sortOrder,
            createdBy: 'system-starter',
          },
        });
        console.log('[LessonsSeed] Inserted dedicated Phase 20 lesson for juice-18-directory-listing.');
      }
    }
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 21 (`juice-19-web3-sandbox`) në DB ekzistuese.
    const hasWeb3SandboxLesson = await prisma.lesson.findFirst({
      where: { challengeSlug: 'juice-19-web3-sandbox' },
      select: { id: true },
    });
    if (!hasWeb3SandboxLesson) {
      const spec = STARTER_LESSONS.find((l) => l.challengeSlug === 'juice-19-web3-sandbox');
      if (spec) {
        await prisma.lesson.create({
          data: {
            title: spec.title,
            summary: spec.summary,
            content: spec.content,
            category: spec.category,
            extraCategories: spec.extraCategories ?? [],
            challengeSlug: spec.challengeSlug,
            extraChallengeSlugs: spec.extraChallengeSlugs ?? [],
            challengeName: spec.challengeName,
            difficulty: spec.difficulty,
            targetTeam: spec.targetTeam,
            links: spec.links,
            isPublished: true,
            shareWithSia: true,
            sortOrder: spec.sortOrder,
            createdBy: 'system-starter',
          },
        });
        console.log('[LessonsSeed] Inserted dedicated Phase 21 lesson for juice-19-web3-sandbox.');
      }
    }
    // Siguron krijimin idempotent të mësimit të dedikuar për Fazën 22 (`juice-20-forged-feedback`) në DB ekzistuese.
    const hasForgedFeedbackLesson = await prisma.lesson.findFirst({
      where: { challengeSlug: 'juice-20-forged-feedback' },
      select: { id: true },
    });
    if (!hasForgedFeedbackLesson) {
      const spec = STARTER_LESSONS.find((l) => l.challengeSlug === 'juice-20-forged-feedback');
      if (spec) {
        await prisma.lesson.create({
          data: {
            title: spec.title,
            summary: spec.summary,
            content: spec.content,
            category: spec.category,
            extraCategories: spec.extraCategories ?? [],
            challengeSlug: spec.challengeSlug,
            extraChallengeSlugs: spec.extraChallengeSlugs ?? [],
            challengeName: spec.challengeName,
            difficulty: spec.difficulty,
            targetTeam: spec.targetTeam,
            links: spec.links,
            isPublished: true,
            shareWithSia: true,
            sortOrder: spec.sortOrder,
            createdBy: 'system-starter',
          },
        });
        console.log('[LessonsSeed] Inserted dedicated Phase 22 lesson for juice-20-forged-feedback.');
      }
    }
  }
  // Kontrollon edhe nëse Mësimet #1–#4 kanë minimumin pedagogjik.
  const miscExCount = await prisma.lessonExercise.count({ where: { category: 'Miscellaneous', challengeSlug: null } });
  const miscQuizCount = await prisma.lessonQuizQuestion.count({ where: { category: 'Miscellaneous', challengeSlug: null } });
  const xssExCount = await prisma.lessonExercise.count({ where: { category: 'XSS', challengeSlug: null } });
  const xssQuizCount = await prisma.lessonQuizQuestion.count({ where: { category: 'XSS', challengeSlug: null } });
  const xssWikiCount = await prisma.lessonWikiEntry.count({ where: { category: 'XSS', challengeSlug: null } });
  const bonusExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-03-bonus-payload' } });
  const bonusQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-03-bonus-payload' } });
  const bonusWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-03-bonus-payload' } });
  const bonusTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-03-bonus-payload' } });
  const privacyExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-04-privacy-policy' } });
  const privacyQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-04-privacy-policy' } });
  const privacyWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-04-privacy-policy' } });
  const privacyTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-04-privacy-policy' } });
  const errExCount = await prisma.lessonExercise.count({ where: { category: 'Security Misconfiguration', challengeSlug: null } });
  const errQuizCount = await prisma.lessonQuizQuestion.count({ where: { category: 'Security Misconfiguration', challengeSlug: null } });
  const errWikiCount = await prisma.lessonWikiEntry.count({ where: { category: 'Security Misconfiguration', challengeSlug: null } });
  const errTutCount = await prisma.lessonTutorial.count({ where: { category: 'Security Misconfiguration', challengeSlug: null } });
  // Siguron minimumin pedagogjik edhe për Mësimin #4 (Sensitive Data Exposure / Faza 6).
  const sdeExCount = await prisma.lessonExercise.count({ where: { category: 'Sensitive Data Exposure', challengeSlug: null } });
  const sdeQuizCount = await prisma.lessonQuizQuestion.count({ where: { category: 'Sensitive Data Exposure', challengeSlug: null } });
  const sdeWikiCount = await prisma.lessonWikiEntry.count({ where: { category: 'Sensitive Data Exposure', challengeSlug: null } });
  const sdeTutCount = await prisma.lessonTutorial.count({ where: { category: 'Sensitive Data Exposure', challengeSlug: null } });
  // Siguron minimumin pedagogjik edhe për Mësimin #5 (Improper Input Validation / Faza 7).
  const ivExCount = await prisma.lessonExercise.count({ where: { category: 'Improper Input Validation', challengeSlug: null } });
  const ivQuizCount = await prisma.lessonQuizQuestion.count({ where: { category: 'Improper Input Validation', challengeSlug: null } });
  const ivWikiCount = await prisma.lessonWikiEntry.count({ where: { category: 'Improper Input Validation', challengeSlug: null } });
  const ivTut5wCount = await prisma.lessonTutorial.count({ where: { category: 'Improper Input Validation', scenarioKey: 'input-validation-5w' } });
  // Siguron minimumin pedagogjik edhe për mësimin e dedikuar të Fazës 8 (`juice-08-repetitive-registration`).
  const repExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-08-repetitive-registration' } });
  const repQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-08-repetitive-registration' } });
  const repWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-08-repetitive-registration' } });
  const repTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-08-repetitive-registration' } });
  // Siguron minimumin pedagogjik edhe për mësimin e dedikuar të Fazës 9 (`juice-09-outdated-allowlist`).
  const redirExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-09-outdated-allowlist' } });
  const redirQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-09-outdated-allowlist' } });
  const redirWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-09-outdated-allowlist' } });
  const redirTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-09-outdated-allowlist' } });
  // Siguron minimumin pedagogjik edhe për mësimin e dedikuar të Fazës 10 (`juice-10-bully-chatbot`).
  const botExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-10-bully-chatbot' } });
  const botQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-10-bully-chatbot' } });
  const botWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-10-bully-chatbot' } });
  const botTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-10-bully-chatbot' } });
  // Siguron minimumin pedagogjik edhe për `jwt-casino-blue` (Faza 11: SOC & JWT Forensics).
  const jwtBlueExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'jwt-casino-blue' } });
  const jwtBlueQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'jwt-casino-blue' } });
  const jwtBlueWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'jwt-casino-blue' } });
  const jwtBlueTut5wCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'jwt-casino-blue', scenarioKey: 'jwt-blue-5w' } });
  // Siguron minimumin pedagogjik edhe për `jwt-casino-red` (Faza 12: JWT Red Team, Cornell + 5W).
  const jwtRedExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'jwt-casino-red' } });
  const jwtRedQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'jwt-casino-red' } });
  const jwtRedWikiCornellCount = await prisma.lessonWikiEntry.count({
    where: { challengeSlug: 'jwt-casino-red', title: { contains: 'Metoda Cornell:' } },
  });
  const jwtRedTut5wCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'jwt-casino-red', scenarioKey: 'jwt-red-5w' } });
  // Siguron minimumin pedagogjik edhe për `juice-11-admin-section` (Faza 13: Broken Access Control, Cornell + 5W).
  const admExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-11-admin-section' } });
  const admQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-11-admin-section' } });
  const admWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-11-admin-section' } });
  const admTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-11-admin-section' } });
  // Siguron minimumin pedagogjik edhe për `juice-12-view-basket` (Faza 14: IDOR / BOLA, Cornell + 5W).
  const idorExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-12-view-basket' } });
  const idorQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-12-view-basket' } });
  const idorWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-12-view-basket' } });
  const idorTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-12-view-basket' } });
  // Siguron minimumin pedagogjik edhe për `juice-13-login-admin` (Faza 15: SQLi, Cornell + 5W).
  const sqliExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-13-login-admin' } });
  const sqliQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-13-login-admin' } });
  const sqliWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-13-login-admin' } });
  const sqliTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-13-login-admin' } });
  // Siguron minimumin pedagogjik edhe për `juice-14-exposed-metrics` (Faza 16: CWE-200, Cornell + 5W).
  const metricsExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-14-exposed-metrics' } });
  const metricsQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-14-exposed-metrics' } });
  const metricsWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-14-exposed-metrics' } });
  const metricsTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-14-exposed-metrics' } });
  // Siguron minimumin pedagogjik edhe për `juice-15-missing-encoding` (Faza 17: URL Encoding RFC 3986, Cornell + 5W).
  const encExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-15-missing-encoding' } });
  const encQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-15-missing-encoding' } });
  const encWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-15-missing-encoding' } });
  const encTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-15-missing-encoding' } });
  // Siguron minimumin pedagogjik edhe për `juice-16-security-policy` (Faza 18: RFC 8615 & RFC 9116, Cornell + 5W).
  const secPolExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-16-security-policy' } });
  const secPolQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-16-security-policy' } });
  const secPolWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-16-security-policy' } });
  const secPolTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-16-security-policy' } });
  // Siguron minimumin pedagogjik edhe për `juice-17-mass-dislike` (Faza 19: Rate Limiting & Idempotency, Cornell + 5W).
  const antiAutoExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-17-mass-dislike' } });
  const antiAutoQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-17-mass-dislike' } });
  const antiAutoWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-17-mass-dislike' } });
  const antiAutoTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-17-mass-dislike' } });
  // Siguron minimumin pedagogjik edhe për `juice-18-directory-listing` (Faza 20: CWE-548 Directory Listing, Cornell + 5W).
  const dirListExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-18-directory-listing' } });
  const dirListQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-18-directory-listing' } });
  const dirListWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-18-directory-listing' } });
  const dirListTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-18-directory-listing' } });
  // Siguron minimumin pedagogjik edhe për `juice-19-web3-sandbox` (Faza 21: CWE-656 Security through Obscurity, Cornell + 5W).
  const obscurityExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-19-web3-sandbox' } });
  const obscurityQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-19-web3-sandbox' } });
  const obscurityWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-19-web3-sandbox' } });
  const obscurityTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-19-web3-sandbox' } });
  // Siguron minimumin pedagogjik edhe për `juice-20-forged-feedback` (Faza 22: CWE-284 Identity Spoofing, Cornell + 5W).
  const spoofExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-20-forged-feedback' } });
  const spoofQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-20-forged-feedback' } });
  const spoofWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-20-forged-feedback' } });
  const spoofTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-20-forged-feedback' } });
  // Siguron minimumin pedagogjik edhe për `juice-21-login-jim` (Faza 23: Targeted SQLi + OSINT, Cornell + 5W).
  const loginJimExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-21-login-jim' } });
  const loginJimQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-21-login-jim' } });
  const loginJimWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-21-login-jim' } });
  const loginJimTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-21-login-jim' } });
  // Siguron minimumin pedagogjik edhe për `juice-22-login-bender` (Faza 24: Contextual OSINT + Parser SQL, Cornell + 5W).
  const loginBenderExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-22-login-bender' } });
  const loginBenderQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-22-login-bender' } });
  const loginBenderWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-22-login-bender' } });
  const loginBenderTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-22-login-bender' } });
  // Siguron minimumin pedagogjik edhe për `juice-23-password-strength` (Faza 25: CWE-521 + NIST SP 800-63B, Cornell + 5W).
  const weakPwExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-23-password-strength' } });
  const weakPwQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-23-password-strength' } });
  const weakPwWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-23-password-strength' } });
  const weakPwTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-23-password-strength' } });
  // Siguron minimumin pedagogjik edhe për `juice-24-five-star-feedback` (Faza 26: BFLA / OWASP API5 + CWE-285, Cornell + 5W).
  const bflaExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-24-five-star-feedback' } });
  const bflaQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-24-five-star-feedback' } });
  const bflaWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-24-five-star-feedback' } });
  const bflaTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-24-five-star-feedback' } });
  // Siguron minimumin pedagogjik edhe për `juice-25-weird-crypto` (Faza 27: OWASP A02 / CWE-327, Cornell + 5W).
  const weirdCryptoExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-25-weird-crypto' } });
  const weirdCryptoQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-25-weird-crypto' } });
  const weirdCryptoWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-25-weird-crypto' } });
  const weirdCryptoTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-25-weird-crypto' } });
  // Siguron minimumin pedagogjik edhe për `juice-26-deprecated-interface` (Faza 28: OWASP A05 / API9, Cornell + 5W).
  const deprecatedExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-26-deprecated-interface' } });
  const deprecatedQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-26-deprecated-interface' } });
  const deprecatedWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-26-deprecated-interface' } });
  const deprecatedTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-26-deprecated-interface' } });
  // Siguron minimumin pedagogjik edhe për `juice-27-reflected-xss` (Faza 29: CWE-79 / WSTG-INPV-01, Cornell + 5W).
  const reflectedXssExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-27-reflected-xss' } });
  const reflectedXssQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-27-reflected-xss' } });
  const reflectedXssWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-27-reflected-xss' } });
  const reflectedXssTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-27-reflected-xss' } });
  // Siguron minimumin pedagogjik edhe për `juice-28-csrf` (Faza 30: CWE-352 / WSTG-SESS-05, Cornell + 5W).
  const csrfExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-28-csrf' } });
  const csrfQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-28-csrf' } });
  const csrfWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-28-csrf' } });
  const csrfTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-28-csrf' } });
  // Siguron minimumin pedagogjik edhe për `juice-29-manipulate-basket` (Faza 31: CWE-235 / CWE-436, Cornell + 5W).
  const hppExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-29-manipulate-basket' } });
  const hppQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-29-manipulate-basket' } });
  const hppWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-29-manipulate-basket' } });
  const hppTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-29-manipulate-basket' } });
  // Siguron minimumin pedagogjik edhe për `juice-30-admin-registration` (Faza 32: CWE-915 / OWASP API3 BOPLA, Cornell + 5W).
  const massAssignExCount = await prisma.lessonExercise.count({ where: { challengeSlug: 'juice-30-admin-registration' } });
  const massAssignQuizCount = await prisma.lessonQuizQuestion.count({ where: { challengeSlug: 'juice-30-admin-registration' } });
  const massAssignWikiCount = await prisma.lessonWikiEntry.count({ where: { challengeSlug: 'juice-30-admin-registration' } });
  const massAssignTutCount = await prisma.lessonTutorial.count({ where: { challengeSlug: 'juice-30-admin-registration' } });
  const learningCounts = await prisma.lessonExercise.count();
  const quizCounts = await prisma.lessonQuizQuestion.count();
  const tutorialCounts = await prisma.lessonTutorial.count();
  if (
    learningCounts === 0 ||
    quizCounts === 0 ||
    tutorialCounts === 0 ||
    miscExCount < 3 ||
    miscQuizCount < 10 ||
    xssExCount < 3 ||
    xssQuizCount < 10 ||
    xssWikiCount === 0 ||
    bonusExCount < 3 ||
    bonusQuizCount < 10 ||
    bonusWikiCount === 0 ||
    bonusTutCount === 0 ||
    privacyExCount < 3 ||
    privacyQuizCount < 10 ||
    privacyWikiCount === 0 ||
    privacyTutCount === 0 ||
    errExCount < 3 ||
    errQuizCount < 10 ||
    errWikiCount === 0 ||
    errTutCount === 0 ||
    sdeExCount < 3 ||
    sdeQuizCount < 10 ||
    sdeWikiCount === 0 ||
    sdeTutCount === 0 ||
    ivExCount < 3 ||
    ivQuizCount < 10 ||
    ivWikiCount === 0 ||
    ivTut5wCount === 0 ||
    repExCount < 3 ||
    repQuizCount < 10 ||
    repWikiCount === 0 ||
    repTutCount === 0 ||
    redirExCount < 3 ||
    redirQuizCount < 10 ||
    redirWikiCount === 0 ||
    redirTutCount === 0 ||
    botExCount < 3 ||
    botQuizCount < 10 ||
    botWikiCount === 0 ||
    botTutCount === 0 ||
    jwtBlueExCount < 3 ||
    jwtBlueQuizCount < 10 ||
    jwtBlueWikiCount === 0 ||
    jwtBlueTut5wCount === 0 ||
    jwtRedExCount < 3 ||
    jwtRedQuizCount < 10 ||
    jwtRedWikiCornellCount === 0 ||
    jwtRedTut5wCount === 0 ||
    admExCount < 3 ||
    admQuizCount < 10 ||
    admWikiCount === 0 ||
    admTutCount === 0 ||
    idorExCount < 3 ||
    idorQuizCount < 10 ||
    idorWikiCount === 0 ||
    idorTutCount === 0 ||
    sqliExCount < 3 ||
    sqliQuizCount < 10 ||
    sqliWikiCount === 0 ||
    sqliTutCount === 0 ||
    metricsExCount < 3 ||
    metricsQuizCount < 10 ||
    metricsWikiCount === 0 ||
    metricsTutCount === 0 ||
    encExCount < 3 ||
    encQuizCount < 10 ||
    encWikiCount === 0 ||
    encTutCount === 0 ||
    secPolExCount < 3 ||
    secPolQuizCount < 10 ||
    secPolWikiCount === 0 ||
    secPolTutCount === 0 ||
    antiAutoExCount < 3 ||
    antiAutoQuizCount < 10 ||
    antiAutoWikiCount === 0 ||
    antiAutoTutCount === 0 ||
    dirListExCount < 3 ||
    dirListQuizCount < 10 ||
    dirListWikiCount === 0 ||
    dirListTutCount === 0 ||
    obscurityExCount < 3 ||
    obscurityQuizCount < 10 ||
    obscurityWikiCount === 0 ||
    obscurityTutCount === 0 ||
    spoofExCount < 3 ||
    spoofQuizCount < 10 ||
    spoofWikiCount === 0 ||
    spoofTutCount === 0 ||
    loginJimExCount < 3 ||
    loginJimQuizCount < 10 ||
    loginJimWikiCount === 0 ||
    loginJimTutCount === 0 ||
    loginBenderExCount < 3 ||
    loginBenderQuizCount < 10 ||
    loginBenderWikiCount === 0 ||
    loginBenderTutCount === 0 ||
    weakPwExCount < 3 ||
    weakPwQuizCount < 10 ||
    weakPwWikiCount === 0 ||
    weakPwTutCount === 0 ||
    bflaExCount < 3 ||
    bflaQuizCount < 10 ||
    bflaWikiCount === 0 ||
    bflaTutCount === 0 ||
    weirdCryptoExCount < 3 ||
    weirdCryptoQuizCount < 10 ||
    weirdCryptoWikiCount === 0 ||
    weirdCryptoTutCount === 0 ||
    deprecatedExCount < 3 ||
    deprecatedQuizCount < 10 ||
    deprecatedWikiCount === 0 ||
    deprecatedTutCount === 0 ||
    reflectedXssExCount < 3 ||
    reflectedXssQuizCount < 10 ||
    reflectedXssWikiCount === 0 ||
    reflectedXssTutCount === 0 ||
    csrfExCount < 3 ||
    csrfQuizCount < 10 ||
    csrfWikiCount === 0 ||
    csrfTutCount === 0 ||
    hppExCount < 3 ||
    hppQuizCount < 10 ||
    hppWikiCount === 0 ||
    hppTutCount === 0 ||
    massAssignExCount < 3 ||
    massAssignQuizCount < 10 ||
    massAssignWikiCount === 0 ||
    massAssignTutCount === 0
  ) {
    const res = await seedStarterLearningContent();
    console.log(
      `[LessonsSeed] Learning content seeded: +${res.exercisesInserted} exercises, +${res.quizzesInserted} quiz questions, +${res.wikiInserted} wiki notes, +${res.tutorialsInserted} tutorials.`
    );
  }
  await ensureLessonsAlphaBackfill();
}
