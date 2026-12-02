# Security Specification — 3ADev Client Hunter

## 1. Data Invariants
1. **Admin Isolation**: Commercial intelligence (`leads`, `companies`, `lead_contacts`, `lead_sources`, `lead_analyses`, `campaigns`, `campaign_results`, `interactions`, `email_messages`, `whatsapp_conversations`, `follow_ups`, `notifications`, `integrations`, `search_jobs`, `search_logs`, `audit_logs`, `website_audits`, `assistant_threads`) can ONLY be read or modified by verified admins (`request.auth.token.email_verified == true`).
2. **Public Inbound Boundary**: Unauthenticated visitors may ONLY read `service_catalog` (active public services) and `settings/public_profile` (company display info), and may ONLY `create` documents in `inquiries`, `inquiry_attachments`, `consents`, and `suppression_requests`. Public `read`, `list`, `update`, or `delete` on customer inquiries or leads is strictly denied.
3. **Bootstrap & Privilege Escalation Guard**: Users cannot self-assign `role: "admin"` in `users/{uid}` or create documents in `admins/{uid}` unless they are already verified bootstrap admins (`tbayi192@gmail.com` or `aryusayi2@gmail.com`) or existing admins.
4. **No Secrets in Firestore**: API keys (`GEMINI_API_KEY`, `BRAVE_SEARCH_API_KEY`, `TAVILY_API_KEY`, `RESEND_API_KEY`, `WHATSAPP_ACCESS_TOKEN`) are forbidden from being stored in `integrations` or `settings` documents.
5. **Temporal & Volumetric Integrity**: Every `create` requires `createdAt == request.time`, every `update` requires `updatedAt == request.time` and immutable `createdAt`, and every string and array has strict `.size()` bounds.

## 2. The "Dirty Dozen" Attack Payloads
1. **Unauthenticated Lead Read (`leads/lead_01`)**: `GET` as unauthenticated user -> `PERMISSION_DENIED`.
2. **Public Inquiry Snooping (`inquiries/inq_01`)**: `LIST` or `GET` as unauthenticated user -> `PERMISSION_DENIED`.
3. **Unverified Admin Email Spoof**: Signed-in user with `email: "aryusayi2@gmail.com"` and `email_verified: false` attempting `GET /leads` -> `PERMISSION_DENIED`.
4. **Self-Assigned Admin Role Escalation (`users/{uid}`)**: Signed-in non-admin creating `users/{uid}` with `role: "admin"` -> `PERMISSION_DENIED`.
5. **Shadow Field Injection on Inquiry (`inquiries/{id}`)**: Public visitor creating inquiry with extra ghost field `isApproved: true` -> `PERMISSION_DENIED`.
6. **Status Shortcutting on Inquiry Create (`inquiries/{id}`)**: Public visitor creating inquiry with `status: "Acceptée"` instead of `"Nouvelle demande"` -> `PERMISSION_DENIED`.
7. **Missing Consent on Inquiry (`inquiries/{id}`)**: Public visitor creating inquiry with `consentAccepted: false` -> `PERMISSION_DENIED`.
8. **ID Poisoning (`leads/{1500_char_id}`)**: Admin or attacker creating document with oversized or invalid characters in document ID -> `PERMISSION_DENIED`.
9. **Resource Exhaustion String (`inquiries/{id}`)**: Public visitor sending 50,000-char `description` exceeding `maxLength` -> `PERMISSION_DENIED`.
10. **Immutable Field Tampering (`leads/{id}`)**: Updating `createdAt` or changing `ownerUid` to another UID -> `PERMISSION_DENIED`.
11. **Unbounded Array Injection (`leads/{id}`)**: Writing 500 tags into `tags` array (limit 15) -> `PERMISSION_DENIED`.
12. **Blanket User List Scraping (`users`)**: Non-admin attempting `LIST /users` -> `PERMISSION_DENIED`.
