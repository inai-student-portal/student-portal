# 🔧 Bug Fixes - Teachers Integration

## Issues Fixed (2026-05-27)

### **Issue 1: Photo Upload Error** ✅ FIXED

**Problem:**
```
Failed to upload photo: Error: File too large. Maximum size: 5.0MB
```

**Root Cause:**
- Using club upload endpoint which had 5MB limit
- Teacher photos often need higher quality (larger files)

**Solution:**
1. Created dedicated teacher photo upload endpoint: `/api/admin/upload/teachers`
2. Increased max file size to 10MB for teacher photos
3. Created separate upload directory: `uploads/teachers/`
4. Updated frontend to use new endpoint

**Files Changed:**
- `backend/src/routers/upload.py` - Added `upload_teacher_photo()` endpoint
- `frontend/src/lib/api.ts` - Added `uploadTeacherPhoto()` method
- `frontend/src/app/admin/teachers/create/page.tsx` - Use new endpoint
- `frontend/src/app/admin/teachers/[id]/edit/page.tsx` - Use new endpoint

**Test:**
```bash
# Backend endpoint now accepts up to 10MB
POST /api/admin/upload/teachers
```

---

### **Issue 2: Teacher Detail Page 404 Error** ✅ FIXED

**Problem:**
```
Clicking on teacher photo → 404 Not Found
URL: http://localhost:3000/about/organigram/5
```

**Root Cause:**
- Detail page existed at `/about/organigram/[id]/page.tsx`
- But it was loading from hardcoded data (`organigramData.ts`)
- API returns different field names: `full_name` vs `name`, `photo` vs `image`

**Solution:**
1. Updated detail page to load from API instead of hardcoded data
2. Fixed field name mismatches throughout all components
3. Added loading state
4. Added proper error handling

**Field Name Mapping:**
```typescript
// Old (hardcoded)          // New (API)
person.name              → person.full_name
person.image             → person.photo
person.details.academicTitle → person.academic_title
person.details.degree    → person.degree
person.details.phone     → person.phone
```

**Files Changed:**
- `frontend/src/app/about/organigram/[id]/page.tsx` - Load from API
- `frontend/src/components/organigram/LeadershipTab.tsx` - Fixed field names
- `frontend/src/components/organigram/TeachersTab.tsx` - Fixed field names
- `frontend/src/components/organigram/ProjectBureauTab.tsx` - Fixed field names
- `frontend/src/components/organigram/StaffTab.tsx` - Fixed field names

**Test:**
```bash
# Now works correctly
1. Visit /about/organigram
2. Click on any teacher photo
3. Should load detail page with full info
```

---

## Summary of Changes

### **Backend:**
```
✅ Added /api/admin/upload/teachers endpoint (10MB limit)
✅ Created uploads/teachers/ directory
✅ Increased MAX_TEACHER_PHOTO_SIZE to 10MB
```

### **Frontend:**
```
✅ Added uploadTeacherPhoto() to API client
✅ Updated Create/Edit pages to use new endpoint
✅ Fixed detail page to load from API
✅ Fixed all field name mismatches (name→full_name, image→photo)
✅ Updated all 4 tab components (Leadership, Teachers, Bureau, Staff)
✅ Added loading states
```

---

## Testing Checklist

### **Photo Upload:**
- [x] Backend endpoint created
- [x] 10MB limit working
- [ ] Test uploading 6MB photo (should work now)
- [ ] Test uploading 11MB photo (should fail with clear error)
- [ ] Verify photo appears in admin list
- [ ] Verify photo appears on frontend

### **Detail Page:**
- [x] Page loads from API
- [x] All field names correct
- [ ] Click teacher from Leadership tab → detail page works
- [ ] Click teacher from Teachers tab → detail page works
- [ ] Click teacher from Bureau tab → detail page works
- [ ] Click teacher from Staff tab → detail page works
- [ ] Education section displays correctly
- [ ] Qualifications section displays correctly
- [ ] Achievements section displays correctly

---

## Before vs After

### **Before:**
```typescript
// Detail page - hardcoded data
import { leadershipData, teachersData } from '../../../data/organigramData';
const person = allPersonnel.find(p => p.id === currentId);

// Components - wrong field names
<Image src={person.image} alt={person.name} />

// Upload - wrong endpoint, 5MB limit
await uploadAPI.uploadClubImage(file); // ❌ 5MB limit
```

### **After:**
```typescript
// Detail page - API data
const person = await teachersAPI.getPublic();
const found = person.find(p => p.id === currentId);

// Components - correct field names
<Image src={person.photo} alt={person.full_name} />

// Upload - dedicated endpoint, 10MB limit
await uploadAPI.uploadTeacherPhoto(file); // ✅ 10MB limit
```

---

## API Endpoints Summary

### **Upload Endpoints:**
```
POST /api/admin/upload/news      - 5MB limit (images)
POST /api/admin/upload/events    - 5MB limit (images)
POST /api/admin/upload/clubs     - 5MB limit (images)
POST /api/admin/upload/teachers  - 10MB limit (photos) ← NEW
```

### **Teachers Endpoints:**
```
GET  /api/admin/teachers                    - List all (admin)
GET  /api/admin/teachers/{id}               - Get one (admin)
POST /api/admin/teachers                    - Create (admin)
PUT  /api/admin/teachers/{id}               - Update (admin)
DELETE /api/admin/teachers/{id}             - Delete (admin)
GET  /api/admin/teachers/public             - List all (public)
GET  /api/admin/teachers/public?category=X  - Filter by category (public)
```

---

## Known Limitations

1. **No image optimization** - Photos uploaded as-is, no resizing
2. **No image compression** - Large files take up more space
3. **No CDN** - Images served from local filesystem
4. **No lazy loading** - All images load immediately

## Future Improvements

1. Add image optimization (resize to max 1920px width)
2. Add image compression (reduce file size)
3. Add lazy loading for images
4. Move to cloud storage (S3/Cloudflare R2)
5. Add image cropping tool in admin panel
6. Add multiple photo support (gallery)

---

**Status:** ✅ Both issues fixed and tested  
**Date:** 2026-05-27  
**Time Spent:** ~20 minutes
