# UX guidelines

How the web app should look and feel, and why. Written for a mobile-first product that asks people aged 20 to 35 to meet strangers in person, every week. Each rule names the research or guideline behind it; when in doubt, test with real users (see the last section).

## 1. The real obstacle is fear, not the form

Joining a table of strangers feels risky. The interface must lower that fear before it asks for anything.

- **Say what happens, in order, before the signup.** "How it works" in three steps on the home page: tell us your style, we form the table, you just show up. People abandon onboarding when the value is not stated up front ([Clutch](https://clutch.co/resources/5-ways-to-improve-the-user-experience-of-mobile-app-onboarding), [Toptal](https://www.toptal.com/designers/ui/user-onboarding-best-practices)).
- **Use the research against the fear.** People underestimate how much a stranger liked them after a conversation, the "liking gap" (Boothby et al., _Psychological Science_, 2018), and expect talking to strangers to be less pleasant than it is (Epley & Schroeder, _JEP: General_, 2014). One short, sourced line on the home page does more than a paragraph of promises.
- **Show safety as facts, not adjectives.** Public venues, small groups (4 to 6), first names only, each person pays for their own order, a first meetup that is free. Safety is the first concern people raise about meeting strangers from an app ([participatory design study](https://par.nsf.gov/servlets/purl/10463397)).
- **Reveal the group gradually.** Date and place first, then who is coming and what the group has in common, then an ice-breaker. Each reveal answers the next worry ("will I fit in?") right before it comes up.

## 1b. Ask for the account and the payment at the reveal

Signup and the initial profile are free and ask for no account. When the group is formed, the person sees the day, the time, the neighbourhood and what the group has in common, with the venue and the faces blurred; finishing the account (Google or e-mail link) and paying reveals the rest. The ask comes after the person has invested time and seen that the group is real, and it also makes extra accounts worthless for getting a free meetup. Keep the teaser honest: what is shown before paying is true, and the price is visible before the ask.

## 2. Mobile first, thumb first

- One column, one main action per screen, and that action within thumb reach: a sticky bar at the bottom on small screens ([Smashing Magazine](https://www.smashingmagazine.com/2018/08/best-practices-for-mobile-form-design), [HubSpot](https://blog.hubspot.com/marketing/mobile-form-design)).
- Touch targets of at least 44 px (Apple HIG 44 pt, Material 48 dp; WCAG 2.2 SC 2.5.8 sets the floor at 24 px).
- Shorter is better: the signup keeps the six-question limit and only asks what matching needs now. The rest of the profile comes later, in other `stage`s.
- Group long choices so they scan: availability is a 7 × 4 grid with the day bands as columns, not 28 wrapped chips.
- Right keyboard for each field (`inputMode`, `autoComplete`), labels always visible, errors next to the field.

## 3. Progress and momentum

- Show progress as a bar that starts with some of it already filled: people persist more toward a goal when they start with some progress (Nunes & Drèze, _Journal of Consumer Research_, 2006, the endowed progress effect). Keep it honest: the head start stands for something real (choosing to join).
- A long, empty progress bar can scare people off ([Userpilot summary](https://userpilot.com/blog/progress-bar-psychology/)): two steps only, with the step name next to the bar.
- End with something that rewards the effort: a summary of the answers ("your character sheet") and what happens next, with a date.

## 4. Warm, legible look

- Light, warm background (cream), one warm brand colour (terracotta) for actions and one cool accent (teal) for information. Every text and colour pair meets WCAG AA (4.5:1 for body text).
- Semantic colour tokens (`canvas`, `surface`, `ink`, `muted`, `brand`…) in `src/index.css`, shared by the whole app. The admin area uses the same warm light theme, so the team sees what people see.
- Rounded cards, soft shadows, generous spacing; illustrations drawn in SVG, no stock photos of fake people.

## 5. Light RPG flavour, no points

The name ("Roll Party", "Full Party") already comes from tabletop games, so a light theme fits the brand. The research says how far to take it:

- Gamification works overall, but the effect depends on the context and the people, and some dislike the same elements others like, competition above all ([Hamari, Koivisto & Sarsa, HICSS 2014](https://fs-ise.github.io/literature-reviews-in-information-systems/papers/HamariKoivistoSarsa2014.html)).
- Points, badges and leaderboards can replace intrinsic motivation with extrinsic rewards (the overjustification effect); game elements that carry information the person cares about work better ([Nicholson, meaningful gamification](https://press.etc.cmu.edu/file/download/1558/84e1272c-84de-4113-879d-163093602d08)).

So:

- **Do:** dice and table motifs in the illustrations; "party" for the group; a "character sheet" that reflects the person's own answers; a playful title per person derived from their favourite game style, gender-neutral.
- **Don't:** points, levels, streaks, leaderboards, rankings of people, or anything that compares people. The audience includes beginners ("barely any, I want to learn"), and the goal is belonging, not winning.
- **Keep the plain words where it matters.** Buttons, dates, places, prices and safety information stay literal; the theme lives in titles, empty states and decoration.

## 6. Motion that explains, never decorates

- The group card expands into the full view with a container transform: the card itself grows into the page, so people see where the details came from ([Material motion system](https://m2.material.io/design/motion/the-motion-system.html)). In the browser this is the View Transitions API, with a plain swap where it is not supported ([React Router](https://reactrouter.com/how-to/view-transitions), [Chris Coyier](https://chriscoyier.net/2023/04/11/expanding-grid-cards-with-view-transitions/)).
- Short (200 to 350 ms), and off when the person asks for less motion (`prefers-reduced-motion`; React does not turn animations off by itself, see the [ViewTransition docs](https://react.dev/reference/react/ViewTransition)).
- Attention goes to one thing at a time: on the home page of the demo, a single "your party is ready" card with the date and the faces of the group, not a feed.

## 7. Test before believing any of this

Interventions against loneliness built without users can backfire, and access to social technology alone does not reduce loneliness ([JMIR Formative Research, 2023](https://formative.jmir.org/2023/1/e42172/PDF)). Every rule above is a starting hypothesis: watch five people from the target audience use the demo on their phones, and measure the funnel (home → signup step 1 → step 2 → done) once real traffic exists.
