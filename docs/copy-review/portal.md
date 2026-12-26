# Portal Plain-Language Copy Review

Every visible UI string changed in the portal plain-language pass, grouped by area.

## Area 1 — Sidebar, Top Bar, Auth & Shared UI

| Location | Before | After |
|---|---|---|
| `src/components/portal/ui/PortalLayout.tsx:845` | `title="Public Website"` | `title="Public site"` |
| `src/components/portal/ui/PortalLayout.tsx:925` | `Edit My Profile & Avatar` | `Edit profile` |
| `src/components/portal/ui/PortalLayout.tsx:937` | `Change Password` | `Change password` |
| `src/components/portal/ui/PortalLayout.tsx:945` | `Public Website` | `Public site` |
| `src/components/portal/ui/PortalLayout.tsx:997` | `Update Account Password` | `Change password` |
| `src/components/portal/ui/PortalLayout.tsx:1001` | `Enter a new secure password (minimum 6 characters) for ...` | `Enter a new password (at least 6 characters) for ...` |
| `src/components/portal/ui/PortalLayout.tsx:1021` | `Password successfully updated!` | `Password updated.` |
| `src/components/portal/ui/PortalLayout.tsx:1030` | `New Password` | `New password` |
| `src/components/portal/ui/PortalLayout.tsx:1072` | `Save Password` | `Save password` |
| `src/components/portal/ui/PortalLayout.tsx:1089` | `Edit Profile & Avatar` | `Edit profile` |
| `src/components/portal/ui/PortalLayout.tsx:1092` | `Update your personal profile information and avatar` | `Update your photo, role, and contact info.` |
| `src/components/portal/ui/PortalLayout.tsx:1132` | `Save Failed` | `Save failed` |
| `src/components/portal/ui/PortalLayout.tsx:1134` | `Save Failed` | `Save failed` |
| `src/components/portal/ui/PortalLayout.tsx:1136` | `Your profile could not be saved. Please try again.` / `Save Failed` | `Could not save your profile. Try again.` / `Save failed` |
| `src/components/portal/ui/PortalLayout.tsx:1141` | `Your profile and avatar picture have been updated!` / `Profile Saved` | `Profile saved.` / `Profile saved` |
| `src/components/portal/ui/PortalLayout.tsx:1179` | `Uploading photo to cloud...` | `Uploading photo...` |
| `src/components/portal/ui/PortalLayout.tsx:1182` | `Photo uploaded to cloud! Visible on all devices.` | `Photo saved.` |
| `src/components/portal/ui/PortalLayout.tsx:1189` | `Photo loaded locally.` | `Photo ready.` |
| `src/components/portal/ui/PortalLayout.tsx:1193` | `Failed to load image. Please try another.` | `Could not load that image. Try another.` |
| `src/components/portal/ui/PortalLayout.tsx:1216` | `Reset to clean initials avatar.` | `Photo removed.` |
| `src/components/portal/ui/PortalLayout.tsx:1226` | `Any image file (PNG, JPG, WebP, or SVG; scaled to 320px if stored locally)` | `PNG, JPG, WebP, or SVG.` |
| `src/components/portal/ui/PortalLayout.tsx:1254` | `Direct Image URL` | `Photo link` |
| `src/components/portal/ui/PortalLayout.tsx:1273` | `Full Name` | `Full name` |
| `src/components/portal/ui/PortalLayout.tsx:1287` | `Job Title / Specialty` | `Job title` |
| `src/components/portal/ui/PortalLayout.tsx:1303` | `Phone / WhatsApp Contact` | `Phone or WhatsApp` |
| `src/components/portal/ui/PortalLayout.tsx:1317` | `Portfolio Link` | `Portfolio link` |
| `src/components/portal/ui/PortalLayout.tsx:1357` | `Short Info` | `Short info` |
| `src/components/portal/ui/PortalLayout.tsx:1380` | `Professional Bio` | `Short bio` |
| `src/components/portal/ui/PortalLayout.tsx:1387` | `Brief overview of your experience, domain expertise, and role responsibilities...` | `Tell visitors about your experience and work.` |
| `src/components/portal/ui/PortalLayout.tsx:1406` | `Save Profile` | `Save profile` |
| `src/components/portal/PortalLogin.tsx:55` | `Please enter a valid registered email address.` | `Enter a valid email address.` |
| `src/components/portal/PortalLogin.tsx:59` | `Please enter your account password.` | `Enter your password.` |
| `src/components/portal/PortalLogin.tsx:70` | `Authentication failed. Please try again.` | `Sign-in failed. Try again.` |
| `src/components/portal/PortalLogin.tsx:89` | `Please enter a valid registered email address.` | `Enter a valid email address.` |
| `src/components/portal/PortalLogin.tsx:99` | `Unable to process password reset request.` | `Could not send reset email.` |
| `src/components/portal/PortalLogin.tsx:102` | `Failed to process password reset request. Please try again.` | `Could not send reset email. Try again.` |
| `src/components/portal/PortalLogin.tsx:131` | `← Return to Public Website` | `← Back to website` |
| `src/components/portal/PortalLogin.tsx:160` | `Sign In to Portal` | `Sign in` |
| `src/components/portal/PortalLogin.tsx:163` | `Enter your registered DigiHust Email and password to access your workspace.` | `Enter your DigiHust email and password.` |
| `src/components/portal/PortalLogin.tsx:170` | `Account Security Upgrade: Sign in with your registered email and password, or use "Forgot password" to set a new password.` | `Use your DigiHust email and password, or click "Forgot password?" to set a new one.` |
| `src/components/portal/PortalLogin.tsx:185` | `Registered Email` | `Email` |
| `src/components/portal/PortalLogin.tsx:206` | `Forgot Password?` | `Forgot password?` |
| `src/components/portal/PortalLogin.tsx:240` | `Verifying Credentials...` | `Signing in...` |
| `src/components/portal/PortalLogin.tsx:245` | `Authorize & Enter` | `Sign in` |
| `src/components/portal/PortalLogin.tsx:262` | `Company-Wide Broadcasts` | `Company updates` |
| `src/components/portal/PortalLogin.tsx:266` | `Staff Bulletin` | `Updates` |
| `src/components/portal/PortalLogin.tsx:271` | `No active public announcements at this time.` | `No announcements yet.` |
| `src/components/portal/PortalLogin.tsx:323` | `Reset Your Password` | `Reset password` |
| `src/components/portal/PortalLogin.tsx:326` | `We will send a secure recovery link` | `We will send you a reset link` |
| `src/components/portal/PortalLogin.tsx:361` | `Back to Login` | `Back to sign in` |
| `src/components/portal/PortalLogin.tsx:368` | `Enter your registered email address and we will send a secure one-time password reset link to your inbox.` | `Enter your email to get a password reset link.` |
| `src/components/portal/PortalLogin.tsx:373` | `Registered Email *` | `Email *` |
| `src/components/portal/PortalLogin.tsx:402` | `Sending Link...` | `Sending...` |
| `src/components/portal/PortalLogin.tsx:407` | `Send Reset Link` | `Send link` |
| `src/components/portal/PortalLogin.tsx:421` | `DigiHust Internal Operations Platform · Restricted to Authorized Staff Only` | `DigiHust Staff Portal · Authorized team only` |
| `src/components/portal/ForcePasswordReset.tsx:46` | `Set Permanent Password` | `Set your password` |
| `src/components/portal/ForcePasswordReset.tsx:49` | `Welcome to DigiHust, {name} ({id}). Because this is your first time logging in with a temporary password, you must establish a permanent password before continuing.` | `Hi {name} ({id}). Set a new password before you continue.` |
| `src/components/portal/ForcePasswordReset.tsx:61` | `New Permanent Password` | `New password` |
| `src/components/portal/ForcePasswordReset.tsx:83` | `Confirm Permanent Password` | `Confirm password` |
| `src/components/portal/ForcePasswordReset.tsx:105` | `Save & Enter Workspace` | `Save password` |
| `src/components/portal/ProtectedRoute.tsx:31` | `Verifying session` | `Checking sign-in` |
