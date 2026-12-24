# BioBes ERP: Asistenti Ekzekutiv Inteligjent (Zen365 AI + Accounts.al BI Workspace)

Ky dokument pasqyron zgjerimin e plotë arkitekturor dhe funksional të asistentit të BioBes ERP në një **Hapësirë Pune Ekzekutive (Executive BI Workspace)** të gjerë, me mbështetje për analizën e thellë të biznesit të bimëve mjekësore dhe aromatike, rendimentit të përpunimit, humbjes në tharje, rrjedhës së parave (Cash Flow), kontratave të eksportit dhe radarit të rreziqeve.

---

## 1. Zgjerimi i Ndërfaqes (Ergonomia dhe Përmasat)

- **Gjerësi Standarde e Zgjeruar:** Asistenti hapet me një gjerësi standarde prej **`650px`** (nga 480px që ishte më parë), duke ofruar hapësirë të bollshme për tabela, karta krahasuese dhe grafikë KPI.
- **Butoni i Zgjerimit me 3 Nivele (`⛶ Zgjero`):**
  1. **650px** — Pamje standarde e zgjeruar për biseda dhe veprime të shpejta.
  2. **980px** — Pamje e gjerë analitike me dy kolona (Split-View BI) për krahasimin e të dhënave, analizën e loteve dhe bilancet financiare.
  3. **100vw** — Pamje në ekran të plotë (Full-screen Cockpit) për analiza të thelluara të bordit drejtues.
- **Navigim me 5 Tab-e Ekzekutive në Kokë:**
  - 💬 **Biseda AI (Copilot)**
  - 📊 **Paneli Ekzekutiv BI**
  - 🌿 **Rendimenti & Tharja**
  - 🚢 **Eksporti & Kontratat**
  - 🔔 **Radari i Rreziqeve**

---

## 2. Modulet dhe Motorët e Rinj Analitikë

### A. 📊 Paneli Ekzekutiv i Drejtorit (Executive BI)
- **Të Hyrat, Fitimi Neto & Marzhi:**
  $$\text{Fitimi Neto} = \text{Të Hyrat (Shitjet)} - \text{COGS (Blerjet)} - \text{Shpenzimet Operative}$$
- **Parashikimi i Rrjedhës së Parave (Cash Flow - 30 Ditët e Ardhshme):**
  - Llogarit automatikisht: Gjendja e lirë (Bankë + Arkë) + Faturat e hapura të klientëve (Inflow) - Detyrimet e hapura ndaj furnitorëve & shpenzimet fikse (Outflow).
- **Top 5 Bimët Medicinale sipas Qarkullimit:**
  - Renditja e bimëve (Sherëbelë, Dafinë, Rozmarinë, Rigon, Ferrë) me kg të shitura, të ardhurat në ALL dhe çmimin mesatar të shitjes.
- **Mosha e Debitorëve (Receivables Aging):**
  - 🟢 Në afat (0 - 15 ditë)
  - 🟡 Afati po afron (16 - 30 ditë)
  - 🔴 Me vonesë kritike (> 30 ditë)
- **Eksporti / Printimi me 1-Klik:** Butoni `🖨️ Printo / PDF` për eksport të menjëhershëm të raportit.

---

### B. 🌿 Rendimenti i Përpunimit & Tharja (Herbal Processing & Yield)
- **Rendimenti Mesatar Neto (%):**
  $$\text{Rendimenti (\%)} = \frac{\text{Pesha Dalëse (Output kg)}}{\text{Pesha Hyrëse (Input kg)}} \times 100\%$$
- **Humbja në Tharje & Pastrim (%):**
  - Matja e lagështisë së hequr gjatë tharjes dhe mbetjeve/pluhurit gjatë sitjes dhe seleksionimit mekanik.
- **Gjendja e Magazinës sipas Kulturës Botanike:**
  - Tabela e loteve fizike aktive, pesha në magazinë dhe vendndodhja në rafte.
- **Veprim i Shpejtë:**
  - Butoni `+ Fillo Proces të Ri Përpunimi` për të lëshuar urdhrin e tharjes ose seleksionimit me 1-klik.

---

### C. 🚢 Eksporti & Kontratat Ndërkombëtare (International Export Dossier)
- **Realizimi i Kontratave sipas Blerësve të Huaj:**
  - Përqindja progresive e realizimit (Progress Bar) për klientët kryesorë ndërkombëtarë: Nutreco Switzerland GmbH, Alfred Galke GmbH, Martin Bauer, etj.
- **Gjurmimi i Ngarkesave (Shipments & Seals):**
  - Regjistri i ngarkesave me targa kamioni, numra plumbçeje doganore dhe pesha neto të dorëzuara.
- **Checklist i Dosjes Doganore të Eksportit (BE / Zvicër):**
  - Commercial Invoice, Packing List, CMR, Certifikatë Fitosanitare, EUR.1 dhe Raport Analize Laboratorike.

---

### D. 🔔 Radari i Rreziqeve & Alerteve Proaktive (Risk Radar)
- 🔴 **Fatura me vonesë mbi 30 ditë:** Numri i faturave dhe shuma totale e bllokuar në treg me listën e debitorëve.
- 🟡 **Stoqe të fjetura (> 180 ditë):** Lote bimësh medicinale me mbi 6 muaj në magazinë që rrezikojnë humbjen e vajit esencial.
- 🧺 **Ambalazhe jashtë:** Thasë jute dhe paleta druri që grumbulluesit/fermerët ende nuk i kanë kthyer.
- 🏛️ **Pozicioni i TVSH-së mujore:** Llogaritja neto e detyrimit të TVSH-së për periudhën tatimore.

---

### E. 🧺 Inovacionet e Accounts.al & 1-Click Actions
- **Kontrolli i Ambalazheve:** Balancë automatike e thasëve tek furnitorët dhe paletave tek klientët.
- **Llogaritësi i Kusurit (Cash Change Calculator):** Përllogaritje në kohë reale e kthimit të parave të gatshme ose debitit të mbetur në rast pagesash të pjesshme.
- **Lista Çmimesh të Klientit:** Sugjerim i menjëhershëm i çmimit të dakorduar për faturat e reja të shitjes.
- **1-Click Supplier Reorder:** Autofill automatik i artikujve, sasive dhe çmimeve në faturën e blerjes.

---

## 3. Verifikimi me Teste të Automatizuara

Të gjitha testet e integruara ekzekutohen me komandën:
```bash
node tests/assistant-supplier-reorder-audit.cjs
npm run test:syntax
```

Rezultati:
```
index.html: 213 scripts, 0 syntax errors
ALL ZEN365 AI COPILOT, ACCOUNTS.AL & EXPERT BI TESTS PASSED (100% SUCCESS)!
```
