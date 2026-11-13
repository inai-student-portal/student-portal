"""
Comprehensive Audit & End-to-End Verification Script
Runs against the running backend (http://localhost:8000) and frontend (http://localhost:3000)
"""
import sys
import json
import urllib.request
import urllib.parse
import urllib.error
import http.cookiejar
from datetime import datetime

API_BASE = "http://localhost:8000"
FRONTEND_BASE = "http://localhost:3000"

results = []

def record(test_id, name, status, details=""):
    results.append({
        "id": test_id,
        "name": name,
        "status": status,
        "details": details
    })
    symbol = "✅" if status == "PASS" else ("❌" if status == "FAIL" else "⚠️")
    print(f"{symbol} [{test_id}] {name}: {status} {details}")

class Client:
    def __init__(self, base_url):
        self.base_url = base_url
        self.cj = http.cookiejar.CookieJar()
        self.opener = urllib.request.build_opener(urllib.request.HTTPCookieProcessor(self.cj))
        self.token = None

    def request(self, method, path, data=None, headers=None):
        url = self.base_url + path
        hdrs = headers.copy() if headers else {}
        hdrs.setdefault("Origin", "http://localhost:3000")
        if self.token:
            hdrs["Authorization"] = f"Bearer {self.token}"
        
        body = None
        if data is not None:
            if isinstance(data, dict):
                body = json.dumps(data).encode("utf-8")
                hdrs["Content-Type"] = "application/json"
            elif isinstance(data, bytes):
                body = data

        req = urllib.request.Request(url, data=body, headers=hdrs, method=method)
        try:
            with self.opener.open(req) as resp:
                status_code = resp.getcode()
                resp_body = resp.read().decode("utf-8", errors="replace")
                try:
                    parsed = json.loads(resp_body)
                except Exception:
                    parsed = resp_body
                return status_code, parsed, resp.headers
        except urllib.error.HTTPError as e:
            err_body = e.read().decode("utf-8", errors="replace")
            try:
                parsed = json.loads(err_body)
            except Exception:
                parsed = err_body
            return e.code, parsed, e.headers
        except Exception as e:
            return 0, str(e), {}

def run_audit():
    print("=" * 60)
    print("STARTING COMPREHENSIVE QA & SECURITY AUDIT")
    print("=" * 60)

    # 1. Health check
    client = Client(API_BASE)
    c, data, _ = client.request("GET", "/health")
    if c == 200 and data.get("status") == "healthy":
        record("SYS-01", "Backend Health Check", "PASS")
    else:
        record("SYS-01", "Backend Health Check", "FAIL", f"Status: {c}, data: {data}")

    # 2. M01 - Guest public pages
    guest = Client(FRONTEND_BASE)
    for path in ["/", "/events", "/contacts", "/applicants/programs", "/about/organigram"]:
        c, _, _ = guest.request("GET", path)
        if c == 200:
            record(f"M01-{path}", f"Guest public route {path}", "PASS")
        else:
            record(f"M01-{path}", f"Guest public route {path}", "FAIL", f"Status: {c}")

    # 3. M02 - Guest navigating to private routes should redirect
    for priv_path in ["/admin/dashboard", "/admin/users", "/students/profile"]:
        class NoRedirectHandler(urllib.request.HTTPRedirectHandler):
            def http_error_302(self, req, fp, code, msg, headers):
                return fp
            def http_error_307(self, req, fp, code, msg, headers):
                return fp
        custom_opener = urllib.request.build_opener(NoRedirectHandler)
        req = urllib.request.Request(FRONTEND_BASE + priv_path)
        try:
            resp = custom_opener.open(req)
            code = resp.getcode()
            loc = resp.headers.get("Location", "")
            if code in (302, 307) and "/login" in loc:
                record(f"M02-{priv_path}", f"Guest route guard for {priv_path}", "PASS")
            else:
                record(f"M02-{priv_path}", f"Guest route guard for {priv_path}", "FAIL", f"Code: {code}, Loc: {loc}")
        except urllib.error.HTTPError as e:
            if e.code in (302, 307) and "/login" in e.headers.get("Location", ""):
                record(f"M02-{priv_path}", f"Guest route guard for {priv_path}", "PASS")
            else:
                record(f"M02-{priv_path}", f"Guest route guard for {priv_path}", "FAIL", f"Code: {e.code}")

    # 4. M03 - Student Login and Profile Edit
    student = Client(API_BASE)
    code, data, _ = student.request("POST", "/api/auth/login", {
        "email": "test@inai.kg",
        "password": "password123"
    })
    has_cookie = any(c.name == "auth_token" for c in student.cj)
    if code == 200 and (data.get("access_token") or has_cookie):
        student.token = data.get("access_token")
        record("M03-LOGIN", "Student Login", "PASS")
    else:
        record("M03-LOGIN", "Student Login", "FAIL", f"Code: {code}, data: {data}")

    if student.token or has_cookie:
        # Load profile
        code, prof, _ = student.request("GET", "/api/students/profile")
        if code == 200 and prof.get("email") == "test@inai.kg":
            record("M03-PROFILE-LOAD", "Student Load Own Profile", "PASS", f"Name: {prof.get('full_name')}")
        else:
            record("M03-PROFILE-LOAD", "Student Load Own Profile", "FAIL", f"Code: {code}")

        # Edit permitted name
        orig_name = prof.get("full_name")
        code, updated, _ = student.request("PUT", "/api/students/profile", {
            "full_name": "Иванов Иван Тестовый",
            "short_name": "Иван Т."
        })
        if code == 200 and updated.get("full_name") == "Иванов Иван Тестовый":
            record("M03-PROFILE-EDIT", "Student Edit Permitted Name", "PASS")
            # Restore name
            student.request("PUT", "/api/students/profile", {"full_name": orig_name})
        else:
            record("M03-PROFILE-EDIT", "Student Edit Permitted Name", "FAIL", f"Code: {code}, data: {updated}")

        # 5. M04 - Attempt to modify academic group/course (Privilege Escalation / Field Tampering)
        code, tampered, _ = student.request("PUT", "/api/students/profile", {
            "group": "HACKED-GROUP",
            "course": "10 курс",
            "role": "admin"
        })
        if code in (400, 422):
            record("M04-ACADEMIC-TAMPER", "Reject Academic Modification", "PASS", f"Rejected with {code}")
        else:
            record("M04-ACADEMIC-TAMPER", "Reject Academic Modification", "FAIL", f"Allowed! Code {code}: {tampered}")

        # 6. RBAC: Student accessing admin endpoints
        for admin_ep in [
            ("GET", "/api/admin/users"),
            ("POST", "/api/admin/users"),
            ("GET", "/api/admin/dashboard/stats"),
            ("GET", "/api/admin/settings"),
            ("POST", "/api/admin/news"),
            ("POST", "/api/admin/events"),
            ("GET", "/api/clubs/admin/applications")
        ]:
            c, d, _ = student.request(admin_ep[0], admin_ep[1], {})
            if c == 403:
                record(f"SEC-RBAC-{admin_ep[1]}", f"Student access to {admin_ep[1]}", "PASS", "Forbidden (403)")
            else:
                record(f"SEC-RBAC-{admin_ep[1]}", f"Student access to {admin_ep[1]}", "FAIL", f"Expected 403, got {c}")

        # 7. M05 & M06 - Student Clubs application and leaving
        # Fetch active clubs
        c, clubs_list, _ = student.request("GET", "/api/clubs")
        if c == 200 and len(clubs_list) >= 2:
            club1_id = clubs_list[0]["id"]
            club2_id = clubs_list[1]["id"]
            
            # Apply to club 1
            c1, r1, _ = student.request("POST", "/api/clubs/join", {
                "club_id": club1_id,
                "contact": "@student_qa"
            })
            # Apply to club 2
            c2, r2, _ = student.request("POST", "/api/clubs/join", {
                "club_id": club2_id,
                "contact": "@student_qa"
            })
            if c1 in (200, 409) and c2 in (200, 409):
                record("M05-CLUB-APPLY", "Apply to Two Clubs", "PASS")
                # Cancel club 1 application
                c_del, _, _ = student.request("DELETE", f"/api/clubs/applications/{club1_id}")
                if c_del == 204:
                    record("M05-CLUB-CANCEL-ONE", "Cancel Club 1 Application", "PASS")
                else:
                    record("M05-CLUB-CANCEL-ONE", "Cancel Club 1 Application", "FAIL", f"Status: {c_del}")
            else:
                record("M05-CLUB-APPLY", "Apply to Two Clubs", "FAIL", f"C1: {c1}, C2: {c2}")

    # 8. Admin Login and Management
    admin = Client(API_BASE)
    code, data, _ = admin.request("POST", "/api/auth/login", {
        "email": "admin@inai.kg",
        "password": "AdminPass12345!"
    })
    admin_has_cookie = any(c.name == "auth_token" for c in admin.cj)
    if code == 200 and (data.get("access_token") or admin_has_cookie):
        admin.token = data.get("access_token")
        record("ADM-LOGIN", "Admin Login", "PASS")
    else:
        record("ADM-LOGIN", "Admin Login", "FAIL", f"Code: {code}, data: {data}")

    if admin.token or admin_has_cookie:
        # Admin dashboard stats
        c, stats, _ = admin.request("GET", "/api/admin/dashboard/stats")
        if c == 200 and "users_count" in stats:
            record("ADM-STATS", "Admin Dashboard Stats", "PASS", f"Users: {stats.get('users_count')}")
        else:
            record("ADM-STATS", "Admin Dashboard Stats", "FAIL", f"Code: {c}, data: {stats}")

        # M13: Create, edit, delete site setting
        test_key = f"test_contact_email_{int(datetime.now().timestamp())}"
        c, s_created, _ = admin.request("POST", "/api/admin/settings", {
            "key": test_key,
            "value": "audit@inai.kg",
            "description": "QA Audit setting",
            "group": "general"
        })
        if c == 201:
            record("M13-SETTING-CREATE", "Admin Create Setting", "PASS")
            s_id = s_created["id"]
            # Edit setting
            c, s_updated, _ = admin.request("PUT", f"/api/admin/settings/{s_id}", {
                "value": "audit-updated@inai.kg"
            })
            if c == 200 and s_updated.get("value") == "audit-updated@inai.kg":
                record("M13-SETTING-EDIT", "Admin Edit Setting", "PASS")
            else:
                record("M13-SETTING-EDIT", "Admin Edit Setting", "FAIL", f"Code: {c}")

            # Verify public settings does NOT expose arbitrary keys
            c, pub_settings, _ = client.request("GET", "/api/admin/settings/public")
            if c == 200 and test_key not in pub_settings:
                record("M13-PUBLIC-ALLOWLIST", "Public Settings Key Allowlist", "PASS")
            else:
                record("M13-PUBLIC-ALLOWLIST", "Public Settings Key Allowlist", "FAIL", f"Exposed private key in public!")

            # Delete setting
            c, _, _ = admin.request("DELETE", f"/api/admin/settings/{s_id}")
            if c == 200:
                record("M13-SETTING-DELETE", "Admin Delete Setting", "PASS")
            else:
                record("M13-SETTING-DELETE", "Admin Delete Setting", "FAIL", f"Code: {c}")
        else:
            record("M13-SETTING-CREATE", "Admin Create Setting", "FAIL", f"Code: {c}, data: {s_created}")

        # M07, M08: News draft, publish, archive
        slug = f"qa-news-draft-{int(datetime.now().timestamp())}"
        c, news_item, _ = admin.request("POST", "/api/admin/news", {
            "title": "QA Test News Item",
            "slug": slug,
            "content": "<p>Test news content</p>",
            "category": "События",
            "status": "draft"
        })
        if c == 201:
            news_id = news_item["id"]
            record("M07-NEWS-DRAFT", "Admin Create News Draft", "PASS")
            # Guest check draft is NOT visible
            c, _, _ = client.request("GET", f"/api/admin/news/public/{news_id}")
            if c == 404:
                record("M07-DRAFT-HIDDEN", "Guest Cannot Access Draft News", "PASS")
            else:
                record("M07-DRAFT-HIDDEN", "Guest Cannot Access Draft News", "FAIL", f"Code: {c}")

            # M08: Publish news
            c, published_news, _ = admin.request("PUT", f"/api/admin/news/{news_id}", {
                "status": "published"
            })
            if c == 200 and published_news.get("status") == "published":
                record("M08-NEWS-PUBLISH", "Admin Publish News", "PASS")
                # Guest should now see it
                c, pub_item, _ = client.request("GET", f"/api/admin/news/public/{news_id}")
                if c == 200 and pub_item.get("title") == "QA Test News Item":
                    record("M08-NEWS-PUBLIC-VISIBLE", "Guest Sees Published News", "PASS")
                else:
                    record("M08-NEWS-PUBLIC-VISIBLE", "Guest Sees Published News", "FAIL", f"Code: {c}")

                # Archive news
                admin.request("PUT", f"/api/admin/news/{news_id}", {"status": "archived"})
                c, _, _ = client.request("GET", f"/api/admin/news/public/{news_id}")
                if c == 404:
                    record("M08-NEWS-ARCHIVE-HIDDEN", "Guest Cannot See Archived News", "PASS")
                else:
                    record("M08-NEWS-ARCHIVE-HIDDEN", "Guest Cannot See Archived News", "FAIL", f"Code: {c}")
            else:
                record("M08-NEWS-PUBLISH", "Admin Publish News", "FAIL", f"Code: {c}")
        else:
            record("M07-NEWS-DRAFT", "Admin Create News Draft", "FAIL", f"Code: {c}, data: {news_item}")

        # M09: Repeat publication/archive on an event
        ev_slug = f"qa-event-draft-{int(datetime.now().timestamp())}"
        c, ev_item, _ = admin.request("POST", "/api/admin/events", {
            "title": "QA Test Event Item",
            "slug": ev_slug,
            "content": "<p>Test event content</p>",
            "category": "Хакатоны",
            "status": "draft"
        })
        if c == 201:
            ev_id = ev_item["id"]
            record("M09-EVENT-DRAFT", "Admin Create Event Draft", "PASS")
            # Guest cannot see draft event
            c, _, _ = client.request("GET", f"/api/admin/events/public/{ev_id}")
            if c == 404:
                record("M09-EVENT-DRAFT-HIDDEN", "Guest Cannot Access Draft Event", "PASS")
            else:
                record("M09-EVENT-DRAFT-HIDDEN", "Guest Cannot Access Draft Event", "FAIL", f"Code: {c}")

            # Publish event
            c, pub_ev, _ = admin.request("PUT", f"/api/admin/events/{ev_id}", {"status": "published"})
            if c == 200 and pub_ev.get("status") == "published":
                record("M09-EVENT-PUBLISH", "Admin Publish Event", "PASS")
                c, guest_ev, _ = client.request("GET", f"/api/admin/events/public/{ev_id}")
                if c == 200 and guest_ev.get("title") == "QA Test Event Item":
                    record("M09-EVENT-PUBLIC-VISIBLE", "Guest Sees Published Event", "PASS")
                else:
                    record("M09-EVENT-PUBLIC-VISIBLE", "Guest Sees Published Event", "FAIL", f"Code: {c}")

                # Archive event
                admin.request("PUT", f"/api/admin/events/{ev_id}", {"status": "archived"})
                c, _, _ = client.request("GET", f"/api/admin/events/public/{ev_id}")
                if c == 404:
                    record("M09-EVENT-ARCHIVE-HIDDEN", "Guest Cannot See Archived Event", "PASS")
                else:
                    record("M09-EVENT-ARCHIVE-HIDDEN", "Guest Cannot See Archived Event", "FAIL", f"Code: {c}")
            else:
                record("M09-EVENT-PUBLISH", "Admin Publish Event", "FAIL", f"Code: {c}")
        else:
            record("M09-EVENT-DRAFT", "Admin Create Event Draft", "FAIL", f"Code: {c}, data: {ev_item}")

        # M10: CMS page with Cyrillic slug and image block
        cyrillic_slug = f"проверочная-страница-{int(datetime.now().timestamp())}"
        c, page_item, _ = admin.request("POST", "/api/admin/pages", {
            "title": "Проверочная страница",
            "slug": cyrillic_slug,
            "content": "Содержимое страницы",
            "content_blocks": [
                {"type": "heading", "content": "Заголовок блока"},
                {"type": "text", "content": "Текст проверочного блока"}
            ],
            "status": "draft"
        })
        if c == 201:
            p_id = page_item["id"]
            record("M10-CMS-UNICODE-SLUG", "Create CMS Page Unicode Slug", "PASS")
            # Publish page
            admin.request("PUT", f"/api/admin/pages/{p_id}", {"is_published": True})
            # Fetch by encoded slug
            enc_slug = urllib.parse.quote(cyrillic_slug)
            c, pub_page, _ = client.request("GET", f"/api/admin/pages/slug/{enc_slug}")
            if c == 200 and pub_page.get("title") == "Проверочная страница":
                record("M10-CMS-PUBLIC-UNICODE", "Fetch Published Page with Unicode Slug", "PASS")
            else:
                record("M10-CMS-PUBLIC-UNICODE", "Fetch Published Page with Unicode Slug", "FAIL", f"Code: {c}")
        else:
            record("M10-CMS-UNICODE-SLUG", "Create CMS Page Unicode Slug", "FAIL", f"Code: {c}, data: {page_item}")

        # M17, M18: File upload and referenced deletion protection
        boundary = "----WebKitFormBoundaryQA"
        body = (
            f"--{boundary}\r\n"
            f'Content-Disposition: form-data; name="file"; filename="test_audit.jpg"\r\n'
            f"Content-Type: image/jpeg\r\n\r\n"
            f"\xff\xd8\xff\xe0\x00\x10JFIF\x00\x01\x01\x01\x00`\x00`\x00\x00\xff\xdb\x00C\x00"
            f"\x08\x06\x06\x07\x06\x05\x08\x07\x07\x07\t\t\x08\n\x0c\x14\r\x0c\x0b\x0b\x0c\x19\x12\x13\x0f"
            f"\x14\x1d\x1a\x1f\x1e\x1d\x1a\x1c\x1c $.' \",#\x1c\x1c(7),01444\x1f'9=82<.342\xff\xc0\x00\x0b"
            f"\x08\x00\x01\x00\x01\x01\x01\x11\x00\xff\xc4\x00\x1f\x00\x00\x01\x05\x01\x01\x01\x01\x01\x01\x00"
            f"\x00\x00\x00\x00\x00\x00\x00\x01\x02\x03\x04\x05\x06\x07\x08\t\n\x0b\xff\xda\x00\x08\x01\x01\x00"
            f"\x00?\x00\xbf\x00\xff\xd9\r\n"
            f"--{boundary}--\r\n"
        ).encode("latin-1")
        c, upload_res, _ = admin.request("POST", "/api/admin/upload/news", data=body, headers={
            "Content-Type": f"multipart/form-data; boundary={boundary}"
        })
        uploaded_url = upload_res.get("url") if isinstance(upload_res, dict) else None
        if c == 200 and uploaded_url:
            record("M17-UPLOAD-IMAGE", "Admin Upload Image", "PASS", uploaded_url)

            # Attach to news item
            c, attached, _ = admin.request("POST", "/api/admin/news", {
                "title": "News with Image",
                "slug": f"news-img-{int(datetime.now().timestamp())}",
                "content": "Content",
                "cover_image": uploaded_url,
                "status": "draft"
            })
            attached_id = attached.get("id") if isinstance(attached, dict) else None

            # M17: Try deleting the referenced file -> MUST fail with 409
            c, del_res, _ = admin.request("DELETE", "/api/admin/upload/file", {
                "file_path": uploaded_url
            })
            if c == 409:
                record("M17-REJECT-DELETE-REFERENCED", "Reject Deleting Referenced Media", "PASS", "Conflict (409)")
            else:
                record("M17-REJECT-DELETE-REFERENCED", "Reject Deleting Referenced Media", "FAIL", f"Expected 409, got {c}")

            # M18: Unlink image from content, then delete -> MUST succeed
            if attached_id:
                admin.request("PUT", f"/api/admin/news/{attached_id}", {"cover_image": None})
            c, del_res2, _ = admin.request("DELETE", "/api/admin/upload/file", {
                "file_path": uploaded_url
            })
            if c == 200:
                record("M18-DELETE-UNREFERENCED", "Delete Unreferenced Media", "PASS")
            else:
                record("M18-DELETE-UNREFERENCED", "Delete Unreferenced Media", "FAIL", f"Expected 200, got {c}")
        else:
            record("M17-UPLOAD-IMAGE", "Admin Upload Image", "FAIL", f"Code: {c}, data: {upload_res}")

        # M16: Request unpublished document via direct URL
        c, doc_res, _ = admin.request("POST", "/api/admin/documents", {
            "title": "Secret Document Draft",
            "file_name": "draft_doc.pdf",
            "file_path": "/uploads/documents/draft_doc.pdf",
            "file_size": 1024,
            "category": "academic",
            "is_published": False
        })
        if c == 201:
            c_doc, _, _ = client.request("GET", "/uploads/documents/draft_doc.pdf")
            if c_doc == 404:
                record("M16-UNPUBLISHED-DOCUMENT", "Guest Cannot Download Draft Document", "PASS", "404 Not Found")
            else:
                record("M16-UNPUBLISHED-DOCUMENT", "Guest Cannot Download Draft Document", "FAIL", f"Expected 404, got {c_doc}")

        # M21: Session revocation on logout
        temp_admin = Client(API_BASE)
        c, d, _ = temp_admin.request("POST", "/api/auth/login", {
            "email": "admin@inai.kg",
            "password": "AdminPass12345!"
        })
        if c == 200:
            # Logout
            c_logout, _, _ = temp_admin.request("POST", "/api/auth/logout")
            if c_logout == 200:
                # Attempt to use old session
                c_after, _, _ = temp_admin.request("GET", "/api/admin/dashboard/stats")
                if c_after == 401:
                    record("M21-SESSION-REVOCATION", "Session Revoked on Logout", "PASS", "401 Unauthorized")
                else:
                    record("M21-SESSION-REVOCATION", "Session Revoked on Logout", "FAIL", f"Got {c_after}")
                # Re-login main admin since auth_version was incremented
                _, admin_login_data, _ = admin.request("POST", "/api/auth/login", {
                    "email": "admin@inai.kg",
                    "password": "AdminPass12345!"
                })
                admin.token = admin_login_data.get("access_token")

        # M14: News editor RBAC
        news_editor_email = f"news_editor_{int(datetime.now().timestamp())}@inai.kg"
        c, ne_user, _ = admin.request("POST", "/api/admin/users", {
            "email": news_editor_email,
            "password": "NewsEditorPass123!",
            "full_name": "News Editor Staff",
            "role": "news_editor",
            "is_active": True
        })
        if c == 200:
            ne_client = Client(API_BASE)
            # Initial login requires password rotation because must_change_password=True
            c, d, _ = ne_client.request("POST", "/api/auth/login", {
                "email": news_editor_email,
                "password": "NewsEditorPass123!"
            })
            c_rot, _, _ = ne_client.request("POST", "/api/auth/change-password", {
                "old_password": "NewsEditorPass123!",
                "new_password": "NewsEditorPass123!New"
            })
            # Re-login with new password
            c, d, _ = ne_client.request("POST", "/api/auth/login", {
                "email": news_editor_email,
                "password": "NewsEditorPass123!New"
            })
            if c == 200:
                # News operation permitted
                c_news, _, _ = ne_client.request("GET", "/api/admin/news")
                # Cross-role operation denied
                c_ev, _, _ = ne_client.request("GET", "/api/admin/events")
                c_us, _, _ = ne_client.request("GET", "/api/admin/users")
                if c_news == 200 and c_ev == 403 and c_us == 403:
                    record("M14-NEWS-EDITOR-RBAC", "News Editor Permitted News / Denied Events & Users", "PASS")
                else:
                    record("M14-NEWS-EDITOR-RBAC", "News Editor Permitted News / Denied Events & Users", "FAIL", f"News: {c_news}, Events: {c_ev}, Users: {c_us}")
            else:
                record("M14-NEWS-EDITOR-RBAC", "News Editor Login", "FAIL", f"Code: {c}")
        else:
            record("M14-NEWS-EDITOR-RBAC", "Create News Editor", "FAIL", f"Code: {c}, data: {ne_user}")

        # M22: Staff password rotation after operator reset
        m22_email = f"student_m22_{int(datetime.now().timestamp())}@inai.kg"
        c, m22_user, _ = admin.request("POST", "/api/admin/users", {
            "email": m22_email,
            "password": "InitialLongPassword123!",
            "full_name": "M22 Test Student",
            "role": "student",
            "is_active": True
        })
        m22_id = m22_user.get("id") if isinstance(m22_user, dict) else 1
        c, reset_res, _ = admin.request("POST", f"/api/admin/users/{m22_id}/reset-password", {
            "operator_password": "AdminPass12345!",
            "new_password": "TempPassword123!"
        })
        if c == 200:
            temp_client = Client(API_BASE)
            c_login, _, _ = temp_client.request("POST", "/api/auth/login", {
                "email": m22_email,
                "password": "TempPassword123!"
            })
            if c_login == 200:
                # Attempt protected endpoint before password change -> MUST be 403
                c_blocked, _, _ = temp_client.request("GET", "/api/students/profile")
                if c_blocked == 403:
                    record("M22-TEMP-PASSWORD-BLOCKED", "Temporary Credential Blocked on Protected Endpoints", "PASS", "403 Forbidden")
                    # Rotate password
                    c_rot, _, _ = temp_client.request("POST", "/api/auth/change-password", {
                        "old_password": "TempPassword123!",
                        "new_password": "password12345"
                    })
                    if c_rot == 200:
                        record("M22-TEMP-PASSWORD-ROTATED", "Rotate Temporary Credential to Permanent", "PASS")
                    else:
                        record("M22-TEMP-PASSWORD-ROTATED", "Rotate Temporary Credential to Permanent", "FAIL", f"Code: {c_rot}")
                else:
                    record("M22-TEMP-PASSWORD-BLOCKED", "Temporary Credential Blocked on Protected Endpoints", "FAIL", f"Got: {c_blocked}")
            else:
                record("M22-TEMP-PASSWORD-BLOCKED", "Login with Temporary Credential", "FAIL", f"Code: {c_login}")
        else:
            record("M22-TEMP-PASSWORD-BLOCKED", "Operator Password Reset", "FAIL", f"Code: {c}, data: {reset_res}")

        # M23: Staff MFA enrollment, OTP login, and code reuse rejection
        try:
            import pyotp
            mfa_email = f"mfa_staff_{int(datetime.now().timestamp())}@inai.kg"
            c, mfa_user, _ = admin.request("POST", "/api/admin/users", {
                "email": mfa_email,
                "password": "MfaStaffPass123!",
                "full_name": "MFA Test Staff",
                "role": "admin",
                "is_active": True
            })
            if c == 200:
                mfa_client = Client(API_BASE)
                # Rotate initial temporary password
                mfa_client.request("POST", "/api/auth/login", {"email": mfa_email, "password": "MfaStaffPass123!"})
                mfa_client.request("POST", "/api/auth/change-password", {
                    "old_password": "MfaStaffPass123!",
                    "new_password": "MfaStaffPass123!Perm"
                })
                mfa_client.request("POST", "/api/auth/login", {"email": mfa_email, "password": "MfaStaffPass123!Perm"})
                # Setup MFA
                c_setup, setup_data, _ = mfa_client.request("POST", "/api/auth/mfa/setup", {
                    "password": "MfaStaffPass123!Perm"
                })
                if c_setup == 200 and setup_data.get("secret"):
                    secret = setup_data["secret"]
                    totp = pyotp.TOTP(secret)
                    code = totp.now()
                    # Confirm MFA
                    c_conf, conf_data, _ = mfa_client.request("POST", "/api/auth/mfa/confirm", {"code": code})
                    if c_conf == 200 and conf_data.get("recovery_codes"):
                        rec_codes = conf_data["recovery_codes"]
                        record("M23-MFA-ENROLL", "Staff Enroll MFA", "PASS")
                        
                        # Try login without OTP -> MUST fail with 401
                        login_client = Client(API_BASE)
                        c_fail, _, _ = login_client.request("POST", "/api/auth/login", {
                            "email": mfa_email,
                            "password": "MfaStaffPass123!Perm"
                        })
                        if c_fail == 401:
                            record("M23-MFA-REQUIRED", "Login Without Second Factor Rejected", "PASS", "401 Unauthorized")
                        else:
                            record("M23-MFA-REQUIRED", "Login Without Second Factor Rejected", "FAIL", f"Got: {c_fail}")

                        # Login with valid recovery code
                        c_rec, _, _ = login_client.request("POST", "/api/auth/login", {
                            "email": mfa_email,
                            "password": "MfaStaffPass123!Perm",
                            "recovery_code": rec_codes[0]
                        })
                        if c_rec == 200:
                            record("M23-MFA-RECOVERY-LOGIN", "Login with One-Time Recovery Code", "PASS")
                            # Try reusing the exact same recovery code -> MUST fail
                            c_reuse, _, _ = login_client.request("POST", "/api/auth/login", {
                                "email": mfa_email,
                                "password": "MfaStaffPass123!Perm",
                                "recovery_code": rec_codes[0]
                            })
                            if c_reuse == 401:
                                record("M23-MFA-NO-REUSE", "Reject Reused Recovery Code", "PASS", "401 Unauthorized")
                            else:
                                record("M23-MFA-NO-REUSE", "Reject Reused Recovery Code", "FAIL", f"Reused allowed: {c_reuse}")
                        else:
                            record("M23-MFA-RECOVERY-LOGIN", "Login with One-Time Recovery Code", "FAIL", f"Code: {c_rec}")
                    else:
                        record("M23-MFA-ENROLL", "Confirm MFA", "FAIL", f"Code: {c_conf}")
                else:
                    record("M23-MFA-ENROLL", "Setup MFA", "FAIL", f"Code: {c_setup}, data: {setup_data}")
        except ImportError:
            record("M23-MFA", "pyotp not installed locally", "SKIP")

    # Summary
    print("\n" + "=" * 60)
    passed = sum(1 for r in results if r["status"] == "PASS")
    failed = sum(1 for r in results if r["status"] == "FAIL")
    print(f"AUDIT SUMMARY: {passed} PASSED, {failed} FAILED / {len(results)} TOTAL")
    print("=" * 60)
    return failed == 0

if __name__ == "__main__":
    success = run_audit()
    sys.exit(0 if success else 1)
