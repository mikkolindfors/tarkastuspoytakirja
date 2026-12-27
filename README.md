# Tarkastuspöytäkirja

Selainpohjainen käyttöönottotarkastuspöytäkirja. Kaikki kentät ovat vapaaehtoisia. Lomake toimii staattisena sivuna, eikä tietoja lähetetä palvelimelle.

Avaa `index.html` paikallisen palvelimen kautta, esimerkiksi:

```bash
python3 -m http.server 8000
```

**Luo PDF** muodostaa pöytäkirjan selaimessa ja lataa sen koneelle. **Tyhjennä** kysyy varmistuksen ja tyhjentää sitten kaikki kentät, lataukset ja allekirjoituksen. Valinnainen kansikuva ja asiakkaan logo tulevat PDF:n ensimmäiseksi sivuksi yhdessä Top Service -logon, yrityksen nimen ja kohteen nimen kanssa. Asiakkaan logo tulostuu kannen oikeaan alakulmaan. Täytetyt kentät, yrityksen logo, lisätyt kuvat ja niiden nimet tulevat PDF-tiedostoon. Valinnaisten PDF-liitteiden sivut lisätään allekirjoituksen jälkeen lisäysjärjestyksessä. Tiedostoja ei lähetetä palvelimelle.
