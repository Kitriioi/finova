# Finova — Finanse Osobiste

Nowoczesna, responsywna (**Mobile-First**) aplikacja full-stack (**React + Vite + Express + SQLite**) do zarządzania domowym budżetem, inwestycjami oraz majątkiem netto. Posiada własny serwer hostujący aplikację oraz relacyjną bazę danych **SQLite**, z domyślnym motywem **Dark Mode + róż** oraz opcjonalnym **Trybem jasnym**.

---

## Podgląd aplikacji

### Widok miesięczny (Desktop — Dark Mode)
![Widok miesięczny Finova](screenshots/monthly-dark.png)

### Podsumowanie roczne, prognoza i TOP 5 tagów
![Podsumowanie roczne Finova](screenshots/annual-dark.png)

### Majątek Netto (Net Worth Tracker)
![Majątek Netto Finova](screenshots/networth-dark.png)

### Widok mobilny (Mobile-First)
<p align="center">
  <img src="screenshots/mobile-dark.png" alt="Widok mobilny Finova" width="340" />
</p>

---

## Najważniejsze funkcje

### 1. Autoryzacja i prywatność użytkowników
- **Rejestracja i logowanie** (e-mail + hasło hashowane po stronie serwera algorytmem `crypto.scryptSync` z losową solą + sesje w ciasteczkach `HttpOnly`).
- **Pełna izolacja kont w bazie SQLite** — każdy użytkownik posiada własne, odizolowane rekordy powiązane z `user_id` (budżet, szablony, kursy walut, majątek netto).
- **Tryb dyskretny** — przycisk oka w górnym pasku jednym kliknięciem maskuje wszystkie kwoty w aplikacji na `•••• PLN`.

### 2. Widok miesięczny (Bento Grid — 4 kolumny, niezależny reset miesięczny)
- **Niezależne rozliczanie miesiąca** — każdy miesiąc startuje od `0,00 zł` i liczy bilans wyłącznie ze swoich wpisów (nadwyżki i oszczędności z poprzednich miesięcy nie przechodzą jako wolna gotówka do kolejnego miesiąca; skumulowane dane znajdują się w *Podsumowaniu rocznym* oraz *Majątku Netto*).
- **Interaktywny wykres pierścieniowy (Donut Chart)** obrazujący rozdysponowanie środków w danym miesiącu (*Wydatki stałe* vs *Wydatki bieżące* vs *Oszczędności / Inwestycje*).
- **Karta podsumowania miesiąca:**
  - **Wolna gotówka w tym miesiącu** (`Wpływy − Wydatki − Inwestycje`).
  - **Do zapłaty (stałe)** — automatyczna suma nieopłaconych pozycji z *Wydatków stałych*.
  - **Wskaźnik kondycji finansowej 50 / 30 / 20** (Stałe ≤50%, Bieżące ≤30%, Inwestycje ≥20%).
  - **Alert deficytu** — neonowe ostrzegawcze obramowanie karty, gdy wydatki i inwestycje przekroczą wpływy.
- **Poduszka bezpieczeństwa (Runway)** — wylicza, przez ile miesięcy utrzymasz wydatki stałe bez nowych wpływów.
- **4 kategorie budżetu** (4 kolumny na desktopie / 4 zakładki pod kciuk na smartfonie):
  1. **Wydatki stałe** (raty kredytów, leasing, czynsz, prąd, internet, subskrypcje) — z checkboxem `Opłacone`.
  2. **Wydatki bieżące** (zakupy, jedzenie, paliwo, wyposażenie domu, rozrywka) — z szybkimi tagami (`#jedzenie`, `#auto`, `#zdrowie`, `#zakupy`, `#dom`, `#rozrywka`).
  3. **Wpływy** (wynagrodzenie, premie, inne przychody).
  4. **Oszczędności / Inwestycje** (odkładana gotówka, ETF, obligacje, akcje — automatycznie zasilające *Majątek Netto*).

### 3. Inteligentne wprowadzanie danych
- **Szybki kalkulator w polu kwoty** — obsługa działań arytmetycznych (np. `120 + 45.50`, `3 * 49,99`) automatycznie przeliczanych na wynik w PLN.
- **Szablony i autouzupełnianie** — każda dodana nazwa i ostatnia kwota zapisują się w historii kategorii (podpowiedzi podczas pisania + lista *Wybierz z zapisanych*).
- **Pozycje cykliczne (`Powtarzaj co miesiąc`)** — automatyczne kopiowanie pozycji (z oznaczeniem `↻`) na wszystkie kolejne miesiące w roku.
- **Wiele walut (`PLN / EUR / USD / CHF`)** — przeliczanie na PLN według własnych kursów lub aktualnych kursów średnich pobieranych z API **NBP**.

### 4. Podsumowanie roczne i analityka
- **4 karty KPI** (łączne wpływy, łączne wydatki z rozbiciem, suma inwestycji/oszczędności oraz skumulowany stan konta).
- **Symulator końca roku i Runway** — prognoza stanu konta w grudniu na podstawie dotychczasowego tempa.
- **Gdzie ucieka kasa — TOP 5 tagów** — ranking podkategorii `#tag` w roku oraz porównanie wybranego miesiąca ze średnią z ostatnich 6 miesięcy.
- **Interaktywny wykres słupkowy** porównujący wpływy, wydatki oraz inwestycje w 12 miesiącach.
- **Tabela 12 miesięcy** (`Miesiąc | Wpływy | Wydatki stałe | Wydatki bieżące | Oszczęd. / Inwest. | Bilans`) z przejściem do szczegółów po kliknięciu wiersza.

### 5. Zakładka „Majątek Netto” (Net Worth Tracker)
- **Saldo początkowe środków** — wpisanie aktualnego stanu gotówki / konta na start bez konieczności uzupełniania historii ze starych miesięcy.
- **Automatyczna synchronizacja z budżetem** — każda wpłata w kolumnie *Oszczędności / Inwestycje* (np. `ETF S&P 500`, `Obligacje`) automatycznie zasila i sumuje wartość odpowiedniego aktywa w *Majątku Netto*.
- **Portfel Aktywów i Pasywów** (z obsługą wielu walut), **Wskaźnik zadłużenia (%)** oraz **Krzywa wzrostu majątku netto**.

### 6. Wyszukiwarka, import z banku, backup i reset danych
- **Wyszukiwarka globalna** (przycisk *Szukaj* lub skrót `Cmd/Ctrl + K`) — przeszukiwanie wpisów i tagów w wybranym roku lub całej historii wraz z podsumowaniem łącznej kwoty.
- **Import z wyciągu bankowego (CSV, m.in. Pekao, mBank, ING, PKO, Revolut)** — uproszczona kategoryzacja (wszystkie ujemne → *Wydatki bieżące*, dodatnie → *Wpływy*, nigdy automatycznie do *Oszczędności / Inwestycji*) oraz tabela podglądu z możliwością zmiany kolumny przed zatwierdzeniem.
- **Eksport CSV** (UTF-8 z BOM, gotowy pod polskiego Excela) oraz pełny **Backup JSON** (*Pobierz backup* / *Wgraj backup*).
- **Reset danych do zera** — przycisk w górnym pasku i narzędziach z podwójnym potwierdzeniem, czyszczący wszystkie wpisy danego konta bez usuwania samego konta.

---

## Technologie

- **Frontend:** **React 19** + **Vite 6** + **CSS3** (architektura Mobile-First, CSS Custom Properties, Dark/Light Mode, własne interaktywne wykresy SVG).
- **Backend (Hostowanie serwera):** **Node.js** + **Express 5** — REST API (`/api/*`) oraz serwowanie zbudowanego frontendu React (`dist/`).
- **Baza danych:** **SQLite** (natywny moduł `node:sqlite`, tryb `WAL`, klucze obce `FOREIGN KEY`, transakcje) zapisywana w pliku `data/finova.db`.
- **Bezpieczeństwo:** Hashowanie haseł `scryptSync` + `timingSafeEqual`, sesje w bazie SQLite + ciasteczka `HttpOnly` (`SameSite=Lax`), bezpieczny parser matematyczny bez `eval()`.

---

## Struktura projektu

```text
.
├── server/
│   ├── db.js                  # Inicjalizacja bazy SQLite (tabele: users, sessions, entries, templates, fx_rates, networth_*)
│   ├── auth.js                # Hashowanie haseł (scrypt), obsługa sesji i middleware requireAuth
│   └── index.js               # Serwer Express: REST API + hostowanie zbudowanej aplikacji React (dist/)
├── src/
│   ├── components/
│   │   ├── AuthScreen.jsx     # Ekran logowania i rejestracji
│   │   ├── Topbar.jsx         # Nawigacja, przełącznik widoków, okres, waluty, szukaj, tryb dyskretny, motyw
│   │   ├── MonthlyView.jsx    # Widok miesięczny: wykres pierścieniowy, KPI, 50/30/20, Runway, 5 kolumn
│   │   ├── CategoryColumn.jsx # Kolumna kategorii z szablonami, kalkulatorem, walutami, cyklicznością i checkboxem Opłacone
│   │   ├── AnnualView.jsx     # Podsumowanie roczne, symulator końca roku, TOP 5 tagów, wykres 12 mies., eksport/import
│   │   ├── NetWorthView.jsx   # Majątek Netto (Aktywa, Pasywa, krzywa wzrostu)
│   │   └── Modals.jsx         # Wyszukiwarka globalna, Kursy walut (NBP), Import z wyciągu bankowego CSV
│   ├── utils/
│   │   ├── api.js             # Klient REST API
│   │   └── finance.js         # Obliczenia, parser matematyczny, tagi, eksport/import CSV
│   ├── App.jsx                # Główny komponent aplikacji
│   ├── main.jsx               # Punkt wejścia React
│   └── styles.css             # Motywy Dark/Light (czerń + róż) i responsywny Bento Grid
├── screenshots/               # Zrzuty ekranu aplikacji
├── index.html                 # Szablon HTML dla Vite
├── vite.config.js             # Konfiguracja Vite (z proxy /api w trybie dev)
└── package.json               # Skrypty build / start / dev
```

---

## Uruchomienie lokalne (Wymagany Node.js 22.5+ / 24+ / 26+)

1. Zainstaluj zależności:
```bash
npm install
```

2. Zbuduj frontend React:
```bash
npm run build
```

3. Uruchom serwer (hostuje zarówno aplikację React, jak i API + bazę SQLite):
```bash
npm start
```

Aplikacja będzie dostępna pod adresem: **http://localhost:3000**  
Plik bazy danych SQLite zostanie automatycznie utworzony w `data/finova.db`.

*(Tryb developerski z hot-reload: w jednym terminalu `npm run dev:server`, w drugim `npm run dev:client` → `http://localhost:5173`.)*

---

## Prywatność danych

Wszystkie dane finansowe, sesje i zasolone hashe haseł zapisywane są w Twojej własnej, lokalnej bazie danych **SQLite** (`data/finova.db`). Plik bazy jest wykluczony z gita (`.gitignore`). Jedynym opcjonalnym zapytaniem zewnętrznym jest pobranie oficjalnych kursów walut z publicznego API `api.nbp.pl`.
