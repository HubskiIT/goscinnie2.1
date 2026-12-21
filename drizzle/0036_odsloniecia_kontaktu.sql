-- Dwa nowe cele licznika: odsłonięcie numeru telefonu i adresu e-mail.
--
-- PROBLEM. Od 10 do 21 grudnia 2026 `przejscia` zebrały 3109 kliknięć przy
-- 12 kontach i 5 zapytaniach, po równo u każdej z 268 firm. To ruch robotów
-- chodzących po odnośnikach `/wyjscie/...`, którego sito z `lib/boty.ts` nie
-- łapie w całości, bo część robotów podaje się za zwykłą przeglądarkę.
-- Takiej liczby nie wolno pokazać lokalowi.
--
-- ROZWIĄZANIE. Numer i e-mail pojawiają się dopiero po naciśnięciu przycisku,
-- a licznik rośnie w akcji formularza (POST). Robot chodzący po odnośnikach
-- nie wysyła formularzy, więc go nie podbija.
--
-- DLACZEGO NOWE CELE, A NIE STARY `telefon`. Stare wiersze są zanieczyszczone
-- i nie da się z nich odsiać ludzi. Osobna nazwa daje licznik czysty od
-- pierwszego dnia, bez kasowania czegokolwiek (zasada 5).

ALTER TABLE "przejscia" DROP CONSTRAINT "przejscia_cel_ze_slownika";--> statement-breakpoint

ALTER TABLE "przejscia" ADD CONSTRAINT "przejscia_cel_ze_slownika"
  CHECK ("cel" IN ('strona', 'telefon', 'mapa', 'impreza', 'pokaz_telefon', 'pokaz_email'));
