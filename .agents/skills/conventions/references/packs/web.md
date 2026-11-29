# Web pack: Next.js, Remix, SPA, server-rendered apps

- **Unit.** Route, feature slice, component folder; what a page may import.
- **Rendering.** SSR, static or client-only; per route or for the whole app.
- **Routing and URLs.** Route naming; how params and query strings are
  passed.
- **Server and client.** What runs where; which modules must never reach a
  client bundle; where data is fetched. When the framework has its own
  server (Nuxt, Next, Remix) and there is also an API, whether it may have
  server routes at all, so it does not become a second backend by accident.
- **API access.** One client, generated or hand-written; how its errors are
  shown to the user; cache lifetime, invalidation, optimistic updates.
- **Forms and validation.** Library, where schemas live, shared with the API
  or not.
- **State.** Server cache, URL state, local state; what is allowed globally.
- **Auth.** How a route is protected; one visible list of public routes.
- **Tokens.** Source of truth (design file, tokens file, Tailwind config),
  generated or hand-kept; colour, spacing, type, radius, shadow, z-index,
  motion; what counts as an arbitrary value (raw hex, px, `[...]` class).
- **Shared components.** Where they live; reuse, add a variant or wrap
  before writing a new one; when a feature component moves to shared (a
  second feature needs it); state, data fetching and permission checks stay
  out of shared components, passed in as props.
- **UI library.** Which one sits underneath; whether features import it
  directly or only through the shared folder.
- **Component shape.** File layout (props type, variants, test, story);
  props naming (`variant`, `size`), `className` passthrough, how variants
  are written (cva, map). Held by a template.
- **Styling method.** One way (utility classes, CSS modules, CSS-in-JS);
  how classes are merged.
- **Theme and breakpoints.** Dark mode from tokens or ad hoc; one
  breakpoint set; mobile-first or not.
- **Accessibility.** The minimum each screen meets: labels, focus,
  contrast, keyboard; which lint or test checks it.
- **UI states.** One way each for loading, empty, error, toast, confirm
  dialog.
- **Errors and not-found.** One error boundary and not-found pattern for
  every route.
- **Tables and lists.** How paging, sorting and filtering work on screen;
  whether they live in the URL.
- **Performance.** Bundle size budget, what is lazy-loaded, image handling.
- **SEO and metadata.** Titles, social tags, sitemap; only for public pages.
- **Analytics.** Tool, event naming, consent.
- **Frontend tests.** Component, end-to-end, stories; what each screen ships
  with.
- **Embedded surfaces.** Webviews, LIFF, iframes: what differs there.
- **Icons and images.** Which icon set and how it is imported; the image
  component.
- **Copy and i18n.** Where user-facing text lives; languages; whether raw
  strings in markup are allowed.

- **Template shows.** A list, a form that saves and then refreshes, an
  error from the API shown to the user, and the loading, empty and error
  states.

Look and feel (palette choice, layout rhythm, visual style) is design work,
not a convention: no check proves it. Leave it to the design system's owner.
