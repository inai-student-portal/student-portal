# Account recovery — INAI Student Portal (SP-010)

**Status:** Manual administrator-assisted recovery is implemented. Email-based self-service is **not configured**.

## Helpdesk procedure

1. An account owner follows the "Forgot password?" link and contacts the university using approved contact details.
2. Authorized university staff **independently verify identity** before resetting anything. The site does not perform this verification.
3. The operator signs in and opens the target account in the admin user-management interface. They enter their own password again and a unique temporary replacement password.
4. The server validates permissions, limits unsuccessful operator authentication attempts, hashes the new password, revokes all existing account sessions and records the action in the audit log.
5. The operator shares the temporary password **only through a privately verified, institution-approved channel**. The recipient is required to change it immediately after signing in, before accessing any private functionality.

Regular administrators may reset only nonprivileged users. Privileged staff can be reset by a superadministrator; self-reset through the helpdesk endpoint is forbidden. A password reset **does not disable MFA**: existing staff TOTP enrollment and recovery codes remain active.

## Limitations before release

- No SMTP provider or confirmed mailbox ownership; do not promise automated email recovery.
- Mandatory password rotation is enforced by `users.must_change_password` (Alembic revision 0008). See `docs/mandatory-password-rotation.md`.
- The institute must approve an identity-verification procedure, secure credential delivery, account-lifecycle ownership, and recovery for a lost MFA device.
- Never put temporary passwords in GitHub, server logs, audit records, or support tickets. Never ask users for their existing password or MFA recovery codes.
- Operator reset responses contain no new password and are marked `Cache-Control: no-store`.
- The public recovery page asks users to contact the university; it does not reveal whether an account exists.

## Verification

Backend API regression tests cover role restrictions, inactive targets, actor password confirmation, revocation of old JWTs, audit entries, bcrypt byte limits, and MFA persistence. Playwright verifies the recovery navigation and administrative controls.
