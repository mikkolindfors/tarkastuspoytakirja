# Tarkastuspöytäkirja

Selainpohjainen käyttöönottotarkastuspöytäkirja. Kaikki kentät ovat vapaaehtoisia. Lomake toimii staattisena sivuna, eikä tietoja lähetetä palvelimelle.

Avaa `index.html` paikallisen palvelimen kautta, esimerkiksi:

```bash
python3 -m http.server 8000
```

**Luo PDF** muodostaa pöytäkirjan selaimessa ja lataa sen koneelle. Perustiedot tallentuvat selaimeen kirjoitettaessa ja palautuvat seuraavalla käynnillä. **Tyhjennä** kysyy varmistuksen, tyhjentää muut kentät, lataukset ja allekirjoituksen ja poistaa selaimeen tallennetun lomakkeen, mutta jättää Perustiedot ennalleen. Valinnainen kansikuva ja asiakkaan logo tulevat PDF:n ensimmäiseksi sivuksi yhdessä Top Service -logon, yrityksen nimen ja kohteen nimen kanssa. Asiakkaan logo tulostuu kannen oikeaan alakulmaan. Täytetyt kentät, yrityksen logo, lisätyt kuvat ja niiden nimet tulevat PDF-tiedostoon. Pöytäkirjasivuilla on ylätunniste, jossa on yrityksen logo, sekä alatunniste ja sivunumerot. Jokainen arvo tulostuu lomakkeen oman kenttänimen kanssa; kohdan 12 päiväykset ja allekirjoitukset ryhmitellään tarkastuksen tekijöittäin. Kohdat 2, 3 ja 4 tulostuvat taulukkoina. Valinnaisten PDF-liitteiden sivut lisätään allekirjoituksen jälkeen lisäysjärjestyksessä. Tiedostoja ei lähetetä palvelimelle.

## Tallenna ja automaattinen palautus

**Tallenna** tallentaa koko lomakkeen tähän selaimeen (IndexedDB): kaikki kentät, kansikuvan, asiakkaan logon, lisätyt kuvat nimineen, allekirjoituksen ja PDF-liitteet. Tallennettu lomake palautuu automaattisesti, kun sivu avataan uudelleen, vaikka selain olisi välillä suljettu.

- Tallennuksia on yksi. Uusi tallennus korvaa edellisen.
- Muutokset eivät tallennu itsestään Perustietoja lukuun ottamatta. Paina **Tallenna** uudelleen muokkauksen jälkeen.
- Jos Perustietoja on muutettu tallennuksen jälkeen, viimeksi kirjoitetut Perustiedot jäävät voimaan.
- Tallennus on laite- ja selainkohtainen. Se katoaa, jos selaimen sivustotiedot poistetaan tai sivua käytetään yksityisessä ikkunassa. Selain voi poistaa sen myös itse: esimerkiksi Safari voi tehdä niin, jos sivua ei käytetä noin viikkoon. Säilytä tärkeä keskeneräinen pöytäkirja myös PDF:nä.

## Tuo

**Tuo** avaa tällä sovelluksella luodun PDF:n takaisin muokattavaksi. Kaikki kentät, kuvat nimineen, allekirjoitus ja PDF-liitteet palautuvat lomakkeelle. Näin myös keskeneräisen pöytäkirjan voi siirtää laitteelta toiselle: paina puhelimessa **Luo PDF**, siirrä tiedosto tietokoneelle ja valitse se siellä **Tuo**-painikkeella.

- Tuonti korvaa lomakkeen nykyiset tiedot ja selaimeen tallennetun lomakkeen. Sovellus kysyy varmistuksen, jos lomakkeella on jo tietoja.
- **Luo PDF** upottaa lomakkeen tiedot PDF:n sisään liitetiedostona `tarkastuspoytakirja-lomaketiedot.bin`. Tietoja ei päätellä PDF:n näkyvästä tekstistä.
- Ennen tätä toimintoa luotuja PDF-tiedostoja ja muiden ohjelmien PDF-tiedostoja ei voi tuoda. Tiedot voivat kadota myös, jos PDF tulostetaan uudeksi PDF:ksi tai käsitellään ohjelmalla, joka poistaa liitetiedostot.
- PDF on aiempaa suurempi, koska alkuperäiset kuvat ja PDF-liitteet ovat mukana myös upotettuina.
- Upotetut kuvat ovat alkuperäisiä tiedostoja, joten PDF:n saaja voi nähdä myös niiden metatiedot, kuten puhelimen kuvaan tallentaman sijainnin.

Tallennus ja tuonti tapahtuvat kokonaan selaimessa.
