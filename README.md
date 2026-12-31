# TWO PEAS — One Braincell Club

A mobile-friendly static couple quiz website. The HTML, CSS, and JavaScript are contained in `index.html`.

## Hosting
Connect this repository to Cloudflare Pages. Use the repository root as the build directory and leave the build command blank.

## Backend
The front end calls the Supabase Edge Function:
`https://iyrgaowgxvysnvfamnsi.supabase.co/functions/v1/couple-game`

It uses the public publishable key in the browser. Never put a Supabase service-role key in this file. Test room creation, joining, submission, reveal, and admin access against the deployed Edge Function before sharing the site widely. Admin access also requires the authenticated account to be granted a row in `public.game_admins`.

## Status
Foundation build. End-to-end backend behavior has not yet been verified.
