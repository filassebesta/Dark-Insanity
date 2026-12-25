# Portréty vládce podle věku: objednávka pro Gemini

Vládce má na každém stupni (sedlák, svobodník, drobný šlechtic, významný
šlechtic, král, císař) **tři tváře podle věku**. Hra je střídá sama, jak vládce
stárne:

| Období | Věk | Soubor | Stav |
|---|---|---|---|
| mladý | do 29 let | `ruler_<stupeň>_<pohlaví>_young.jpg` | ❌ chybí všech 12 |
| zralý | 30–49 let | `ruler_<stupeň>_<pohlaví>.jpg` | ✅ všech 12 hotových |
| starý | od 50 let | `ruler_<stupeň>_<pohlaví>_old.jpg` | ✅ 8 hotových, ❌ chybí 4 (šlechtici) |

Příklad: král v 18 letech má mladou tvář, ve 30 zralou, v 50 starou.

Dokud mladý nebo starý obrázek chybí, hra ukáže zralý (nic se nerozbije).
Logika je ve `js/character.js` (`ageStage`, `rulerPortraitCandidates`).

**Celkem chybí 16 obrázků v 6 dávkách (jedna dávka = jeden stupeň).**

| Stav | Dávka | Stupeň (`<stupeň>`) | Mladý | Starý | Přilož do Gemini |
|---|---|---|---|---|---|
| ❌ | V1 | sedlák (`peasant`) | 2 | (hotové) | `ruler_peasant_male.jpg`, `ruler_peasant_female.jpg` |
| ❌ | V2 | svobodník (`freeman`) | 2 | (hotové) | `ruler_freeman_male.jpg`, `ruler_freeman_female.jpg` |
| ❌ | V3 | drobný šlechtic (`minor_noble`) | 2 | 2 | `ruler_minor_noble_male.jpg`, `ruler_minor_noble_female.jpg` |
| ❌ | V4 | významný šlechtic (`noble`) | 2 | 2 | `ruler_noble_male.jpg`, `ruler_noble_female.jpg` |
| ❌ | V5 | král (`king`) | 2 | (hotové) | `ruler_king_male.jpg`, `ruler_king_female.jpg` |
| ❌ | V6 | císař (`emperor`) | 2 | (hotové) | `ruler_emperor_male.jpg`, `ruler_emperor_female.jpg` |

**Jak na to:**

1. Do Gemini **přilož oba obrázky** ze sloupce „Přilož“ (jsou v `assets/portraits/`).
   Díky nim vyjde stejný člověk, jen v jiném věku.
2. Zkopíruj celý blok dávky a pošli ho.
3. Obrázky stáhni a nahraj na GitHub do `assets/_incoming/`. Názvy nemusí sedět,
   roztřídím je a zpracuju (ořez na 4:5, JPG).

---

## Dávka V1: Sedlák a sedlačka (2 ks)

Přilož: `ruler_peasant_male.jpg`, `ruler_peasant_female.jpg`

```
I attach two reference portraits: the first is a man, the second is a woman.
Paint the SAME two people at a different age. Keep each person's face
structure, eye colour, hair colour (greying only where asked), clothing,
pose, framing, lighting and background exactly as in the reference, so the
new picture can replace the reference in a game without looking like a
different person.

Generate one separate image for each line below. Each line has a file name
and a description. Return every image as its own file named exactly as the
file name. Do not combine images into a grid or sprite sheet.

Format: aspect ratio 4:5, 1024 x 1280. A waist-up portrait, the face in the
upper third, looking slightly past the viewer, plain dark background with a
soft warm glow behind the head.

Style for every image: painted in the style of a dark-fantasy narrative RPG,
muted oil painting with visible loose brushwork and subtle canvas texture,
desaturated earthy palette of ochre, rust, olive green and dusty slate blue,
soft chiaroscuro lighting, late-medieval Central European (Bohemian)
setting of the 14th century, realistic proportions, similar in mood to
"The Life and Suffering of Sir Brante". Avoid: anime, cartoon, 3D render,
photography, oversaturated colours, airbrushed digital art, any text,
letters, watermark or signature.

Images:
ruler_peasant_male_young.jpg — The man from the first reference at about 19 years old: a lean young farmhand with smooth sun-browned skin, only a thin first beard, the same plain patched peasant clothes a little too big for him, an eager but wary look.
ruler_peasant_female_young.jpg — The woman from the second reference at about 18 years old: a young peasant girl with a fresh round face, rosy cheeks from field work, the same headscarf and patched dress, a shy determined look.
```

---

## Dávka V2: Svobodník a svobodnice (2 ks)

Přilož: `ruler_freeman_male.jpg`, `ruler_freeman_female.jpg`

```
I attach two reference portraits: the first is a man, the second is a woman.
Paint the SAME two people at a different age. Keep each person's face
structure, eye colour, hair colour (greying only where asked), clothing,
pose, framing, lighting and background exactly as in the reference, so the
new picture can replace the reference in a game without looking like a
different person.

Generate one separate image for each line below. Each line has a file name
and a description. Return every image as its own file named exactly as the
file name. Do not combine images into a grid or sprite sheet.

Format: aspect ratio 4:5, 1024 x 1280. A waist-up portrait, the face in the
upper third, looking slightly past the viewer, plain dark background with a
soft warm glow behind the head.

Style for every image: painted in the style of a dark-fantasy narrative RPG,
muted oil painting with visible loose brushwork and subtle canvas texture,
desaturated earthy palette of ochre, rust, olive green and dusty slate blue,
soft chiaroscuro lighting, late-medieval Central European (Bohemian)
setting of the 14th century, realistic proportions, similar in mood to
"The Life and Suffering of Sir Brante". Avoid: anime, cartoon, 3D render,
photography, oversaturated colours, airbrushed digital art, any text,
letters, watermark or signature.

Images:
ruler_freeman_male_young.jpg — The man from the first reference at about 20 years old: a young free farmer, smooth face with a short sparse beard, the same sturdy clothes of a free man, standing straight with new-found pride.
ruler_freeman_female_young.jpg — The woman from the second reference at about 19 years old: a young free farmer's wife with a smooth face and bright eyes, the same clothes, a proud and hopeful expression.
```

---

## Dávka V3: Drobný šlechtic a šlechtična (4 ks)

Přilož: `ruler_minor_noble_male.jpg`, `ruler_minor_noble_female.jpg`

```
I attach two reference portraits: the first is a man, the second is a woman.
Paint the SAME two people at a different age. Keep each person's face
structure, eye colour, hair colour (greying only where asked), clothing,
pose, framing, lighting and background exactly as in the reference, so the
new picture can replace the reference in a game without looking like a
different person.

Generate one separate image for each line below. Each line has a file name
and a description. Return every image as its own file named exactly as the
file name. Do not combine images into a grid or sprite sheet.

Format: aspect ratio 4:5, 1024 x 1280. A waist-up portrait, the face in the
upper third, looking slightly past the viewer, plain dark background with a
soft warm glow behind the head.

Style for every image: painted in the style of a dark-fantasy narrative RPG,
muted oil painting with visible loose brushwork and subtle canvas texture,
desaturated earthy palette of ochre, rust, olive green and dusty slate blue,
soft chiaroscuro lighting, late-medieval Central European (Bohemian)
setting of the 14th century, realistic proportions, similar in mood to
"The Life and Suffering of Sir Brante". Avoid: anime, cartoon, 3D render,
photography, oversaturated colours, airbrushed digital art, any text,
letters, watermark or signature.

Images:
ruler_minor_noble_male_young.jpg — The man from the first reference at about 20 years old: a young knight of a small house, smooth face, short dark beard just growing in, the same clothes, a confident but untested look.
ruler_minor_noble_female_young.jpg — The woman from the second reference at about 18 years old: a young lady of a small noble house, smooth face, the same dress and headdress, a curious and slightly guarded look.
ruler_minor_noble_male_old.jpg — The man from the first reference at about 62 years old: deep wrinkles, grey thinning hair and a grey beard, a weathered tired face of an old knight, the same clothes worn and faded.
ruler_minor_noble_female_old.jpg — The woman from the second reference at about 60 years old: a wrinkled face, grey hair under the same headdress, a calm stern look of an old lady of the house, the same dress, faded.
```

---

## Dávka V4: Významný šlechtic a šlechtična (4 ks)

Přilož: `ruler_noble_male.jpg`, `ruler_noble_female.jpg`

```
I attach two reference portraits: the first is a man, the second is a woman.
Paint the SAME two people at a different age. Keep each person's face
structure, eye colour, hair colour (greying only where asked), clothing,
pose, framing, lighting and background exactly as in the reference, so the
new picture can replace the reference in a game without looking like a
different person.

Generate one separate image for each line below. Each line has a file name
and a description. Return every image as its own file named exactly as the
file name. Do not combine images into a grid or sprite sheet.

Format: aspect ratio 4:5, 1024 x 1280. A waist-up portrait, the face in the
upper third, looking slightly past the viewer, plain dark background with a
soft warm glow behind the head.

Style for every image: painted in the style of a dark-fantasy narrative RPG,
muted oil painting with visible loose brushwork and subtle canvas texture,
desaturated earthy palette of ochre, rust, olive green and dusty slate blue,
soft chiaroscuro lighting, late-medieval Central European (Bohemian)
setting of the 14th century, realistic proportions, similar in mood to
"The Life and Suffering of Sir Brante". Avoid: anime, cartoon, 3D render,
photography, oversaturated colours, airbrushed digital art, any text,
letters, watermark or signature.

Images:
ruler_noble_male_young.jpg — The man from the first reference at about 21 years old: a young lord in the same fur-trimmed velvet robe and gold chain, smooth face, short neat beard, an ambitious slightly arrogant look.
ruler_noble_female_young.jpg — The woman from the second reference at about 19 years old: a young noblewoman with a smooth face in the same rich dress, an alert, proud expression.
ruler_noble_male_old.jpg — The man from the first reference at about 63 years old: deep lines, white-grey hair and a grey beard, heavy-lidded shrewd eyes of an old magnate, the same fur-trimmed robe and gold chain.
ruler_noble_female_old.jpg — The woman from the second reference at about 61 years old: a wrinkled dignified face, silver-grey hair, sharp knowing eyes of an old matriarch, the same rich dress.
```

---

## Dávka V5: Král a královna (2 ks)

Přilož: `ruler_king_male.jpg`, `ruler_king_female.jpg`

```
I attach two reference portraits: the first is a man, the second is a woman.
Paint the SAME two people at a different age. Keep each person's face
structure, eye colour, hair colour (greying only where asked), clothing,
pose, framing, lighting and background exactly as in the reference, so the
new picture can replace the reference in a game without looking like a
different person.

Generate one separate image for each line below. Each line has a file name
and a description. Return every image as its own file named exactly as the
file name. Do not combine images into a grid or sprite sheet.

Format: aspect ratio 4:5, 1024 x 1280. A waist-up portrait, the face in the
upper third, looking slightly past the viewer, plain dark background with a
soft warm glow behind the head.

Style for every image: painted in the style of a dark-fantasy narrative RPG,
muted oil painting with visible loose brushwork and subtle canvas texture,
desaturated earthy palette of ochre, rust, olive green and dusty slate blue,
soft chiaroscuro lighting, late-medieval Central European (Bohemian)
setting of the 14th century, realistic proportions, similar in mood to
"The Life and Suffering of Sir Brante". Avoid: anime, cartoon, 3D render,
photography, oversaturated colours, airbrushed digital art, any text,
letters, watermark or signature.

Images:
ruler_king_male_young.jpg — The man from the first reference at about 19 years old: a very young king with a smooth face and only a light first beard, the same crown that looks a little heavy on him, the same ermine-trimmed velvet robe and chain, an uncertain but determined look.
ruler_king_female_young.jpg — The woman from the second reference at about 18 years old: a very young queen with a smooth face, the same crown and royal robe, a serious look beyond her years.
```

---

## Dávka V6: Císař a císařovna (2 ks)

Přilož: `ruler_emperor_male.jpg`, `ruler_emperor_female.jpg`

```
I attach two reference portraits: the first is a man, the second is a woman.
Paint the SAME two people at a different age. Keep each person's face
structure, eye colour, hair colour (greying only where asked), clothing,
pose, framing, lighting and background exactly as in the reference, so the
new picture can replace the reference in a game without looking like a
different person.

Generate one separate image for each line below. Each line has a file name
and a description. Return every image as its own file named exactly as the
file name. Do not combine images into a grid or sprite sheet.

Format: aspect ratio 4:5, 1024 x 1280. A waist-up portrait, the face in the
upper third, looking slightly past the viewer, plain dark background with a
soft warm glow behind the head.

Style for every image: painted in the style of a dark-fantasy narrative RPG,
muted oil painting with visible loose brushwork and subtle canvas texture,
desaturated earthy palette of ochre, rust, olive green and dusty slate blue,
soft chiaroscuro lighting, late-medieval Central European (Bohemian)
setting of the 14th century, realistic proportions, similar in mood to
"The Life and Suffering of Sir Brante". Avoid: anime, cartoon, 3D render,
photography, oversaturated colours, airbrushed digital art, any text,
letters, watermark or signature.

Images:
ruler_emperor_male_young.jpg — The man from the first reference at about 24 years old: a young emperor with a smooth face and a short dark beard, the same imperial crown and robes, a cold self-assured gaze.
ruler_emperor_female_young.jpg — The woman from the second reference at about 22 years old: a young empress with a smooth face, the same imperial crown and robes, a composed, commanding look.
```
