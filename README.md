# Study Fox

SAT preparation web app. Plain HTML, CSS and JavaScript, no build step.

## Structure

    index.html      page markup; loads everything below in order
    css/            styles
    js/config/      demo, Google sign-in and Supabase settings
    js/data/        question banks and images
    js/app/         main application bundle (compiled, minified)
    js/features/    XP, support, reminders, UI fixes
    js/ml/          ML lab, answer predictor, DKT model
    js/vendor/      ONNX Runtime Web

The numbers in file names show the load order. Later files override earlier ones,
so keep the order of the tags in `index.html`.

## Run locally

    python3 -m http.server 8000

Open http://localhost:8000. Opening `index.html` by double click does not work
(the app bundle is an ES module).

## Publish with GitHub Pages

Settings → Pages → Deploy from a branch → `main`, folder `/ (root)`.
Add the published URL to the Google OAuth origins and the Supabase redirect URLs.

## Not included

`sw.js` and the `sfvoice/` audio folder are referenced by the app but were not part
of the source file. Copy them into the root if you have them.
