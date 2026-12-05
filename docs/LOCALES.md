# Locales — how they are built and how to add one

A **locale** is a language plus regional conventions: `es_MX` is Spanish (`es`) as used in Mexico (`MX`). v6 ships
five: `es_CL` (the base Spanish and the site default), `es_ES`, `es_MX`, `en_GB` (the base English) and `en_US`.

Everything about locales starts in one registry, `shared/i18n/locale-codes.ts`. The other files are typed as
`Record<LocaleCode, …>`, `Record<Language, …>` or `Record<CountryCode, …>`, so **after adding a code to the registry,
`yarn typecheck` lists every place that still needs it** — nothing is found by searching.

## The pieces

| Piece | File(s) | Keyed by |
|---|---|---|
| Registry: locales, languages, default locale per language, countries | `shared/i18n/locale-codes.ts` | — |
| Regional conventions: separators, dates, 12/24 h, phone prefix and example, address fields and postal-code pattern, clothing sizes, default currency | `shared/i18n/locales/<locale>.ts` + `shared/i18n/locale-profiles.ts` | locale |
| Base dictionary, one file per section | `shared/i18n/messages/<language>/*.ts` + `index.ts` | language |
| Regional vocabulary: **only** the texts that differ from the base | `shared/i18n/messages/regional/<locale>.ts` + `shared/i18n/dictionaries.ts` | locale |
| Month names | `shared/i18n/calendar.ts` | language |
| Currencies (code, decimals, symbol) | `shared/i18n/currencies.ts` | currency |
| Country → locale used for addresses | `shared/domain/address.ts` (`COUNTRY_LOCALES`) | country |
| Suggested stores | `shared/constants/stores.ts` | country |
| Site name and description per language | `.env` `SITE_NAME_<LANG>` / `SITE_DESCRIPTION_<LANG>`, `server/core/config/env-schema.ts` | language |
| Language switch (flag) | `app/utils/language-options.ts` | language |
| Database | nothing: `users.locale` and `category_names.language` only check the `xx_YY` / `xx` format | — |

How a text is found: regional override of the person's locale → base dictionary of its language → the key itself
(never in production: a unit test checks that every key exists in every language and that regional files only override
existing keys with the same `{placeholders}`).

How the locale is chosen: the person's profile → `ln-locale` cookie → `Accept-Language` → the site default
(`DEFAULT_LOCALE`). A language without a matching region uses `LANGUAGE_DEFAULT_LOCALES` (`es-PE` → `es_CL`).

Numbers, money and dates are formatted **without `Intl`**, from the profile, so the server and every browser print the
same characters (no hydration differences between Node and Safari/Chrome/Firefox).

## Adding a regional variant of an existing language (example: `es_AR`)

1. `locale-codes.ts`: append `'es_AR'` to `LOCALE_CODES` and `'AR'` to `COUNTRY_CODES`.
2. `locales/es-ar.ts`: copy the closest profile (`es-cl.ts`) and adapt it (`decimalSeparator: ','`,
   `groupSeparator: '.'`, phone `54`, currency `ARS`, address fields, sizes). Add it to `LOCALE_PROFILES`.
3. `messages/regional/es-ar.ts`: only the differing texts (*celular, computadora, remera, vos…*), typed
   `MessageOverrides`. Add it to `REGIONAL_OVERRIDES`.
4. A new currency (`ARS`): add it to `currencies.ts` with its decimals and symbol.
5. `COUNTRY_LOCALES` (`AR: 'es_AR'`), `STORES` (`AR: [...]`) and the country name in `address.countries` of every base
   dictionary.
6. Update the first test of `tests/unit/i18n.test.ts` (it pins the supported list on purpose), then
   `yarn typecheck && yarn test:unit`.

The new locale appears in *Settings → Regional format* and is negotiated from `Accept-Language: es-AR` automatically.

## Adding a language (example: Portuguese)

1. `locale-codes.ts`: add `'pt'` to `LANGUAGES` and `pt: 'pt_BR'` to `LANGUAGE_DEFAULT_LOCALES`; add `'pt_BR'` to
   `LOCALE_CODES` and `'BR'` to `COUNTRY_CODES`.
2. `messages/pt/`: copy `messages/en/`, translate each section; `index.ts` exports `pt: Messages` (TypeScript reports
   any missing key). Register it in `BASE_DICTIONARIES`.
3. Month names in `calendar.ts`; flag component and entry in `app/utils/language-options.ts`.
4. `SITE_NAME_PT` / `SITE_DESCRIPTION_PT` in the env schema (the site-text type requires them) and `.env.example`.
5. Then the regional steps above for `pt_BR` (profile, empty regional overrides, `BRL`, country, stores).
6. Category names: existing categories show the fallback text until the admin fills the new language in
   *Administration → Categories*.

## Removing a locale

Delete its code from the registry and let TypeScript list the entries to delete. People whose profile pointed to it
fall back to their language's default locale on the next request (the stored value is ignored if it is not a known
code).
