# Trip Trap Kort

Tre djur och tre prickkort, alla vända uppåt. Barnet drar (eller trycker) ihop det djur som hör
ihop med kortet som har **lika många prickar** — samma mängd i två olika uppställningar. Rätt par
flyger ner i korgen med ett pling, fel par skakar vänligt och får en ny chans. Tre omgångar ger
tre stjärnor.

- Ålder: 4–7 år. Nästan ingen text, stora kort, pekhjälp efter tio sekunders tvekan.
- Tränar: **sifferkänsla** — att se *hur många* utan att räkna (subitizing), och att koppla samma
  mängd till olika bilder (tre harar = tre prickar i rad = tre prickar i ring).
- Ingen förlust: fel par kostar ingenting, inga minuspoäng, ingen tidspress.
- Teknik: `index.html` + `app.js`, allt ritat i canvas, ljud via WebAudio, röst via
  inspelade mp3-filer (Shipholm TTS), service worker för offline. Inga beroenden, inget byggsteg.
- Live: https://triptrapkort.shipholm.dev/

## Filer

| Fil | Innehåll |
| --- | --- |
| `index.html` | skalet, manifest, service worker |
| `app.js` | spelet (rundor, kort, ritning av djur och prickar, ljud, testkrok `window.__tk`) |
| `kotten.js` | maskoten Kotten, kopierad från `verktyg/kotten/` |
| `larare.html` | lärarsida med Lgr22-koppling |
| `sw.js` | cache-first, offline efter första besöket |

## Rundorna

| Omgång | Antal | Djur |
| --- | --- | --- |
| 1 | 1, 2, 3 | hare, fågel, räv |
| 2 | 2, 3, 4 | groda, mus, hare |
| 3 | 1, 4, 5 | igelkott, fågel, räv |

Antalen är olika inom varje omgång, så varje kort har exakt en partner. Prickkortens uppställning
slumpas mellan tärning (2, 3, 4, 5), rad och ring — samma antal ser olika ut varje gång, vilket är
hela poängen: barnet ska känna igen mängden, inte en viss bild.

## Testkroken

```js
__tk.state()                 // kort, val, korg, hjälp, fel
__tk.play()                  // hoppa förbi startskärmen
__tk.tapKort(id)             // tryck på ett kort
__tk.dragKort(id, id2)       // dra ett kort ovanpå ett annat
__tk.auto()                  // spela igenom hela omgången automatiskt
__tk.step(ms)                // spola tiden (animationer, hjälp)
__tk.layout()                // räkna om layouten efter en storleksändring
```
