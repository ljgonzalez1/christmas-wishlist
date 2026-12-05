/**
 * Every tunable number of the app (delays, limits, sizes, intervals…), grouped by the file that uses it. Change a
 * value here; the code keeps referring to it by the same name. Facts (units, protocol numbers) stay in the code.
 * Domain limits live next door: limits.ts, passwords.ts, alerts.ts, storage.ts, http.ts, media.ts.
 */
export const TUNING = {
  /** app/app.vue */
  appApp: {
    SHORT_NAME_MAX_LENGTH: 14,
  },
  /** app/components/admin/passwords/CharacterClassRuleEditor.vue (16.13.1: keys name the area, not the file path) */
  passwordClassEditor: {
    SLIDER_MAX: 10,
  },
  /** app/components/admin/passwords/PasswordRulesEditor.vue */
  appComponentsAdminPasswordsPasswordRulesEditor: {
    LENGTH_SLIDER_MAX: 64,
  },
  /** app/components/decor/AppBackground.vue */
  appComponentsDecorAppBackground: {
    STAR_SEED: 2412,
    SNOW_SEED: 1225,
  },
  /** app/components/decor/ClickParticles.vue */
  appComponentsDecorClickParticles: {
    MAX_PARTICLES: 48,
    LIFETIME_MS: 800,
  },
  /** app/components/finance/FinanceLedger.vue */
  appComponentsFinanceFinanceLedger: {
    MAX_CATEGORY_SUGGESTIONS: 30,
  },
  /** app/components/form/MoneyInput.vue */
  appComponentsFormMoneyInput: {
    EXAMPLE_WHOLE_AMOUNT: 49990,
    EXAMPLE_CENTS_AMOUNT: 4999,
  },
  /** app/components/form/PasswordStrengthBar.vue */
  appComponentsFormPasswordStrengthBar: {
    MIN_VISIBLE_WIDTH: 3,
  },
  /** app/components/gift/GiftFormFields.vue */
  appComponentsGiftGiftFormFields: {
    NOTES_MAX_LENGTH: 1000,
  },
  /** app/components/gift/InvitationCard.vue */
  appComponentsGiftInvitationCard: {
    SHARE_STEP: 100,
  },
  /** app/components/gift/PendingInvitationItem.vue */
  appComponentsGiftPendingInvitationItem: {
    RESULT_VISIBLE_MS: 2500,
  },
  /** app/components/gift/RevealToggle.vue */
  appComponentsGiftRevealToggle: {
    WAIT_SECONDS: 5,
  },
  /** app/components/gift/ShareSlider.vue */
  appComponentsGiftShareSlider: {
    STEP_BASIS_POINTS: 100,
  },
  /** app/components/gift/SplitInviteForm.vue */
  appComponentsGiftSplitInviteForm: {
    MIN_SUGGESTION: 100,
  },
  /** app/components/layout/MemberNav.vue */
  appComponentsLayoutMemberNav: {
    MAIN_LINK_COUNT: 4,
  },
  /** app/components/layout/NotificationBell.vue */
  appComponentsLayoutNotificationBell: {
    REFRESH_INTERVAL_MS: 120_000,
    MARK_READ_DELAY_MS: 1500,
    MAX_BADGE_COUNT: 9,
  },
  /** app/components/layout/SystemStatusBanner.vue */
  appComponentsLayoutSystemStatusBanner: {
    REFRESH_INTERVAL_MS: 60_000,
  },
  /** app/components/media/AvatarCropper.vue */
  appComponentsMediaAvatarCropper: {
    VIEWPORT_SIDE: 280,
    KEYBOARD_STEP: 10,
    SQUARE: 1,
  },
  /** app/components/media/CameraCapture.vue */
  appComponentsMediaCameraCapture: {
    IDEAL_WIDTH: 1920,
    IDEAL_HEIGHT: 1440,
  },

  /** app/components/media/ZoomButtons.vue */
  appComponentsMediaZoomButtons: {
    MIN_ZOOM: 1,
    MAX_ZOOM: 4,
    STEP: 1.25,
  },

  /** app/components/settings/InstallHint.vue */
  appComponentsSettingsInstallHint: {
    SNOOZE_MS: 30 * 86_400_000,
    APPEAR_DELAY_MS: 4000,
  },
  /** app/components/settings/TextSizeControl.vue */
  appComponentsSettingsTextSizeControl: {
    DEFAULT_STEP: 1,
  },
  /** app/components/ui/FlipClock.vue */
  appComponentsUiFlipClock: {
    TICK_MS: 1000,
  },
  /** app/components/ui/FlipUnit.vue */
  appComponentsUiFlipUnit: {
    FLIP_DURATION_MS: 620,
  },
  /** app/components/ui/ImageLightbox.vue */
  appComponentsUiImageLightbox: {
    ZOOM_STEP: 1.5,
  },
  /** app/composables/category-editor.ts */
  appComposablesCategoryEditor: {
    DEFAULT_SORT_ORDER: 100,
  },
  /** app/composables/cooldown.ts */
  appComposablesCooldown: {
    TICK_MS: 1000,
  },
  /** app/composables/crop-viewport.ts */
  appComposablesCropViewport: {
    MIN_ZOOM: 1,
    MAX_ZOOM: 4,
    WHEEL_ZOOM_IN: 1.08,
    WHEEL_ZOOM_OUT: 0.92,
    KEYBOARD_ZOOM_STEP: 0.1,
    MAX_PIXEL_RATIO: 2,
    // The whole photo fits the frame at first even when it is long or tall (a panorama, a phone screenshot)
    MIN_ASPECT: 0.25,
    MAX_ASPECT: 4,
  },
  /** app/composables/photo-layers.ts (16.10.2) */
  appComposablesPhotoLayers: {
    /** How long a larger size takes to fade in over the smaller one (the smaller one goes once it is fully visible) */
    FADE_MS: 180,
  },
  /** app/composables/currency-change.ts */
  appComposablesCurrencyChange: {
    RATE_PRECISION: 8,
    SAMPLE_WITHOUT_DECIMALS: 100_000,
    SAMPLE_WITH_DECIMALS: 10_000,
  },
  /** app/composables/display-preferences-editor.ts */
  appComposablesDisplayPreferencesEditor: {
    ACCOUNT_SAVE_DELAY_MS: 700,
  },
  /** app/composables/display-preferences.ts */
  appComposablesDisplayPreferences: {
    ONE_YEAR_SECONDS: 60 * 60 * 24 * 365,
  },
  /** app/composables/finance-charts.ts */
  appComposablesFinanceCharts: {
    MAX_PEOPLE_ROWS: 12,
    MAX_CATEGORY_ROWS: 10,
    SHORT_MONTH_LENGTH: 3,
  },
  /** app/composables/gift-explorer.ts */
  appComposablesGiftExplorer: {
    SEARCH_MAX_LENGTH: 80,
    SEARCH_DEBOUNCE_MS: 300,
  },
  /** app/composables/gift-form.ts */
  appComposablesGiftForm: {
    DEFAULT_PRIORITY: 1,
  },
  /** app/composables/locale-state.ts */
  appComposablesLocaleState: {
    ONE_YEAR_SECONDS: 60 * 60 * 24 * 365,
  },
  /** app/composables/mail-settings-form.ts */
  appComposablesMailSettingsForm: {
    DEFAULT_SMTP_PORT: 587,
  },
  /** app/composables/member-directory.ts */
  appComposablesMemberDirectory: {
    SEARCH_DEBOUNCE_MS: 300,
  },
  /** app/composables/member-home.ts */
  appComposablesMemberHome: {
    BIRTHDAY_WINDOW_DAYS: 45,
  },
  /** app/composables/password-strength.ts */
  appComposablesPasswordStrength: {
    EVALUATION_INTERVAL_MS: 1000,
  },
  /** app/composables/sign-up-verification.ts */
  appComposablesSignUpVerification: {
    TOO_MANY_REQUESTS: 429,
  },
  /** server/modules/reminders/reminder-schedule.ts */
  serverModulesRemindersReminderSchedule: {
    /** How often the bell notifications of the current reminder stage are handed out */
    CHECK_INTERVAL_MS: 3_600_000,
  },
  /** app/composables/username-availability.ts */
  appComposablesUsernameAvailability: {
    /** Wait after the last keystroke before asking the server */
    DEBOUNCE_MS: 300,
  },
  /** app/composables/split-invitation-form.ts */
  appComposablesSplitInvitationForm: {
    DEFAULT_SUGGESTION_BASIS_POINTS: 5000,
  },
  /** app/composables/system-overview.ts */
  appComposablesSystemOverview: {
    REFRESH_INTERVAL_MS: 15_000,
  },
  /** app/composables/toast.ts */
  appComposablesToast: {
    VISIBLE_TOASTS: 4,
  },
  /** app/plugins/02.client-sync.client.ts */
  appPlugins02ClientSyncClient: {
    CLOCK_TICK_MS: 30_000,
  },
  /** app/utils/charts/column-layout.ts */
  appUtilsChartsColumnLayout: {
    CHART_WIDTH: 600,
    CHART_HEIGHT: 220,
    BAR_GAP: 2,
    MAX_BAR_WIDTH: 28,
    BAR_SHARE_OF_STEP: 0.7,
    CORNER_RADIUS: 4,
  },
  /** app/utils/client-instance.ts */
  appUtilsClientInstance: {
    RANDOM_BYTES: 18,
  },
  /** app/utils/deployment-watcher.ts */
  appUtilsDeploymentWatcher: {
    MIN_CHECK_INTERVAL_MS: 60_000,
  },
  /** app/utils/image/exif-reader.ts */
  appUtilsImageExifReader: {
    SCANNED_BYTES: 256 * 1024,
  },
  /** app/utils/image/image-encoding.ts */
  appUtilsImageImageEncoding: {
    JPEG_QUALITY_BONUS: 0.04,
    SHRINK_FACTOR: 0.85,
    MAX_SHRINKS: 4,
    /** 16.10.2: a photo that may not get smaller (the admin's minimum) is encoded at these qualities instead */
    LOWER_QUALITIES: [0.78, 0.68, 0.58, 0.48],
  },
  /** app/utils/image/image-preparation.ts */
  appUtilsImageImagePreparation: {
    AVATAR_MIN_SOURCE_SIDE: 64,
    AVATAR_MAX_BYTES: 500_000,
    MULTIPART_OVERHEAD_BYTES: 200_000,
    /** 16.10.2: larger canvases fail on some phones (iPhone: 4096 × 4096); past this a failure says so */
    SAFE_CANVAS_PIXELS: 16_777_216,
  },
  /** app/utils/image/image-sniffing.ts */
  appUtilsImageImageSniffing: {
    HEADER_BYTES: 16,
  },
  /** app/utils/lottie/lottie-easing.ts */
  appUtilsLottieLottieEasing: {
    NEWTON_ITERATIONS: 8,
    BISECTION_ITERATIONS: 30,
  },
  /** app/utils/lottie/lottie-geometry.ts */
  appUtilsLottieLottieGeometry: {
    MIN_SCALE: 0.0001,
  },
  /** app/utils/lottie/lottie-paint.ts */
  appUtilsLottieLottiePaint: {
    DEFAULT_CAP_OR_JOIN: 2,
    NORMALISED_LENGTH: 100,
    EVEN_ODD_RULE: 2,
  },
  /** app/utils/lottie/lottie-playback.ts */
  appUtilsLottieLottiePlayback: {
    LOTTIE_BASE_SPEED: 0.72,
  },
  /** app/utils/lottie/lottie-scene.ts */
  appUtilsLottieLottieScene: {
    SHAPE_LAYER: 4,
    MAX_PARENT_DEPTH: 16,
  },
  /** app/utils/media/camera-stream.ts */
  appUtilsMediaCameraStream: {
    JPEG_QUALITY: 0.92,
  },
  /** app/utils/navigation-paths.ts */
  appUtilsNavigationPaths: {
    MAX_REDIRECT_LENGTH: 2000,
  },
  /** app/utils/password/worker-pool.ts */
  appUtilsPasswordWorkerPool: {
    // A slow phone needs far more than a desktop for the heavy engines (long passwords, big dictionaries): each
    // request's limit only counts its own turn (requests wait for the previous one without spending it)
    WARM_TIMEOUT_MS: 30_000,
    COLD_TIMEOUT_MS: 120_000,
  },
  /** app/utils/pwa/service-worker.ts */
  appUtilsPwaServiceWorker: {
    UPDATE_INTERVAL_MS: 60 * 60 * 1000,
  },
  /** app/utils/quantity-format.ts */
  appUtilsQuantityFormat: {
    KIBIBYTE: 1024,
    MINUTE_SECONDS: 60,
    HOUR_SECONDS: 3600,
    DAY_SECONDS: 86_400,
  },
  /** app/utils/splash-screen.ts */
  appUtilsSplashScreen: {
    TREE_EXIT_MS: 460,
    VEIL_FADE_MS: 1100,
    QUICK_FADE_MS: 320,
    MAX_WAIT_MS: 8000,
  },
  /** server/core/alerts/alert-repository.ts */
  serverCoreAlertsAlertRepository: {
    LOG_PAGE_SIZE: 100,
  },
  /** server/core/alerts/error-reporting.ts */
  serverCoreAlertsErrorReporting: {
    MINI_LOG_MAX_LENGTH: 2_000,
  },
  /** server/core/alerts/system-problem.ts */
  serverCoreAlertsSystemProblem: {
    SUMMARY_MAX_LENGTH: 300,
    DETAIL_MAX_LENGTH: 8_000,
    STACK_MAX_LENGTH: 6_000,
    MESSAGE_MAX_LENGTH: 200,
    FINGERPRINT_LENGTH: 32,
  },
  /** server/core/http/forwarding.ts */
  serverCoreHttpForwarding: {
    MAX_HOPS: 20,
    MAX_HOST_LENGTH: 260,
  },
  /** server/core/http/request-origin.ts */
  serverCoreHttpRequestOrigin: {
    USER_AGENT_MAX_LENGTH: 400,
  },
  /** server/core/http/hosts.ts */
  serverCoreHttpHosts: {
    MAX_HOST_LENGTH: 260,
  },
  /** server/core/http/request-replay.ts (16.10.3) */
  serverCoreHttpRequestReplay: {
    /** How long the answer of a write is kept for a repeated request (a retry comes within seconds or minutes) */
    KEEP_MS: 15 * 60_000,
    /** At most this many answers in memory (the oldest go first) */
    MAX_KEPT: 5000,
  },
  /** server/core/http/multipart-form.ts */
  serverCoreHttpMultipartForm: {
    OVERHEAD_BYTES: 200_000,
  },
  /** server/core/http/multipart-parser.ts */
  serverCoreHttpMultipartParser: {
    MAX_PARTS: 6,
    MAX_HEADER_BYTES: 2048,
  },
  /** server/core/security/memory-rate-limiter.ts */
  serverCoreSecurityMemoryRateLimiter: {
    MAX_TRACKED_KEYS: 50_000,
  },
  /** server/core/security/purpose-token.ts */
  serverCoreSecurityPurposeToken: {
    MAX_TOKEN_LENGTH: 2000,
  },
  /** server/core/security/rate-limit.ts */
  serverCoreSecurityRateLimit: {
    MAX_KEY_LENGTH: 300,
  },
  /** server/core/security/session-token.ts */
  serverCoreSecuritySessionToken: {
    MAX_TOKEN_LENGTH: 4000,
  },
  /** server/middleware/04.session.ts */
  serverMiddleware04Session: {
    ACTIVITY_INTERVAL_MS: 5 * 60_000,
    MAX_TRACKED_SESSIONS: 10_000,
  },
  /** server/modules/audit/audit-service.ts */
  serverModulesAuditAuditService: {
    AUDIT_PAGE_SIZE: 300,
  },
  /** server/modules/auth/access-guards.ts */
  serverModulesAuthAccessGuards: {
    MAINTENANCE_RETRY_SECONDS: 300,
  },
  /** server/modules/auth/session-queries.ts */
  serverModulesAuthSessionQueries: {
    USER_AGENT_MAX_LENGTH: 300,
  },
  /** server/modules/season/season-rollover-schedule.ts */
  serverModulesSeasonRollover: {
    CHECK_INTERVAL_MS: 15 * 60_000,
  },
  /** server/modules/auth/session-service.ts */
  serverModulesAuthSessionService: {
    IMPERSONATION_SECONDS: 3600,
    /** Without "keep me signed in": a browser-session cookie lasting at most this long */
    SHORT_SESSION_HOURS: 12,
    /**
     * Without "keep me signed in": the session ends after this long without any open page (pages ping every few
     * minutes). As long as the session itself: a phone that froze the page or stayed offline for a while is not
     * signed out; the cookie still dies with the browser and a closed page still ends it.
     */
    SHORT_SESSION_IDLE_MINUTES: 12 * 60,
    /** Without "keep me signed in": the last page closed; the session ends unless a page answers within this time (a slow reload does) */
    CLOSING_GRACE_SECONDS: 180,
    /** With "keep me signed in": the session is renewed for the full period once less than this share of it is left */
    REMEMBERED_RENEW_SHARE: 0.5,
  },
  /** server/modules/bootstrap/cleanup-job.ts */
  serverModulesBootstrapCleanupJob: {
    CLEANUP_INTERVAL_MS: 10 * 60_000,
    ARCHIVE_BATCH: 500,
    ORPHAN_BATCH: 50,
    ORPHAN_AGE_HOURS: 2,
    /** A shared drawing (_art/) nobody used for this long leaves the file store */
    UNUSED_ART_DAYS: 90,
    STORE_FILE_BATCH: 200,
    /** The full sweep of the buckets (files no row knows of) runs this often, the first one after an hour up */
    STORAGE_SWEEP_INTERVAL_MS: 24 * 60 * 60_000,
    STORAGE_SWEEP_FIRST_DELAY_MS: 60 * 60_000,
    /** Younger files are never swept (an upload whose row is being written) */
    STORAGE_SWEEP_MIN_AGE_HOURS: 24,
    STORAGE_SWEEP_PAGE: 200,
  },
  /** server/modules/bootstrap/startup.ts */
  serverModulesBootstrapStartup: {
    RETRY_DELAY_MS: 2_000,
  },
  /** server/modules/credentials/email-change-service.ts */
  serverModulesCredentialsEmailChangeService: {
    CHANGE_COOLDOWN_SECONDS: 60,
  },
  /** server/modules/credentials/password-change-service.ts */
  serverModulesCredentialsPasswordChangeService: {
    CHANGE_COOLDOWN_SECONDS: 60,
  },
  /** server/modules/credentials/password-reset-service.ts */
  serverModulesCredentialsPasswordResetService: {
    RESET_COOLDOWN_SECONDS: 60,
  },
  /** server/modules/currency/currency-service.ts */
  serverModulesCurrencyCurrencyService: {
    HISTORY_SIZE: 20,
  },
  /** server/modules/currency/exchange-rate-client.ts */
  serverModulesCurrencyExchangeRateClient: {
    REQUEST_TIMEOUT_MS: 8_000,
    MAX_BODY_LENGTH: 1_000_000,
  },
  /** server/modules/extra-gifts/extra-gift-repository.ts */
  serverModulesExtraGiftsExtraGiftRepository: {
    MAX_LISTED: 500,
  },
  /** server/modules/finance/finance-repository.ts */
  serverModulesFinanceFinanceRepository: {
    MAX_LISTED: 1000,
  },
  /** server/modules/finance/finance-service.ts */
  serverModulesFinanceFinanceService: {
    MAX_ENTRIES: 2000,
    /** Days with entries the income/expense chart shows (16.6: per day; the most recent) */
    DAYS_SHOWN: 31,
  },
  /** server/modules/gifts/gift-repository.ts */
  serverModulesGiftsGiftRepository: {
    MAX_LISTED_GIFTS: 500,
  },
  /** server/modules/images/image-format.ts */
  serverModulesImagesImageFormat: {
    MIN_HEADER_BYTES: 16,
  },
  /** server/modules/images/image-processing.ts */
  serverModulesImagesImageProcessing: {
    /** 8192 × 8192: the photo editor sends up to 8192 px (libvips decodes it already halved when it can; the kept photo is 4096) */
    MAX_INPUT_PIXELS: 67_108_864,
    MIN_AVATAR_SOURCE_SIDE: 64,
  },
  /** server/modules/images/image-work.ts */
  serverModulesImagesImageWork: {
    MAX_REQUEST_JOBS: 4,
    MAX_BACKGROUND_JOBS: 1,
    KEPT_FREE_THREADS: 2,
  },
  /** server/modules/logs/log-publication-service.ts */
  serverModulesLogsLogPublicationService: {
    /** A published copy of the log answers on the photo address for this long, then it is deleted */
    COPY_LIFETIME_HOURS: 24,
  },
  /** server/modules/logs/problem-log-reader.ts */
  serverModulesLogsProblemLogReader: {
    /** Occurrences shown for one problem (the newest) */
    MAX_ENTRIES: 15,
    LINES_BEFORE: 6,
    LINES_AFTER: 3,
    /** Rotated archives read when the current file has fewer occurrences */
    MAX_ARCHIVES: 3,
    MAX_LINE_LENGTH: 4000,
  },
  /** server/modules/mail/mail-log-service.ts */
  serverModulesMailMailLogService: {
    MAIL_LOG_PAGE_SIZE: 200,
  },
  /** server/modules/mail/mail-sender.ts */
  serverModulesMailMailSender: {
    ERROR_MAX_LENGTH: 200,
  },
  /** server/modules/mail/mail-settings-service.ts */
  serverModulesMailMailSettingsService: {
    CACHE_LIFETIME_MS: 5_000,
  },
  /** server/modules/mail/mail-transport.ts */
  serverModulesMailMailTransport: {
    SEND_TIMEOUT_MS: 15_000,
  },
  /** server/modules/notifications/notification-repository.ts */
  serverModulesNotificationsNotificationRepository: {
    FEED_SIZE: 100,
  },
  /** server/modules/notifications/notification-service.ts */
  serverModulesNotificationsNotificationService: {
    REASON_MAX_LENGTH: 40,
  },
  /** server/modules/passwords/custom-dictionary-service.ts */
  serverModulesPasswordsCustomDictionaryService: {
    CACHE_LIFETIME_MS: 5_000,
  },
  /** server/modules/passwords/password-checks.ts */
  serverModulesPasswordsPasswordChecks: {
    PWNED_ATTEMPTS: 2,
    ERROR_TEXT_MAX_LENGTH: 200,
  },
  /** server/modules/passwords/password-policy-service.ts */
  serverModulesPasswordsPasswordPolicyService: {
    CACHE_LIFETIME_MS: 5_000,
  },
  /** server/modules/passwords/pwned-range-client.ts */
  serverModulesPasswordsPwnedRangeClient: {
    CACHE_LIFETIME_MS: 3_600_000,
    MAX_CACHED_RANGES: 5_000,
    REQUEST_TIMEOUT_MS: 6_000,
  },
  /** server/modules/profile/locale-cookie.ts */
  serverModulesProfileLocaleCookie: {
    ONE_YEAR_SECONDS: 365 * 86_400,
  },
  /** server/modules/registration/registration-service.ts */
  registration: {
    MAX_CODE_ATTEMPTS: 5,
    /** Time to fill in the rest of the sign-up after the code (the whole flow stays in the browser) */
    REGISTRATION_TICKET_SECONDS: 2 * 60 * 60,
  },
  /** server/modules/settings/site-settings-service.ts */
  serverModulesSettingsSiteSettingsService: {
    CACHE_LIFETIME_MS: 5_000,
  },
  /** server/modules/site-assets/bundled-site-assets.ts */
  serverModulesSiteAssetsBundledSiteAssets: {
    MAX_SITE_ASSET_BYTES: 2_000_000,
  },
  /** server/modules/site-assets/site-asset-service.ts */
  serverModulesSiteAssetsSiteAssetService: {
    ETAG_LENGTH: 32,
  },
  /** server/modules/site-files/service-worker.ts */
  serverModulesSiteFilesServiceWorker: {
    MAX_PRECACHED_BYTES: 4_000_000,
  },
  /** server/modules/site-files/web-manifest.ts */
  serverModulesSiteFilesWebManifest: {
    SHORT_NAME_MAX_LENGTH: 12,
  },
  /** server/modules/system/database-check.ts */
  serverModulesSystemDatabaseCheck: {
    ANSWER_REUSE_MS: 2_000,
    PING_LIMIT_MS: 4_000,
  },
  /** server/modules/system/system-health-service.ts */
  systemHealth: {
    HEALTH_CACHE_MS: 5_000,
    /** Each check writes, reads back and deletes a small file in every bucket (and logs it on the storage): not often */
    STORAGE_CHECK_MS: 300_000,
    STORAGE_LIMIT_MS: 8_000,
  },
  /** server/plugins/01.bootstrap.ts */
  serverPlugins01Bootstrap: {
    SLOW_REQUEST_MS: 2_000,
  },
  /** server/routes/r/[token].ts */
  serverRoutesRToken: {
    REASON_MAX_LENGTH: 500,
  },
  /** shared/domain/address.ts */
  sharedDomainAddress: {
    FIELD_MAX_LENGTH: 100,
  },
  /** shared/domain/split-expiry.ts */
  sharedDomainSplitExpiry: {
    DAY_MS: 86_400_000,
    SPLIT_MIN_DAYS: 1,
    SPLIT_MAX_DAYS: 12,
    SPLIT_DEFAULT_DAYS: 7,
  },
  /** shared/i18n/countdown.ts */
  sharedI18nCountdown: {
    DAY_MS: 86_400_000,
  },
  /** shared/i18n/currencies.ts */
  sharedI18nCurrencies: {
    MONEY_MAX_MINOR: 999_999_999_999,
  },
  /** shared/password/generator.ts */
  sharedPasswordGenerator: {
    MAX_ATTEMPTS: 200,
  },
  /** shared/password/pwned.ts */
  sharedPasswordPwned: {
    PWNED_PREFIX_LENGTH: 5,
  },
  /** shared/password/user-inputs.ts */
  sharedPasswordUserInputs: {
    MIN_WORD_LENGTH: 3,
    MAX_WORDS: 20,
  },
  /** app/plugins/06.input-cleaning.client.ts */
  appPluginsInputCleaning: {
    /** At most one "characters removed" notice in this time */
    NOTICE_INTERVAL_MS: 5000,
  },
  /** shared/text/deep-sanitize.ts */
  sharedTextPayloadSanitizer: {
    /** Nesting accepted in a request body or query (the app never sends more than 6) */
    MAX_DEPTH: 12,
    /** Values accepted in one request (arrays and objects included) */
    MAX_NODES: 5000,
  },
  sharedTextDeepSanitize: {
    MAX_DEPTH: 12,
  },
  /** shared/text/email.ts */
  sharedTextEmail: {
    EMAIL_MAX_LENGTH: 254,
  },
  /** shared/text/url.ts */
  sharedTextUrl: {
    URL_MAX_LENGTH: 2048,
  },
  /** shared/text/username.ts */
  sharedTextUsername: {
    USERNAME_MIN_LENGTH: 3,
    USERNAME_MAX_LENGTH: 32,
  },
  /** shared/validation/finance.ts */
  sharedValidationFinance: {
    BALANCE_LIMIT: 999_999_999_999,
  },
}
