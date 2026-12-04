# FocusForge – Zugang einrichten (ganz ohne Kellerkind-Wissen)

Du brauchst nur **ein Supabase-Projekt**. Das dauert ~2 Minuten. Ich brauche danach genau **zwei Zeilen** von dir.

## 1. Projekt anlegen

1. Gehe auf **supabase.com** und melde dich mit GitHub an (denselben Account wie hier).
2. Klicke auf **„New project"**.
3. Name: `focusforge` (beliebig).
4. Database-Passwort: Irgendwas sicheres, das du dir **nicht** merken musst (du brauchst es nie wieder).
5. Region: die, die dir am nächsten ist (z. B. Frankfurt / Central EU).
6. **Create new project** klicken. 1–2 Minuten warten, bis es bereit ist.

## 2. Die zwei Zeilen holen

Links im Menü auf das **Zahnrad (⚙️ Project Settings)** → **API**.

- **Project URL** → kopieren (sieht so aus: `https://abcdefghijklmnopqrst.supabase.co`)
- **anon public** Key → kopieren (lang, beginnt mit `eyJ...`)

⚠️ **Niemals** den `service_role` Key nehmen! Nur **anon / public**.

Schick mir diese zwei Zeilen. Ich trage sie in `js/config.js` ein – dann ist der Zugang in der App sichtbar.

## 3. Tabelle anlegen (SQL)

Links auf **SQL Editor** → **New query** → das hier rein kopieren → **Run**:

```sql
create table if not exists ff_state (
  user_id uuid primary key references auth.users(id) on delete cascade,
  data jsonb not null,
  updated_at timestamptz default now()
);

alter table ff_state enable row level security;

create policy "Eigene Daten lesen"
  on ff_state for select using (auth.uid() = user_id);

create policy "Eigene Daten schreiben"
  on ff_state for insert with check (auth.uid() = user_id);

create policy "Eigene Daten aktualisieren"
  on ff_state for update using (auth.uid() = user_id);

grant all on ff_state to authenticated;
```

⚠️ Die letzte Zeile (GRANT) ist wichtig – ohne sie bekommt der eingeloggte User **403**.

Das heißt auf Deutsch: **Jeder sieht nur seine eigenen Daten.** Sonst nichts.

## 4. Bestätigung abschalten (wichtig!)

⚙️ **Authentication** → **Providers** → **Email** → den Schalter bei **„Confirm email" AUS** machen.

Dann gibt's keine Bestätigungsmail – genau wie gewünscht.

## 5. Inaktive Accounts (optional, später)

⚙️ **Authentication** → **Settings** → unten bei *“Clean up inactive users"* → z. B. **90 Tage** einstellen. Das sind die Datenleichen, die du nicht brauchst.

## Was die App dann macht

- **🔑 Mein Zugang** erscheint im Dropdown (vorher unsichtbar)
- Anlegen mit E-Mail + Passwort – **ohne Bestätigung**
- Beim Anlegen: Zugangskarte einmalig sichtbar („Aufschreiben – nicht wiederherstellbar")
- Daten werden hochgeladen / übernommen, wenn man sich anmeldet
- Wer keinen Zugang will: merkt nichts davon, alles bleibt lokal

## Was NOCH nicht drin ist

- Die **Willkommenmail** (die steht jetzt als Karte in der App – klarer als eine Mail). Später mit einem Resend-Key ergänzbar.
- Das ist Absicht: kein Lead, kein Marketing, kein Tracking.
