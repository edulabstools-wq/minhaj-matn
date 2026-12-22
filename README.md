# حفظ متن المنهاج من ميراث النبوة

موقع لحفظ متن «المنهاج من ميراث النبوة»: قراءة، وتثبيت، وتسميع، مع البحث في المتن.

A static site with no build step: open `index.html`, or serve the folder.

- `matn.js`: the text (its format is described at the top of the file)
- `app.js`: the interface
- `style.css`: styles and responsive rules

After changing `app.js` or `style.css`, raise the `?v=` number in `index.html` so browsers fetch the new files.
Progress is kept in the reader's browser (localStorage), keyed by position in `matn.js`.
The progress page can save it to a file and restore it; restoring merges the file into what is already there.

- `assets/`: the logo and the Quran font
- `vendor/`: Preact + htm
