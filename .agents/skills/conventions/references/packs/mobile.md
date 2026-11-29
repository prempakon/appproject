# Mobile pack: iOS, Android, React Native, Flutter

- **Unit.** Screen, feature module; what one feature may depend on.
- **Navigation.** Router, deep links, how a screen receives its arguments.
- **State and data.** Store, cache, offline: what works without network and
  how conflicts resolve when it returns.
- **API access.** Generated client or hand-written; retries; error display.
- **Permissions.** Camera, location, notifications: when asked, what happens
  on refusal.
- **Push notifications.** Provider, payload format, what a tap opens.
- **Over-the-air updates.** Allowed or not; what may change without a store
  release.
- **Releases.** Versioning, minimum OS, feature flags, forced update.
- **Tokens.** Source of truth; colour, spacing, type, radius; what counts
  as an arbitrary value.
- **Shared components.** Where they live; reuse, add a variant or wrap
  before writing a new one; whether features use the UI library directly.
- **Component shape.** File layout, props naming, how variants are
  written. Held by a template.
- **Theme.** Dark mode from tokens or ad hoc; screen sizes and tablets.
- **UI states.** One way each for loading, empty, error, toast, confirm.
- **Secure storage.** Where tokens and secrets are kept (Keychain,
  Keystore, secure storage), never in plain preferences.
- **Crash reporting.** Tool; what reaches it; no personal data.
- **Copy and i18n.** Where user-facing text lives; languages.
- **Accessibility.** Labels, dynamic type, contrast, screen reader.

- **Template shows.** A list, a form that saves, offline or error
  handling, and the loading, empty and error states.

Look and feel is design work, not a convention: no check proves it.
