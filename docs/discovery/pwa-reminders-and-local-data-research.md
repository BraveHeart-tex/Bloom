# PWA reminders and local-data research

Research date: 2026-12-20. Context: email-allowlisted PWA for roughly two adults, production-quality security, with reproductive-health history proposed to remain on-device and reminders proposed to be sent by a server. Phone notifications are confirmed as the primary reminder channel; email allowlisting supplies access identity. FCM and Cloudflare are the intended stack; encrypted remote data is being considered. The user reports iOS PWA delivery is already proven reliable enough for their use; this is accepted product evidence, not a universal guarantee. Backup, multi-device support, and final storage architecture remain undecided.

## Conclusion

**Recommendation:** separate three decisions: who may use the app, where health history lives, and how reminders arrive. Server reminders can coexist with local history, but require some server-held delivery/scheduling information. Confirm the permitted server metadata before making this a technical specification.

## Identity is separate from delivery

Email can identify an allowed account without being its reminder channel. Web Push uses a browser-created subscription endpoint plus associated keys; that subscription information is supplied to the application server. Apple explicitly describes associating it with the user's account. Thus an email address is not a Web Push destination, and email login does not create notification permission or a subscription. [MDN: PushSubscription](https://developer.mozilla.org/en-US/docs/Web/API/PushSubscription), [Apple: sending web push](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers)

**Recommendation:** distinguish account identity, reminder opt-in, channel, and device subscription. Do not interpret an allowlisted email as consent to email health reminders.

## Platform and timing limits

- **iPhone/iPad:** Apple's current documentation supports Web Push for Home Screen web apps from iOS 16.4 onward. Subscription permission must follow a user gesture. Safari requires received pushes to produce visible notifications; invisible pushes are not a supported background synchronization mechanism. WebKit documents per-app notification settings and integration with Focus. [Apple: sending web push](https://developer.apple.com/documentation/usernotifications/sending-web-push-notifications-in-web-apps-and-browsers), [WebKit: iOS/iPadOS Web Push](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/)
- **Android/browser:** support does not remove permission or settings dependencies. Chrome's Android help documents site-level notification blocking, private-browsing limitations, and possible removal of permission for sites not visited recently. Delivery also needs connectivity; queued pushes can expire instead of arriving. [Google Chrome Help](https://support.google.com/chrome/answer/3220216?co=GENIE.Platform%3DAndroid&hl=en), [web.dev: Web Push protocol](https://web.dev/articles/push-notifications-web-push-protocol)
- **Closed app versus offline:** the Push API can receive server messages when the web app is not currently loaded, waking its service worker. This capability is not an exact-time delivery guarantee. Push-service expiry, permission, OS settings, and connectivity still matter. Offline access to cached app content is a different capability from receiving a new server message. [MDN: Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API), [MDN: Service Worker API](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API), [WebKit: Web Push](https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/), [web.dev: Web Push protocol](https://web.dev/articles/push-notifications-web-push-protocol)
- **Local timers:** service workers are stopped when idle; their memory does not reliably persist. Periodic Background Sync has limited browser availability and is a network-dependent background-update mechanism. These do not establish a portable, reliable future local alarm while the PWA is closed. **Recommendation:** investigate server scheduling for closed-app reminders rather than promising local JavaScript timers. [web.dev: service workers](https://web.dev/learn/pwa/service-workers), [MDN: Periodic Background Sync](https://developer.mozilla.org/en-US/docs/Web/API/Web_Periodic_Background_Synchronization_API)

## FCM and Cloudflare findings

Firebase documents FCM support for Safari web apps, including iOS/iPadOS Home Screen installation and gesture-triggered permission. The user has already validated the intended iOS experience. A minimum Firebase SDK version was not verified in this research; SDK selection remains an implementation detail. [Firebase: Safari support](https://firebase.blog/posts/2023/08/fcm-for-safari)

FCM targets app instances, not email addresses. **Messaging destination** is sufficient discovery terminology; registration API selection belongs to implementation. [Firebase: sending to an app instance](https://firebase.google.com/docs/cloud-messaging/send/admin-sdk)

FCM documents TLS transport protection without automatic end-to-end encryption. Its notification and data payloads have different foreground/background handling; automatically displayed notification payloads are not an application-controlled decryption path. **Validation gate:** confirm the intended payload/display behavior with Safari's visible-push requirement before choosing a sensitive-content approach. No cryptographic design is proposed here. [Firebase: message encryption](https://firebase.google.com/docs/cloud-messaging/encryption), [Firebase: web receiving](https://firebase.google.com/docs/cloud-messaging/web/receive-messages)

Cloudflare Workers supports scheduled execution through Cron Triggers, which run in UTC. This supports investigating backend scheduling, without guaranteeing notification arrival. Local health history, server/FCM messaging metadata, and optional encrypted remote health storage remain three distinct scopes. [Cloudflare: Cron Triggers](https://developers.cloudflare.com/workers/configuration/cron-triggers/)

## What a reminder server would know

**Design implication, not a chosen schema:** a server scheduling personalized reminders needs a destination and enough information to decide when to send. Candidate minimum information includes an account association, selected channel, push subscription or email destination, next reminder instant, enable/cancel state, and timezone if preserving local-clock behavior. Sending those instructions does not require uploading raw period, symptom, or sexual-activity history; the client could compute the next instruction locally.

That is still server-held personal metadata. Repeated dates or a label such as “period expected” may reveal reproductive-health patterns even without raw history. Generic notification text reduces visible disclosure but does not remove timing inference. Changes made while offline cannot update a remote schedule until communicated. These are consequences of the proposed division of responsibility, requiring explicit product decisions about stale reminders and cancellation.

## Allowlisting and durability are separate protections

An allowlist gate controls access to hosted resources. It does not itself protect already stored device data or authorize every reminder/backup operation. OWASP distinguishes authentication from authorization and requires server-side authorization checks on requests. Browser storage isolation is based on origin, not an email account; account separation on shared browser profiles therefore needs deliberate treatment. [OWASP: authorization](https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html), [MDN: same-origin policy](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Same-origin_policy)

Browser-managed storage is best-effort by default and can be evicted; persistence can be requested, but users can still clear it. Persistence is not a backup. **Implication:** if the only health-history copy is deleted or the device is lost, signing in by email cannot reconstruct it. Backup/export, restoration, and multi-device synchronization remain separate decisions. [MDN: storage quotas and eviction](https://developer.mozilla.org/en-US/docs/Web/API/Storage_API/Storage_quotas_and_eviction_criteria)

## Next decision

Phone notifications are now the primary channel. Ask next: **May the server retain the push destination and minimal reminder schedule while full health and sexual-activity logs remain local for reminder purposes?** Then settle acceptable local-data loss and recovery behavior. Existing user validation is sufficient to continue discovery with phone notifications; platform constraints inform implementation and honest delivery expectations, rather than reopening feasibility.
