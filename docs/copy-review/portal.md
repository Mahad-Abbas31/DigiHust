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

## Area 2 — Overview / Dashboard & Settings

| Location | Before | After |
|---|---|---|
| `src/components/portal/PortalDashboard.tsx:62` | `Loading workspace...` | `Loading...` |
| `src/components/portal/PortalDashboard.tsx:104` | `Welcome back, {name}` / `{title} · {squad \|\| 'DigiHust Operations'}` | `Hi, {name}` / `{title} · {squad \|\| 'DigiHust'}` |
| `src/components/portal/PortalDashboard.tsx:118` | `Invite Talent` | `Invite person` |
| `src/components/portal/PortalDashboard.tsx:139` | `Client Inquiries` / `new unreviewed` / `Inbound project intakes` | `Inquiries` / `need review` / `Project requests` |
| `src/components/portal/PortalDashboard.tsx:161` | `Specialist Squads` / `Technical & creative divisions` | `Squads` / `Team groups` |
| `src/components/portal/PortalDashboard.tsx:179` | `Active Sprints` / `Coordinated squad deliveries` | `Active projects` / `Projects in progress` |
| `src/components/portal/PortalDashboard.tsx:197` | `Verified Staff` / `Active member identities` | `Team members` / `Active people` |
| `src/components/portal/PortalDashboard.tsx:229` | `Current Sprint Assignments` / `View All` | `Current projects` / `View all` |
| `src/components/portal/PortalDashboard.tsx:238` | `No Active Assignments` / `No active sprint assignments exist.` | `No projects yet` / `Active projects will appear here.` |
| `src/components/portal/PortalDashboard.tsx:297` | `Open Workspace` | `Open project` |
| `src/components/portal/PortalDashboard.tsx:310` | `Latest Announcements` / `View All` / `No announcements posted yet.` | `Announcements` / `View all` / `No announcements yet.` |
| `src/components/portal/PortalDashboard.tsx:369` | `My Squad` / `Operations` / `Domain Division` / `General Roster` | `My squad` / `General` / `Your squad` / `All squads` |
| `src/components/portal/PortalDashboard.tsx:390` | `My Projects` / `Active sprint engagements` | `My projects` / `Assigned to you` |
| `src/components/portal/PortalDashboard.tsx:413` | `Deliverables` / `All tasks complete` / `in progress` | `Steps` / `All steps done` / `to do` |
| `src/components/portal/PortalDashboard.tsx:431` | `Documents` / `released` / `Offer letters & certificates` | `Credentials` / `ready` / `Letters & certificates` |
| `src/components/portal/PortalDashboard.tsx:452` | `Your Active Project Deliverables` / `Assigned Project(s)` | `Your projects` / `projects` |
| `src/components/portal/PortalDashboard.tsx:461` | `No Active Assignments` / `When Management dispatches a new assignment, it will appear here with your task brief and deadlines.` | `No projects yet` / `Projects assigned to you will appear here.` |
| `src/components/portal/PortalDashboard.tsx:526` | `Open Brief & Files` | `Open project` |
| `src/components/portal/PortalDashboard.tsx:543` | `Your Sprint Sub-Tasks & Checklists` / `Completed` | `Your steps` / `done` |
| `src/components/portal/PortalDashboard.tsx:552` | `All Tasks Clear` / `You have no pending sub-tasks assigned at this moment.` | `No steps yet` / `You have no steps assigned right now.` |
| `src/components/portal/PortalDashboard.tsx:605` | `Offer Letters & Certificates` / `Official credentials issued by DigiHust Management.` / `Full Credentials Vault` | `Offer letters & certificates` / `Documents issued by DigiHust.` / `View all` |
| `src/components/portal/PortalDashboard.tsx:621` | `No Documents Issued Yet` / `Once DigiHust Management releases your official documents, they will appear here.` | `No documents yet` / `Documents shared by management will appear here.` |
| `src/components/portal/PortalDashboard.tsx:686` | `Documents Under Management Review` / `Pending Sign-Off` / `This document will unlock automatically once Executive Management completes final sign-off.` | `Pending approval` / `Waiting approval` / `This unlocks once a manager approves it.` |
| `src/components/portal/PortalDashboard.tsx:739` | `Your Assigned Operational Domain` / `Collaborate with fellow domain specialists on client deliveries, code architecture, and QA verification.` | `Your squad` / `Work with your squad on client projects and reviews.` |
| `src/components/portal/PortalDashboard.tsx:754` | `Domain Deliverables:` / `['Execution', 'Client Deliverables', 'Sprint QA']` | `Focus areas:` / `['Build', 'Client Work', 'Reviews']` |
| `src/components/portal/PortalDashboard.tsx:772` | `Squad Leadership & Support` / `Squad Group Leader` / `Your squad is currently managed directly by Executive Management.` | `Squad lead & help` / `Team Lead` / `Your squad is managed directly by CEO and Managers.` |
| `src/components/portal/PortalDashboard.tsx:817` | `Need Help or Have Questions?` / `Reach out directly to your squad leader or message executive management for task reassignments or technical blockers.` | `Need help?` / `Message your team lead or a manager if you need help or get stuck.` |
| `src/components/portal/PortalDashboard.tsx:830` | `Company Notices & Squad Broadcasts` / `View All Broadcasts` / `No active announcements posted.` | `Announcements` / `View all` / `No announcements yet.` |
| `src/components/portal/MigrationAdminView.tsx:109` | `MFA authorization confirmed. Migration console unlocked.` / `Invalid 6-digit authenticator code. Please check your app.` | `Account migration settings unlocked.` / `Enter the 6-digit code from your authenticator app.` |
| `src/components/portal/MigrationAdminView.tsx:202` | `Campaign schedule and batch configuration saved.` / `Failed to save configuration.` / `Network error saving configuration.` | `Schedule settings saved.` / `Could not save settings.` / `Network error saving settings.` |
| `src/components/portal/MigrationAdminView.tsx:215` | `Please provide a valid destination email address for testing.` / `All 4 test templates sent to ...` / `Failed to dispatch test emails.` | `Enter a valid email address.` / `Sent 4 test emails to ...` / `Could not send test emails.` |
| `src/components/portal/MigrationAdminView.tsx:255` | `Dry run simulation failed.` / `Network error executing dry run.` | `Dry test failed.` / `Network error running dry test.` |
| `src/components/portal/MigrationAdminView.tsx:276` | `Migration campaign approved and activated!` / `Approval failed.` / `Network error during approval.` | `Account migration started.` / `Could not start migration.` / `Network error starting migration.` |
| `src/components/portal/MigrationAdminView.tsx:299` | `Kill Switch Activated: Campaign halted instantly.` / `Campaign resumed.` / `Failed to toggle kill switch.` | `Paused. No more emails will go out.` / `Resumed.` / `Could not change pause state.` |
| `src/components/portal/MigrationAdminView.tsx:339` | `Audit CSV exported successfully.` / `Authentication failed. Incorrect password.` / `Failed to generate export file.` | `CSV downloaded.` / `Wrong password.` / `Could not create CSV file.` |
| `src/components/portal/MigrationAdminView.tsx:362` | `MFA Step-Up Required` / `Access to the Legacy Account Migration Console and cryptographic transition controls requires multi-factor authorization.` | `Enter security code` / `Enter your 6-digit code to open account migration settings.` |
| `src/components/portal/MigrationAdminView.tsx:379` | `6-Digit Authenticator Code` / `Verifying Token...` / `Unlock Migration Console` / `Verification required per session for CEO and Management roles.` | `6-digit code` / `Checking...` / `Unlock` / `Required each session for CEO and Managers.` |
| `src/components/portal/MigrationAdminView.tsx:433` | `Legacy Auth Migration Console` / `Automated transition from legacy SHA-256 hashes to hardened Supabase Auth` | `Account migration settings` / `Move older team accounts to the new sign-in system.` |
| `src/components/portal/MigrationAdminView.tsx:446` | `PAUSED VIA KILL SWITCH` / `CAMPAIGN ACTIVE & SCHEDULED` / `PENDING OWNER APPROVAL` / `Refresh migration statistics` | `PAUSED` / `ACTIVE` / `NEEDS APPROVAL` / `Refresh` |
| `src/components/portal/MigrationAdminView.tsx:480` | `Overall Migration Progress` / `Total Legacy` / `Migrated` / `Pending` / `Cutover Sent` / `Failed / Needs Attn` | `Progress` / `Total` / `Done` / `Waiting` / `Link sent` / `Failed` |
| `src/components/portal/MigrationAdminView.tsx:565` | `Automated Schedule & Window` / `Notice Email Date` / `Cutover & Reset Link Date` / `Cron Batch Size` / `Campaign Window (Days)` / `Save Schedule Settings` | `Email schedule` / `First notice date` / `Password reset date` / `Batch size` / `Length (days)` / `Save settings` |
| `src/components/portal/MigrationAdminView.tsx:645` | `Governance & Execution Controls` / `Step 1: Test Email Verification` / `Step 2: Simulation Dry Run` / `Execute Dry Run Simulation` / `Approve & Start` / `Resume Campaign` / `Kill Switch (Pause)` | `Test and start` / `1. Send test emails` / `2. Run dry test` / `Run dry test` / `Approve & start` / `Resume` / `Pause now` |
| `src/components/portal/MigrationAdminView.tsx:764` | `Account Migration Directory` / `Masked identifiers for privacy protection. Raw export available under administrative re-auth.` / `Export Audit CSV` / `Search legacy ID or masked email...` | `Accounts` / `Emails stay hidden until you confirm your password.` / `Export CSV` / `Search by ID or masked email...` |
| `src/components/portal/MigrationAdminView.tsx:803` | `Legacy ID` / `Name & Role` / `Masked Email` / `Last Dispatched` / `Loading directory records...` / `No matching accounts found for current filter.` | `ID` / `Person` / `Email` / `Last sent` / `Loading...` / `No matching accounts found.` |
| `src/components/portal/MigrationAdminView.tsx:907` | `Dry Run Simulation Results` / `Current Phase` / `Accounts in Next Batch` / `No accounts pending actions under current schedule.` / `Close Simulation` | `Dry test results` / `Current step` / `Next batch` / `No accounts queued right now.` / `Close` |
| `src/components/portal/MigrationAdminView.tsx:969` | `Approve Automated Migration?` / `Confirm & Activate` | `Start account migration?` / `Confirm and start` |
| `src/components/portal/MigrationAdminView.tsx:1009` | `Admin Re-Authentication Required` / `Confirm Admin Password` / `Authorize & Download CSV` | `Confirm your password` / `Password` / `Download CSV` |

## Area 3 — Announcements

| Location | Before | After |
|---|---|---|
| `src/components/portal/AnnouncementsFeed.tsx:19` | `Loading announcements...` | `Loading...` |
| `src/components/portal/AnnouncementsFeed.tsx:46` | `Please enter both title and announcement body.` | `Enter a title and message.` |
| `src/components/portal/AnnouncementsFeed.tsx:58` | `Announcement broadcasted successfully!` | `Announcement posted.` |
| `src/components/portal/AnnouncementsFeed.tsx:108` | `Company & Squad Announcements` / `Official operational updates, sprint guidelines, and squad directives.` / `Post Announcement` | `Announcements` / `Team updates, deadlines, and squad news.` / `New announcement` |
| `src/components/portal/AnnouncementsFeed.tsx:128` | `All Broadcasts ({n})` / `Company-Wide` / `Squad Specific` | `All ({n})` / `Everyone` / `Squad` |
| `src/components/portal/AnnouncementsFeed.tsx:155` | `No Announcements Found` / `Check back later for official broadcasts from leadership.` | `No announcements yet` / `Updates from leads and managers will appear here.` |
| `src/components/portal/AnnouncementsFeed.tsx:172` | `Company-Wide` / `{squad} Directive` | `Everyone` / `{squad}` |
| `src/components/portal/AnnouncementsFeed.tsx:183` | `Permanently delete this broadcast?` / `Announcement deleted from broadcast network.` | `Delete this announcement? This cannot be undone.` / `Announcement deleted.` |
| `src/components/portal/AnnouncementsFeed.tsx:215` | `Broadcasted by: {name \|\| 'Executive Leadership'}` | `Posted by: {name \|\| 'Management'}` |
| `src/components/portal/AnnouncementsFeed.tsx:237` | `Broadcast Announcement` / `Scope & Target Audience` / `Global (All Staff)` / `Specific Squad` / `Select Target Squad` | `New announcement` / `Who sees this` / `Everyone` / `One squad` / `Squad` |
| `src/components/portal/AnnouncementsFeed.tsx:303` | `Announcement Title` / `e.g. Sprint Release & Production Standards` / `Message Content & Formatting` | `Title` / `e.g. Friday design review time` / `Message` |
| `src/components/portal/AnnouncementsFeed.tsx:353` | `'\n- Key item or deliverable\n'` / `Type your broadcast message... (Use formatting buttons or markdown syntax)` / `Broadcast Notice` | `'\n- Key item\n'` / `Write your message...` / `Post` |

## Area 4 — Directory & People Dialogs

| Location | Before | After |
|---|---|---|
| `src/components/portal/PeopleDirectoryView.tsx:110` | `Loading directory...` | `Loading...` |
| `src/components/portal/PeopleDirectoryView.tsx:174` | `Failed to generate certificate document. Please try again.` | `Could not create document. Try again.` |
| `src/components/portal/PeopleDirectoryView.tsx:183` | `Member full name is required.` / `Please enter a valid email address.` | `Enter a full name.` / `Enter a valid email address.` |
| `src/components/portal/PeopleDirectoryView.tsx:211` | `Invitation sent to ...! Member ID: ...` / `Failed to invite member.` | `Invite sent to ... (...).` / `Could not send invite.` |
| `src/components/portal/PeopleDirectoryView.tsx:236` | `Password recovery email sent to ...` / `Recovery Link Sent` / `Failed to send recovery email.` / `Reset Failed` | `Reset email sent to ...` / `Link sent` / `Could not send reset email.` / `Reset failed` |
| `src/components/portal/PeopleDirectoryView.tsx:252` | `People Directory` / `Manage permanent DGH identities, password access, roles, and certificates.` / `Create Staff Account` | `Directory` / `Manage team accounts, roles, passwords, and credentials.` / `Add person` |
| `src/components/portal/PeopleDirectoryView.tsx:565` | `Generate Certificate for {name}` / `Select Certificate Template` / `Designation / Role Title` / `Duration Tag` / `Squad / Scope Reference` / `Generate & Open Preview` | `Create credential for {name}` / `Template` / `Role title` / `Duration` / `Squad or team` / `Create & preview` |
| `src/components/portal/PeopleDirectoryView.tsx:644` | `Download Stamped PDF` | `Download PDF` |
| `src/components/portal/PeopleDirectoryView.tsx:711` | `Create New Staff Account` / `Work Email *` / `member@domain.com` / `Role Tier` / `Member Specialist` / `Intern Specialist` / `Operations Manager` / `CEO / Executive` / `Professional Title` / `Invite Member` | `Add new person` / `Email *` / `alex@digihust.com` / `Role` / `Specialist` / `Intern` / `Manager` / `CEO` / `Job title` / `Send invite` |
| `src/components/portal/PeopleDirectoryView.tsx:812` | `Send Password Recovery Link` / `Send Reset Email` | `Send password reset` / `Send email` |
| `src/components/portal/RoleManagementModal.tsx:27` | `Access Prohibited` / `Only Executive CEO authority can distribute, promote, or alter user roles and permissions.` / `Dismiss` | `Access denied` / `Only the CEO can change user roles and permissions.` / `Close` |
| `src/components/portal/RoleManagementModal.tsx:51` | `Please provide a mandatory justification reason for the audit log.` / `Failed to update role tier.` / `Successfully updated permissions and squad...` | `Enter a reason for this change.` / `Could not update role.` / `Updated role and squad...` |
| `src/components/portal/RoleManagementModal.tsx:90` | `Role & Permission Distribution: {name}` / `Assign Access Tier` / `Squad Department Allocation` / `Mandatory Governance Justification (Audit Log)` / `Historical Permission Audit Log` / `Authorize & Apply Role Change` | `Role & permissions: {name}` / `Role` / `Team / squad` / `Reason for change` / `Past role changes` / `Save changes` |
| `src/components/portal/RoleManagementModal.tsx:125` | `Sanitized brief execution, sub-task manager, squad announcements.` / `Task execution, staging deliverable submissions, verified credentials.` | `Run team projects, steps, and squad announcements.` / `Work on projects, submit work, view credentials.` |
| `src/components/dashboard/PeopleManagement/QuickInviteModal.tsx:37` | `Please fill out all required fields (Name, Work Email, Job Title).` / `Please enter a valid work email address.` / `Failed to invite member.` | `Enter a name, email, and job title.` / `Enter a valid email address.` / `Could not send invite.` |
| `src/components/dashboard/PeopleManagement/QuickInviteModal.tsx:111` | `Direct Talent Onboarding` / `Add verified domain specialists directly to the DigiHust roster` / `Pending Onboarding` / `Send Invite & Add to Roster` | `Invite person` / `Send an email invite to join the portal.` / `Pending` / `Send invite` |
| `src/components/dashboard/PeopleManagement/SquadMatrixView.tsx:46` | `{n} Sprints` / `Squad Specialists ({n})` | `{n}` / `Team members ({n})` |
| `src/components/dashboard/PeopleManagement/UserProfileDrawer.tsx:127` | `Profile details updated successfully!` / `A reason is required for status transition audits.` / `Split configuration updated.` / `Pending Onboarding` | `Profile saved.` / `Enter a reason for this status change.` / `Payment split saved.` / `Pending` |
| `src/components/dashboard/PeopleManagement/UserProfileDrawer.tsx:249` | `Promote / Move Squad` / `Remove Member` / `Workload` / `Status Logs` / `Admin Notes` | `Change role` / `Remove` / `Projects` / `History` / `Notes` |
| `src/components/dashboard/PeopleManagement/UserProfileDrawer.tsx:321` | `Profile Avatar Picture` / `Optimizing and loading photo...` / `Identity & Credentials` / `Assigned Projects & Deliverables` / `Audit Trail & Status Transitions` | `Photo` / `Loading photo...` / `Contact` / `Projects` / `Status history` |
| `src/components/dashboard/PeopleManagement/UserProfileDrawer.tsx:680` | `Transition User Status` / `Confirm Transition` / `Reassign Role & Squad` / `Apply Role & Squad` | `Change status` / `Save status` / `Change role & squad` / `Save changes` |
| `src/components/dashboard/PeopleManagement/PeopleDirectory.tsx:184` | `A reason is required for bulk status audit logging.` / `Pending Onboarding` / `Invite Talent` / `Bulk Status Transition` / `Bulk Squad Reassignment` | `Enter a reason for this status change.` / `Pending` / `Invite person` / `Change status` / `Change squad` |

## Area 5 — Credentials / Certificates & Bulk Import

| Location | Before | After |
|---|---|---|
| `src/components/portal/CertificateManager.tsx:58` | `Loading credentials vault...` | `Loading...` |
| `src/components/portal/CertificateManager.tsx:134` | `Please select a member.` / `Please provide a valid Google Drive or web URL...` / `Please select a file to upload...` | `Choose a person.` / `Enter a valid link...` / `Choose a file...` |
| `src/components/portal/CertificateManager.tsx:187` | `Successfully saved and synced {n} document(s) to cloud.` / `Error uploading document. Please try again.` | `Saved {n} document(s).` / `Could not upload document. Try again.` |
| `src/components/portal/CertificateManager.tsx:281` | `Offer Letters & Experience Certificates` / `Upload / Attach Document` / `Total Talent Pool` / `Total Uploaded Docs` | `Credentials` / `Upload document` / `Team members` / `Uploaded` |
| `src/components/portal/CertificateManager.tsx:372` | `My Official Documents & Certificates` / `No Credentials Issued Yet` / `Pending Release` / `Download link will activate upon release by CEO.` | `My credentials` / `No documents yet` / `Waiting approval` / `Download opens once a manager releases it.` |
| `src/components/portal/CertificateManager.tsx:588` | `Experience / Completion` / `Upload Offer` / `Upload Certificate` / `Upload More` | `Certificate` / `Add offer` / `Add certificate` / `Add more` |
| `src/components/portal/CertificateManager.tsx:860` | `Upload & Attach Member Documents` / `Document Category *` / `Document Source *` / `Document Release & Visibility Status (CEO Control)` / `Release to Portal` / `Hold as Locked` / `Completely Hidden` | `Upload documents` / `Document type *` / `File or link *` / `Who can see this` / `Ready now` / `Locked` / `Hidden` |
| `src/components/portal/CertificateManager.tsx:1230` | `Edit Document / Status` / `Document Title` / `Status & Member Visibility` | `Edit document` / `Title` / `Visibility` |
| `src/components/portal/BulkImportModal.tsx:56` | `The provided file has no data rows.` / `Import Complete` / `No new members were created; review skipped rows.` | `This file has no data rows.` / `Import done` / `No people were added. Check the skipped rows.` |
| `src/components/portal/BulkImportModal.tsx:199` | `Bulk Invite Members from CSV` / `Select File` / `Download Sample CSV Template` / `Use Demo Sample Data →` | `Import people from CSV` / `Choose file` / `Download sample CSV` / `Use sample data →` |

## Area 6 — Inquiries & Sprints (+ Assignment Leftovers)

| Location | Before | After |
|---|---|---|
| `src/components/portal/InboundLeadsManager.tsx:180` | `WhatsApp Launched` / `No email address found for this lead.` / `Gmail Launched` / `Mail Launched` | `WhatsApp opened` / `No email address on this inquiry.` / `Gmail opened` / `Mail opened` |
| `src/components/portal/InboundLeadsManager.tsx:211` | `Email draft template copied to clipboard!` / `Please enter a valid phone number...` / `Connected` / `Phone Not Saved` | `Email draft copied.` / `Enter a valid phone number...` / `Saved` / `Not saved` |
| `src/components/portal/InboundLeadsManager.tsx:244` | `Dispatching test notification...` / `Test WhatsApp alert dispatched!` | `Sending test message...` / `Test WhatsApp message sent.` |
| `src/components/portal/InboundLeadsManager.tsx:388` | `Total inbound` / `Search client, email, scope...` / `WhatsApp Gateway & Tester` | `Total` / `Search client, email, details...` / `WhatsApp setup & test` |
| `src/components/portal/InboundLeadsManager.tsx:603` | `Executive WhatsApp Automation Gateway` / `Send Live Test Alert to WhatsApp` / `Method 1: Free CallMeBot Personal API` / `Method 2: Custom Webhook...` | `WhatsApp alerts` / `Send test message` / `Option 1: Free CallMeBot` / `Option 2: Custom webhook...` |
| `src/components/portal/InboundLeadsManager.tsx:732` | `No client inquiries match your current search or filter criteria.` / `No client inquiries submitted yet.` | `No inquiries match your filters.` / `No inquiries yet.` |
| `src/components/portal/InboundLeadsManager.tsx:1038` | `Project scope` / `Collapse scope` / `No detailed scope provided.` | `Project details` / `Show less` / `No details provided.` |
| `src/components/portal/InboundLeadsManager.tsx:1158` | `Convert to Managed Project` / `Assign Delivery Squad` / `Assigned Technical / Squad Leader` / `DigiHust Revenue Split Policy` / `Launch Sprint in Workspace` | `Convert to project` / `Team / squad` / `Team lead` / `Revenue split` / `Create project` |
| `src/components/portal/InboundLeadsManager.tsx:1311` | `Delete Client Inquiry?` / `Confirm Delete` / `WhatsApp Client Chat` / `Start WhatsApp Chat` | `Delete inquiry?` / `Delete` / `WhatsApp chat` / `Open WhatsApp` |
| `src/components/portal/InquiriesAndSprintsView.tsx:314` | `Excluding unconverted leads` / `Past deadline, not completed` / `No sprints match your current search or filter criteria.` | `All converted projects` / `Past due date` / `No sprints match your filters.` |
| `src/components/portal/AssignmentWorkspace.tsx:1072` | `No deliverables listed yet.` | `Nothing listed yet.` |
| `src/components/portal/EditAssignmentModal.tsx:368` | `deliverables` / `No deliverables listed yet.` | `items to deliver` / `Nothing listed yet.` |

## Area 7 — Site CMS

| File | Before | After |
| :--- | :--- | :--- |
| `src/components/portal/cmsTabs.ts:24` | `Blog & Insights` | `Blog` |
| `src/components/portal/cmsTabs.ts:30` | `Company Story` | `About` |
| `src/components/portal/ServicesSlidesEditor.tsx:96` | `Storage upload failed. Draft left unchanged (base64 embedding is disabled).` | `Upload failed. Nothing changed.` |
| `src/components/portal/ServicesSlidesEditor.tsx:110` | `Storage upload failed. Draft left unchanged.` | `Upload failed. Nothing changed.` |
| `src/components/portal/ServicesSlidesEditor.tsx:193` | `Services page slides updated!` | `Services slides saved.` |
| `src/components/portal/ServicesSlidesEditor.tsx:234` | `showcase slides displayed in fixed order at the top of /services.` | `slides at the top of /services (order is fixed).` |
| `src/components/portal/ServicesSlidesEditor.tsx:532` | `Fix highlighted validation errors before saving` | `Fix the errors above before saving.` |
| `src/components/portal/ServicesCardsEditor.tsx:81` | `Services cards updated!` | `Service cards saved.` |
| `src/components/portal/ServicesCardsEditor.tsx:110` | `Storage upload failed. Draft left unchanged (base64 embedding is disabled).` | `Upload failed. Nothing changed.` |
| `src/components/portal/ServicesCardsEditor.tsx:125` | `Storage upload failed. Draft left unchanged.` | `Upload failed. Nothing changed.` |
| `src/components/portal/ServicesCardsEditor.tsx:177` | `Eight capability cards displayed in the Services section on the home page and on /services.` | `8 service cards shown on the home page and /services.` |
| `src/components/portal/SiteContentManager.tsx:264` | `Restricted Access` / `Only management (CEO or managers) can access the Live Website CMS Studio.` / `Return to Dashboard` | `No access` / `Only managers can edit site content.` / `Back to overview` |
| `src/components/portal/SiteContentManager.tsx:279` | `Changes saved successfully!` / `Changes Saved` / `Save Failed` | `Saved.` / `Saved` / `Save failed` |
| `src/components/portal/SiteContentManager.tsx:333` | `Hero section updated!` | `Hero saved.` |
| `src/components/portal/SiteContentManager.tsx:345` | `Company story & mission updated!` | `About section saved.` |
| `src/components/portal/SiteContentManager.tsx:435` | `Contact form illustration uploaded and saved!` / `Failed to process image file.` / `Error uploading image.` | `Image uploaded and saved.` / `Could not process image.` / `Could not upload image.` |
| `src/components/portal/SiteContentManager.tsx:458` | `Every application form link must start with https://` / `Careers page updated!` | `Each link must start with https://` / `Careers saved.` |
| `src/components/portal/SiteContentManager.tsx:488` | `New Testimonial added!` | `Testimonial added.` |
| `src/components/portal/SiteContentManager.tsx:510` | `FAQs updated!` | `FAQs saved.` |
| `src/components/portal/SiteContentManager.tsx:520` | `Reset FAQs back to the built-in default questions? Any custom FAQs will be cleared.` / `FAQs reset to built-in defaults!` | `Reset FAQs to the default questions? Custom FAQs will be removed.` / `FAQs reset to defaults.` |
| `src/components/portal/SiteContentManager.tsx:551` | `New Blog post published!` | `Blog post published.` |
| `src/components/portal/SiteContentManager.tsx:571` | `DANGER: This action replaces all live website content...` / `Website restored to defaults!` / `Reset cancelled: verification text did not match.` | `This replaces all live site content with the default text and images. Type "RESET" to confirm:` / `Website reset to defaults.` / `Reset cancelled.` |
| `src/components/portal/SiteContentManager.tsx:656` | `Live In Storage` | `Saved` |
| `src/components/portal/SiteContentManager.tsx:675` | `Five rotating two-line headlines and their supporting sub-lines. Both lines must be filled to override a slide headline.` | `5 rotating headlines and sub-lines. Fill both headline lines to change one.` |
| `src/components/portal/SiteContentManager.tsx:802` | `Keep lines concise so the headline fits without clipping or breaking the scramble animation.` | `Keep lines short so headlines fit on screen.` |
| `src/components/portal/SiteContentManager.tsx:845` | `Primary and secondary call-to-action labels and destinations. Links accept internal /paths or https:// URLs.` | `Button labels and links. Use a /path or https:// URL.` |
| `src/components/portal/SiteContentManager.tsx:951` | `Three short guarantee highlights displayed beneath the hero buttons.` | `3 short trust points under the hero buttons.` |
| `src/components/portal/SiteContentManager.tsx:1153` | `Client Testimonials` / `All client testimonials saved!` / `Save All Testimonials` / `Add Testimonial` / `Save Testimonial` | `Testimonials` / `Testimonials saved.` / `Save all` / `Add testimonial` / `Save` |
| `src/components/portal/SiteContentManager.tsx:1284` | `Add Testimonial` / `Client Full Name` / `Star Rating (1 \| 5)` / `Avatar Image URL` | `Add testimonial` / `Client name` / `Rating (1–5)` / `Photo link` |
| `src/components/portal/SiteContentManager.tsx:1364` | `Knowledge Hub & Technical Articles` / `Publish, edit, and manage articles...` / `Save All Posts` / `Create Blog Post` / `No Custom Blog Posts Yet` | `Blog posts` / `Write and edit posts shown at /blog.` / `Save all` / `New post` / `No blog posts yet` |
| `src/components/portal/SiteContentManager.tsx:1577` | `Full Article Body (Markdown supported)` / `Write article content using markdown...` | `Post body (Markdown supported)` / `Write your post (Markdown supported)...` |
| `src/components/portal/SiteContentManager.tsx:1620` | `Write & Publish New Blog Article` / `This will be published live to the DigiHust Insights Hub` / `Estimated Read Time` / `Article Cover Image` / `Publish Article Live` | `New blog post` / `This post goes live on /blog.` / `Read time` / `Cover image` / `Publish post` |
| `src/components/portal/SiteContentManager.tsx:2104` | `Company Story, Mission & Core Values` / `Save Story Changes` / `Company Mission` / `Company Vision` / `Founding Story Paragraph` | `About section` / `Save changes` / `Mission` / `Vision` / `Story` |
| `src/components/portal/SiteContentManager.tsx:2147` | `Global Contact Information & Social Handles` / `Save Contact Details` / `Official Email` | `Contact info & links` / `Save changes` / `Email` |
| `src/components/portal/SiteContentManager.tsx:2208` | `Contact Form Left Side Illustration / Image` / `Upload an image...` / `Illustration Image URL` / `Uploading & Optimizing...` / `Supports PNG, JPG, WebP, SVG...` | `Contact form image` / `Image shown next to the /contact form.` / `Image URL` / `Uploading...` / `PNG, JPG, WebP, or SVG.` |
| `src/components/portal/SiteContentManager.tsx:2326` | `Careers Page Content` / `Save Careers Changes` | `Careers` / `Save changes` |
| `src/components/portal/SiteContentManager.tsx:2456` | `Captured via the website footer newsletter form and synced with Supabase.` / `Loading subscribers from database...` / `No newsletter subscribers yet...` | `Emails collected from the footer signup form.` / `Loading subscribers...` / `No subscribers yet. Footer signups appear here.` |
| `src/components/portal/SiteContentManager.tsx:2536` | `Saved Live` | `Saved` |
| `src/components/portal/WorkContentTab.tsx:132` | `Only management can edit work projects and case studies.` | `Only managers can edit projects.` |
| `src/components/portal/WorkContentTab.tsx:176` | `Imported ... home-page project(s).` | `Imported ... project(s).` |
| `src/components/portal/WorkContentTab.tsx:207` | `Project visibility updated` / `Project deleted successfully` | `Visibility updated.` / `Project deleted.` |
| `src/components/portal/WorkContentTab.tsx:293` | `Invalid format. Accepted: JPG, PNG, and WebP only.` / `File exceeds 5 MB limit...` | `Use JPG, PNG, or WebP.` / `File is over 5 MB...` |
| `src/components/portal/WorkContentTab.tsx:343` | `Slug must contain only lowercase letters, numbers, and single hyphens.` / `Short description cannot exceed 140 characters.` / `Preview URL must begin with https://` | `Use only lowercase letters, numbers, and hyphens.` / `Keep short description under 140 characters.` / `Preview link must start with https://` |
| `src/components/portal/WorkContentTab.tsx:392` | `Card image URL / Logo URL / Tool icon URLs must begin with https://` / `Case study summary is required...` / `Case study summary cannot exceed 280 characters.` | `Image link / Logo link / Tool icon links must start with https://` / `Enter a case study summary.` / `Keep summary under 280 characters.` |
| `src/components/portal/WorkContentTab.tsx:449` | `New project added successfully!` / `Project updated successfully!` | `Project added.` / `Project saved.` |
| `src/components/portal/WorkContentTab.tsx:550` | `Add New Portfolio Project` / `Configure 16:9 card layout, preview link, and dedicated case study detail page.` / `1. Card Attributes (Homepage & Work Grid)` | `Add project` / `Set the card details, preview link, and case study page.` / `1. Card details` |
| `src/components/portal/WorkContentTab.tsx:741` | `High-performance property listing platform...` / `High-level narrative summary...` | `Describe what you built for this client...` / `Summarize the project and its impact...` |
| `src/components/portal/WorkContentTab.tsx:1113` | `Problem Statement (Challenge)` / `The Solution` / `The Results & Business Outcomes` / `Case Study Lightbox Gallery` | `Problem` / `Solution` / `Results` / `Gallery` |
| `src/components/portal/WorkContentTab.tsx:1651` | `Only management can save changes` / `Uploading Asset...` / `Create Project` / `Save Project Changes` | `Only managers can save changes` / `Uploading...` / `Add project` / `Save changes` |
| `src/components/portal/WorkContentTab.tsx:1679` | `Work Projects & Case Studies Studio` / `Manage 16:9 portfolio cards...` / `Add New Project` | `Work projects & case studies` / `Edit portfolio cards, preview links, and case study pages.` / `Add project` |
| `src/components/portal/WorkContentTab.tsx:1710` | `No new legacy projects to import — all items are already in this list.` | `All old projects are already in this list.` |
| `src/components/portal/WorkContentTab.tsx:1784` | `Case Study Active` / `Card Only` / `Preview Active` | `Case study` / `Card only` / `Preview` |

## Area 8 — Portal messages, analytics & shared strings

| File | Before | After |
| :--- | :--- | :--- |
| `src/context/AppContext.tsx:686` | `Please enter your registered email address.` / `Password is required to authenticate.` / `Authentication service is not configured.` | `Enter your email address.` / `Enter your password.` / `Sign-in is not set up right now.` |
| `src/context/AppContext.tsx:715` | `This account has been suspended by Executive Management.` | `Your account has been turned off by a manager.` |
| `src/context/AppContext.tsx:763` | `You have been logged out due to inactivity.` / `Session Expired` | `You were signed out because you were away.` / `Signed out` |
| `src/context/AppContext.tsx:796` | `No active authenticated session.` | `You are not signed in.` |
| `src/context/AppContext.tsx:831` | `Access Denied: Only CEO Master or Management authority can create user accounts.` / `Disabled in UI Preview Mode (read-only backend).` | `Only managers can invite members.` / `Preview mode is read-only.` |
| `src/context/AppContext.tsx:868` | `Invitation sent to ...` / `Member Invited` | `Invite sent to ...` / `Member invited` |
| `src/context/AppContext.tsx:874` | `Access Denied: Only CEO Master or Management authority can remove user accounts.` / `Cannot remove the active logged-in master administrator account.` | `Only managers can remove members.` / `You cannot remove your own account while signed in.` |
| `src/context/AppContext.tsx:919` | `Removed member ... from the platform database.` / `Member Deleted` | `Removed ...` / `Member removed` |
| `src/context/AppContext.tsx:925` | `Access Denied: Only CEO Master authority can reset user credentials.` / `Member does not have a valid email address for password recovery.` | `Only the CEO can reset member passwords.` / `This member needs a valid email address first.` |
| `src/context/AppContext.tsx:960` | `Access Denied: Only CEO Master authority can alter user account status.` / `Access Denied: Only CEO Master authority can assign delegated permissions.` | `Only the CEO can change account status.` / `Only the CEO can change permissions.` |
| `src/context/AppContext.tsx:1046` | `The inquiry status could not be saved. Please try again.` / `Update Failed` | `Could not save the status. Try again.` / `Save failed` |
| `src/context/AppContext.tsx:1071` | `Lead deleted from pipeline.` / `Lead Removed` | `Inquiry deleted.` / `Inquiry deleted` |
| `src/context/AppContext.tsx:1089` | `This lead no longer exists. Refresh and try again.` / `Conversion Failed` | `This inquiry is no longer here. Refresh and try again.` / `Could not start sprint` |
| `src/context/AppContext.tsx:1131` | `The project could not be created. Please try again.` / `The project was created, but the lead status could not be updated...` | `Could not create the sprint. Try again.` / `Sprint created, but the inquiry status did not update. Change it manually.` |
| `src/context/AppContext.tsx:1154` | `This project no longer exists. Refresh and try again.` / `Team Not Saved` / `The project team could not be saved. Please try again.` | `This sprint is no longer here. Refresh and try again.` / `Could not save team` / `Could not save the team. Try again.` |
| `src/context/AppContext.tsx:1207` | `Project removed from delivery ledger.` / `Project Deleted` / `Deliverable Not Saved` | `Sprint deleted.` / `Sprint deleted` / `Could not save file` |
| `src/context/AppContext.tsx:1439` | `Sprint assignment removed from workspace.` / `Assignment Deleted` | `Assignment deleted.` / `Assignment deleted` |
| `src/context/AppContext.tsx:1996` | `${newDoc.documentTitle} linked for ...` / `Credential Attached` | `${newDoc.documentTitle} added for ...` / `File added` |
| `src/context/AppContext.tsx:2023` | `Released to Portal` / `Completely Hidden from Member` / `Visible in Member Portal` | `available` / `hidden` / `visible` |
| `src/context/AppContext.tsx:2057` | `Document updated and synced to cloud.` / `Certificate removed from registry.` | `Document saved.` / `Document deleted.` |
| `src/context/AppContext.tsx:2168` | `Access Denied: Only Executive CEO authority can distribute roles.` / `... can reassign squads.` / `... can import members.` | `Only the CEO can change roles.` / `Only the CEO can change squads.` / `Only managers can import members.` |
| `src/context/AppContext.tsx:2540` | `Applicant must have a valid email before approval.` / `Invalid Applicant Email` / `Approval Failed` | `Add a valid email before approving.` / `Invalid email` / `Could not approve` |
| `src/context/AppContext.tsx:2588` | `Platform settings saved and synced to cloud.` / `Settings Saved` | `Settings saved.` / `Settings saved` |
| `src/components/portal/SiteContentManager.tsx:1534` | `Blog cover image uploaded!` / `Failed to process image file.` | `Image uploaded.` / `Could not process image.` |
| `src/components/portal/cmsStatus.ts:35` | `8 capability cards` | `8 service cards` |
| `src/components/portal/EditAssignmentModal.tsx:227` | `Enter a deliverable item before adding.` / `Maximum 10 deliverables allowed.` / `Add a deliverable item...` | `Enter an item before adding.` / `You can add up to 10 items.` / `Add an item to deliver...` |
| `src/components/dashboard/PeopleManagement/PeopleAnalyticsView.tsx:33` | `Total Talent Pool` / `Applicant Conversion` / `On-Time Milestone Delivery` / `Verified quality SLA benchmark` / `Squad Headcount Distribution` / `Most Active Specialists` | `Team size` / `Applicants approved` / `On-time delivery` / `Quality target` / `Members by squad` / `Top specialists` |
| `src/components/portal/SiteContentManager.tsx:159` | `Capability cards (8)` | `Service cards (8)` |
