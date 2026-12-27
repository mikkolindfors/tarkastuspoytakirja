# Tarkastuspöytäkirja

Selainpohjainen käyttöönottotarkastuspöytäkirja. Kaikki kentät ovat vapaaehtoisia. Lomake toimii staattisena sivuna, eikä tietoja lähetetä palvelimelle.

Avaa `index.html` paikallisen palvelimen kautta, esimerkiksi:

```bash
python3 -m http.server 8000
```

**Luo PDF** muodostaa pöytäkirjan selaimessa ja lataa sen koneelle. Valinnainen kansikuva tulee PDF:n ensimmäiseksi sivuksi yhdessä logon, yrityksen nimen ja kohteen nimen kanssa. Täytetyt kentät, yrityksen logo, lisätyt kuvat ja niiden nimet tulevat PDF-tiedostoon. Valinnaisten PDF-liitteiden sivut lisätään allekirjoituksen jälkeen lisäysjärjestyksessä. Tiedostoja ei lähetetä palvelimelle.
