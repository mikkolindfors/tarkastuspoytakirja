# Tarkastuspöytäkirja

Selainpohjainen käyttöönottotarkastuspöytäkirja. Kaikki kentät ovat vapaaehtoisia. Lomake toimii staattisena sivuna, eikä tietoja lähetetä palvelimelle.

Avaa `index.html` paikallisen palvelimen kautta, esimerkiksi:

```bash
python3 -m http.server 8000
```

**Luo PDF** muodostaa pöytäkirjan selaimessa ja lataa sen koneelle. Perustiedot tallentuvat selaimeen ja palautuvat seuraavalla käynnillä. **Tyhjennä** kysyy varmistuksen ja tyhjentää muut kentät, lataukset ja allekirjoituksen, mutta jättää Perustiedot ennalleen. Valinnainen kansikuva ja asiakkaan logo tulevat PDF:n ensimmäiseksi sivuksi yhdessä Top Service -logon, yrityksen nimen ja kohteen nimen kanssa. Asiakkaan logo tulostuu kannen oikeaan alakulmaan. Täytetyt kentät, yrityksen logo, lisätyt kuvat ja niiden nimet tulevat PDF-tiedostoon. Pöytäkirjasivuilla on ylätunniste, jossa on yrityksen logo, sekä alatunniste ja sivunumerot. Jokainen arvo tulostuu lomakkeen oman kenttänimen kanssa; kohdan 12 päiväykset ja allekirjoitukset ryhmitellään tarkastuksen tekijöittäin. Kohdat 2, 3 ja 4 tulostuvat taulukkoina. Valinnaisten PDF-liitteiden sivut lisätään allekirjoituksen jälkeen lisäysjärjestyksessä. Tiedostoja ei lähetetä palvelimelle.
