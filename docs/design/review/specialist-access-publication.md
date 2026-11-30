# Specialist access and publication

Specialists have a persistent **Мои услуги** bottom navigation destination. It also remains selected while editing projects, portfolio photos, or service area. Existing customer destinations are unchanged.

1. An active, non-exhausted specialist grant with `publish_profile` is required before the editor or portfolio is opened. The activation screen links to existing paid/rewarded subscription choices. Customer-only, expired, and future-dated grants do not qualify.
2. Incomplete forms offer **Сохранить черновик** without requiring publication validation. The server stores allowlisted string fields in an owner/country-scoped `specialist_draft`, not public contractor content. It is removed from the editable draft view after successful publication and anonymized at account deletion.
3. **Опубликовать** saves validated service fields and publishes using the returned current version. Only a successful publication opens the blocking confirmation that the profile is available to customers. Failed requests retain the form and display an error.
4. Editing and publishing services/projects are also protected on the server. The legacy `mobile-free-v1` header permits browsing only and cannot bypass paid business actions. New offers and invitation acceptance require a published specialist profile. Existing chats, completed work, deletion, and pausing service availability remain available.

Existing grants from supported subscriptions, rewarded access, administrative grants, and configured promotions retain their validity; no financial configuration or provider credentials are changed.

## Presence

The authenticated presence endpoint adds nullable `last_seen_at` from the user's persisted activity. It retains same-country, blocking, active-account, and staff privacy checks. Shared profile/order/chat status displays elapsed minutes/hours/days or yesterday for customers and specialists. Missing history remains unknown rather than a fabricated timestamp. UTC timestamps are compared as instants, independent of the device's timezone. Connected users remain online; a failed refresh does not retain a stale online claim.

## Isolated regression checks

- `node --test services/api/test/specialist-subscription.test.cjs services/api/test/presence-activity.test.cjs`
- `bash scripts/flutter-mobile.sh test --no-pub test/specialist_publication_form_test.dart test/specialist_publication_flow_test.dart test/presence_status_test.dart test/oct28_navigation_test.dart --reporter expanded`

The fixtures explicitly provision specialist access where lifecycle tests require it. They do not contact banks or advertising networks or create production users/purchases/messages.
