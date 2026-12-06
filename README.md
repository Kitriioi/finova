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

### 2. Widok miesięczny (Bento Grid — 5 kolumn)
- **Interaktywny wykres pierścieniowy (Donut Chart)** obrazujący rozdysponowanie środków w danym miesiącu (*Opłaty stałe* vs *Rachunki* vs *Wydatki inne* vs *Inwestycje / Zaoszczędzono*).
- **Karta podsumowania finansowego:**
  - **Saldo całkowite** — skumulowany stan środków z poprzednich miesięcy i bieżącego okresu.
  - **Do zapłaty w tym miesiącu** — automatyczna suma nieopłaconych pozycji z *Opłat stałych* i *Rachunków*.
  - **Wskaźnik kondycji finansowej 50 / 30 / 20** (Stałe i rachunki ≤50%, Wydatki inne ≤30%, Inwestycje ≥20%).
  - **Alert deficytu** — neonowe ostrzegawcze obramowanie karty, gdy wydatki przekroczą wpływy.
- **Poduszka bezpieczeństwa (Runway)** — wylicza, przez ile miesięcy utrzymasz stałe koszty życia bez nowych wpływów.
- **5 kategorii budżetu** (5 kolumn na desktopie / 5 zakładek pod kciuk na smartfonie):
  1. **Opłaty stałe** (raty, kredyt, leasing) — z checkboxem `Opłacone`.
  2. **Rachunki** (prąd, woda, internet, telefon) — z checkboxem `Opłacone`.
  3. **Wydatki inne** (codzienne zakupy, życie, rozrywka) — z szybkimi tagami (`#jedzenie`, `#auto`, `#zdrowie`, `#zakupy`, `#rozrywka`).
  4. **Wpływy** (wynagrodzenie, premie, przychody).
  5. **Inwestycje / Zaoszczędzono** (konkretne instrumenty i konta, np. ETF, obligacje, lokaty).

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
- **Tabela 12 miesięcy** (`Miesiąc | Wpływy | Opłaty stałe | Rachunki | Wydatki inne | Inwest. / Zaoszcz. | Bilans`) z przejściem do szczegółów po kliknięciu wiersza.

### 5. Zakładka „Majątek Netto” (Net Worth Tracker)
- **Portfel Aktywów i Pasywów** (konta, ETF-y, akcje, obligacje, krypto, złoto vs kredyty i zobowiązania) z obsługą wielu walut.
- **Wskaźnik zadłużenia (%)** oraz **Krzywa wzrostu majątku netto** zapisywana miesiąc po miesiącu.

### 6. Wyszukiwarka, import z banku i kopia zapasowa
- **Wyszukiwarka globalna** (przycisk *Szukaj* lub skrót `Cmd/Ctrl + K`) — przeszukiwanie wpisów i tagów w wybranym roku lub całej historii wraz z podsumowaniem łącznej kwoty.
- **Import z wyciągu bankowego (CSV)** — automatyczne wykrywanie separatora, mapowanie kolumn (*Data*, *Opis*, *Kwota*) i podpowiadanie kategorii (mBank, ING, PKO, Revolut i inne).
- **Eksport CSV** (UTF-8 z BOM, gotowy pod polskiego Excela) oraz pełny **Backup JSON** (*Pobierz backup* / *Wgraj backup*).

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
