# To do

Things found while reviewing the site that are worth fixing.

## Password protection
- [ ] **Set `SITE_PASSWORD` in Cloudflare** (Workers & Pages → two-hearts-one-sanon → Settings → Variables and Secrets, type Secret) before the next deploy.
- [ ] **Confirm how the Worker gets deployed** (connected to GitHub with Workers Builds, or deployed by hand) so the new `wrangler.jsonc` is what's used.
- [ ] **Make the GitHub repo private.** While it's public, anyone can see the photos, text and RSVP form link there without the password.
- [ ] **Password-protect the Tally form.** The form is hosted by Tally, so the site password alone doesn't stop someone who already has the form link (`tally.so/r/NqqyJG`). Turn on Tally's password setting for the form, or add a required first question with validation that only accepts the password.

## Quick fixes
- [ ] **Delete the duplicate photos in the root `images/` folder.** `images/ .jpg` and `images/ -2.jpg` are copies of `public/images/woodland-path.jpg` and `forest-reception.jpg`. The site never uses them.
- [ ] **Add link-preview tags and a browser-tab icon.** Add Open Graph tags (`og:title`, `og:description`, `og:image`, `og:url`) and a favicon to both pages so a shared link shows a photo and title instead of a bare URL.
- [ ] **Make the countdown use the venue's time zone.** `script.js` uses `new Date(2027, 4, 29)`, which is midnight in each guest's own time zone. Change it to a fixed time with a UTC offset (e.g. `new Date("2027-05-29T16:00:00-04:00")`) once the ceremony time is known.
- [ ] **Use the same stylesheet/script version on both pages.** `index.html` uses `?v=moonlit-forest-1` and `rsvp.html` uses `?v=moonlit-rsvp-2` (CSS) and `?v=moonlit-rsvp-1` (JS), so visitors download the same files twice.
- [ ] **Remove the repeated date in the countdown section.** "May 29, 2027" appears above the countdown and again in `#countdown-note` below it.

## Content to add when it's decided
- [ ] Venue and address
- [ ] Ceremony and reception times
- [ ] Schedule for the day
- [ ] Dress code
- [ ] Travel and hotel information
- [ ] Registry
- [ ] RSVP deadline
