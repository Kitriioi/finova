# Finova — Finanse Osobiste

Nowoczesna, responsywna (**Mobile-First**) aplikacja webowa do zarządzania domowym budżetem, inwestycjami oraz majątkiem netto. Działa w 100% lokalnie w przeglądarce, bez backendu i zewnętrznych frameworków, z domyślnym motywem **Dark Mode + róż** oraz opcjonalnym **Trybem jasnym**.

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
- **Rejestracja i logowanie** (e-mail + hasło hashowane lokalnie przez `SHA-256` + opcjonalne imię).
- **Pełna izolacja kont** — każdy użytkownik posiada własną, odizolowaną przestrzeń danych w `localStorage` (budżet, szablony, kursy walut, majątek netto).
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

- **HTML5** — semantyczna struktura i dostępność (ARIA).
- **CSS3** — architektura Mobile-First, CSS Custom Properties (Dark / Light Mode), Flexbox & CSS Grid.
- **Vanilla JavaScript (ES6+)** — brak zależności, własne interaktywne wykresy SVG, bezpieczny parser matematyczny (bez `eval()`), Web Crypto API (`SHA-256`), `localStorage` oraz integracja z publicznym API NBP.

---

## Struktura projektu

```text
.
├── index.html   # Struktura ekranów (Autoryzacja, Miesięczny, Roczny, Majątek Netto, Modale)
├── styles.css   # Motywy Dark/Light (czerń + róż), układ Mobile-First i komponenty Bento Grid
├── app.js       # Logika aplikacji, izolacja kont, wykresy SVG, kalkulator, import/eksport CSV i JSON
├── screenshots/ # Zrzuty ekranu aplikacji do dokumentacji
└── README.md    # Dokumentacja projektu
```

---

## Uruchomienie lokalne

Aplikacja nie wymaga budowania ani instalowania paczek (`node_modules`).

1. **Bezpośrednio w przeglądarce:** otwórz plik `index.html`.
2. **Lub przez lokalny serwer HTTP** (zalecane, aby w pełni korzystać z `crypto.subtle` oraz pobierania kursów NBP):

```bash
python3 -m http.server 8765
```

Następnie otwórz w przeglądarce: `http://localhost:8765`.

---

## Prywatność danych

Wszystkie dane finansowe oraz hashe haseł przechowywane są wyłącznie lokalnie w `localStorage` Twojej przeglądarki. Żadne dane finansowe nie są wysyłane na zewnętrzne serwery (jedynym opcjonalnym zapytaniem sieciowym jest pobranie oficjalnych kursów walut z publicznego API `api.nbp.pl` po kliknięciu przycisku *Pobierz kursy NBP*).
